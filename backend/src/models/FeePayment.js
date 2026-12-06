const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const feePaymentSchema = new mongoose.Schema({
  receiptNumber: { type: String, trim: true, index: true },
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true,
    index: true
  },
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    required: true,
    index: true
  },
  payMode: {
    type: String,
    enum: ['monthly', 'session'],
    required: true,
    default: 'monthly'
  },
  month: { type: Number, min: 1, max: 12, default: null },
  year: { type: Number, min: 2020, max: 2100, default: null },
  sessionDate: { type: String, trim: true, default: '' },
  baseCost: { type: Number, required: true, min: 0 },
  discount: { type: Number, required: true, default: 0, min: 0 },
  extra: { type: Number, required: true, default: 0, min: 0 },
  net: { type: Number, required: true, min: 0 },
  paid: { type: Number, required: true, min: 0 },
  remaining: { type: Number, required: true, min: 0 },
  status: {
    type: String,
    enum: ['paid', 'partial', 'unpaid'],
    required: true,
    default: 'paid'
  },
  cashId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Cash',
    required: true,
    index: true
  },
  notes: { type: String, trim: true, default: '' }
});

feePaymentSchema.plugin(baseSchemaPlugin);

feePaymentSchema.pre('validate', function computeReceiptAndTotals(next) {
  if (!this.receiptNumber) {
    const rand = Math.floor(1000 + Math.random() * 9000);
    this.receiptNumber = `REC-${Date.now().toString().slice(-6)}-${rand}`;
  }
  const base = Number(this.baseCost) || 0;
  const discount = Number(this.discount) || 0;
  const extra = Number(this.extra) || 0;
  const paid = Number(this.paid) || 0;

  this.net = Math.max(0, Number((base - discount + extra).toFixed(2)));
  this.remaining = Math.max(0, Number((this.net - paid).toFixed(2)));

  if (this.net === 0 || paid >= this.net) {
    this.status = 'paid';
  } else if (paid > 0) {
    this.status = 'partial';
  } else {
    this.status = 'unpaid';
  }
  next();
});

module.exports = mongoose.model('FeePayment', feePaymentSchema);
