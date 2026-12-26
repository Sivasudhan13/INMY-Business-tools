const mongoose = require('mongoose');

const quickSupportItemSchema = new mongoose.Schema(
  {
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InmyStaff',
      required: true,
      index: true,
    },
    title: { type: String, default: 'Customer Support Links', trim: true },
    links: {
      type: [
        {
          label: { type: String, trim: true, required: true },
          url: { type: String, trim: true, required: true },
        },
      ],
      default: [],
    },
    comment: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('QuickSupportItem', quickSupportItemSchema);
