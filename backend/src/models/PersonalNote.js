const mongoose = require('mongoose');

const personalNoteSchema = new mongoose.Schema(
  {
    ownerRole: {
      type: String,
      enum: ['admin', 'inmy_manager', 'inmy_staff', 'partner'],
      required: true,
      index: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    noteDate: {
      type: String,
      required: true,
      trim: true,
      index: true, // YYYY-MM-DD
    },
    title: { type: String, required: true, trim: true },
    content: { type: String, default: '', trim: true },
    color: {
      type: String,
      enum: ['yellow', 'mint', 'sky', 'lavender', 'peach', 'rose'],
      default: 'yellow',
    },
    isPinned: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

personalNoteSchema.index({ ownerRole: 1, ownerId: 1, isPinned: -1, noteDate: -1 });

module.exports = mongoose.model('PersonalNote', personalNoteSchema);
