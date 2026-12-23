const mongoose = require('mongoose');

const pharmacySchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, unique: true },
    pharmacyName: { type: String, required: true, trim: true },
    ownerName: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, default: '', trim: true },
    address: { type: String, required: true, trim: true },
    gstin: { type: String, default: '', trim: true },
    licenseNumber: { type: String, default: '', trim: true },
    registeredPharmacistName: { type: String, default: '', trim: true },
    pharmacistRegNumber: { type: String, default: '', trim: true },
    licenseValidUntil: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Pharmacy', pharmacySchema);
