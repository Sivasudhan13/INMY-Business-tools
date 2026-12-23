const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const Partner = require('../models/Partner');
const Bill = require('../models/Bill');
const Sale = require('../models/Sale');
const SaleItem = require('../models/SaleItem');
const Product = require('../models/Product');
const Medicine = require('../models/Medicine');
const MedicineBatch = require('../models/MedicineBatch');
const Customer = require('../models/Customer');
const Supplier = require('../models/Supplier');
const Purchase = require('../models/Purchase');
const {
  CrmLead,
  HrEmployee,
  FinanceEntry,
  BusinessProject,
  SupportTicket,
  JobCard,
  BranchTransfer,
  SalaryPayout,
} = require('../models/BusinessToolsModels');
const { requirePartnerAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requirePartnerAuth);

// 1. Verify 4 or 6 digit Business Tools PIN
router.post('/verify-pin', async (req, res, next) => {
  try {
    const pin = String(req.body.pin || '').trim();
    if (!/^\d{4}(\d{2})?$/.test(pin)) {
      return res.status(400).json({ message: 'Enter a valid 4-digit or 6-digit PIN' });
    }

    const partner = await Partner.findById(req.partnerId).select('businessToolsPinHash');
    if (!partner) return res.status(404).json({ message: 'Partner not found' });

    let ok = false;
    if (!partner.businessToolsPinHash) {
      ok = pin === '1234';
    } else {
      ok = await bcrypt.compare(pin, partner.businessToolsPinHash);
    }

    if (!ok) {
      return res.status(401).json({ message: 'Incorrect Business Tools PIN' });
    }
    return res.json({ verified: true });
  } catch (err) {
    next(err);
  }
});

