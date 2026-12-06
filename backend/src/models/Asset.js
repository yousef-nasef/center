const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const assetSchema = new mongoose.Schema({
  name: { type: String, required: [true, 'اسم الأصل مطلوب'], trim: true },
  category: { type: String, required: [true, 'تصنيف الأصل مطلوب'], trim: true },
  supplierId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Supplier',
    default: null,
    index: true
  },
  purchaseDate: { type: Date, required: [true, 'تاريخ الشراء مطلوب'], default: Date.now },
  totalCost: { type: Number, required: [true, 'التكلفة الإجمالية مطلوبة'], min: [0, 'التكلفة لا يمكن أن تكون سالبة'] },
  paymentType: {
    type: String,
    enum: ['cash', 'installments'],
    default: 'cash',
    index: true
  },
  downPayment: { type: Number, default: 0, min: 0 },
  count: { type: Number, default: 0, min: 0 },
  firstDate: { type: Date, default: null },
  cashId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Cash',
    default: null
  },
  notes: { type: String, trim: true, default: '' }
});

assetSchema.plugin(baseSchemaPlugin);
assetSchema.index({ branchId: 1, purchaseDate: -1 });

module.exports = mongoose.model('Asset', assetSchema);
