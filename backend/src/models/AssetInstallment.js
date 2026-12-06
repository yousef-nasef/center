const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const assetInstallmentSchema = new mongoose.Schema({
  assetId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Asset',
    required: [true, 'الأصل مطلوب'],
    index: true
  },
  supplierId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Supplier',
    default: null,
    index: true
  },
  installmentNumber: { type: Number, required: true, min: 1 },
  dueDate: { type: Date, required: [true, 'تاريخ الاستحقاق مطلوب'], index: true },
  amount: { type: Number, required: [true, 'قيمة القسط مطلوبة'], min: 0 },
  status: {
    type: String,
    enum: ['due', 'paid'],
    default: 'due',
    index: true
  },
  paidDate: { type: Date, default: null },
  cashId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Cash',
    default: null
  },
  notes: { type: String, trim: true, default: '' }
});

assetInstallmentSchema.plugin(baseSchemaPlugin);
assetInstallmentSchema.index({ branchId: 1, status: 1, dueDate: 1 });

module.exports = mongoose.model('AssetInstallment', assetInstallmentSchema);
