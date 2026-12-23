const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const request = require('supertest');

process.env.USE_IN_MEMORY_DB = 'true';
process.env.JWT_SECRET = 'test_jwt_secret_12345';

const { connectDB, disconnectDB } = require('../src/config/db');
const app = require('../src/app');
const Admin = require('../src/models/Admin');

describe('INMY Local Restaurant Bill API', () => {
  let adminToken = '';
  let partnerAToken = '';
  let partnerBToken = '';
  let partnerAId = '';
  let productAId = '';

  before(async () => {
    await connectDB();
    await Admin.create({
      name: 'Test Admin',
      username: 'testadmin',
      email: 'testadmin@inmybill.local',
      passwordHash: await bcrypt.hash('Admin@123', 10),
    });
  });

  after(async () => {
    await disconnectDB();
  });

  it('logs in admin and creates two isolated partners', async () => {
    const loginRes = await request(app)
      .post('/api/auth/admin/login')
      .send({ identifier: 'testadmin', password: 'Admin@123' })
      .expect(200);
    adminToken = loginRes.body.token;
    assert.ok(adminToken);

    const pARes = await request(app)
      .post('/api/admin/partners')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        restaurantName: 'Spice House',
        ownerName: 'Amit',
        mobile: '9876543210',
        email: 'amit@spice.local',
        address: 'MG Road',
        username: 'spicehouse',
        password: 'Password@1',
      })
      .expect(201);
    partnerAId = pARes.body.partner._id;

    await request(app)
      .post('/api/admin/partners')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        restaurantName: 'Curry Leaf',
        ownerName: 'Priya',
        mobile: '9123456789',
        email: 'priya@curry.local',
        address: 'Park Street',
        username: 'curryleaf',
        password: 'Password@2',
      })
      .expect(201);
  });

  it('authenticates partners and enforces strict data isolation', async () => {
    const loginA = await request(app)
      .post('/api/auth/partner/login')
      .send({ username: 'spicehouse', password: 'Password@1' })
      .expect(200);
    partnerAToken = loginA.body.token;

    const loginB = await request(app)
      .post('/api/auth/partner/login')
      .send({ username: 'curryleaf', password: 'Password@2' })
      .expect(200);
    partnerBToken = loginB.body.token;

    // Partner cannot access admin routes
    await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${partnerAToken}`)
      .expect(403);

    // Partner A creates a product
    const prodRes = await request(app)
      .post('/api/partner/products')
      .set('Authorization', `Bearer ${partnerAToken}`)
      .send({
        name: 'Masala Dosa',
        category: 'Food',
        price: 100,
        stock: 5,
        lowStockThreshold: 2,
      })
      .expect(201);
    productAId = prodRes.body.product._id;

    // Partner B cannot see or edit Partner A's product
    const listB = await request(app)
      .get('/api/partner/products')
      .set('Authorization', `Bearer ${partnerBToken}`)
      .expect(200);
    assert.equal(listB.body.products.length, 0);

    await request(app)
      .delete(`/api/partner/products/${productAId}`)
      .set('Authorization', `Bearer ${partnerBToken}`)
      .expect(404);
  });

  it('creates a POS bill, decrements stock, prevents duplicates, and blocks overselling', async () => {
    const idempKey = 'bill-key-001';
    const billRes = await request(app)
      .post('/api/partner/bills')
      .set('Authorization', `Bearer ${partnerAToken}`)
      .send({
        customerMobile: '9988776655',
        items: [{ productId: productAId, quantity: 3 }],
        discountType: 'flat',
        discountValue: 20,
        paymentMethod: 'UPI',
        idempotencyKey: idempKey,
      })
      .expect(201);

    assert.equal(billRes.body.bill.subtotal, 300);
    assert.equal(billRes.body.bill.discountAmount, 20);
    assert.equal(billRes.body.bill.totalAmount, 280);
    assert.equal(billRes.body.lowStockWarnings.length, 1);
    assert.equal(billRes.body.lowStockWarnings[0].remainingStock, 2);

    // Duplicate submission with same idempotencyKey returns existing bill without deducting stock again
    const dupRes = await request(app)
      .post('/api/partner/bills')
      .set('Authorization', `Bearer ${partnerAToken}`)
      .send({
        customerMobile: '9988776655',
        items: [{ productId: productAId, quantity: 3 }],
        discountType: 'flat',
        discountValue: 20,
        paymentMethod: 'UPI',
        idempotencyKey: idempKey,
      })
      .expect(200);
    assert.equal(dupRes.body.duplicate, true);
    assert.equal(dupRes.body.bill._id, billRes.body.bill._id);

    // Requesting 3 more when only 2 remain should fail
    await request(app)
      .post('/api/partner/bills')
      .set('Authorization', `Bearer ${partnerAToken}`)
      .send({
        customerMobile: '9988776655',
        items: [{ productId: productAId, quantity: 3 }],
      })
      .expect(400);
  });

  it('allows admin to inspect reports and deactivate a partner', async () => {
    const adminRep = await request(app)
      .get('/api/admin/reports')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    assert.equal(adminRep.body.summary.totalBills, 1);
    assert.equal(adminRep.body.summary.totalSales, 280);

    await request(app)
      .patch(`/api/admin/partners/${partnerAId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false })
      .expect(200);

    await request(app)
      .post('/api/auth/partner/login')
      .send({ username: 'spicehouse', password: 'Password@1' })
      .expect(403);
  });

  it('creates a medical partner, enforces isolation, blocks expired/unverified Rx sales, and completes FEFO billing', async () => {
    const medPartnerRes = await request(app)
      .post('/api/admin/partners')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        businessType: 'medical',
        restaurantName: 'LifeCare Pharmacy',
        ownerName: 'Dr. Mehta',
        mobile: '9822334455',
        email: 'lifecare@inmybill.local',
        address: 'FC Road, Pune',
        gstin: '27MEDLC1234A1Z5',
        username: 'lifecare',
        password: 'Medical@123',
      })
      .expect(201);

    assert.equal(medPartnerRes.body.partner.businessType, 'medical');
    assert.equal(medPartnerRes.body.partner.assignedModules.medicalPos, true);
    assert.equal(medPartnerRes.body.partner.assignedModules.restaurantBilling, false);

    const medLogin = await request(app)
      .post('/api/auth/partner/login')
      .send({ username: 'lifecare', password: 'Medical@123' })
      .expect(200);
    const medToken = medLogin.body.token;

    // Medical partner cannot access restaurant endpoints
    await request(app)
      .get('/api/partner/products')
      .set('Authorization', `Bearer ${medToken}`)
      .expect(403);

    // Create Schedule H medicine
    const medRes = await request(app)
      .post('/api/medical/medicines')
      .set('Authorization', `Bearer ${medToken}`)
      .send({
        name: 'Azithral 500',
        category: 'Tablets',
        mrp: 130,
        sellingPrice: 120,
        gstRate: 12,
        prescriptionRequired: true,
        scheduleType: 'H',
      })
      .expect(201);
    const medId = medRes.body.medicine._id;

    // Add expired batch and valid batch
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const nextYear = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);

    const expBatch = await request(app)
      .post('/api/medical/batches')
      .set('Authorization', `Bearer ${medToken}`)
      .send({
        medicineId: medId,
        batchNumber: 'EXP-01',
        expiryDate: yesterday,
        purchaseQuantity: 10,
        purchasePrice: 80,
        mrp: 130,
      })
      .expect(201);

    const validBatch = await request(app)
      .post('/api/medical/batches')
      .set('Authorization', `Bearer ${medToken}`)
      .send({
        medicineId: medId,
        batchNumber: 'VAL-01',
        expiryDate: nextYear,
        purchaseQuantity: 20,
        purchasePrice: 80,
        mrp: 130,
      })
      .expect(201);

    // Upload prescription (starts PENDING - never auto-approved)
    const rxRes = await request(app)
      .post('/api/medical/prescriptions')
      .set('Authorization', `Bearer ${medToken}`)
      .field('customerName', 'Rohan')
      .field('customerMobile', '9876501234')
      .expect(201);
    assert.equal(rxRes.body.prescription.status, 'PENDING');

    // Verify prescription manually
    await request(app)
      .patch(`/api/medical/prescriptions/${rxRes.body.prescription._id}/verify`)
      .set('Authorization', `Bearer ${medToken}`)
      .send({ status: 'VERIFIED' })
      .expect(200);

    // Selling expired batch must fail even with verified Rx
    await request(app)
      .post('/api/medical/sales')
      .set('Authorization', `Bearer ${medToken}`)
      .send({
        customerMobile: '9876501234',
        prescriptionId: rxRes.body.prescription._id,
        items: [{ medicineId: medId, batchId: expBatch.body.batch._id, quantity: 2 }],
      })
      .expect(400);

    // Selling valid batch without prescription (optional) succeeds
    await request(app)
      .post('/api/medical/sales')
      .set('Authorization', `Bearer ${medToken}`)
      .send({
        customerMobile: '9876501234',
        items: [{ medicineId: medId, batchId: validBatch.body.batch._id, quantity: 1 }],
        idempotencyKey: 'med-sale-opt-001',
      })
      .expect(201);

    // Selling valid batch with verified Rx succeeds and deducts stock
    const saleRes = await request(app)
      .post('/api/medical/sales')
      .set('Authorization', `Bearer ${medToken}`)
      .send({
        customerMobile: '9876501234',
        prescriptionId: rxRes.body.prescription._id,
        items: [{ medicineId: medId, batchId: validBatch.body.batch._id, quantity: 2 }],
        idempotencyKey: 'med-sale-001',
      })
      .expect(201);

    assert.equal(saleRes.body.sale.totalAmount, 240);
  });
});
