const mongoose = require('mongoose');

const privateDirectPayoutSchema = new mongoose.Schema(
  {
    receiptNumber: { type: String, required: true, unique: true, trim: true },
    recipientRole: {
      type: String,
      enum: ['inmy_staff', 'inmy_manager'],
      required: true,
      index: true,
    },
    recipientId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    recipientName: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    paymentMode: { type: String, default: 'UPI', trim: true },
    referenceNo: { type: String, default: '', trim: true },
    note: { type: String, default: '', trim: true },
    paidAt: { type: Date, default: Date.now },
    paidByAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
    paidByAdminName: { type: String, default: 'Admin', trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PrivateDirectPayout', privateDirectPayoutSchema);
