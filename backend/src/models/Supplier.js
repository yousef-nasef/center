const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const EGYPT_PHONE_REGEX = /^01[0-9]{9}$/;

const supplierSchema = new mongoose.Schema({
  name: { type: String, required: [true, 'اسم المورد مطلوب'], trim: true },
  phone: {
    type: String,
    required: [true, 'رقم هاتف المورد مطلوب'],
    trim: true,
    validate: {
      validator: (v) => EGYPT_PHONE_REGEX.test(v),
      message: 'رقم الهاتف يجب أن يبدأ بـ 01 ويتكون من 11 رقماً'
    }
  },
  address: { type: String, trim: true, default: '' },
  type: {
    type: String,
    enum: ['devices', 'software', 'printing', 'maintenance', 'financing', 'other'],
    default: 'other',
    index: true
  },
  notes: { type: String, trim: true, default: '' }
});

supplierSchema.plugin(baseSchemaPlugin);
supplierSchema.index({ branchId: 1, name: 1 });

module.exports = mongoose.model('Supplier', supplierSchema);
