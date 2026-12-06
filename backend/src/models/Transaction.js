const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['income', 'expense', 'transfer'],
      required: true
    },
    category: {
      type: String,
      enum: ['session_fee', 'registration', 'teacher_payout', 'rent', 'utilities', 'other'],
      default: 'session_fee'
    },
    amount: { type: Number, required: true, min: 0.01 },
    safe: { type: mongoose.Schema.Types.ObjectId, ref: 'Safe', required: true },
    targetSafe: { type: mongoose.Schema.Types.ObjectId, ref: 'Safe' },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student' },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher' },
    group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group' },
    description: { type: String, trim: true, default: '' },
    transactionDate: { type: Date, default: Date.now },
    createdBy: { type: String, default: 'Center' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Transaction', transactionSchema);
