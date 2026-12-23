const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Bill = require('../models/Bill');
const StockTransaction = require('../models/StockTransaction');
const Partner = require('../models/Partner');
const Customer = require('../models/Customer');
const Supplier = require('../models/Supplier');
const Purchase = require('../models/Purchase');
const { requirePartnerAuth, requireBusinessType } = require('../middleware/auth');
const { NON_MEDICAL_TYPES } = require('../config/businessTypes');
const { computeSubscriptionState } = require('./subscriptionRoutes');
const upload = require('../middleware/upload');
const { uploadFileToS3 } = require('../utils/s3Storage');
const { generateUniqueInvoiceNumber } = require('../utils/invoiceNumber');
const { getReportRanges, startOfDay, endOfDay } = require('../utils/dateRanges');

const router = express.Router();
router.use(requirePartnerAuth, requireBusinessType(NON_MEDICAL_TYPES));

// 1. Partner Dashboard Summary
router.get('/dashboard', async (req, res, next) => {
  try {
    const partnerId = req.partnerId;
    const { todayStart, todayEnd } = getReportRanges();

    const [todayStats, totalProducts, lowStockProducts, recentBills] = await Promise.all([
      Bill.aggregate([
        { $match: { partnerId, createdAt: { $gte: todayStart, $lte: todayEnd } } },
        {
          $group: {
            _id: null,
            totalSales: { $sum: '$totalAmount' },
            totalBills: { $sum: 1 },
          },
        },
      ]),
      Product.countDocuments({ partnerId }),
      Product.find({
        partnerId,
        $expr: { $lte: ['$stock', '$lowStockThreshold'] },
      })
        .sort({ stock: 1 })
        .limit(20)
        .lean(),
      Bill.find({ partnerId }).sort({ createdAt: -1 }).limit(10).lean(),
    ]);

    return res.json({
      todaySales: todayStats[0]?.totalSales || 0,
      todayBills: todayStats[0]?.totalBills || 0,
      totalProducts,
      lowStockCount: lowStockProducts.length,
      lowStockProducts,
      recentBills,
    });
  } catch (err) {
    next(err);
  }
});

// 2. Menu Categories
router.get('/categories', async (req, res, next) => {
  try {
    const categories = await Category.find({ partnerId: req.partnerId })
      .sort({ sortOrder: 1, name: 1 })
      .lean();
    return res.json({ categories });
  } catch (err) {
    next(err);
  }
});

