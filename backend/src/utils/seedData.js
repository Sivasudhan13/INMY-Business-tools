const bcrypt = require('bcryptjs');
const Admin = require('../models/Admin');
const Partner = require('../models/Partner');
const Category = require('../models/Category');
const Product = require('../models/Product');
const StockTransaction = require('../models/StockTransaction');
const Bill = require('../models/Bill');
const PlatformSettings = require('../models/PlatformSettings');
const Pharmacy = require('../models/Pharmacy');
const Medicine = require('../models/Medicine');
const MedicineBatch = require('../models/MedicineBatch');
const Supplier = require('../models/Supplier');
const Customer = require('../models/Customer');
const InventoryTransaction = require('../models/InventoryTransaction');
const Sale = require('../models/Sale');
const SaleItem = require('../models/SaleItem');
const Payment = require('../models/Payment');
const { NON_MEDICAL_TYPES } = require('../config/businessTypes');

async function ensureSeedData() {
  await PlatformSettings.findOneAndUpdate(
    { key: 'default' },
    {
      $setOnInsert: {
        platformName: 'INMY Multi-Business Billing Platform',
        defaultCurrencySymbol: '₹',
        defaultPaperWidth: '80mm',
        defaultInvoicePrefix: 'INMY',
        defaultWhatsappCountryCode: '91',
      },
    },
    { upsert: true, new: true }
  );

  let admin = await Admin.findOne({ username: 'admin' });
  if (!admin) {
    admin = await Admin.create({
      name: 'Super Admin',
      username: 'admin',
      email: 'admin@inmybill.local',
      passwordHash: await bcrypt.hash('Admin@123', 10),
    });
    console.log('[Seed] Created default admin: admin / Admin@123');
  }

  // 1. Demo Restaurant Partner
  let restPartner = await Partner.findOne({ username: 'spicegarden' });
  if (!restPartner) {
    restPartner = await Partner.create({
      businessType: 'restaurant',
      restaurantName: 'Spice Garden Kitchen',
      ownerName: 'Rahul Sharma',
      mobile: '9876543210',
      email: 'spicegarden@inmybill.local',
      address: '42 MG Road, Bengaluru',
      gstin: '29ABCDE1234F1Z5',
      username: 'spicegarden',
      passwordHash: await bcrypt.hash('Partner@123', 10),
      isActive: true,
      accountStatus: 'active',
      createdBy: admin._id,
      assignedModules: {
        restaurantBilling: true,
        restaurantInventory: true,
        menuManagement: true,
        medicalPos: false,
        medicineInventory: false,
        batchManagement: false,
        expiryManagement: false,
        crm: false,
        supplierManagement: false,
      },
      restaurantDetails: {
        fssaiNumber: '11223344556677',
        foodRegistrationDetails: 'FSSAI State License',
      },
      settings: {
        currencySymbol: '₹',
        paperWidth: '80mm',
        invoicePrefix: 'SGK',
        receiptHeader: 'Freshly Cooked, Served Hot!',
        receiptFooter: 'Thank you for visiting Spice Garden!',
        whatsappCountryCode: '91',
        taxRate: 0,
      },
    });
    console.log('[Seed] Created demo restaurant partner: spicegarden / Partner@123');

    const categories = ['Food', 'Beverages', 'Snacks', 'Meals', 'Desserts', 'Others'];
    await Category.insertMany(
      categories.map((name, idx) => ({
        partnerId: restPartner._id,
        name,
        sortOrder: idx,
        isActive: true,
      }))
    );

    const demoProducts = [
      { name: 'Masala Dosa', category: 'Food', price: 90, stock: 40, lowStockThreshold: 8 },
      { name: 'Paneer Butter Masala', category: 'Meals', price: 220, stock: 25, lowStockThreshold: 5 },
      { name: 'Veg Biryani', category: 'Meals', price: 180, stock: 30, lowStockThreshold: 6 },
      { name: 'Butter Naan', category: 'Food', price: 45, stock: 60, lowStockThreshold: 10 },
      { name: 'Filter Coffee', category: 'Beverages', price: 35, stock: 50, lowStockThreshold: 10 },
      { name: 'Mango Lassi', category: 'Beverages', price: 80, stock: 4, lowStockThreshold: 5 },
      { name: 'Samosa (2 pcs)', category: 'Snacks', price: 40, stock: 35, lowStockThreshold: 8 },
      { name: 'Gulab Jamun', category: 'Desserts', price: 60, stock: 20, lowStockThreshold: 5 },
    ];

    const createdProducts = await Product.insertMany(
      demoProducts.map((p) => ({
        ...p,
        partnerId: restPartner._id,
        isAvailable: true,
        showInMenu: true,
      }))
    );

    await StockTransaction.insertMany(
      createdProducts.map((p) => ({
        partnerId: restPartner._id,
        productId: p._id,
        productName: p.name,
        type: 'INITIAL',
        quantityChange: p.stock,
        previousStock: 0,
        newStock: p.stock,
        note: 'Initial demo stock',
      }))
    );

    await Bill.create({
      partnerId: restPartner._id,
      invoiceNumber: 'SGK-DEMO-0001',
      customerMobile: '9988776655',
      items: [
        {
          productId: createdProducts[0]._id,
          name: createdProducts[0].name,
          category: createdProducts[0].category,
          price: createdProducts[0].price,
          quantity: 2,
          lineTotal: 180,
        },
        {
          productId: createdProducts[4]._id,
          name: createdProducts[4].name,
          category: createdProducts[4].category,
          price: createdProducts[4].price,
          quantity: 2,
          lineTotal: 70,
        },
      ],
      subtotal: 250,
      discountType: 'flat',
      discountValue: 0,
      discountAmount: 0,
      taxRate: 0,
      taxAmount: 0,
      totalAmount: 250,
      paymentMethod: 'UPI',
    });
  }

  // 2. Demo Medical Store Partner
  let medPartner = await Partner.findOne({ username: 'medicare' });
  if (!medPartner) {
    medPartner = await Partner.create({
      businessType: 'medical',
      restaurantName: 'MediCare Plus Pharmacy',
      ownerName: 'Dr. Anita Verma',
      mobile: '9811223344',
      email: 'medicare@inmybill.local',
      address: '18 Residency Road, Bengaluru',
      gstin: '29XYZAB5678G1Z2',
      username: 'medicare',
      passwordHash: await bcrypt.hash('Medical@123', 10),
      isActive: true,
      accountStatus: 'active',
      createdBy: admin._id,
      assignedModules: {
        restaurantBilling: false,
        restaurantInventory: false,
        menuManagement: false,
        medicalPos: true,
        medicineInventory: true,
        batchManagement: true,
        expiryManagement: true,
        crm: true,
        supplierManagement: true,
      },
      medicalDetails: {
        pharmacyLicenseNumber: 'KA-BLR-DL-2026-8891',
        registeredPharmacistName: 'Ramesh Nair',
        pharmacistRegistrationNumber: 'KSPC-44102',
        licenseValidUntil: new Date('2029-12-31'),
        businessRegistrationDetails: 'Retail Drug License Form 20 & 21',
      },
      settings: {
        currencySymbol: '₹',
        paperWidth: '80mm',
        invoicePrefix: 'MED',
        receiptHeader: 'Licensed Retail Pharmacy',
        receiptFooter: 'Get Well Soon! Keep medicines out of reach of children.',
        whatsappCountryCode: '91',
        taxRate: 12,
      },
    });
    console.log('[Seed] Created demo medical partner: medicare / Medical@123');

    await Pharmacy.create({
      partnerId: medPartner._id,
      pharmacyName: medPartner.restaurantName,
      ownerName: medPartner.ownerName,
      mobile: medPartner.mobile,
      email: medPartner.email,
      address: medPartner.address,
      gstin: medPartner.gstin,
      licenseNumber: 'KA-BLR-DL-2026-8891',
      registeredPharmacistName: 'Ramesh Nair',
      pharmacistRegNumber: 'KSPC-44102',
      licenseValidUntil: new Date('2029-12-31'),
    });

    const supplier = await Supplier.create({
      partnerId: medPartner._id,
      name: 'Apollo Medico Distributors',
      contactPerson: 'Suresh',
      mobile: '9900112233',
      email: 'orders@apollomedico.local',
      gstin: '29SUPPL1234A1Z9',
      address: 'Peenya Industrial Area, Bengaluru',
      paymentTerms: 'Net 30',
    });

    const customer = await Customer.create({
      partnerId: medPartner._id,
      customerCode: 'CUST-0001',
      name: 'Kiran Kumar',
      mobile: '9880011223',
      email: 'kiran@example.com',
      address: 'Indiranagar, Bengaluru',
      totalVisits: 1,
      totalSpent: 150,
      lastVisitAt: new Date(),
    });

    const meds = await Medicine.insertMany([
      {
        partnerId: medPartner._id,
        name: 'Dolo 650mg Tablet',
        genericName: 'Paracetamol',
        brandName: 'Dolo',
        category: 'Tablets',
        manufacturer: 'Micro Labs',
        composition: 'Paracetamol IP 650mg',
        strength: '650mg',
        dosageForm: 'Tablet',
        packSize: '15 Tabs',
        barcode: '8901234500011',
        hsnCode: '30049099',
        gstRate: 12,
        purchasePrice: 22,
        mrp: 34,
        sellingPrice: 32,
        reorderLevel: 20,
        prescriptionRequired: false,
        scheduleType: 'NONE',
      },
      {
        partnerId: medPartner._id,
        name: 'Augmentin 625 Duo',
        genericName: 'Amoxicillin + Clavulanic Acid',
        brandName: 'Augmentin',
        category: 'Tablets',
        manufacturer: 'GSK',
        composition: 'Amoxicillin 500mg + Clavulanic Acid 125mg',
        strength: '625mg',
        dosageForm: 'Tablet',
        packSize: '10 Tabs',
        barcode: '8901234500028',
        hsnCode: '30041090',
        gstRate: 12,
        purchasePrice: 145,
        mrp: 201,
        sellingPrice: 195,
        reorderLevel: 10,
        prescriptionRequired: true,
        scheduleType: 'H',
      },
      {
        partnerId: medPartner._id,
        name: 'Benadryl Cough Syrup 100ml',
        genericName: 'Diphenhydramine',
        brandName: 'Benadryl',
        category: 'Syrups',
        manufacturer: 'Johnson & Johnson',
        composition: 'Diphenhydramine + Ammonium Chloride',
        strength: '100ml',
        dosageForm: 'Syrup',
        packSize: '100ml Bottle',
        barcode: '8901234500035',
        hsnCode: '30049099',
        gstRate: 12,
        purchasePrice: 85,
        mrp: 128,
        sellingPrice: 120,
        reorderLevel: 8,
        prescriptionRequired: false,
        scheduleType: 'NONE',
      },
      {
        partnerId: medPartner._id,
        name: 'Limcee 500mg Chewable',
        genericName: 'Vitamin C',
        brandName: 'Limcee',
        category: 'Tablets',
        manufacturer: 'Abbott',
        composition: 'Ascorbic Acid 500mg',
        strength: '500mg',
        dosageForm: 'Tablet',
        packSize: '15 Tabs',
        barcode: '8901234500042',
        hsnCode: '30045090',
        gstRate: 12,
        purchasePrice: 16,
        mrp: 25,
        sellingPrice: 24,
        reorderLevel: 15,
        prescriptionRequired: false,
        scheduleType: 'NONE',
      },
    ]);

    const now = new Date();
    const plus20d = new Date(now);
    plus20d.setDate(plus20d.getDate() + 20);
    const plus180d = new Date(now);
    plus180d.setDate(plus180d.getDate() + 180);
    const minus10d = new Date(now);
    minus10d.setDate(minus10d.getDate() - 10);

    const batches = await MedicineBatch.insertMany([
      {
        partnerId: medPartner._id,
        medicineId: meds[0]._id,
        medicineName: meds[0].name,
        batchNumber: 'DL-26A01',
        manufacturingDate: new Date('2026-01-10'),
        expiryDate: plus180d,
        purchaseQuantity: 100,
        availableQuantity: 95,
        purchasePrice: 22,
        mrp: 34,
        sellingPrice: 32,
        supplierId: supplier._id,
        supplierName: supplier.name,
        purchaseInvoiceNumber: 'SUP-001',
      },
      {
        partnerId: medPartner._id,
        medicineId: meds[1]._id,
        medicineName: meds[1].name,
        batchNumber: 'AG-26B12',
        manufacturingDate: new Date('2026-02-01'),
        expiryDate: plus180d,
        purchaseQuantity: 40,
        availableQuantity: 40,
        purchasePrice: 145,
        mrp: 201,
        sellingPrice: 195,
        supplierId: supplier._id,
        supplierName: supplier.name,
        purchaseInvoiceNumber: 'SUP-001',
      },
      {
        partnerId: medPartner._id,
        medicineId: meds[2]._id,
        medicineName: meds[2].name,
        batchNumber: 'BN-25Z09',
        manufacturingDate: new Date('2025-06-01'),
        expiryDate: plus20d,
        purchaseQuantity: 12,
        availableQuantity: 12,
        purchasePrice: 85,
        mrp: 128,
        sellingPrice: 120,
        supplierId: supplier._id,
        supplierName: supplier.name,
        purchaseInvoiceNumber: 'SUP-002',
      },
      {
        partnerId: medPartner._id,
        medicineId: meds[3]._id,
        medicineName: meds[3].name,
        batchNumber: 'LC-24OLD',
        manufacturingDate: new Date('2024-11-01'),
        expiryDate: minus10d,
        purchaseQuantity: 10,
        availableQuantity: 5,
        purchasePrice: 16,
        mrp: 25,
        sellingPrice: 24,
        supplierId: supplier._id,
        supplierName: supplier.name,
        purchaseInvoiceNumber: 'SUP-000',
      },
      {
        partnerId: medPartner._id,
        medicineId: meds[3]._id,
        medicineName: meds[3].name,
        batchNumber: 'LC-26NEW',
        manufacturingDate: new Date('2026-05-01'),
        expiryDate: plus180d,
        purchaseQuantity: 50,
        availableQuantity: 50,
        purchasePrice: 16,
        mrp: 25,
        sellingPrice: 24,
        supplierId: supplier._id,
        supplierName: supplier.name,
        purchaseInvoiceNumber: 'SUP-003',
      },
    ]);

    await InventoryTransaction.insertMany(
      batches.map((b) => ({
        partnerId: medPartner._id,
        medicineId: b.medicineId,
        batchId: b._id,
        medicineName: b.medicineName,
        batchNumber: b.batchNumber,
        type: 'INITIAL',
        quantityChange: b.availableQuantity,
        previousStock: 0,
        newStock: b.availableQuantity,
        referenceNumber: b.purchaseInvoiceNumber,
        note: 'Initial pharmacy batch stock',
      }))
    );

    const sampleSale = await Sale.create({
      partnerId: medPartner._id,
      invoiceNumber: 'MED-DEMO-0001',
      customerId: customer._id,
      customerName: customer.name,
      customerMobile: customer.mobile,
      subtotal: 160,
      discountType: 'flat',
      discountValue: 10,
      discountAmount: 10,
      gstTotal: 16.07,
      totalAmount: 150,
      paidAmount: 150,
      balanceAmount: 0,
      paymentMethod: 'UPI',
      createdByName: medPartner.ownerName,
    });

    await SaleItem.create({
      partnerId: medPartner._id,
      saleId: sampleSale._id,
      medicineId: meds[0]._id,
      batchId: batches[0]._id,
      medicineName: meds[0].name,
      batchNumber: batches[0].batchNumber,
      expiryDate: batches[0].expiryDate,
      hsnCode: meds[0].hsnCode,
      quantity: 5,
      mrp: 34,
      sellingPrice: 32,
      gstRate: 12,
      gstAmount: 17.14,
      lineTotal: 160,
    });

    await Payment.create({
      partnerId: medPartner._id,
      saleId: sampleSale._id,
      customerId: customer._id,
      amount: 150,
      method: 'UPI',
      note: 'Demo sale payment',
    });
  }

  // 3. Demo Retail Shop Partner
  let retailPartner = await Partner.findOne({ username: 'retailshop' });
  if (!retailPartner) {
    retailPartner = await Partner.create({
      businessType: 'retail',
      restaurantName: 'INMY Super Mart',
      ownerName: 'Vikram Patel',
      mobile: '9845012345',
      email: 'retail@inmybill.local',
      address: '100 Feet Road, Indiranagar, Bengaluru',
      gstin: '29RETAI1234L1Z8',
      username: 'retailshop',
      passwordHash: await bcrypt.hash('Retail@123', 10),
      isActive: true,
      accountStatus: 'active',
      createdBy: admin._id,
      assignedModules: {
        restaurantBilling: true,
        restaurantInventory: true,
        menuManagement: true,
        medicalPos: false,
        medicineInventory: false,
        batchManagement: false,
        expiryManagement: false,
        crm: false,
        supplierManagement: false,
      },
      settings: {
        currencySymbol: '₹',
        paperWidth: '80mm',
        invoicePrefix: 'RTL',
        receiptHeader: 'Quality Products, Best Prices!',
        receiptFooter: 'Thank you for shopping with us!',
        whatsappCountryCode: '91',
        taxRate: 0,
      },
    });
    console.log('[Seed] Created demo retail partner: retailshop / Retail@123');

    const retailCats = ['Groceries', 'Beverages', 'Snacks', 'Household', 'Others'];
    await Category.insertMany(
      retailCats.map((name, idx) => ({
        partnerId: retailPartner._id,
        name,
        sortOrder: idx,
        isActive: true,
      }))
    );

    const retailProds = [
      { name: 'Basmati Rice 5kg', category: 'Groceries', price: 480, stock: 25, lowStockThreshold: 5 },
      { name: 'Sunflower Oil 1L', category: 'Groceries', price: 145, stock: 40, lowStockThreshold: 8 },
      { name: 'Toor Dal 1kg', category: 'Groceries', price: 165, stock: 30, lowStockThreshold: 6 },
      { name: 'Green Tea (25 Bags)', category: 'Beverages', price: 150, stock: 20, lowStockThreshold: 5 },
      { name: 'Classic Potato Chips', category: 'Snacks', price: 30, stock: 60, lowStockThreshold: 10 },
      { name: 'Dishwash Gel 500ml', category: 'Household', price: 110, stock: 18, lowStockThreshold: 4 },
    ];

    const createdRetail = await Product.insertMany(
      retailProds.map((p) => ({
        ...p,
        partnerId: retailPartner._id,
        isAvailable: true,
        showInMenu: true,
      }))
    );

    await StockTransaction.insertMany(
      createdRetail.map((p) => ({
        partnerId: retailPartner._id,
        productId: p._id,
        productName: p.name,
        type: 'INITIAL',
        quantityChange: p.stock,
        previousStock: 0,
        newStock: p.stock,
        note: 'Initial demo retail stock',
      }))
    );
  }

  // 4-7. Demo Grocery, Bakery, Electronics, and Salon Partners
  const extraDemos = [
    {
      businessType: 'grocery',
      username: 'freshmart',
      password: 'Grocery@123',
      restaurantName: 'FreshMart Groceries & Produce',
      ownerName: 'Karthik Rajan',
      mobile: '9840011223',
      email: 'freshmart@inmybill.local',
      address: '24 Anna Nagar, Chennai',
      prefix: 'GRC',
      categories: ['Vegetables', 'Fruits', 'Grains & Pulses', 'Dairy', 'Spices & Oil'],
      products: [
        { name: 'Tomatoes (Fresh)', category: 'Vegetables', price: 40, mrp: 50, unit: 'kg', stock: 80, barcode: '8902001' },
        { name: 'Onions (Red)', category: 'Vegetables', price: 45, mrp: 55, unit: 'kg', stock: 100, barcode: '8902002' },
        { name: 'Bananas (Robusta)', category: 'Fruits', price: 55, mrp: 65, unit: 'kg', stock: 45, barcode: '8902003' },
        { name: 'Ponni Raw Rice', category: 'Grains & Pulses', price: 72, mrp: 85, unit: 'kg', stock: 150, barcode: '8902004' },
        { name: 'Aavin Full Cream Milk', category: 'Dairy', price: 30, mrp: 30, unit: '500ml', stock: 60, barcode: '8902005' },
        { name: 'Cold Pressed Gingelly Oil', category: 'Spices & Oil', price: 320, mrp: 360, unit: 'L', stock: 25, barcode: '8902006' },
      ],
    },
    {
      businessType: 'bakery',
      username: 'sweetcrust',
      password: 'Bakery@123',
      restaurantName: 'SweetCrust Bakery & Cafe',
      ownerName: 'Meera Nair',
      mobile: '9895012345',
      email: 'sweetcrust@inmybill.local',
      address: '12 Brigade Road, Bengaluru',
      prefix: 'BKR',
      categories: ['Cakes', 'Pastries', 'Breads', 'Cookies', 'Beverages'],
      products: [
        { name: 'Black Forest Cake 1kg', category: 'Cakes', price: 750, mrp: 850, unit: 'pcs', stock: 8, barcode: '8903001' },
        { name: 'Chocolate Truffle Pastry', category: 'Pastries', price: 95, mrp: 110, unit: 'pcs', stock: 30, barcode: '8903002' },
        { name: 'Multigrain Loaf', category: 'Breads', price: 65, mrp: 75, unit: 'pack', stock: 25, barcode: '8903003' },
        { name: 'Butter Croissant', category: 'Pastries', price: 70, mrp: 80, unit: 'pcs', stock: 20, barcode: '8903004' },
        { name: 'Cold Coffee Frappe', category: 'Beverages', price: 120, mrp: 120, unit: 'cup', stock: 50, barcode: '8903005' },
      ],
    },
    {
      businessType: 'electronics',
      username: 'techzone',
      password: 'Tech@123',
      restaurantName: 'TechZone Electronics & Mobile',
      ownerName: 'Arjun Verma',
      mobile: '9810098765',
      email: 'techzone@inmybill.local',
      address: 'SP Road, Bengaluru',
      prefix: 'ELC',
      categories: ['Chargers & Cables', 'Audio', 'Accessories', 'Home Appliances'],
      products: [
        { name: 'USB-C Fast Charger 65W', category: 'Chargers & Cables', price: 1499, mrp: 1999, gstRate: 18, warranty: '1 Year', unit: 'pcs', stock: 25, barcode: '8904001' },
        { name: 'Wireless Earbuds Pro', category: 'Audio', price: 2199, mrp: 2999, gstRate: 18, warranty: '1 Year', unit: 'pcs', stock: 15, barcode: '8904002' },
        { name: 'Tempered Glass 9H', category: 'Accessories', price: 199, mrp: 399, gstRate: 18, warranty: 'No Warranty', unit: 'pcs', stock: 100, barcode: '8904003' },
        { name: 'Electric Kettle 1.5L', category: 'Home Appliances', price: 999, mrp: 1495, gstRate: 18, warranty: '2 Years', unit: 'pcs', stock: 12, barcode: '8904004' },
      ],
    },
    {
      businessType: 'salon',
      username: 'glowsalon',
      password: 'Salon@123',
      restaurantName: 'Glow Studio Salon & Spa',
      ownerName: 'Divya Kapoor',
      mobile: '9820054321',
      email: 'glowsalon@inmybill.local',
      address: 'Jayanagar 4th Block, Bengaluru',
      prefix: 'SLN',
      categories: ['Haircut & Styling', 'Facial & Skin', 'Spa & Massage', 'Grooming Products'],
      products: [
        { name: 'Classic Haircut & Wash', category: 'Haircut & Styling', price: 350, mrp: 350, gstRate: 18, unit: 'service', stock: 999, barcode: 'SLN001' },
        { name: 'Beard Trim & Styling', category: 'Haircut & Styling', price: 200, mrp: 200, gstRate: 18, unit: 'service', stock: 999, barcode: 'SLN002' },
        { name: 'Gold Glow Facial', category: 'Facial & Skin', price: 1200, mrp: 1500, gstRate: 18, unit: 'service', stock: 999, barcode: 'SLN003' },
        { name: 'Head & Shoulder Massage', category: 'Spa & Massage', price: 499, mrp: 600, gstRate: 18, unit: 'service', stock: 999, barcode: 'SLN004' },
        { name: 'Argan Hair Serum 100ml', category: 'Grooming Products', price: 550, mrp: 650, gstRate: 18, unit: 'pcs', stock: 20, barcode: '8905001' },
      ],
    },
    {
      businessType: 'services',
      username: 'servicesdemo',
      password: 'Service@123',
      restaurantName: 'QuickFix Multi-Service & Repair Hub',
      serviceType: 'Phone Repair, Laptop & Appliance Services',
      ownerName: 'Prakash Kumar',
      mobile: '9845501234',
      email: 'services@inmybill.local',
      address: '56 100ft Road, Koramangala, Bengaluru',
      prefix: 'SRV',
      categories: ['Phone Repair', 'Laptop Service', 'Spare Parts', 'Diagnostics'],
      products: [
        { name: 'Display / Screen Replacement', category: 'Phone Repair', price: 2499, mrp: 2999, gstRate: 18, warranty: '90 Days', unit: 'service', stock: 999 },
        { name: 'Battery Replacement', category: 'Phone Repair', price: 1199, mrp: 1499, gstRate: 18, warranty: '6 Months', unit: 'service', stock: 999 },
        { name: 'Charging Port / Mic Repair', category: 'Phone Repair', price: 650, mrp: 800, gstRate: 18, warranty: '30 Days', unit: 'service', stock: 999 },
        { name: 'Laptop OS & SSD Upgrade', category: 'Laptop Service', price: 1500, mrp: 1800, gstRate: 18, warranty: '30 Days', unit: 'service', stock: 999 },
        { name: 'Device Inspection / Diagnostics', category: 'Diagnostics', price: 199, mrp: 299, gstRate: 0, warranty: 'N/A', unit: 'service', stock: 999 },
      ],
    },
  ];

  for (const demo of extraDemos) {
    let p = await Partner.findOne({ username: demo.username });
    if (!p) {
      p = await Partner.create({
        businessType: demo.businessType,
        restaurantName: demo.restaurantName,
        serviceType: demo.serviceType || '',
        ownerName: demo.ownerName,
        mobile: demo.mobile,
        email: demo.email,
        address: demo.address,
        username: demo.username,
        passwordHash: await bcrypt.hash(demo.password, 10),
        isActive: true,
        accountStatus: 'active',
        createdBy: admin._id,
        settings: {
          currencySymbol: '₹',
          paperWidth: '80mm',
          invoicePrefix: demo.prefix,
          receiptHeader: 'Thank you for choosing us!',
          receiptFooter: 'Visit Again!',
          whatsappCountryCode: '91',
          taxRate: 0,
        },
      });
      await Category.insertMany(
        demo.categories.map((name, idx) => ({ partnerId: p._id, name, sortOrder: idx, isActive: true }))
      );
      await Product.insertMany(
        demo.products.map((prod) => ({
          ...prod,
          partnerId: p._id,
          lowStockThreshold: 5,
          isAvailable: true,
          showInMenu: true,
        }))
      );
      console.log(`[Seed] Created demo ${demo.businessType} partner: ${demo.username} / ${demo.password}`);
    }
  }

  // Seed default demo partners for all remaining 55 business types (<type>_demo / Demo@123)
  const seededTypes = new Set(['restaurant', 'medical', ...extraDemos.map((d) => d.businessType)]);
  const remainingTypes = NON_MEDICAL_TYPES.filter((t) => !seededTypes.has(t));
  if (remainingTypes.length > 0) {
    const demoPassHash = await bcrypt.hash('Demo@123', 10);
    for (const bType of remainingTypes) {
      const uname = `${bType}_demo`;
      const exists = await Partner.findOne({ username: uname });
      if (!exists) {
        const pretty = bType
          .split('_')
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ');
        const p = await Partner.create({
          businessType: bType,
          restaurantName: `INMY ${pretty} Demo`,
          ownerName: 'Demo Owner',
          mobile: '9876543210',
          email: `${uname}@inmybill.local`,
          address: '100 Main Road, Chennai',
          username: uname,
          passwordHash: demoPassHash,
          isActive: true,
          accountStatus: 'active',
          createdBy: admin._id,
          settings: {
            currencySymbol: '₹',
            paperWidth: '80mm',
            invoicePrefix: bType.slice(0, 3).toUpperCase(),
            receiptHeader: 'Thank you for your business!',
            receiptFooter: 'Visit Again!',
            whatsappCountryCode: '91',
            taxRate: 0,
          },
        });
        await Category.create({ partnerId: p._id, name: 'General', sortOrder: 0, isActive: true });
        await Product.insertMany([
          {
            partnerId: p._id,
            name: `${pretty} Standard Item`,
            category: 'General',
            price: 250,
            mrp: 300,
            gstRate: 0,
            unit: 'pcs',
            stock: 100,
            lowStockThreshold: 5,
            isAvailable: true,
            showInMenu: true,
          },
          {
            partnerId: p._id,
            name: `${pretty} Premium Item`,
            category: 'General',
            price: 599,
            mrp: 699,
            gstRate: 0,
            unit: 'pcs',
            stock: 100,
            lowStockThreshold: 5,
            isAvailable: true,
            showInMenu: true,
          },
        ]);
      }
    }
  }

  // Seed default INMY Manager (Pavi) & Demo INMY Staff
  const InmyManager = require('../models/InmyManager');
  const InmyStaff = require('../models/InmyStaff');

  let pavi = await InmyManager.findOne({ username: 'pavi' });
  if (!pavi) {
    pavi = await InmyManager.create({
      name: 'Pavi',
      roleTitle: 'INMY Manager',
      mobile: '9876500001',
      email: 'pavi@inmy.local',
      username: 'pavi',
      passwordHash: await bcrypt.hash('inmypavi@908090', 10),
      commissionPercentage: 10,
      isActive: true,
    });
    console.log('[Seed] INMY Manager created: pavi / inmypavi@908090');
  }

  const boomika = await InmyStaff.findOne({ username: 'boomika' });
  if (!boomika) {
    await InmyStaff.create({
      name: 'Boomika',
      mobile: '9876500003',
      email: 'boomika@inmy.local',
      username: 'boomika',
      passwordHash: await bcrypt.hash('inmyboomi@908090', 10),
      commissionPercentage: 10,
      managerId: pavi._id,
      isActive: true,
    });
    console.log('[Seed] INMY Staff created: boomika / inmyboomi@908090');
  }

  const demoStaff = await InmyStaff.findOne({ username: 'staffdemo' });
  if (!demoStaff) {
    await InmyStaff.create({
      name: 'Demo Field Staff',
      mobile: '9876500002',
      email: 'staffdemo@inmy.local',
      username: 'staffdemo',
      passwordHash: await bcrypt.hash('Staff@123', 10),
      commissionPercentage: 10,
      managerId: pavi._id,
      isActive: true,
    });
    console.log('[Seed] Demo INMY Staff created: staffdemo / Staff@123');
  }
}

module.exports = { ensureSeedData };
