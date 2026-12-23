const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    name: { type: String, required: true, trim: true },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

categorySchema.index({ partnerId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Category', categorySchema);