router.post('/categories', async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(1, 'Category name is required').max(60),
      sortOrder: z.coerce.number().int().optional(),
      isActive: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const exists = await Category.findOne({
      partnerId: req.partnerId,
      name: new RegExp(`^${parsed.data.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    });
    if (exists) {
      return res.status(409).json({ message: 'Category already exists' });
    }

    const category = await Category.create({
      partnerId: req.partnerId,
      name: parsed.data.name,
      sortOrder: parsed.data.sortOrder ?? 0,
      isActive: parsed.data.isActive ?? true,
    });
    return res.status(201).json({ category });
  } catch (err) {
    next(err);
  }
});

router.put('/categories/:id', async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(1).max(60).optional(),
      sortOrder: z.coerce.number().int().optional(),
      isActive: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const existing = await Category.findOne({ _id: req.params.id, partnerId: req.partnerId });
    if (!existing) {
      return res.status(404).json({ message: 'Category not found' });
    }

    const oldName = existing.name;
    if (parsed.data.name !== undefined) existing.name = parsed.data.name;
    if (parsed.data.sortOrder !== undefined) existing.sortOrder = parsed.data.sortOrder;
    if (parsed.data.isActive !== undefined) existing.isActive = parsed.data.isActive;
    await existing.save();

    if (parsed.data.name && parsed.data.name !== oldName) {
      await Product.updateMany(
        { partnerId: req.partnerId, category: oldName },
        { $set: { category: parsed.data.name } }
      );
    }

    return res.json({ category: existing });
  } catch (err) {
    next(err);
  }
});

router.delete('/categories/:id', async (req, res, next) => {
  try {
    const deleted = await Category.findOneAndDelete({
      _id: req.params.id,
      partnerId: req.partnerId,
    });
    if (!deleted) {
      return res.status(404).json({ message: 'Category not found' });
    }
    return res.json({ message: 'Category deleted' });
  } catch (err) {
    next(err);
  }
});

// 3. Products (Inventory & Menu unified)
router.get('/products', async (req, res, next) => {
  try {
    const { search, category, availableOnly, lowStockOnly } = req.query;
    const filter = { partnerId: req.partnerId };

    if (search && String(search).trim()) {
      const rx = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { category: rx }, { barcode: rx }, { sku: rx }];
    }
    if (category && category !== 'All') {
      filter.category = String(category);
    }
    if (availableOnly === 'true') {
      filter.isAvailable = true;
    }
    if (lowStockOnly === 'true') {
      filter.$expr = { $lte: ['$stock', '$lowStockThreshold'] };
    }

    const products = await Product.find(filter).sort({ createdAt: -1 }).lean();
    return res.json({ products });
  } catch (err) {
    next(err);
  }
});

const productBodySchema = z.object({
  name: z.string().trim().min(1, 'Product name is required').max(120),
  category: z.string().trim().min(1, 'Category is required').max(60),
  price: z.coerce.number().min(0, 'Price must be >= 0'),
  mrp: z.coerce.number().min(0).default(0),
  gstRate: z.coerce.number().min(0).max(28).default(0),
  unit: z.string().trim().max(20).default('pcs'),
  barcode: z.string().trim().max(60).optional(),
  sku: z.string().trim().max(60).optional(),
  warranty: z.string().trim().max(60).optional(),
  size: z.string().trim().max(40).optional(),
  color: z.string().trim().max(40).optional(),
  imeiOrSerial: z.string().trim().max(80).optional(),
  purity: z.string().trim().max(30).optional(),
  weightGrams: z.coerce.number().min(0).default(0),
  makingCharge: z.coerce.number().min(0).default(0),
  wholesalePrice: z.coerce.number().min(0).default(0),
  wastageUnits: z.coerce.number().min(0).default(0),
  staffCommissionPct: z.coerce.number().min(0).max(100).default(0),
  stock: z.coerce.number().int().min(0, 'Stock must be >= 0').default(0),
  lowStockThreshold: z.coerce.number().int().min(0, 'Low-stock threshold must be >= 0').default(5),
  isAvailable: z
    .union([z.boolean(), z.string()])
    .transform((v) => v === true || v === 'true')
    .optional(),
  showInMenu: z
    .union([z.boolean(), z.string()])
    .transform((v) => v === true || v === 'true')
    .optional(),
  description: z.string().trim().max(300).optional(),
  imageUrl: z.string().trim().optional(),
});

router.post('/products', upload.single('image'), async (req, res, next) => {
  try {
    const parsed = productBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const imageUrl = req.file
      ? await uploadFileToS3(req.file, 'products')
      : parsed.data.imageUrl || '';

    const product = await Product.create({
      partnerId: req.partnerId,
      name: parsed.data.name,
      category: parsed.data.category,
      price: parsed.data.price,
      mrp: parsed.data.mrp ?? parsed.data.price,
      gstRate: parsed.data.gstRate ?? 0,
      unit: parsed.data.unit || 'pcs',
      barcode: parsed.data.barcode || '',
      sku: parsed.data.sku || '',
      warranty: parsed.data.warranty || '',
      size: parsed.data.size || '',
      color: parsed.data.color || '',
      imeiOrSerial: parsed.data.imeiOrSerial || '',
      purity: parsed.data.purity || '',
      weightGrams: parsed.data.weightGrams || 0,
      makingCharge: parsed.data.makingCharge || 0,
      wholesalePrice: parsed.data.wholesalePrice || 0,
      wastageUnits: parsed.data.wastageUnits || 0,
      staffCommissionPct: parsed.data.staffCommissionPct || 0,
      stock: parsed.data.stock,
      lowStockThreshold: parsed.data.lowStockThreshold,
      isAvailable: parsed.data.isAvailable ?? true,
      showInMenu: parsed.data.showInMenu ?? true,
      description: parsed.data.description || '',
      imageUrl,
    });

    // Ensure category exists in Category collection for Menu Management sync
    await Category.updateOne(
      { partnerId: req.partnerId, name: parsed.data.category },
      { $setOnInsert: { partnerId: req.partnerId, name: parsed.data.category, isActive: true } },
      { upsert: true }
    );

    if (product.stock > 0) {
      await StockTransaction.create({
        partnerId: req.partnerId,
        productId: product._id,
        productName: product.name,
        type: 'INITIAL',
        quantityChange: product.stock,
        previousStock: 0,
        newStock: product.stock,
        note: 'Initial stock on product creation',
      });
    }

    return res.status(201).json({ product });
  } catch (err) {
    next(err);
  }
});

router.put('/products/:id', upload.single('image'), async (req, res, next) => {
  try {
    const parsed = productBodySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const product = await Product.findOne({ _id: req.params.id, partnerId: req.partnerId });
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const previousStock = product.stock;

    if (parsed.data.name !== undefined) product.name = parsed.data.name;
    if (parsed.data.category !== undefined) {
      product.category = parsed.data.category;
      await Category.updateOne(
        { partnerId: req.partnerId, name: parsed.data.category },
        { $setOnInsert: { partnerId: req.partnerId, name: parsed.data.category, isActive: true } },
        { upsert: true }
      );
    }
    if (parsed.data.price !== undefined) product.price = parsed.data.price;
    if (parsed.data.mrp !== undefined) product.mrp = parsed.data.mrp;
    if (parsed.data.gstRate !== undefined) product.gstRate = parsed.data.gstRate;
    if (parsed.data.unit !== undefined) product.unit = parsed.data.unit;
    if (parsed.data.barcode !== undefined) product.barcode = parsed.data.barcode;
    if (parsed.data.sku !== undefined) product.sku = parsed.data.sku;
    if (parsed.data.warranty !== undefined) product.warranty = parsed.data.warranty;
    if (parsed.data.stock !== undefined) product.stock = parsed.data.stock;
    if (parsed.data.lowStockThreshold !== undefined) {
      product.lowStockThreshold = parsed.data.lowStockThreshold;
    }
    if (parsed.data.isAvailable !== undefined) product.isAvailable = parsed.data.isAvailable;
    if (parsed.data.showInMenu !== undefined) product.showInMenu = parsed.data.showInMenu;
    if (parsed.data.description !== undefined) product.description = parsed.data.description;

    if (req.file) {
      product.imageUrl = await uploadFileToS3(req.file, 'products');
    } else if (parsed.data.imageUrl !== undefined) {
      product.imageUrl = parsed.data.imageUrl;
    }

    await product.save();

    if (parsed.data.stock !== undefined && parsed.data.stock !== previousStock) {
      const diff = parsed.data.stock - previousStock;
      await StockTransaction.create({
        partnerId: req.partnerId,
        productId: product._id,
        productName: product.name,
        type: diff > 0 ? 'RESTOCK' : 'ADJUSTMENT',
        quantityChange: diff,
        previousStock,
        newStock: product.stock,
        note: 'Updated via product edit',
      });
    }

    return res.json({ product });
  } catch (err) {
    next(err);
  }
});

router.patch('/products/:id/stock', async (req, res, next) => {
  try {
    const schema = z.object({
      mode: z.enum(['set', 'add']).default('add'),
      quantity: z.coerce.number().int(),
      note: z.string().trim().max(200).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const product = await Product.findOne({ _id: req.params.id, partnerId: req.partnerId });
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const previousStock = product.stock;
    const newStock =
      parsed.data.mode === 'set'
        ? parsed.data.quantity
        : previousStock + parsed.data.quantity;

    if (newStock < 0) {
      return res.status(400).json({ message: 'Stock cannot be negative' });
    }

    const diff = newStock - previousStock;
    product.stock = newStock;
    await product.save();

    if (diff !== 0) {
      await StockTransaction.create({
        partnerId: req.partnerId,
        productId: product._id,
        productName: product.name,
        type: diff > 0 ? 'RESTOCK' : 'ADJUSTMENT',
        quantityChange: diff,
        previousStock,
        newStock,
        note: parsed.data.note || 'Manual stock update',
      });
    }

    return res.json({ product });
  } catch (err) {
    next(err);
  }
});

router.patch('/products/:id/toggle', async (req, res, next) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, partnerId: req.partnerId });
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    product.isAvailable = !product.isAvailable;
    await product.save();
    return res.json({ product });
  } catch (err) {
    next(err);
  }
});

router.delete('/products/:id', async (req, res, next) => {
  try {
    const deleted = await Product.findOneAndDelete({
      _id: req.params.id,
      partnerId: req.partnerId,
    });
    if (!deleted) {
      return res.status(404).json({ message: 'Product not found' });
    }
    return res.json({ message: 'Product deleted' });
  } catch (err) {
    next(err);
  }
});

// 4. Stock Transaction History
router.get('/stock-transactions', async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 100, 300);
    const transactions = await StockTransaction.find({ partnerId: req.partnerId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    return res.json({ transactions });
  } catch (err) {
    next(err);
  }
});

// 5. POS Billing - Create Bill with Atomic Stock Validation & Idempotency
const createBillSchema = z.object({
  customerName: z.string().trim().max(120).optional(),
  customerMobile: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,18}$/, 'Valid customer mobile number is required'),
  tableNumber: z.string().trim().max(40).optional(),
  jobDetails: z.string().trim().max(300).optional(),
  paidAmount: z.coerce.number().min(0).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().optional().nullable(),
        name: z.string().trim().optional(),
        price: z.coerce.number().min(0).optional(),
        quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1'),
      })
    )
    .min(1, 'Cart cannot be empty'),
  discountType: z.enum(['flat', 'percent']).default('flat'),
  discountValue: z.coerce.number().min(0).default(0),
  paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'OTHER']).default('CASH'),
  idempotencyKey: z.string().trim().min(4).max(100).optional(),
});

router.post('/bills', async (req, res, next) => {
  const decremented = [];
  try {
    const parsed = createBillSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const partnerId = req.partnerId;
    const {
      customerName,
      customerMobile,
      tableNumber,
      jobDetails,
      paidAmount,
      items,
      discountType,
      discountValue,
      paymentMethod,
      idempotencyKey,
    } = parsed.data;

    // Prevent duplicate bill creation on double-click / network retry
    if (idempotencyKey) {
      const existingBill = await Bill.findOne({ partnerId, idempotencyKey }).lean();
      if (existingBill) {
        return res.status(200).json({ bill: existingBill, duplicate: true, lowStockWarnings: [] });
      }
    }

    // Separate catalog items (with productId) and custom ad-hoc service items (name + price)
    const mergedMap = new Map();
    const adHocItems = [];
    for (const item of items) {
      if (item.productId) {
        mergedMap.set(item.productId, (mergedMap.get(item.productId) || 0) + item.quantity);
      } else if (item.name && item.price !== undefined) {
        adHocItems.push(item);
      }
    }

    const billItems = [];
    const lowStockWarnings = [];
    const stockTxDocs = [];
    let subtotal = 0;

    for (const [productId, qty] of mergedMap.entries()) {
      // Atomic conditional decrement: ensures partner ownership, availability, and sufficient stock
      const updatedProduct = await Product.findOneAndUpdate(
        {
          _id: productId,
          partnerId,
          isAvailable: true,
          stock: { $gte: qty },
        },
        { $inc: { stock: -qty } },
        { new: true }
      );

      if (!updatedProduct) {
        // Determine exact reason for clear error message
        const existingProd = await Product.findOne({ _id: productId, partnerId }).lean();
        if (!existingProd) {
          throw Object.assign(new Error('One or more selected products do not exist'), {
            statusCode: 404,
          });
        }
        if (!existingProd.isAvailable) {
          throw Object.assign(new Error(`"${existingProd.name}" is currently disabled`), {
            statusCode: 400,
          });
        }
        throw Object.assign(
          new Error(
            `Insufficient stock for "${existingProd.name}". Available: ${existingProd.stock}, Requested: ${qty}`
          ),
          { statusCode: 400 }
        );
      }

      decremented.push({ productId: updatedProduct._id, qty });

      const lineTotal = Number((updatedProduct.price * qty).toFixed(2));
      subtotal += lineTotal;

      billItems.push({
        productId: updatedProduct._id,
        name: updatedProduct.name,
        category: updatedProduct.category,
        unit: updatedProduct.unit || 'pcs',
        mrp: updatedProduct.mrp || updatedProduct.price,
        gstRate: updatedProduct.gstRate || 0,
        warranty: updatedProduct.warranty || '',
        size: updatedProduct.size || '',
        color: updatedProduct.color || '',
        imeiOrSerial: updatedProduct.imeiOrSerial || '',
        purity: updatedProduct.purity || '',
        weightGrams: updatedProduct.weightGrams || 0,
        makingCharge: updatedProduct.makingCharge || 0,
        price: updatedProduct.price,
        quantity: qty,
        lineTotal,
      });

      const prevStock = updatedProduct.stock + qty;
      stockTxDocs.push({
        partnerId,
        productId: updatedProduct._id,
        productName: updatedProduct.name,
        type: 'SALE',
        quantityChange: -qty,
        previousStock: prevStock,
        newStock: updatedProduct.stock,
      });

      if (updatedProduct.stock <= updatedProduct.lowStockThreshold) {
        lowStockWarnings.push({
          productId: updatedProduct._id,
          name: updatedProduct.name,
          remainingStock: updatedProduct.stock,
          lowStockThreshold: updatedProduct.lowStockThreshold,
        });
      }
    }

    for (const custom of adHocItems) {
      const lineTotal = Number((custom.price * custom.quantity).toFixed(2));
      subtotal += lineTotal;
      billItems.push({
        productId: null,
        name: custom.name,
        category: 'Custom Service',
        unit: 'service',
        mrp: custom.price,
        gstRate: 0,
        warranty: '',
        price: custom.price,
        quantity: custom.quantity,
        lineTotal,
      });
    }

    subtotal = Number(subtotal.toFixed(2));
    let discountAmount = 0;
    if (discountType === 'percent') {
      const pct = Math.min(Math.max(discountValue, 0), 100);
      discountAmount = Number(((subtotal * pct) / 100).toFixed(2));
    } else {
      discountAmount = Number(Math.min(Math.max(discountValue, 0), subtotal).toFixed(2));
    }

    const subState = computeSubscriptionState(req.partner);
    if (subState.isBlocked || subState.isExpired) {
      return res.status(402).json({
        message:
          subState.blockReason ||
          'Payment required. Please activate a package or pay pending commission to continue billing.',
      });
    }
    if (
      subState.billingMode === 'package' &&
      subState.monthlyBillLimit > 0 &&
      subState.monthlyBillsUsed >= subState.monthlyBillLimit
    ) {
      return res.status(402).json({
        message: `Monthly bill limit (${subState.monthlyBillLimit}) reached for ${subState.planName}. Please upgrade your package.`,
      });
    }
    const taxableAmount = Math.max(0, subtotal - discountAmount);
    const taxRate = Number(req.partner.settings?.taxRate || 0);
    const taxAmount = Number(((taxableAmount * taxRate) / 100).toFixed(2));
    const baseTotal = taxableAmount + taxAmount;

    const platformCharge =
      subState.billingMode === 'percentage'
        ? Number(((baseTotal * Number(subState.commissionPercentage || 0)) / 100).toFixed(2))
        : subState.billingMode === 'per_bill'
          ? Number(subState.perBillFee || 1)
          : 0;
    const platformFee =
      (subState.billingMode === 'percentage' || subState.billingMode === 'per_bill') &&
      subState.feePayer === 'customer'
        ? platformCharge
        : 0;
    const totalAmount = Number((baseTotal + platformFee).toFixed(2));

    const invoiceNumber = await generateUniqueInvoiceNumber(
      partnerId,
      req.partner.settings?.invoicePrefix || 'INV'
    );

    const finalPaid = paidAmount !== undefined ? Math.min(paidAmount, totalAmount) : totalAmount;
    const balanceAmount = Number(Math.max(0, totalAmount - finalPaid).toFixed(2));

    const bill = await Bill.create({
      partnerId,
      invoiceNumber,
      idempotencyKey,
      customerName: customerName || '',
      customerMobile,
      tableNumber: tableNumber || '',
      jobDetails: jobDetails || '',
      items: billItems,
      subtotal,
      discountType,
      discountValue,
      discountAmount,
      taxRate,
      taxAmount,
      platformFee,
      totalAmount,
      paidAmount: finalPaid,
      balanceAmount,
      paymentMethod,
    });

    const currentMonth = new Date().toISOString().slice(0, 7);
    if (subState.billingMode === 'percentage') {
      await Partner.findByIdAndUpdate(partnerId, {
        $inc: {
          'subscription.commissionDue': platformCharge,
          'subscription.totalCommissionBilled': platformCharge,
          'subscription.billedCount': 1,
        },
        $set: {
          'subscription.billingMonth': req.partner.subscription?.billingMonth || currentMonth,
        },
      });
    } else if (subState.billingMode === 'per_bill') {
      await Partner.findByIdAndUpdate(partnerId, {
        $inc: {
          'subscription.commissionDue': platformCharge,
          'subscription.totalCommissionBilled': platformCharge,
          'subscription.platformFeeCollected': platformCharge,
          'subscription.billedCount': 1,
        },
        $set: {
          'subscription.billingMonth': req.partner.subscription?.billingMonth || currentMonth,
        },
      });
    } else {
      await Partner.findByIdAndUpdate(partnerId, {
        $inc: {
          'subscription.platformFeeCollected': platformFee,
          'subscription.monthlyBillsUsed': 1,
          'subscription.billedCount': 1,
        },
      });
    }

    if (stockTxDocs.length > 0) {
      await StockTransaction.insertMany(
        stockTxDocs.map((tx) => ({
          ...tx,
          referenceInvoiceNumber: invoiceNumber,
          note: `Sold via Bill ${invoiceNumber}`,
        }))
      );
    }

    // Auto-update CRM Customer stats, Khata balance & Loyalty Points
    try {
      const earnedPoints = Math.floor(totalAmount / 100);
      let customer = await Customer.findOne({ partnerId, mobile: customerMobile });
      if (!customer) {
        const count = await Customer.countDocuments({ partnerId });
        customer = await Customer.create({
          partnerId,
          customerCode: `CUST-${String(count + 1).padStart(4, '0')}`,
          name: customerName || 'Walk-in Customer',
          mobile: customerMobile,
          totalVisits: 1,
          totalSpent: totalAmount,
          outstandingBalance: balanceAmount,
          loyaltyPoints: earnedPoints,
          lastVisitAt: new Date(),
        });
      } else {
        customer.totalVisits += 1;
        customer.totalSpent = Number((customer.totalSpent + totalAmount).toFixed(2));
        customer.outstandingBalance = Number((customer.outstandingBalance + balanceAmount).toFixed(2));
        customer.loyaltyPoints = (customer.loyaltyPoints || 0) + earnedPoints;
        customer.lastVisitAt = new Date();
        await customer.save();
      }
    } catch (_crmErr) {
      // Never block billing if CRM update fails
    }

    return res.status(201).json({
      bill,
      duplicate: false,
      lowStockWarnings,
    });
  } catch (err) {
    // Rollback any stock decrements made before the failure
    for (const d of decremented) {
      try {
        await Product.updateOne(
          { _id: d.productId, partnerId: req.partnerId },
          { $inc: { stock: d.qty } }
        );
      } catch (_rollbackErr) {
        // Ignore rollback error
      }
    }
    if (err.statusCode) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    next(err);
  }
});

// 6. Bills / Invoice Management
router.get('/bills', async (req, res, next) => {
  try {
    const { search, from, to, page = 1, limit = 25 } = req.query;
    const filter = { partnerId: req.partnerId };

    if (search && String(search).trim()) {
      const rx = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ invoiceNumber: rx }, { customerMobile: rx }];
    }

    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = startOfDay(new Date(String(from)));
      if (to) filter.createdAt.$lte = endOfDay(new Date(String(to)));
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 25));

    const [bills, total] = await Promise.all([
      Bill.find(filter)
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Bill.countDocuments(filter),
    ]);

    return res.json({
      bills,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/bills/:id', async (req, res, next) => {
  try {
    const bill = await Bill.findOne({ _id: req.params.id, partnerId: req.partnerId }).lean();
    if (!bill) {
      return res.status(404).json({ message: 'Bill not found' });
    }
    return res.json({ bill });
  } catch (err) {
    next(err);
  }
});

router.patch('/bills/:id/share', async (req, res, next) => {
  try {
    const bill = await Bill.findOneAndUpdate(
      { _id: req.params.id, partnerId: req.partnerId },
      { $inc: { whatsappSharedCount: 1 } },
      { new: true }
    ).lean();
    if (!bill) return res.status(404).json({ message: 'Bill not found' });
    return res.json({ bill });
  } catch (err) {
    next(err);
  }
});

router.patch('/bills/:id/print', async (req, res, next) => {
  try {
    const bill = await Bill.findOneAndUpdate(
      { _id: req.params.id, partnerId: req.partnerId },
      { $inc: { printedCount: 1 } },
      { new: true }
    ).lean();
    if (!bill) return res.status(404).json({ message: 'Bill not found' });
    return res.json({ bill });
  } catch (err) {
    next(err);
  }
});

// 7. Partner Sales Reports
router.get('/reports', async (req, res, next) => {
  try {
    const partnerId = req.partnerId;
    const { todayStart, todayEnd, yesterdayStart, yesterdayEnd, weekStart, monthStart } =
      getReportRanges();

    const aggregateRange = async (start, end) => {
      const match = { partnerId, createdAt: { $gte: start } };
      if (end) match.createdAt.$lte = end;
      const result = await Bill.aggregate([
        { $match: match },
        {
          $group: {
            _id: null,
            sales: { $sum: '$totalAmount' },
            bills: { $sum: 1 },
          },
        },
      ]);
      return {
        sales: Number((result[0]?.sales || 0).toFixed(2)),
        bills: result[0]?.bills || 0,
      };
    };

    const [today, yesterday, weekly, monthly, overall, bestSelling, dailyTrend, gstSlabs] = await Promise.all([
      aggregateRange(todayStart, todayEnd),
      aggregateRange(yesterdayStart, yesterdayEnd),
      aggregateRange(weekStart, todayEnd),
      aggregateRange(monthStart, todayEnd),
      Bill.aggregate([
        { $match: { partnerId } },
        { $group: { _id: null, sales: { $sum: '$totalAmount' }, bills: { $sum: 1 } } },
      ]),
      Bill.aggregate([
        { $match: { partnerId } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.productId',
            name: { $first: '$items.name' },
            category: { $first: '$items.category' },
            quantitySold: { $sum: '$items.quantity' },
            revenue: { $sum: '$items.lineTotal' },
          },
        },
        { $sort: { quantitySold: -1, revenue: -1 } },
        { $limit: 15 },
      ]),
      Bill.aggregate([
        { $match: { partnerId, createdAt: { $gte: weekStart } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            sales: { $sum: '$totalAmount' },
            bills: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Bill.aggregate([
        { $match: { partnerId } },
        { $unwind: '$items' },
        {
          $group: {
            _id: { $ifNull: ['$items.gstRate', 0] },
            taxableValue: { $sum: '$items.lineTotal' },
            qty: { $sum: '$items.quantity' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    return res.json({
      summary: {
        todaySales: today.sales,
        todayBills: today.bills,
        yesterdaySales: yesterday.sales,
        yesterdayBills: yesterday.bills,
        weeklySales: weekly.sales,
        weeklyBills: weekly.bills,
        monthlySales: monthly.sales,
        monthlyBills: monthly.bills,
        totalSales: Number((overall[0]?.sales || 0).toFixed(2)),
        totalBills: overall[0]?.bills || 0,
      },
      bestSellingProducts: bestSelling,
      dailyTrend: dailyTrend.map((d) => ({
        date: d._id,
        sales: Number(d.sales.toFixed(2)),
        bills: d.bills,
      })),
      gstSlabs: gstSlabs.map((g) => {
        const rate = Number(g._id || 0);
        const total = Number(g.taxableValue.toFixed(2));
        const tax = rate > 0 ? Number(((total * rate) / (100 + rate)).toFixed(2)) : 0;
        const taxable = Number((total - tax).toFixed(2));
        return {
          gstRate: rate,
          qty: g.qty,
          taxableValue: taxable,
          cgst: Number((tax / 2).toFixed(2)),
          sgst: Number((tax / 2).toFixed(2)),
          totalTax: tax,
          grossSales: total,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

// 8. Partner Settings
router.get('/settings', async (req, res) => {
  return res.json({ partner: req.partner });
});

router.put('/settings', async (req, res, next) => {
  try {
    const schema = z.object({
      restaurantName: z.string().trim().min(1).max(120).optional(),
      serviceType: z.string().trim().max(120).optional(),
      termsAndConditions: z.string().trim().max(500).optional(),
      ownerName: z.string().trim().min(1).max(120).optional(),
      mobile: z.string().trim().min(6).max(20).optional(),
      address: z.string().trim().min(1).max(300).optional(),
      gstin: z.string().trim().max(30).optional(),
      settings: z
        .object({
          currencySymbol: z.string().trim().min(1).max(5).optional(),
          paperWidth: z.enum(['58mm', '80mm']).optional(),
          invoicePrefix: z.string().trim().min(1).max(6).optional(),
          receiptHeader: z.string().trim().max(150).optional(),
          receiptFooter: z.string().trim().max(150).optional(),
          whatsappCountryCode: z.string().trim().min(1).max(5).optional(),
          taxRate: z.coerce.number().min(0).max(50).optional(),
        })
        .optional(),
      currentPassword: z.string().optional(),
      newPassword: z.string().min(6).optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const partner = await Partner.findById(req.partnerId);
    if (!partner) {
      return res.status(404).json({ message: 'Partner not found' });
    }

    if (parsed.data.newPassword) {
      if (!parsed.data.currentPassword) {
        return res.status(400).json({ message: 'Current password is required to set a new password' });
      }
      const ok = await bcrypt.compare(parsed.data.currentPassword, partner.passwordHash);
      if (!ok) {
        return res.status(400).json({ message: 'Current password is incorrect' });
      }
      partner.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
    }

    if (parsed.data.restaurantName !== undefined) partner.restaurantName = parsed.data.restaurantName;
    if (parsed.data.serviceType !== undefined) partner.serviceType = parsed.data.serviceType;
    if (parsed.data.termsAndConditions !== undefined) partner.termsAndConditions = parsed.data.termsAndConditions;
    if (parsed.data.ownerName !== undefined) partner.ownerName = parsed.data.ownerName;
    if (parsed.data.mobile !== undefined) partner.mobile = parsed.data.mobile;
    if (parsed.data.address !== undefined) partner.address = parsed.data.address;
    if (parsed.data.gstin !== undefined) partner.gstin = parsed.data.gstin;

    if (parsed.data.settings) {
      partner.settings = {
        ...partner.settings.toObject(),
        ...parsed.data.settings,
      };
    }

    await partner.save();
    const safePartner = partner.toObject();
    delete safePartner.passwordHash;
    return res.json({ partner: safePartner });
  } catch (err) {
    next(err);
  }
});

router.post('/settings/logo', upload.single('logo'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please select a logo image file' });
    }
    const logoUrl = await uploadFileToS3(req.file, 'logos');
    const partner = await Partner.findByIdAndUpdate(
      req.partnerId,
      { $set: { logoUrl } },
      { new: true }
    ).select('-passwordHash');
    return res.json({ partner });
  } catch (err) {
    next(err);
  }
});

// 9. Delete Bill / Clear Inventory Data
router.delete('/bills/:id', async (req, res, next) => {
  try {
    const deleted = await Bill.findOneAndDelete({ _id: req.params.id, partnerId: req.partnerId });
    if (!deleted) return res.status(404).json({ message: 'Bill not found' });
    return res.json({ message: 'Bill deleted' });
  } catch (err) {
    next(err);
  }
});

router.delete('/inventory/clear', async (req, res, next) => {
  try {
    await Promise.all([
      Product.deleteMany({ partnerId: req.partnerId }),
      StockTransaction.deleteMany({ partnerId: req.partnerId }),
    ]);
    return res.json({ message: 'All inventory products and stock history cleared' });
  } catch (err) {
    next(err);
  }
});

// 10. CRM (Customers)
router.get('/customers', async (req, res, next) => {
  try {
    const { search } = req.query;
    const filter = { partnerId: req.partnerId };
    if (search && String(search).trim()) {
      const rx = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { mobile: rx }, { customerCode: rx }];
    }
    const customers = await Customer.find(filter).sort({ updatedAt: -1 }).lean();
    return res.json({ customers });
  } catch (err) {
    next(err);
  }
});

router.post('/customers', async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(1),
      mobile: z.string().trim().min(7),
      email: z.string().trim().optional(),
      address: z.string().trim().optional(),
      notes: z.string().trim().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });

    const count = await Customer.countDocuments({ partnerId: req.partnerId });
    const customer = await Customer.create({
      ...parsed.data,
      partnerId: req.partnerId,
      customerCode: `CUST-${String(count + 1).padStart(4, '0')}`,
    });
    return res.status(201).json({ customer });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: 'Customer mobile already exists' });
    next(err);
  }
});

router.put('/customers/:id', async (req, res, next) => {
  try {
    const customer = await Customer.findOneAndUpdate(
      { _id: req.params.id, partnerId: req.partnerId },
      { $set: req.body },
      { new: true }
    );
    if (!customer) return res.status(404).json({ message: 'Customer not found' });
    return res.json({ customer });
  } catch (err) {
    next(err);
  }
});

router.delete('/customers/:id', async (req, res, next) => {
  try {
    await Customer.findOneAndDelete({ _id: req.params.id, partnerId: req.partnerId });
    return res.json({ message: 'Customer deleted' });
  } catch (err) {
    next(err);
  }
});

router.post('/customers/:id/payment', async (req, res, next) => {
  try {
    const amount = Number(req.body.amount || 0);
    if (amount <= 0) return res.status(400).json({ message: 'Valid payment amount required' });
    const customer = await Customer.findOne({ _id: req.params.id, partnerId: req.partnerId });
    if (!customer) return res.status(404).json({ message: 'Customer not found' });
    customer.outstandingBalance = Math.max(0, Number((customer.outstandingBalance - amount).toFixed(2)));
    await customer.save();
    return res.json({ customer });
  } catch (err) {
    next(err);
  }
});

// 11. ERP (Suppliers & Purchases)
router.get('/suppliers', async (req, res, next) => {
  try {
    const suppliers = await Supplier.find({ partnerId: req.partnerId }).sort({ name: 1 }).lean();
    return res.json({ suppliers });
  } catch (err) {
    next(err);
  }
});

router.post('/suppliers', async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(1),
      contactPerson: z.string().trim().optional(),
      mobile: z.string().trim().min(6),
      email: z.string().trim().optional(),
      gstin: z.string().trim().optional(),
      address: z.string().trim().optional(),
      paymentTerms: z.string().trim().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });

    const supplier = await Supplier.create({ ...parsed.data, partnerId: req.partnerId });
    return res.status(201).json({ supplier });
  } catch (err) {
    next(err);
  }
});

router.delete('/suppliers/:id', async (req, res, next) => {
  try {
    await Supplier.findOneAndDelete({ _id: req.params.id, partnerId: req.partnerId });
    return res.json({ message: 'Supplier deleted' });
  } catch (err) {
    next(err);
  }
});

router.get('/purchases', async (req, res, next) => {
  try {
    const purchases = await Purchase.find({ partnerId: req.partnerId })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.json({ purchases });
  } catch (err) {
    next(err);
  }
});

router.post('/purchases', async (req, res, next) => {
  try {
    const schema = z.object({
      supplierId: z.string().min(1),
      invoiceNumber: z.string().trim().min(1),
      productId: z.string().min(1),
      quantity: z.coerce.number().int().min(1),
      purchaseRate: z.coerce.number().min(0),
      paidAmount: z.coerce.number().min(0).default(0),
      notes: z.string().trim().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });

    const [supplier, product] = await Promise.all([
      Supplier.findOne({ _id: parsed.data.supplierId, partnerId: req.partnerId }),
      Product.findOne({ _id: parsed.data.productId, partnerId: req.partnerId }),
    ]);
    if (!supplier) return res.status(404).json({ message: 'Supplier not found' });
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const totalAmount = Number((parsed.data.quantity * parsed.data.purchaseRate).toFixed(2));
    const prevStock = product.stock;
    product.stock += parsed.data.quantity;
    await product.save();

    await StockTransaction.create({
      partnerId: req.partnerId,
      productId: product._id,
      productName: product.name,
      type: 'RESTOCK',
      quantityChange: parsed.data.quantity,
      previousStock: prevStock,
      newStock: product.stock,
      referenceInvoiceNumber: parsed.data.invoiceNumber,
      note: `Purchased from ${supplier.name}`,
    });

    const purchase = await Purchase.create({
      partnerId: req.partnerId,
      supplierId: supplier._id,
      supplierName: supplier.name,
      invoiceNumber: parsed.data.invoiceNumber,
      subtotal: totalAmount,
      totalAmount,
      paidAmount: parsed.data.paidAmount,
      notes: parsed.data.notes || `${product.name} x ${parsed.data.quantity}`,
    });

    const unpaid = Math.max(0, totalAmount - parsed.data.paidAmount);
    if (unpaid > 0) {
      supplier.outstandingBalance = Number((supplier.outstandingBalance + unpaid).toFixed(2));
      await supplier.save();
    }

    return res.status(201).json({ purchase });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