// 2. Update Business Tools PIN (Old PIN -> New 4 or 6 digit PIN)
router.put('/pin', async (req, res, next) => {
  try {
    const schema = z.object({
      oldPin: z.string().trim().regex(/^\d{4}(\d{2})?$/, 'Old PIN must be 4 or 6 digits'),
      newPin: z.string().trim().regex(/^\d{4}(\d{2})?$/, 'New PIN must be 4 or 6 digits'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });

    const partner = await Partner.findById(req.partnerId);
    if (!partner) return res.status(404).json({ message: 'Partner not found' });

    const oldMatches = !partner.businessToolsPinHash
      ? parsed.data.oldPin === '1234'
      : await bcrypt.compare(parsed.data.oldPin, partner.businessToolsPinHash);

    if (!oldMatches) {
      return res.status(400).json({ message: 'Old PIN is incorrect' });
    }

    partner.businessToolsPinHash = await bcrypt.hash(parsed.data.newPin, 10);
    await partner.save();
    return res.json({ message: 'Business Tools PIN updated successfully' });
  } catch (err) {
    next(err);
  }
});

// 3. Comprehensive Business Tools & Power-BI Style Overview
router.get('/overview', async (req, res, next) => {
  try {
    const partnerId = req.partnerId;
    const isMedical = req.partner.businessType === 'medical';
    const SalesModel = isMedical ? Sale : Bill;

    const { from, to, category, paymentMethod } = req.query;
    const endDate = to ? new Date(String(to)) : new Date();
    endDate.setHours(23, 59, 59, 999);
    const startDate = from ? new Date(String(from)) : new Date(endDate);
    if (!from) startDate.setDate(startDate.getDate() - 29);
    startDate.setHours(0, 0, 0, 0);

    const salesMatch = { partnerId, createdAt: { $gte: startDate, $lte: endDate } };
    if (paymentMethod && paymentMethod !== 'ALL') {
      salesMatch.paymentMethod = String(paymentMethod);
    }

    const [
      salesDocs,
      saleItemsDocs,
      purchaseAgg,
      customersCount,
      topCustomers,
      suppliersCount,
      leads,
      employees,
      financeEntries,
      projects,
      tickets,
      jobCards,
      branchTransfers,
      salaryPayouts,
      productsList,
      medicinesList,
      batchesList,
    ] = await Promise.all([
      SalesModel.find(salesMatch).sort({ createdAt: 1 }).lean(),
      isMedical
        ? SaleItem.find({ partnerId, createdAt: { $gte: startDate, $lte: endDate } }).lean()
        : Promise.resolve([]),
      Purchase.aggregate([
        { $match: { partnerId, createdAt: { $gte: startDate, $lte: endDate } } },
        { $group: { _id: null, total: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
      ]),
      Customer.countDocuments({ partnerId }),
      Customer.find({ partnerId }).sort({ totalSpent: -1 }).limit(5).lean(),
      Supplier.countDocuments({ partnerId }),
      CrmLead.find({ partnerId }).sort({ createdAt: -1 }).lean(),
      HrEmployee.find({ partnerId }).sort({ createdAt: -1 }).lean(),
      FinanceEntry.find({ partnerId }).sort({ date: -1 }).lean(),
      BusinessProject.find({ partnerId }).sort({ createdAt: -1 }).lean(),
      SupportTicket.find({ partnerId }).sort({ createdAt: -1 }).lean(),
      JobCard.find({ partnerId }).sort({ createdAt: -1 }).lean(),
      BranchTransfer.find({ partnerId }).sort({ createdAt: -1 }).limit(50).lean(),
      SalaryPayout.find({ partnerId }).sort({ paidDate: -1, createdAt: -1 }).limit(100).lean(),
      !isMedical ? Product.find({ partnerId }).lean() : Promise.resolve([]),
      isMedical ? Medicine.find({ partnerId }).lean() : Promise.resolve([]),
      isMedical ? MedicineBatch.find({ partnerId, availableQuantity: { $gt: 0 } }).lean() : Promise.resolve([]),
    ]);

    const medCatMap = new Map(medicinesList.map((m) => [String(m._id), m.category]));
    const saleItemsBySaleId = new Map();
    for (const si of saleItemsDocs) {
      const k = String(si.saleId);
      if (!saleItemsBySaleId.has(k)) saleItemsBySaleId.set(k, []);
      saleItemsBySaleId.get(k).push(si);
    }

    let posRevenue = 0;
    let totalBills = 0;
    const trendMap = new Map();
    const catMap = new Map();
    const payMap = new Map();
    const itemMap = new Map();

    for (const doc of salesDocs) {
      const items = isMedical ? saleItemsBySaleId.get(String(doc._id)) || [] : doc.items || [];
      let docRevenue = 0;
      let matchedAny = !category || category === 'ALL';

      for (const it of items) {
        const itCat = isMedical
          ? medCatMap.get(String(it.medicineId)) || 'Pharmacy'
          : it.category || 'General';
        if (category && category !== 'ALL' && itCat !== category) continue;
        matchedAny = true;
        const lineAmt = Number(it.lineTotal || 0);
        docRevenue += lineAmt;

        catMap.set(itCat, {
          category: itCat,
          revenue: Number(((catMap.get(itCat)?.revenue || 0) + lineAmt).toFixed(2)),
          qty: (catMap.get(itCat)?.qty || 0) + (it.quantity || 1),
        });

        const itemName = isMedical ? it.medicineName : it.name;
        itemMap.set(itemName, {
          name: itemName,
          revenue: Number(((itemMap.get(itemName)?.revenue || 0) + lineAmt).toFixed(2)),
          qty: (itemMap.get(itemName)?.qty || 0) + (it.quantity || 1),
        });
      }

      if (!matchedAny) continue;
      const effectiveRev = category && category !== 'ALL' ? docRevenue : Number(doc.totalAmount || 0);
      posRevenue += effectiveRev;
      totalBills += 1;

      const dayKey = new Date(doc.createdAt).toISOString().slice(0, 10);
      const tPrev = trendMap.get(dayKey) || { date: dayKey, revenue: 0, bills: 0 };
      tPrev.revenue = Number((tPrev.revenue + effectiveRev).toFixed(2));
      tPrev.bills += 1;
      trendMap.set(dayKey, tPrev);

      const pm = doc.paymentMethod || 'CASH';
      const pPrev = payMap.get(pm) || { method: pm, revenue: 0, count: 0 };
      pPrev.revenue = Number((pPrev.revenue + effectiveRev).toFixed(2));
      pPrev.count += 1;
      payMap.set(pm, pPrev);
    }

    posRevenue = Number(posRevenue.toFixed(2));
    const avgOrderValue = totalBills > 0 ? Number((posRevenue / totalBills).toFixed(2)) : 0;
    const purchaseTotal = Number((purchaseAgg[0]?.total || 0).toFixed(2));

    let extraIncome = 0;
    let totalExpenses = 0;
    let totalGst = 0;
    for (const f of financeEntries) {
      if (f.type === 'INCOME') extraIncome += f.amount;
      else totalExpenses += f.amount;
      totalGst += f.gstAmount || 0;
    }

    const totalPayroll = employees.reduce((s, e) => {
      const earnedFromDays =
        (e.attendanceDays || 0) * (e.perDayPay || 0) +
        (e.halfDays || 0) * ((e.perDayPay || 0) / 2);
      const leaveDeduct = (e.leavesTaken || 0) * (e.leaveDeductionPerDay || 0);
      const net = Math.max(
        0,
        (e.salary || 0) + (e.bonus || 0) + earnedFromDays - leaveDeduct - (e.deductions || 0)
      );
      return s + net;
    }, 0);
    const totalIncome = Number((posRevenue + extraIncome).toFixed(2));
    const netProfit = Number((totalIncome - totalExpenses - purchaseTotal).toFixed(2));
    const profitMargin = totalIncome > 0 ? Number(((netProfit / totalIncome) * 100).toFixed(1)) : 0;

    const inventoryItems = isMedical
      ? medicinesList.map((m) => ({
          _id: m._id,
          name: m.name,
          category: m.category,
          barcode: m.barcode || '',
          price: m.sellingPrice,
          stock: batchesList
            .filter((b) => String(b.medicineId) === String(m._id))
            .reduce((s, b) => s + b.availableQuantity, 0),
          lowStockThreshold: m.reorderLevel || 5,
        }))
      : productsList.map((p) => ({
          _id: p._id,
          name: p.name,
          category: p.category,
          barcode: p.barcode || '',
          price: p.price,
          stock: p.stock,
          lowStockThreshold: p.lowStockThreshold || 5,
        }));

    const inventoryCount = inventoryItems.length;
    const stockValuation = isMedical
      ? batchesList.reduce((s, b) => s + b.availableQuantity * b.purchasePrice, 0)
      : productsList.reduce((s, p) => s + p.stock * p.price, 0);
    const lowStockCount = inventoryItems.filter((i) => i.stock <= i.lowStockThreshold).length;
    const avgPerformance =
      employees.length > 0
        ? Math.round(employees.reduce((s, e) => s + (e.performanceScore || 85), 0) / employees.length)
        : 0;
    const wonLeadsValue = leads
      .filter((l) => l.stage === 'WON')
      .reduce((s, l) => s + (l.estimatedValue || 0), 0);

    const availableCategories = Array.from(new Set(inventoryItems.map((i) => i.category).filter(Boolean)));

    return res.json({
      bi: {
        posRevenue,
        totalBills,
        avgOrderValue,
        totalIncome,
        totalExpenses: Number((totalExpenses + purchaseTotal).toFixed(2)),
        netProfit,
        profitMargin,
        totalGst: Number(totalGst.toFixed(2)),
        customersCount,
        topCustomers,
        suppliersCount,
        inventoryCount,
        stockValuation: Number(stockValuation.toFixed(2)),
        lowStockCount,
        employeesCount: employees.length,
        avgPerformance,
        totalPayroll: Number(totalPayroll.toFixed(2)),
        wonLeadsValue: Number(wonLeadsValue.toFixed(2)),
        openTickets: tickets.filter((t) => t.status !== 'RESOLVED').length,
        resolvedTickets: tickets.filter((t) => t.status === 'RESOLVED').length,
        activeProjects: projects.filter((p) => p.status !== 'COMPLETED').length,
        salesTrend: Array.from(trendMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
        categoryBreakdown: Array.from(catMap.values()).sort((a, b) => b.revenue - a.revenue),
        paymentBreakdown: Array.from(payMap.values()),
        topItems: Array.from(itemMap.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 8),
        availableCategories,
        targets: req.partner.biTargets || { monthlyRevenueTarget: 100000, monthlyExpenseBudget: 40000 },
      },
      inventoryItems,
      leads,
      employees,
      financeEntries,
      projects,
      tickets,
      jobCards,
      branchTransfers,
      salaryPayouts,
    });
  } catch (err) {
    next(err);
  }
});

// Save BI Targets
router.put('/targets', async (req, res, next) => {
  try {
    const monthlyRevenueTarget = Math.max(0, Number(req.body.monthlyRevenueTarget || 0));
    const monthlyExpenseBudget = Math.max(0, Number(req.body.monthlyExpenseBudget || 0));
    const partner = await Partner.findByIdAndUpdate(
      req.partnerId,
      { $set: { biTargets: { monthlyRevenueTarget, monthlyExpenseBudget } } },
      { new: true }
    ).select('biTargets');
    return res.json({ targets: partner.biTargets });
  } catch (err) {
    next(err);
  }
});

// 4. CRM Leads
router.post('/leads', async (req, res, next) => {
  try {
    const lead = await CrmLead.create({ ...req.body, partnerId: req.partnerId });
    return res.status(201).json({ lead });
  } catch (err) {
    next(err);
  }
});

router.put('/leads/:id', async (req, res, next) => {
  try {
    const lead = await CrmLead.findOneAndUpdate(
      { _id: req.params.id, partnerId: req.partnerId },
      { $set: req.body },
      { new: true }
    );
    return res.json({ lead });
  } catch (err) {
    next(err);
  }
});

router.delete('/leads/:id', async (req, res, next) => {
  try {
    await CrmLead.findOneAndDelete({ _id: req.params.id, partnerId: req.partnerId });
    return res.json({ message: 'Lead deleted' });
  } catch (err) {
    next(err);
  }
});

// 5. HRMS Employees
router.post('/employees', async (req, res, next) => {
  try {
    const employee = await HrEmployee.create({ ...req.body, partnerId: req.partnerId });
    return res.status(201).json({ employee });
  } catch (err) {
    next(err);
  }
});

router.put('/employees/:id', async (req, res, next) => {
  try {
    const employee = await HrEmployee.findOneAndUpdate(
      { _id: req.params.id, partnerId: req.partnerId },
      { $set: req.body },
      { new: true }
    );
    return res.json({ employee });
  } catch (err) {
    next(err);
  }
});

router.patch('/employees/:id/action', async (req, res, next) => {
  try {
    const { action, date } = req.body;
    const todayKey = date || new Date().toISOString().slice(0, 10);

    const employee = await HrEmployee.findOne({ _id: req.params.id, partnerId: req.partnerId });
    if (!employee) return res.status(404).json({ message: 'Employee not found' });

    const alreadyMarked = (employee.attendanceLog || []).find((a) => a.date === todayKey);
    if (alreadyMarked) {
      return res.status(400).json({
        message: `Attendance already marked as ${alreadyMarked.status} for ${todayKey}. Only 1 entry per day is allowed.`,
      });
    }

    let status = 'PRESENT';
    if (action === 'half_day') {
      status = 'HALF_DAY';
      employee.halfDays = (employee.halfDays || 0) + 1;
    } else if (action === 'leave') {
      status = 'LEAVE';
      employee.leavesTaken = (employee.leavesTaken || 0) + 1;
    } else {
      status = 'PRESENT';
      employee.attendanceDays = (employee.attendanceDays || 0) + 1;
    }

    employee.attendanceLog.push({ date: todayKey, status });
    await employee.save();
    return res.json({ employee });
  } catch (err) {
    next(err);
  }
});

router.delete('/employees/:id', async (req, res, next) => {
  try {
    await HrEmployee.findOneAndDelete({ _id: req.params.id, partnerId: req.partnerId });
    return res.json({ message: 'Employee removed' });
  } catch (err) {
    next(err);
  }
});

// 6. Accounting & Finance Entries
router.post('/finance', async (req, res, next) => {
  try {
    const entry = await FinanceEntry.create({ ...req.body, partnerId: req.partnerId });
    return res.status(201).json({ entry });
  } catch (err) {
    next(err);
  }
});

router.delete('/finance/:id', async (req, res, next) => {
  try {
    await FinanceEntry.findOneAndDelete({ _id: req.params.id, partnerId: req.partnerId });
    return res.json({ message: 'Finance entry deleted' });
  } catch (err) {
    next(err);
  }
});

// 7. Projects & Tasks
router.post('/projects', async (req, res, next) => {
  try {
    const project = await BusinessProject.create({ ...req.body, partnerId: req.partnerId });
    return res.status(201).json({ project });
  } catch (err) {
    next(err);
  }
});

router.put('/projects/:id', async (req, res, next) => {
  try {
    const project = await BusinessProject.findOneAndUpdate(
      { _id: req.params.id, partnerId: req.partnerId },
      { $set: req.body },
      { new: true }
    );
    return res.json({ project });
  } catch (err) {
    next(err);
  }
});

router.delete('/projects/:id', async (req, res, next) => {
  try {
    await BusinessProject.findOneAndDelete({ _id: req.params.id, partnerId: req.partnerId });
    return res.json({ message: 'Project deleted' });
  } catch (err) {
    next(err);
  }
});

// 8. Helpdesk / Support Tickets
router.post('/tickets', async (req, res, next) => {
  try {
    const count = await SupportTicket.countDocuments({ partnerId: req.partnerId });
    const ticket = await SupportTicket.create({
      ...req.body,
      partnerId: req.partnerId,
      ticketNumber: `TKT-${String(count + 101)}`,
    });
    return res.status(201).json({ ticket });
  } catch (err) {
    next(err);
  }
});

router.put('/tickets/:id', async (req, res, next) => {
  try {
    const ticket = await SupportTicket.findOneAndUpdate(
      { _id: req.params.id, partnerId: req.partnerId },
      { $set: req.body },
      { new: true }
    );
    return res.json({ ticket });
  } catch (err) {
    next(err);
  }
});

router.delete('/tickets/:id', async (req, res, next) => {
  try {
    await SupportTicket.findOneAndDelete({ _id: req.params.id, partnerId: req.partnerId });
    return res.json({ message: 'Ticket deleted' });
  } catch (err) {
    next(err);
  }
});

// 9. Job Cards (Repair & Service Tracking)
router.post('/job-cards', async (req, res, next) => {
  try {
    const count = await JobCard.countDocuments({ partnerId: req.partnerId });
    const jobCard = await JobCard.create({
      ...req.body,
      partnerId: req.partnerId,
      jobNumber: `JC-${String(count + 101)}`,
    });
    return res.status(201).json({ jobCard });
  } catch (err) {
    next(err);
  }
});

router.put('/job-cards/:id', async (req, res, next) => {
  try {
    const jobCard = await JobCard.findOneAndUpdate(
      { _id: req.params.id, partnerId: req.partnerId },
      { $set: req.body },
      { new: true }
    );
    return res.json({ jobCard });
  } catch (err) {
    next(err);
  }
});

router.delete('/job-cards/:id', async (req, res, next) => {
  try {
    await JobCard.findOneAndDelete({ _id: req.params.id, partnerId: req.partnerId });
    return res.json({ message: 'Job card deleted' });
  } catch (err) {
    next(err);
  }
});

// 10. Multi-Branch / Godown Stock Transfers
router.post('/transfers', async (req, res, next) => {
  try {
    const transfer = await BranchTransfer.create({ ...req.body, partnerId: req.partnerId });
    return res.status(201).json({ transfer });
  } catch (err) {
    next(err);
  }
});

// 11. Salary Payouts & Paid Receipts
router.post('/salary-payouts', async (req, res, next) => {
  try {
    const {
      employeeId,
      employeeName,
      role,
      mobile,
      monthLabel,
      amountPaid,
      paymentMethod,
      referenceNo,
      paidDate,
      notes,
    } = req.body;

    if (!String(employeeName || '').trim() || !String(monthLabel || '').trim()) {
      return res.status(400).json({ message: 'Employee name and salary month are required' });
    }
    const amt = Number(amountPaid);
    if (!Number.isFinite(amt) || amt < 0) {
      return res.status(400).json({ message: 'Valid amount paid is required' });
    }

    const count = await SalaryPayout.countDocuments({ partnerId: req.partnerId });
    const receiptNumber = `SAL-${String(count + 1001)}`;

    const payout = await SalaryPayout.create({
      partnerId: req.partnerId,
      employeeId: employeeId || null,
      employeeName: String(employeeName).trim(),
      role: String(role || '').trim(),
      mobile: String(mobile || '').trim(),
      monthLabel: String(monthLabel).trim(),
      amountPaid: amt,
      paymentMethod: paymentMethod || 'CASH',
      referenceNo: String(referenceNo || '').trim(),
      receiptNumber,
      paidDate: paidDate ? new Date(paidDate) : new Date(),
      notes: String(notes || '').trim(),
    });

    return res.status(201).json({ payout });
  } catch (err) {
    next(err);
  }
});

router.delete('/salary-payouts/:id', async (req, res, next) => {
  try {
    await SalaryPayout.findOneAndDelete({ _id: req.params.id, partnerId: req.partnerId });
    return res.json({ message: 'Salary payout receipt deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
