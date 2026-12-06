const mongoose = require('mongoose');

const safeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['cash', 'vodafone_cash', 'instapay', 'bank'],
      default: 'cash'
    },
    balance: { type: Number, required: true, default: 0 },
    isDefault: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Safe', safeSchema);
