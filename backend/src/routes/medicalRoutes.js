const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { z } = require('zod');
const { uploadFileToS3 } = require('../utils/s3Storage');
const Partner = require('../models/Partner');
const Pharmacy = require('../models/Pharmacy');
const Medicine = require('../models/Medicine');
const Category = require('../models/Category');
const MedicineBatch = require('../models/MedicineBatch');
const InventoryTransaction = require('../models/InventoryTransaction');
const Supplier = require('../models/Supplier');
const Purchase = require('../models/Purchase');
const PurchaseItem = require('../models/PurchaseItem');
const PurchaseReturn = require('../models/PurchaseReturn');
const Customer = require('../models/Customer');
const Prescription = require('../models/Prescription');
const Sale = require('../models/Sale');
const SaleItem = require('../models/SaleItem');
const SalesReturn = require('../models/SalesReturn');
const Payment = require('../models/Payment');
const Staff = require('../models/Staff');
const {
  requirePartnerAuth,
  requireBusinessType,
  requireStaffPermission,
} = require('../middleware/auth');
const upload = require('../middleware/upload');
const { getReportRanges, startOfDay, endOfDay } = require('../utils/dateRanges');
const { recordAuditLog } = require('../utils/auditLogger');

const router = express.Router();
router.use(requirePartnerAuth, requireBusinessType('medical'));

