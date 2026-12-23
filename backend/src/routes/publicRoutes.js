const express = require('express');
const mongoose = require('mongoose');
const Bill = require('../models/Bill');
const Sale = require('../models/Sale');
const SaleItem = require('../models/SaleItem');
const Partner = require('../models/Partner');

const router = express.Router();

function sanitizePartnerPublic(partner) {
  if (!partner) return null;
  return {
    restaurantName: partner.restaurantName,
    businessType: partner.businessType,
    serviceType: partner.serviceType || '',
    mobile: partner.mobile || '',
    address: partner.address || '',
    gstin: partner.gstin || '',
    settings: {
      currencySymbol: partner.settings?.currencySymbol || '₹',
      receiptFooter: partner.settings?.receiptFooter || 'Thank you for visiting!',
    },
    restaurantDetails: partner.restaurantDetails || {},
    medicalDetails: partner.medicalDetails || {},
  };
}

// Public Invoice Lookup by invoiceNumber or MongoDB _id (no auth required)
router.get('/invoice/:invoiceId', async (req, res, next) => {
  try {
    const rawId = decodeURIComponent(String(req.params.invoiceId || '')).trim();
    if (!rawId) {
      return res.status(400).json({ message: 'Invoice ID is required' });
    }

    const isObjectId = mongoose.Types.ObjectId.isValid(rawId);
    const query = isObjectId
      ? { $or: [{ _id: rawId }, { invoiceNumber: rawId }] }
      : { invoiceNumber: { $regex: `^${rawId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } };

    let isMedical = false;
    let invoice = await Bill.findOne(query).lean();

    if (!invoice) {
      const sale = await Sale.findOne(query).lean();
      if (sale) {
        isMedical = true;
        const saleItems = await SaleItem.find({ saleId: sale._id }).lean();
        invoice = { ...sale, items: saleItems };
      }
    }

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    const partner = await Partner.findById(invoice.partnerId)
      .select(
        'restaurantName businessType serviceType mobile address gstin settings restaurantDetails medicalDetails'
      )
      .lean();

    return res.json({
      isMedical,
      invoice,
      partner: sanitizePartnerPublic(partner),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
