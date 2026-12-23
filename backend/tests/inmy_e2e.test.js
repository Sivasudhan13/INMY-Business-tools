process.env.USE_IN_MEMORY_DB = 'true';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const { ensureSeedData } = require('../src/utils/seedData');

describe('INMY End-to-End Platform Flows', () => {
  let adminToken;
  let managerToken;
  let staffToken;
  let staffId;
  let pkgPartnerToken;
  let pkgPartnerId;
  let pctPartnerToken;
  let pctPartnerId;

  before(async () => {
    await connectDB();
    await ensureSeedData();
  });

  after(async () => {
    await disconnectDB();
  });

  it('logs in Admin, INMY Manager (Pavi), and INMY Staff (staffdemo) and records 24h attendance', async () => {
    const aRes = await request(app)
      .post('/api/auth/admin/login')
      .send({ identifier: 'admin', password: 'Admin@123' });
    assert.equal(aRes.status, 200);
    adminToken = aRes.body.token;

    const mRes = await request(app)
      .post('/api/auth/inmy-manager/login')
      .send({ identifier: 'pavi', password: 'inmypavi@908090' });
    assert.equal(mRes.status, 200);
    assert.equal(mRes.body.inmyManager.name, 'Pavi');
    managerToken = mRes.body.token;

    const sRes = await request(app)
      .post('/api/auth/inmy-staff/login')
      .send({ identifier: 'staffdemo', password: 'Staff@123' });
    assert.equal(sRes.status, 200);
    staffToken = sRes.body.token;
    staffId = sRes.body.inmyStaff._id;

    // Verify 24h attendance is PRESENT
    const stList = await request(app)
      .get('/api/inmy-manager/staff')
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(stList.status, 200);
    assert.equal(stList.body.managerAttendance, 'PRESENT');
    const demoRow = stList.body.staff.find((s) => s.username === 'staffdemo');
    assert.equal(demoRow.attendanceStatus, 'PRESENT');
  });

  it('creates Package (unpaid lock) & Percentage partners, tests lock, switch, and staff limit', async () => {
    // 1. Create unpaid Basic Package partner -> should be blocked
    const p1 = await request(app)
      .post('/api/admin/partners')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        businessType: 'restaurant',
        restaurantName: 'Locked Cafe',
        ownerName: 'Ravi',
        mobile: '9888800001',
        email: 'locked@cafe.local',
        address: 'Chennai',
        username: 'lockedcafe',
        password: 'Password@123',
        billingMode: 'package',
        packageKey: 'BASIC',
        packagePaid: false,
      });
    assert.equal(p1.status, 201);
    pkgPartnerId = p1.body.partner._id;

    const l1 = await request(app)
      .post('/api/auth/partner/login')
      .send({ username: 'lockedcafe', password: 'Password@123' });
    assert.equal(l1.status, 200);
    assert.equal(l1.body.partner.subscriptionState.isBlocked, true);
    pkgPartnerToken = l1.body.token;

    // Subscribe to BASIC -> unlocks for 30 days
    const subRes = await request(app)
      .post('/api/subscriptions/subscribe')
      .set('Authorization', `Bearer ${pkgPartnerToken}`)
      .send({ packageKey: 'BASIC' });
    assert.equal(subRes.status, 200);
    assert.equal(subRes.body.subscription.isBlocked, false);
    assert.equal(subRes.body.subscription.staffLimit, 2);

    // Staff limit = 2: creating 1st & 2nd succeeds, 3rd returns 403
    for (let i = 1; i <= 2; i += 1) {
      const st = await request(app)
        .post('/api/staff')
        .set('Authorization', `Bearer ${pkgPartnerToken}`)
        .send({ name: `S${i}`, username: `st${i}`, password: 'Password@123', role: 'Cashier' });
      assert.equal(st.status, 201);
    }
    const st3 = await request(app)
      .post('/api/staff')
      .set('Authorization', `Bearer ${pkgPartnerToken}`)
      .send({ name: 'S3', username: 'st3', password: 'Password@123', role: 'Cashier' });
    assert.equal(st3.status, 403);

    // 2. Create Percentage partner (5%)
    const p2 = await request(app)
      .post('/api/admin/partners')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        businessType: 'grocery',
        restaurantName: 'Percent Mart',
        ownerName: 'Kumar',
        mobile: '9888800002',
        email: 'pct@mart.local',
        address: 'Madurai',
        username: 'percentmart',
        password: 'Password@123',
        billingMode: 'percentage',
        commissionPercentage: 5,
      });
    assert.equal(p2.status, 201);
    pctPartnerId = p2.body.partner._id;

    const l2 = await request(app)
      .post('/api/auth/partner/login')
      .send({ username: 'percentmart', password: 'Password@123' });
    pctPartnerToken = l2.body.token;

    // Admin locks partner -> verify blocked -> mark paid -> unlocked
    await request(app)
      .put(`/api/subscriptions/admin/partner/${pctPartnerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'REQUIRE_PAYMENT' });

    const myLocked = await request(app)
      .get('/api/subscriptions/my')
      .set('Authorization', `Bearer ${pctPartnerToken}`);
    assert.equal(myLocked.body.subscription.isBlocked, true);

    await request(app)
      .put(`/api/subscriptions/admin/partner/${pctPartnerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'MARK_COMMISSION_PAID' });

    const myUnlocked = await request(app)
      .get('/api/subscriptions/my')
      .set('Authorization', `Bearer ${pctPartnerToken}`);
    assert.equal(myUnlocked.body.subscription.isBlocked, false);
  });

  it('tests INMY Staff shop registration (₹1000 + 1-month free), privacy, infra costs, tasks, notifications & sticky notes', async () => {
    // Admin sets infra costs = 200 total per shop
    const infraRes = await request(app)
      .put('/api/inmy-staff/admin/infra-costs')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        databaseCost: 40,
        serverCost: 60,
        adminServerCost: 30,
        backendCost: 40,
        hostingCost: 30,
      });
    assert.equal(infraRes.status, 200);
    assert.equal(infraRes.body.infraCostPerShop, 200);

    // INMY Staff registers a new shop
    const regShop = await request(app)
      .post('/api/inmy-staff/partners')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        businessType: 'restaurant',
        restaurantName: 'Staff Registered Dosa',
        ownerName: 'Suresh',
        mobile: '9888800003',
        email: 'dosa@shop.local',
        address: 'Coimbatore',
        username: 'dosashop',
        password: 'Password@123',
        billingMode: 'package',
        packageKey: 'BASIC',
      });
    assert.equal(regShop.status, 201);
    assert.equal(regShop.body.partner.billingInfo.registrationFee, 1000);
    assert.equal(regShop.body.partner.billingInfo.registrationFeePaid, true);
    assert.equal(regShop.body.partner.totalSales, undefined); // No sales leaked!

    // Staff dashboard profit: 1000 gross - 200 infra = 800 net -> 10% = 80
    const sDash = await request(app)
      .get('/api/inmy-staff/dashboard')
      .set('Authorization', `Bearer ${staffToken}`);
    assert.equal(sDash.status, 200);
    assert.equal(sDash.body.earnings.grossIncome, 1000);
    assert.equal(sDash.body.earnings.netIncome, 800);
    assert.equal(sDash.body.earnings.totalEarned, 80);

    // Manager dashboard profit: 10% manager share = 80
    const mDash = await request(app)
      .get('/api/inmy-manager/dashboard')
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(mDash.status, 200);
    assert.equal(mDash.body.financials.totalManagerEarned, 80);

    // Manager assigns task to staff
    const taskRes = await request(app)
      .post('/api/inmy-manager/tasks')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        title: 'Visit Anna Nagar',
        assignedToStaffId: staffId,
        priority: 'HIGH',
      });
    assert.equal(taskRes.status, 201);

    const sTasks = await request(app)
      .get('/api/inmy-staff/tasks')
      .set('Authorization', `Bearer ${staffToken}`);
    assert.equal(sTasks.body.tasks.length, 1);

    // Manager sends notification to restaurant category
    const notifRes = await request(app)
      .post('/api/inmy-manager/notifications')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        title: 'GST Update',
        message: 'Check new GST settings',
        targetType: 'PARTNER_BY_CATEGORY',
        targetBusinessCategory: 'restaurant',
      });
    assert.equal(notifRes.status, 201);

    const pNotifs = await request(app)
      .get('/api/subscriptions/notifications')
      .set('Authorization', `Bearer ${pkgPartnerToken}`);
    assert.equal(pNotifs.body.notifications.length, 1);

    // Sticky notes isolation: partner creates yellow pinned note; staff cannot see it
    const noteCreate = await request(app)
      .post('/api/notes')
      .set('Authorization', `Bearer ${pkgPartnerToken}`)
      .send({ title: 'Partner Sticky', content: 'Order milk', color: 'lavender', isPinned: true });
    assert.equal(noteCreate.status, 201);
    assert.equal(noteCreate.body.note.color, 'lavender');

    const staffNotes = await request(app)
      .get('/api/notes')
      .set('Authorization', `Bearer ${staffToken}`);
    assert.equal(staffNotes.body.notes.length, 0);

    // Internal Demo Portal Showcase login works for Staff, blocked for Partner
    const demoBlocked = await request(app)
      .post('/api/auth/demo-portal-login')
      .set('Authorization', `Bearer ${pkgPartnerToken}`)
      .send({ businessType: 'jewellery' });
    assert.equal(demoBlocked.status, 403);

    const demoOk = await request(app)
      .post('/api/auth/demo-portal-login')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ businessType: 'jewellery' });
    assert.equal(demoOk.status, 200);
    assert.equal(demoOk.body.partner.subscriptionState.isDemoShowcase, true);
    assert.equal(demoOk.body.partner.subscriptionState.isBlocked, false);

    // Razorpay settings & HMAC-SHA256 signature verification
    await request(app)
      .put('/api/admin/settings/platform')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        razorpayEnabled: true,
        razorpayKeyId: 'rzp_test_123456',
        razorpayKeySecret: 'rzp_secret_abcdef',
      });

    const rzpCfg = await request(app)
      .get('/api/subscriptions/razorpay/config')
      .set('Authorization', `Bearer ${pkgPartnerToken}`);
    assert.equal(rzpCfg.status, 200);
    assert.equal(rzpCfg.body.enabled, true);
    assert.equal(rzpCfg.body.keyId, 'rzp_test_123456');

    const crypto = require('crypto');
    const orderId = 'order_test_999';
    const paymentId = 'pay_test_999';
    const validSig = crypto
      .createHmac('sha256', 'rzp_secret_abcdef')
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const verifyOk = await request(app)
      .post('/api/subscriptions/razorpay/verify')
      .set('Authorization', `Bearer ${pkgPartnerToken}`)
      .send({
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: validSig,
        type: 'package',
        packageKey: 'PRO',
      });
    assert.equal(verifyOk.status, 200);
    assert.equal(verifyOk.body.subscription.planKey, 'PRO');
    assert.equal(verifyOk.body.subscription.isBlocked, false);
  });
});
