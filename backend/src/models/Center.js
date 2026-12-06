const mongoose = require('mongoose');

const centerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, default: 'السنتر التعليمي' },
    branchName: { type: String, trim: true, default: 'الفرع الرئيسي' },
    address: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    currency: { type: String, default: 'ج.م' },
    isActive: { type: Boolean, default: true },
    staffName: { type: String, default: 'Center' },
    staffRole: { type: String, default: 'موظف معتمد' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Center', centerSchema);