async function generateUniqueMedInvoice(partnerId, prefix = 'MED') {
  const cleanPrefix = (prefix || 'MED').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'MED';
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  for (let i = 0; i < 8; i++) {
    const candidate = `${cleanPrefix}-${datePart}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const exists = await Sale.exists({ partnerId, invoiceNumber: candidate });
    if (!exists) return candidate;
  }
  return `${cleanPrefix}-${datePart}-${Date.now().toString().slice(-5)}`;
}

// 1. Medical Dashboard Overview
router.get('/dashboard', async (req, res, next) => {
  try {
    const partnerId = req.partnerId;
    const now = new Date();
    const in30Days = new Date(now);
    in30Days.setDate(in30Days.getDate() + 30);
    const { todayStart, todayEnd, weekStart } = getReportRanges(now);

    const [
      todayAgg,
      medicines,
      batches,
      totalCustomers,
      totalSuppliers,
      custOutstandingAgg,
      recentSales,
      dailyTrend,
    ] = await Promise.all([
      Sale.aggregate([
        { $match: { partnerId, createdAt: { $gte: todayStart, $lte: todayEnd } } },
        { $group: { _id: null, sales: { $sum: '$totalAmount' }, bills: { $sum: 1 } } },
      ]),
      Medicine.find({ partnerId }).lean(),
      MedicineBatch.find({ partnerId, availableQuantity: { $gt: 0 } }).lean(),
      Customer.countDocuments({ partnerId }),
      Supplier.countDocuments({ partnerId, isActive: true }),
      Customer.aggregate([
        { $match: { partnerId } },
        { $group: { _id: null, total: { $sum: '$outstandingBalance' } } },
      ]),
      Sale.find({ partnerId }).sort({ createdAt: -1 }).limit(8).lean(),
      Sale.aggregate([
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
    ]);

    let totalStockQty = 0;
    let expiredCount = 0;
    let nearExpiryCount = 0;
    const validStockByMed = new Map();

    for (const b of batches) {
      totalStockQty += b.availableQuantity;
      const exp = new Date(b.expiryDate);
      if (exp <= now) {
        expiredCount++;
      } else {
        if (exp <= in30Days) nearExpiryCount++;
        if (!b.isBlocked) {
          validStockByMed.set(
            String(b.medicineId),
            (validStockByMed.get(String(b.medicineId)) || 0) + b.availableQuantity
          );
        }
      }
    }

    const lowStockMedicines = [];
    for (const m of medicines) {
      const qty = validStockByMed.get(String(m._id)) || 0;
      if (qty <= (m.reorderLevel || 0)) {
        lowStockMedicines.push({ ...m, availableStock: qty });
      }
    }

    return res.json({
      stats: {
        todaySales: Number((todayAgg[0]?.sales || 0).toFixed(2)),
        todayBills: todayAgg[0]?.bills || 0,
        totalMedicines: medicines.length,
        totalStockQuantity: totalStockQty,
        lowStockCount: lowStockMedicines.length,
        nearExpiryCount,
        expiredCount,
        totalCustomers,
        totalSuppliers,
        outstandingPayments: Number((custOutstandingAgg[0]?.total || 0).toFixed(2)),
      },
      lowStockMedicines: lowStockMedicines.slice(0, 10),
      recentSales,
      dailyTrend: dailyTrend.map((d) => ({
        date: d._id,
        sales: Number(d.sales.toFixed(2)),
        bills: d.bills,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// 2. Medicine Categories (Custom per pharmacy)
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

router.post('/categories', requireStaffPermission('inventory'), async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ message: 'Category name is required' });
    const exists = await Category.findOne({
      partnerId: req.partnerId,
      name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    });
    if (exists) return res.status(409).json({ message: 'Category already exists' });
    const category = await Category.create({ partnerId: req.partnerId, name, isActive: true });
    return res.status(201).json({ category });
  } catch (err) {
    next(err);
  }
});

router.delete('/categories/:id', requireStaffPermission('inventory'), async (req, res, next) => {
  try {
    await Category.findOneAndDelete({ _id: req.params.id, partnerId: req.partnerId });
    return res.json({ message: 'Category deleted' });
  } catch (err) {
    next(err);
  }
});

// 2b. Medicine Master Management
router.get('/medicines', async (req, res, next) => {
  try {
    const { search, category, barcode } = req.query;
    const filter = { partnerId: req.partnerId };
    if (category && category !== 'All') filter.category = String(category);
    if (barcode && String(barcode).trim()) filter.barcode = String(barcode).trim();
    if (search && String(search).trim()) {
      const rx = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { name: rx },
        { genericName: rx },
        { brandName: rx },
        { barcode: rx },
        { manufacturer: rx },
      ];
    }

    const now = new Date();
    const [medicines, batches] = await Promise.all([
      Medicine.find(filter).sort({ name: 1 }).lean(),
      MedicineBatch.find({
        partnerId: req.partnerId,
        availableQuantity: { $gt: 0 },
      })
        .sort({ expiryDate: 1 })
        .lean(),
    ]);

    const batchMap = new Map();
    for (const b of batches) {
      const key = String(b.medicineId);
      if (!batchMap.has(key)) batchMap.set(key, []);
      batchMap.get(key).push(b);
    }

    const enriched = medicines.map((m) => {
      const medBatches = batchMap.get(String(m._id)) || [];
      const activeBatches = medBatches.filter(
        (b) => !b.isBlocked && new Date(b.expiryDate) > now
      );
      const availableStock = activeBatches.reduce((s, b) => s + b.availableQuantity, 0);
      return {
        ...m,
        availableStock,
        batches: activeBatches,
      };
    });

    return res.json({ medicines: enriched });
  } catch (err) {
    next(err);
  }
});

const medicineSchema = z.object({
  name: z.string().trim().min(1, 'Medicine name is required'),
  genericName: z.string().trim().optional(),
  brandName: z.string().trim().optional(),
  category: z.string().trim().min(1).default('Tablets'),
  manufacturer: z.string().trim().optional(),
  composition: z.string().trim().optional(),
  strength: z.string().trim().optional(),
  dosageForm: z.string().trim().optional(),
  packSize: z.string().trim().optional(),
  barcode: z.string().trim().optional(),
  hsnCode: z.string().trim().optional(),
  gstRate: z.coerce.number().min(0).max(28).default(12),
  purchasePrice: z.coerce.number().min(0).default(0),
  mrp: z.coerce.number().min(0),
  sellingPrice: z.coerce.number().min(0),
  reorderLevel: z.coerce.number().int().min(0).default(10),
  prescriptionRequired: z.boolean().default(false),
  scheduleType: z.enum(['NONE', 'H', 'H1', 'X']).default('NONE'),
  status: z.enum(['active', 'inactive']).default('active'),
});

router.post('/medicines', requireStaffPermission('inventory'), async (req, res, next) => {
  try {
    const parsed = medicineSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }
    const medicine = await Medicine.create({
      ...parsed.data,
      partnerId: req.partnerId,
    });
    return res.status(201).json({ medicine });
  } catch (err) {
    next(err);
  }
});

router.put('/medicines/:id', requireStaffPermission('inventory'), async (req, res, next) => {
  try {
    const parsed = medicineSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }
    const medicine = await Medicine.findOneAndUpdate(
      { _id: req.params.id, partnerId: req.partnerId },
      { $set: parsed.data },
      { new: true }
    );
    if (!medicine) return res.status(404).json({ message: 'Medicine not found' });
    return res.json({ medicine });
  } catch (err) {
    next(err);
  }
});

router.delete('/medicines/:id', requireStaffPermission('inventory'), async (req, res, next) => {
  try {
    const deleted = await Medicine.findOneAndDelete({
      _id: req.params.id,
      partnerId: req.partnerId,
    });
    if (!deleted) return res.status(404).json({ message: 'Medicine not found' });
    return res.json({ message: 'Medicine deleted' });
  } catch (err) {
    next(err);
  }
});

// 3. Batch Management (FEFO sorted)
router.get('/batches', async (req, res, next) => {
  try {
    const { medicineId, onlyAvailable } = req.query;
    const filter = { partnerId: req.partnerId };
    if (medicineId) filter.medicineId = medicineId;
    if (onlyAvailable === 'true') filter.availableQuantity = { $gt: 0 };

    const batches = await MedicineBatch.find(filter).sort({ expiryDate: 1 }).lean();
    return res.json({ batches });
  } catch (err) {
    next(err);
  }
});

router.post('/batches', requireStaffPermission('inventory'), async (req, res, next) => {
  try {
    const schema = z.object({
      medicineId: z.string().min(1),
      batchNumber: z.string().trim().min(1),
      manufacturingDate: z.string().optional().nullable(),
      expiryDate: z.string().min(1, 'Expiry date is required'),
      purchaseQuantity: z.coerce.number().int().min(1),
      purchasePrice: z.coerce.number().min(0),
      mrp: z.coerce.number().min(0),
      sellingPrice: z.coerce.number().min(0).optional(),
      supplierId: z.string().optional().nullable(),
      purchaseInvoiceNumber: z.string().trim().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const med = await Medicine.findOne({ _id: parsed.data.medicineId, partnerId: req.partnerId });
    if (!med) return res.status(404).json({ message: 'Medicine not found' });

    let supplierName = '';
    if (parsed.data.supplierId) {
      const sup = await Supplier.findOne({ _id: parsed.data.supplierId, partnerId: req.partnerId }).lean();
      if (sup) supplierName = sup.name;
    }

    const batch = await MedicineBatch.create({
      partnerId: req.partnerId,
      medicineId: med._id,
      medicineName: med.name,
      batchNumber: parsed.data.batchNumber,
      manufacturingDate: parsed.data.manufacturingDate ? new Date(parsed.data.manufacturingDate) : null,
      expiryDate: new Date(parsed.data.expiryDate),
      purchaseQuantity: parsed.data.purchaseQuantity,
      availableQuantity: parsed.data.purchaseQuantity,
      purchasePrice: parsed.data.purchasePrice,
      mrp: parsed.data.mrp,
      sellingPrice: parsed.data.sellingPrice ?? med.sellingPrice,
      supplierId: parsed.data.supplierId || null,
      supplierName,
      purchaseInvoiceNumber: parsed.data.purchaseInvoiceNumber || '',
    });

    await InventoryTransaction.create({
      partnerId: req.partnerId,
      medicineId: med._id,
      batchId: batch._id,
      medicineName: med.name,
      batchNumber: batch.batchNumber,
      type: 'PURCHASE',
      quantityChange: batch.purchaseQuantity,
      previousStock: 0,
      newStock: batch.availableQuantity,
      referenceNumber: batch.purchaseInvoiceNumber,
      note: 'Batch added',
      performedBy: req.actorName,
    });

    return res.status(201).json({ batch });
  } catch (err) {
    next(err);
  }
});

router.patch('/batches/:id/block', requireStaffPermission('inventory'), async (req, res, next) => {
  try {
    const batch = await MedicineBatch.findOne({ _id: req.params.id, partnerId: req.partnerId });
    if (!batch) return res.status(404).json({ message: 'Batch not found' });

    batch.isBlocked = typeof req.body.isBlocked === 'boolean' ? req.body.isBlocked : !batch.isBlocked;
    batch.blockReason = req.body.blockReason || (batch.isBlocked ? 'Blocked / Recalled' : '');
    await batch.save();

    await recordAuditLog({
      actorRole: req.actorRole,
      actorId: req.actorId,
      actorName: req.actorName,
      partnerId: req.partnerId,
      businessType: 'medical',
      action: batch.isBlocked ? 'BLOCK_BATCH' : 'UNBLOCK_BATCH',
      entityType: 'MedicineBatch',
      entityId: batch._id,
      details: { batchNumber: batch.batchNumber, reason: batch.blockReason },
    });

    return res.json({ batch });
  } catch (err) {
    next(err);
  }
});

// 4. Expiry Management
router.get('/expiry', async (req, res, next) => {
  try {
    const now = new Date();
    const d30 = new Date(now);
    d30.setDate(d30.getDate() + 30);
    const d60 = new Date(now);
    d60.setDate(d60.getDate() + 60);
    const d90 = new Date(now);
    d90.setDate(d90.getDate() + 90);

    const batches = await MedicineBatch.find({
      partnerId: req.partnerId,
      availableQuantity: { $gt: 0 },
      expiryDate: { $lte: d90 },
    })
      .sort({ expiryDate: 1 })
      .lean();

    const expired = [];
    const within30 = [];
    const within60 = [];
    const within90 = [];
    let expiryLossValue = 0;

    for (const b of batches) {
      const exp = new Date(b.expiryDate);
      if (exp <= now) {
        expired.push(b);
        expiryLossValue += b.availableQuantity * b.purchasePrice;
      } else if (exp <= d30) {
        within30.push(b);
      } else if (exp <= d60) {
        within60.push(b);
      } else {
        within90.push(b);
      }
    }

    return res.json({
      expired,
      within30,
      within60,
      within90,
      expiryLossValue: Number(expiryLossValue.toFixed(2)),
    });
  } catch (err) {
    next(err);
  }
});

// 5. Inventory Adjustment / Damaged / Return / History
router.post('/inventory/adjust', requireStaffPermission('inventory'), async (req, res, next) => {
  try {
    const schema = z.object({
      batchId: z.string().min(1),
      type: z.enum(['ADJUSTMENT', 'DAMAGED', 'TRANSFER', 'EXPIRY_ISOLATION', 'PURCHASE_RETURN']),
      quantityChange: z.coerce.number().int(),
      note: z.string().trim().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }

    const batch = await MedicineBatch.findOne({ _id: parsed.data.batchId, partnerId: req.partnerId });
    if (!batch) return res.status(404).json({ message: 'Batch not found' });

    const prev = batch.availableQuantity;
    const nextQty = prev + parsed.data.quantityChange;
    if (nextQty < 0) {
      return res.status(400).json({ message: 'Resulting stock cannot be negative' });
    }

    batch.availableQuantity = nextQty;
    if (parsed.data.type === 'EXPIRY_ISOLATION') {
      batch.isBlocked = true;
      batch.blockReason = parsed.data.note || 'Isolated due to expiry';
    }
    await batch.save();

    const tx = await InventoryTransaction.create({
      partnerId: req.partnerId,
      medicineId: batch.medicineId,
      batchId: batch._id,
      medicineName: batch.medicineName,
      batchNumber: batch.batchNumber,
      type: parsed.data.type,
      quantityChange: parsed.data.quantityChange,
      previousStock: prev,
      newStock: nextQty,
      note: parsed.data.note || '',
      performedBy: req.actorName,
    });

    return res.json({ batch, transaction: tx });
  } catch (err) {
    next(err);
  }
});

router.get('/inventory/transactions', async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 120, 300);
    const transactions = await InventoryTransaction.find({ partnerId: req.partnerId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    return res.json({ transactions });
  } catch (err) {
    next(err);
  }
});

// 6. Suppliers Management
router.get('/suppliers', async (req, res, next) => {
  try {
    const suppliers = await Supplier.find({ partnerId: req.partnerId }).sort({ name: 1 }).lean();
    return res.json({ suppliers });
  } catch (err) {
    next(err);
  }
});

router.post('/suppliers', requireStaffPermission('purchase'), async (req, res, next) => {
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

router.put('/suppliers/:id', requireStaffPermission('purchase'), async (req, res, next) => {
  try {
    const supplier = await Supplier.findOneAndUpdate(
      { _id: req.params.id, partnerId: req.partnerId },
      { $set: req.body },
      { new: true }
    );
    if (!supplier) return res.status(404).json({ message: 'Supplier not found' });
    return res.json({ supplier });
  } catch (err) {
    next(err);
  }
});

router.delete('/suppliers/:id', requireStaffPermission('purchase'), async (req, res, next) => {
  try {
    const deleted = await Supplier.findOneAndDelete({ _id: req.params.id, partnerId: req.partnerId });
    if (!deleted) return res.status(404).json({ message: 'Supplier not found' });
    return res.json({ message: 'Supplier deleted' });
  } catch (err) {
    next(err);
  }
});

// 7. Purchase Management & Purchase Returns
router.get('/purchases', async (req, res, next) => {
  try {
    const [purchases, returns] = await Promise.all([
      Purchase.find({ partnerId: req.partnerId }).sort({ createdAt: -1 }).limit(100).lean(),
      PurchaseReturn.find({ partnerId: req.partnerId }).sort({ createdAt: -1 }).limit(50).lean(),
    ]);
    return res.json({ purchases, returns });
  } catch (err) {
    next(err);
  }
});

router.post('/purchases', requireStaffPermission('purchase'), async (req, res, next) => {
  try {
    const schema = z.object({
      supplierId: z.string().min(1),
      invoiceNumber: z.string().trim().min(1),
      purchaseDate: z.string().optional(),
      paidAmount: z.coerce.number().min(0).default(0),
      notes: z.string().trim().optional(),
      items: z
        .array(
          z.object({
            medicineId: z.string().min(1),
            batchNumber: z.string().trim().min(1),
            manufacturingDate: z.string().optional().nullable(),
            expiryDate: z.string().min(1),
            quantity: z.coerce.number().int().min(1),
            purchaseRate: z.coerce.number().min(0),
            mrp: z.coerce.number().min(0),
            sellingPrice: z.coerce.number().min(0).optional(),
            gstRate: z.coerce.number().min(0).default(0),
            discountPercent: z.coerce.number().min(0).max(100).default(0),
          })
        )
        .min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });

    const supplier = await Supplier.findOne({
      _id: parsed.data.supplierId,
      partnerId: req.partnerId,
    });
    if (!supplier) return res.status(404).json({ message: 'Supplier not found' });

    let subtotal = 0;
    let discountAmount = 0;
    let gstAmount = 0;
    const preparedItems = [];

    for (const item of parsed.data.items) {
      const med = await Medicine.findOne({ _id: item.medicineId, partnerId: req.partnerId });
      if (!med) return res.status(404).json({ message: 'Medicine not found in purchase item' });

      const base = item.quantity * item.purchaseRate;
      const disc = (base * (item.discountPercent || 0)) / 100;
      const taxable = base - disc;
      const gst = (taxable * (item.gstRate || 0)) / 100;
      const lineTotal = taxable + gst;

      subtotal += base;
      discountAmount += disc;
      gstAmount += gst;

      preparedItems.push({ item, med, lineTotal });
    }

    const totalAmount = Number((subtotal - discountAmount + gstAmount).toFixed(2));
    const purchase = await Purchase.create({
      partnerId: req.partnerId,
      supplierId: supplier._id,
      supplierName: supplier.name,
      invoiceNumber: parsed.data.invoiceNumber,
      purchaseDate: parsed.data.purchaseDate ? new Date(parsed.data.purchaseDate) : new Date(),
      subtotal: Number(subtotal.toFixed(2)),
      discountAmount: Number(discountAmount.toFixed(2)),
      gstAmount: Number(gstAmount.toFixed(2)),
      totalAmount,
      paidAmount: parsed.data.paidAmount,
      notes: parsed.data.notes || '',
    });

    for (const p of preparedItems) {
      const batch = await MedicineBatch.create({
        partnerId: req.partnerId,
        medicineId: p.med._id,
        medicineName: p.med.name,
        batchNumber: p.item.batchNumber,
        manufacturingDate: p.item.manufacturingDate ? new Date(p.item.manufacturingDate) : null,
        expiryDate: new Date(p.item.expiryDate),
        purchaseQuantity: p.item.quantity,
        availableQuantity: p.item.quantity,
        purchasePrice: p.item.purchaseRate,
        mrp: p.item.mrp,
        sellingPrice: p.item.sellingPrice ?? p.med.sellingPrice,
        supplierId: supplier._id,
        supplierName: supplier.name,
        purchaseInvoiceNumber: parsed.data.invoiceNumber,
      });

      await PurchaseItem.create({
        partnerId: req.partnerId,
        purchaseId: purchase._id,
        medicineId: p.med._id,
        batchId: batch._id,
        medicineName: p.med.name,
        batchNumber: batch.batchNumber,
        manufacturingDate: batch.manufacturingDate,
        expiryDate: batch.expiryDate,
        quantity: p.item.quantity,
        purchaseRate: p.item.purchaseRate,
        mrp: p.item.mrp,
        gstRate: p.item.gstRate,
        discountPercent: p.item.discountPercent,
        lineTotal: Number(p.lineTotal.toFixed(2)),
      });

      await InventoryTransaction.create({
        partnerId: req.partnerId,
        medicineId: p.med._id,
        batchId: batch._id,
        medicineName: p.med.name,
        batchNumber: batch.batchNumber,
        type: 'PURCHASE',
        quantityChange: p.item.quantity,
        previousStock: 0,
        newStock: p.item.quantity,
        referenceNumber: purchase.invoiceNumber,
        note: `Purchased from ${supplier.name}`,
        performedBy: req.actorName,
      });
    }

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

// 8. Customers & CRM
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

router.post('/customers', requireStaffPermission('customerManagement'), async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(1),
      mobile: z.string().trim().min(7),
      email: z.string().trim().optional(),
      address: z.string().trim().optional(),
      dob: z.string().optional().nullable(),
      notes: z.string().trim().optional(),
      whatsappConsent: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });

    const count = await Customer.countDocuments({ partnerId: req.partnerId });
    const customerCode = `CUST-${String(count + 1).padStart(4, '0')}`;

    const customer = await Customer.create({
      ...parsed.data,
      dob: parsed.data.dob ? new Date(parsed.data.dob) : null,
      partnerId: req.partnerId,
      customerCode,
    });
    return res.status(201).json({ customer });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'Customer with this mobile number already exists' });
    }
    next(err);
  }
});

router.put('/customers/:id', requireStaffPermission('customerManagement'), async (req, res, next) => {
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

router.get('/customers/:id/history', async (req, res, next) => {
  try {
    const [customer, sales, prescriptions, payments] = await Promise.all([
      Customer.findOne({ _id: req.params.id, partnerId: req.partnerId }).lean(),
      Sale.find({ partnerId: req.partnerId, customerId: req.params.id }).sort({ createdAt: -1 }).lean(),
      Prescription.find({ partnerId: req.partnerId, customerId: req.params.id }).sort({ createdAt: -1 }).lean(),
      Payment.find({ partnerId: req.partnerId, customerId: req.params.id }).sort({ createdAt: -1 }).lean(),
    ]);
    if (!customer) return res.status(404).json({ message: 'Customer not found' });
    return res.json({ customer, sales, prescriptions, payments });
  } catch (err) {
    next(err);
  }
});

router.post('/customers/:id/payment', requireStaffPermission('billing'), async (req, res, next) => {
  try {
    const schema = z.object({
      amount: z.coerce.number().positive(),
      method: z.enum(['CASH', 'UPI', 'CARD', 'OTHER']).default('CASH'),
      note: z.string().trim().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });

    const customer = await Customer.findOne({ _id: req.params.id, partnerId: req.partnerId });
    if (!customer) return res.status(404).json({ message: 'Customer not found' });

    const payment = await Payment.create({
      partnerId: req.partnerId,
      customerId: customer._id,
      amount: parsed.data.amount,
      method: parsed.data.method,
      note: parsed.data.note || 'Outstanding balance payment',
    });

    customer.outstandingBalance = Math.max(
      0,
      Number((customer.outstandingBalance - parsed.data.amount).toFixed(2))
    );
    await customer.save();

    return res.status(201).json({ customer, payment });
  } catch (err) {
    next(err);
  }
});

// 9. Prescription Management (Manual Pharmacist Verification Required)
router.get('/prescriptions', async (req, res, next) => {
  try {
    const prescriptions = await Prescription.find({ partnerId: req.partnerId })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.json({ prescriptions });
  } catch (err) {
    next(err);
  }
});

router.post('/prescriptions', upload.single('file'), async (req, res, next) => {
  try {
    const { customerId, customerName, customerMobile, doctorName, doctorRegNumber, notes } = req.body;
    if (!customerName || !customerMobile) {
      return res.status(400).json({ message: 'Customer name and mobile are required' });
    }

    const prescription = await Prescription.create({
      partnerId: req.partnerId,
      customerId: customerId || null,
      customerName,
      customerMobile,
      doctorName: doctorName || '',
      doctorRegNumber: doctorRegNumber || '',
      fileUrl: req.file ? await uploadFileToS3(req.file, 'prescriptions') : '',
      notes: notes || '',
      status: 'PENDING', // Never auto-approved
      auditHistory: [
        {
          action: 'UPLOADED',
          by: req.actorName,
          note: 'Prescription uploaded, awaiting pharmacist verification',
        },
      ],
    });

    return res.status(201).json({ prescription });
  } catch (err) {
    next(err);
  }
});

router.patch('/prescriptions/:id/verify', async (req, res, next) => {
  try {
    // Only Partner Owner or Registered Pharmacist with prescriptionVerification permission can verify
    if (
      req.staff &&
      req.staff.role !== 'Owner' &&
      !(req.staff.role === 'Pharmacist' && req.staff.permissions?.prescriptionVerification)
    ) {
      return res.status(403).json({
        message: 'Only an authorized Pharmacist or Owner can verify prescriptions.',
      });
    }

    const schema = z.object({
      status: z.enum(['VERIFIED', 'REJECTED']),
      note: z.string().trim().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });

    const prescription = await Prescription.findOne({
      _id: req.params.id,
      partnerId: req.partnerId,
    });
    if (!prescription) return res.status(404).json({ message: 'Prescription not found' });

    prescription.status = parsed.data.status;
    prescription.verifiedBy = req.actorName;
    prescription.verifiedAt = new Date();
    prescription.auditHistory.push({
      action: parsed.data.status,
      by: req.actorName,
      note: parsed.data.note || '',
    });
    await prescription.save();

    await recordAuditLog({
      actorRole: req.actorRole,
      actorId: req.actorId,
      actorName: req.actorName,
      partnerId: req.partnerId,
      businessType: 'medical',
      action: `PRESCRIPTION_${parsed.data.status}`,
      entityType: 'Prescription',
      entityId: prescription._id,
    });

    return res.json({ prescription });
  } catch (err) {
    next(err);
  }
});

// 10. Medical POS Billing (FEFO, Expiry Check, Prescription Compliance, Atomic Stock)
router.post('/sales', requireStaffPermission('billing'), async (req, res, next) => {
  const decremented = [];
  try {
    const { computeSubscriptionState } = require('./subscriptionRoutes');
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
    let platformFee = subState.billingMode === 'package' ? subState.perBillFee : 0;
    const schema = z.object({
      customerId: z.string().optional().nullable(),
      customerName: z.string().trim().optional(),
      customerMobile: z.string().trim().regex(/^[0-9+\-\s]{7,18}$/, 'Valid customer mobile is required'),
      prescriptionId: z.string().optional().nullable(),
      items: z
        .array(
          z.object({
            medicineId: z.string().min(1),
            batchId: z.string().min(1),
            quantity: z.coerce.number().int().min(1),
          })
        )
        .min(1, 'Cart cannot be empty'),
      discountType: z.enum(['flat', 'percent']).default('flat'),
      discountValue: z.coerce.number().min(0).default(0),
      paidAmount: z.coerce.number().min(0).optional(),
      paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'OTHER']).default('CASH'),
      idempotencyKey: z.string().trim().min(4).max(100).optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });

    const partnerId = req.partnerId;
    const {
      customerId,
      customerName,
      customerMobile,
      prescriptionId,
      items,
      discountType,
      discountValue,
      paidAmount,
      paymentMethod,
      idempotencyKey,
    } = parsed.data;

    if (idempotencyKey) {
      const existing = await Sale.findOne({ partnerId, idempotencyKey }).lean();
      if (existing) {
        const existingItems = await SaleItem.find({ saleId: existing._id }).lean();
        return res.status(200).json({ sale: { ...existing, items: existingItems }, duplicate: true });
      }
    }

    const now = new Date();
    let verifiedPrescription = null;
    if (prescriptionId) {
      verifiedPrescription = await Prescription.findOne({
        _id: prescriptionId,
        partnerId,
      });
    }

    const preparedSaleItems = [];
    const invTxDocs = [];
    let subtotal = 0;
    let gstTotal = 0;

    for (const reqItem of items) {
      const med = await Medicine.findOne({ _id: reqItem.medicineId, partnerId }).lean();
      if (!med) {
        throw Object.assign(new Error('Selected medicine not found'), { statusCode: 404 });
      }

      // Prescription check (optional by default; enforced if strictPrescriptionCheck is enabled)
      if (
        req.partner.settings?.strictPrescriptionCheck &&
        (med.prescriptionRequired || ['H', 'H1', 'X'].includes(med.scheduleType))
      ) {
        if (!verifiedPrescription || verifiedPrescription.status !== 'VERIFIED') {
          throw Object.assign(
            new Error(
              `"${med.name}" (Schedule ${med.scheduleType}) requires a Pharmacist-VERIFIED prescription.`
            ),
            { statusCode: 400 }
          );
        }
      }

      // Atomic conditional decrement: prevents expired, blocked, or insufficient stock sales
      const updatedBatch = await MedicineBatch.findOneAndUpdate(
        {
          _id: reqItem.batchId,
          partnerId,
          medicineId: med._id,
          isBlocked: false,
          expiryDate: { $gt: now },
          availableQuantity: { $gte: reqItem.quantity },
        },
        { $inc: { availableQuantity: -reqItem.quantity } },
        { new: true }
      );

      if (!updatedBatch) {
        const bCheck = await MedicineBatch.findOne({ _id: reqItem.batchId, partnerId }).lean();
        if (!bCheck) {
          throw Object.assign(new Error(`Batch not found for "${med.name}"`), { statusCode: 404 });
        }
        if (bCheck.isBlocked) {
          throw Object.assign(
            new Error(`Batch ${bCheck.batchNumber} of "${med.name}" is blocked/recalled.`),
            { statusCode: 400 }
          );
        }
        if (new Date(bCheck.expiryDate) <= now) {
          throw Object.assign(
            new Error(`Batch ${bCheck.batchNumber} of "${med.name}" is EXPIRED and cannot be sold.`),
            { statusCode: 400 }
          );
        }
        throw Object.assign(
          new Error(
            `Insufficient stock in batch ${bCheck.batchNumber} of "${med.name}". Available: ${bCheck.availableQuantity}`
          ),
          { statusCode: 400 }
        );
      }

      decremented.push({ batchId: updatedBatch._id, qty: reqItem.quantity });

      const lineTotal = Number((updatedBatch.sellingPrice * reqItem.quantity).toFixed(2));
      const gstRate = Number(med.gstRate || 0);
      // Inclusive GST calculation
      const gstAmount = gstRate > 0 ? Number(((lineTotal * gstRate) / (100 + gstRate)).toFixed(2)) : 0;
      subtotal += lineTotal;
      gstTotal += gstAmount;

      preparedSaleItems.push({
        partnerId,
        medicineId: med._id,
        batchId: updatedBatch._id,
        medicineName: med.name,
        batchNumber: updatedBatch.batchNumber,
        expiryDate: updatedBatch.expiryDate,
        hsnCode: med.hsnCode || '',
        quantity: reqItem.quantity,
        mrp: updatedBatch.mrp,
        sellingPrice: updatedBatch.sellingPrice,
        gstRate,
        gstAmount,
        lineTotal,
      });

      invTxDocs.push({
        partnerId,
        medicineId: med._id,
        batchId: updatedBatch._id,
        medicineName: med.name,
        batchNumber: updatedBatch.batchNumber,
        type: 'SALE',
        quantityChange: -reqItem.quantity,
        previousStock: updatedBatch.availableQuantity + reqItem.quantity,
        newStock: updatedBatch.availableQuantity,
        performedBy: req.actorName,
      });
    }

    subtotal = Number(subtotal.toFixed(2));
    let discountAmount = 0;
    if (discountType === 'percent') {
      discountAmount = Number(((subtotal * Math.min(Math.max(discountValue, 0), 100)) / 100).toFixed(2));
    } else {
      discountAmount = Number(Math.min(Math.max(discountValue, 0), subtotal).toFixed(2));
    }

    const baseTotal = Math.max(0, subtotal - discountAmount);
    const platformCharge =
      subState.billingMode === 'percentage'
        ? Number(((baseTotal * Number(subState.commissionPercentage || 0)) / 100).toFixed(2))
        : subState.billingMode === 'per_bill'
          ? Number(subState.perBillFee || 1)
          : 0;
    platformFee =
      (subState.billingMode === 'percentage' || subState.billingMode === 'per_bill') &&
      subState.feePayer === 'customer'
        ? platformCharge
        : 0;
    const totalAmount = Number((baseTotal + platformFee).toFixed(2));
    const finalPaid = paidAmount !== undefined ? Math.min(paidAmount, totalAmount) : totalAmount;
    const balanceAmount = Number(Math.max(0, totalAmount - finalPaid).toFixed(2));

    // Upsert or find Customer by mobile
    let customer = null;
    if (customerId) {
      customer = await Customer.findOne({ _id: customerId, partnerId });
    } else {
      customer = await Customer.findOne({ partnerId, mobile: customerMobile });
      if (!customer) {
        const count = await Customer.countDocuments({ partnerId });
        customer = await Customer.create({
          partnerId,
          customerCode: `CUST-${String(count + 1).padStart(4, '0')}`,
          name: customerName || 'Walk-in Customer',
          mobile: customerMobile,
        });
      }
    }

    const invoiceNumber = await generateUniqueMedInvoice(
      partnerId,
      req.partner.settings?.invoicePrefix || 'MED'
    );

    const sale = await Sale.create({
      partnerId,
      invoiceNumber,
      idempotencyKey,
      customerId: customer?._id || null,
      customerName: customer?.name || customerName || 'Walk-in Customer',
      customerMobile,
      prescriptionId: verifiedPrescription?._id || null,
      subtotal,
      discountType,
      discountValue,
      discountAmount,
      gstTotal: Number(gstTotal.toFixed(2)),
      platformFee,
      totalAmount,
      paidAmount: finalPaid,
      balanceAmount,
      paymentMethod,
      createdByName: req.actorName,
    });

    const PartnerModel = require('../models/Partner');
    const currentMonth = new Date().toISOString().slice(0, 7);
    if (subState.billingMode === 'percentage') {
      await PartnerModel.findByIdAndUpdate(partnerId, {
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
      await PartnerModel.findByIdAndUpdate(partnerId, {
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
      await PartnerModel.findByIdAndUpdate(partnerId, {
        $inc: {
          'subscription.platformFeeCollected': platformFee,
          'subscription.monthlyBillsUsed': 1,
          'subscription.billedCount': 1,
        },
      });
    }

    const createdSaleItems = await SaleItem.insertMany(
      preparedSaleItems.map((si) => ({ ...si, saleId: sale._id }))
    );

    await InventoryTransaction.insertMany(
      invTxDocs.map((tx) => ({
        ...tx,
        referenceNumber: invoiceNumber,
        note: `Dispensed on ${invoiceNumber}`,
      }))
    );

    if (finalPaid > 0) {
      await Payment.create({
        partnerId,
        saleId: sale._id,
        customerId: customer?._id || null,
        amount: finalPaid,
        method: paymentMethod,
        note: `Payment for ${invoiceNumber}`,
      });
    }

    if (customer) {
      customer.totalVisits += 1;
      customer.totalSpent = Number((customer.totalSpent + totalAmount).toFixed(2));
      customer.outstandingBalance = Number((customer.outstandingBalance + balanceAmount).toFixed(2));
      customer.lastVisitAt = new Date();
      await customer.save();
    }

    if (verifiedPrescription) {
      verifiedPrescription.linkedSaleIds.push(sale._id);
      verifiedPrescription.auditHistory.push({
        action: 'LINKED_TO_SALE',
        by: req.actorName,
        note: `Linked to invoice ${invoiceNumber}`,
      });
      await verifiedPrescription.save();
    }

    await recordAuditLog({
      actorRole: req.actorRole,
      actorId: req.actorId,
      actorName: req.actorName,
      partnerId,
      businessType: 'medical',
      action: 'CREATE_MEDICAL_SALE',
      entityType: 'Sale',
      entityId: sale._id,
      details: { invoiceNumber, totalAmount },
    });

    return res.status(201).json({
      sale: { ...sale.toObject(), items: createdSaleItems },
      duplicate: false,
    });
  } catch (err) {
    for (const d of decremented) {
      try {
        await MedicineBatch.updateOne(
          { _id: d.batchId, partnerId: req.partnerId },
          { $inc: { availableQuantity: d.qty } }
        );
      } catch (_e) {
        // ignore rollback error
      }
    }
    if (err.statusCode) return res.status(err.statusCode).json({ message: err.message });
    next(err);
  }
});

// 11. Sales History & Sales Returns
router.get('/sales', async (req, res, next) => {
  try {
    const { search, from, to } = req.query;
    const filter = { partnerId: req.partnerId };
    if (search && String(search).trim()) {
      const rx = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ invoiceNumber: rx }, { customerMobile: rx }, { customerName: rx }];
    }
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = startOfDay(new Date(String(from)));
      if (to) filter.createdAt.$lte = endOfDay(new Date(String(to)));
    }

    const sales = await Sale.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    const saleIds = sales.map((s) => s._id);
    const items = await SaleItem.find({ saleId: { $in: saleIds } }).lean();
    const itemsMap = new Map();
    for (const it of items) {
      const k = String(it.saleId);
      if (!itemsMap.has(k)) itemsMap.set(k, []);
      itemsMap.get(k).push(it);
    }

    return res.json({
      sales: sales.map((s) => ({ ...s, items: itemsMap.get(String(s._id)) || [] })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/sales/:id/return', requireStaffPermission('billing'), async (req, res, next) => {
  try {
    const sale = await Sale.findOne({ _id: req.params.id, partnerId: req.partnerId });
    if (!sale) return res.status(404).json({ message: 'Invoice not found' });
    if (sale.status === 'RETURNED') {
      return res.status(400).json({ message: 'Invoice already returned' });
    }

    const saleItems = await SaleItem.find({ saleId: sale._id }).lean();
    for (const si of saleItems) {
      const batch = await MedicineBatch.findOneAndUpdate(
        { _id: si.batchId, partnerId: req.partnerId },
        { $inc: { availableQuantity: si.quantity } },
        { new: true }
      );
      if (batch) {
        await InventoryTransaction.create({
          partnerId: req.partnerId,
          medicineId: si.medicineId,
          batchId: si.batchId,
          medicineName: si.medicineName,
          batchNumber: si.batchNumber,
          type: 'SALES_RETURN',
          quantityChange: si.quantity,
          previousStock: batch.availableQuantity - si.quantity,
          newStock: batch.availableQuantity,
          referenceNumber: sale.invoiceNumber,
          note: req.body.reason || 'Full sales return',
          performedBy: req.actorName,
        });
      }
    }

    const creditNoteNumber = `CN-${sale.invoiceNumber}`;
    const sr = await SalesReturn.create({
      partnerId: req.partnerId,
      saleId: sale._id,
      invoiceNumber: sale.invoiceNumber,
      creditNoteNumber,
      items: saleItems.map((si) => ({
        medicineId: si.medicineId,
        batchId: si.batchId,
        medicineName: si.medicineName,
        batchNumber: si.batchNumber,
        quantity: si.quantity,
        sellingPrice: si.sellingPrice,
        lineTotal: si.lineTotal,
      })),
      totalRefund: sale.totalAmount,
      reason: req.body.reason || 'Customer return',
    });

    sale.status = 'RETURNED';
    await sale.save();

    return res.status(201).json({ salesReturn: sr, sale });
  } catch (err) {
    next(err);
  }
});

router.patch('/sales/:id/share', async (req, res, next) => {
  try {
    const sale = await Sale.findOneAndUpdate(
      { _id: req.params.id, partnerId: req.partnerId },
      { $inc: { whatsappSharedCount: 1 } },
      { new: true }
    ).lean();
    if (!sale) return res.status(404).json({ message: 'Invoice not found' });
    return res.json({ sale });
  } catch (err) {
    next(err);
  }
});

router.patch('/sales/:id/print', async (req, res, next) => {
  try {
    const sale = await Sale.findOneAndUpdate(
      { _id: req.params.id, partnerId: req.partnerId },
      { $inc: { printedCount: 1 } },
      { new: true }
    ).lean();
    if (!sale) return res.status(404).json({ message: 'Invoice not found' });
    return res.json({ sale });
  } catch (err) {
    next(err);
  }
});

// 12. Medical Reports & Analytics
router.get('/reports', requireStaffPermission('reports'), async (req, res, next) => {
  try {
    const partnerId = req.partnerId;
    const { todayStart, todayEnd, yesterdayStart, yesterdayEnd, weekStart, monthStart } =
      getReportRanges();

    const aggSales = async (start, end) => {
      const match = { partnerId, status: { $ne: 'RETURNED' }, createdAt: { $gte: start } };
      if (end) match.createdAt.$lte = end;
      const r = await Sale.aggregate([
        { $match: match },
        {
          $group: {
            _id: null,
            sales: { $sum: '$totalAmount' },
            gst: { $sum: '$gstTotal' },
            bills: { $sum: 1 },
          },
        },
      ]);
      return {
        sales: Number((r[0]?.sales || 0).toFixed(2)),
        gst: Number((r[0]?.gst || 0).toFixed(2)),
        bills: r[0]?.bills || 0,
      };
    };

    const [today, yesterday, weekly, monthly, medWise, custWise, supPurchases, batches] =
      await Promise.all([
        aggSales(todayStart, todayEnd),
        aggSales(yesterdayStart, yesterdayEnd),
        aggSales(weekStart, todayEnd),
        aggSales(monthStart, todayEnd),
        SaleItem.aggregate([
          { $match: { partnerId } },
          {
            $group: {
              _id: '$medicineId',
              medicineName: { $first: '$medicineName' },
              quantitySold: { $sum: '$quantity' },
              revenue: { $sum: '$lineTotal' },
              gstCollected: { $sum: '$gstAmount' },
            },
          },
          { $sort: { quantitySold: -1 } },
          { $limit: 15 },
        ]),
        Sale.aggregate([
          { $match: { partnerId, status: { $ne: 'RETURNED' } } },
          {
            $group: {
              _id: '$customerMobile',
              customerName: { $first: '$customerName' },
              bills: { $sum: 1 },
              totalSpent: { $sum: '$totalAmount' },
            },
          },
          { $sort: { totalSpent: -1 } },
          { $limit: 15 },
        ]),
        Purchase.aggregate([
          { $match: { partnerId } },
          {
            $group: {
              _id: '$supplierId',
              supplierName: { $first: '$supplierName' },
              invoices: { $sum: 1 },
              totalPurchased: { $sum: '$totalAmount' },
            },
          },
          { $sort: { totalPurchased: -1 } },
        ]),
        MedicineBatch.find({ partnerId, availableQuantity: { $gt: 0 } }).lean(),
      ]);

    const stockValuation = batches.reduce(
      (sum, b) => sum + b.availableQuantity * b.purchasePrice,
      0
    );

    return res.json({
      summary: {
        todaySales: today.sales,
        todayBills: today.bills,
        todayGst: today.gst,
        yesterdaySales: yesterday.sales,
        weeklySales: weekly.sales,
        weeklyBills: weekly.bills,
        monthlySales: monthly.sales,
        monthlyBills: monthly.bills,
        monthlyGst: monthly.gst,
        stockValuation: Number(stockValuation.toFixed(2)),
      },
      medicineWiseSales: medWise,
      customerWiseSales: custWise,
      supplierPurchases: supPurchases,
    });
  } catch (err) {
    next(err);
  }
});

// 13. Staff Management
router.get('/staff', async (req, res, next) => {
  try {
    const staff = await Staff.find({ partnerId: req.partnerId })
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ staff });
  } catch (err) {
    next(err);
  }
});

router.post('/staff', async (req, res, next) => {
  try {
    if (req.staff && req.staff.role !== 'Owner') {
      return res.status(403).json({ message: 'Only Pharmacy Owner can manage staff' });
    }
    const schema = z.object({
      name: z.string().trim().min(1),
      username: z.string().trim().min(3),
      password: z.string().min(6),
      role: z.enum(['Owner', 'Pharmacist', 'Cashier', 'Inventory Manager']),
      pharmacistRegNo: z.string().trim().optional(),
      mobile: z.string().trim().optional(),
      permissions: z.object({
        billing: z.boolean().default(true),
        inventory: z.boolean().default(false),
        prescriptionVerification: z.boolean().default(false),
        purchase: z.boolean().default(false),
        reports: z.boolean().default(false),
        customerManagement: z.boolean().default(true),
      }),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const staff = await Staff.create({
      ...parsed.data,
      username: parsed.data.username.toLowerCase(),
      passwordHash,
      partnerId: req.partnerId,
    });
    const safe = staff.toObject();
    delete safe.passwordHash;
    return res.status(201).json({ staff: safe });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: 'Staff username already exists' });
    next(err);
  }
});

router.delete('/staff/:id', async (req, res, next) => {
  try {
    if (req.staff && req.staff.role !== 'Owner') {
      return res.status(403).json({ message: 'Only Pharmacy Owner can remove staff' });
    }
    await Staff.findOneAndDelete({ _id: req.params.id, partnerId: req.partnerId });
    return res.json({ message: 'Staff removed' });
  } catch (err) {
    next(err);
  }
});

// 14. Pharmacy Settings
router.get('/settings', async (req, res, next) => {
  try {
    const pharmacy = await Pharmacy.findOne({ partnerId: req.partnerId }).lean();
    return res.json({ partner: req.partner, pharmacy });
  } catch (err) {
    next(err);
  }
});

router.put('/settings', async (req, res, next) => {
  try {
    const partner = await Partner.findById(req.partnerId);
    if (!partner) return res.status(404).json({ message: 'Partner not found' });

    const { restaurantName, ownerName, mobile, address, gstin, medicalDetails, settings } = req.body;
    if (restaurantName) partner.restaurantName = restaurantName;
    if (ownerName) partner.ownerName = ownerName;
    if (mobile) partner.mobile = mobile;
    if (address) partner.address = address;
    if (gstin !== undefined) partner.gstin = gstin;
    if (medicalDetails) {
      partner.medicalDetails = { ...partner.medicalDetails, ...medicalDetails };
    }
    if (settings) {
      partner.settings = { ...partner.settings.toObject(), ...settings };
    }
    await partner.save();

    await Pharmacy.findOneAndUpdate(
      { partnerId: partner._id },
      {
        $set: {
          pharmacyName: partner.restaurantName,
          ownerName: partner.ownerName,
          mobile: partner.mobile,
          address: partner.address,
          gstin: partner.gstin,
          licenseNumber: partner.medicalDetails?.pharmacyLicenseNumber || '',
          registeredPharmacistName: partner.medicalDetails?.registeredPharmacistName || '',
          pharmacistRegNumber: partner.medicalDetails?.pharmacistRegistrationNumber || '',
        },
      },
      { upsert: true }
    );

    const safe = partner.toObject();
    delete safe.passwordHash;
    return res.json({ partner: safe });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
