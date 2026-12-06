const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const EGYPT_PHONE_REGEX = /^01[0-9]{9}$/;

const studentSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  barcode: { type: String, trim: true, index: true },
  stageId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Stage',
    required: true,
    index: true
  },
  sectionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Section',
    required: true,
    index: true
  },
  groupIds: {
    type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Group' }],
    validate: {
      validator: (arr) => Array.isArray(arr) && arr.length >= 1,
      message: 'يجب تسجيل الطالب في مجموعة واحدة على الأقل'
    }
  },
  phone1: {
    type: String,
    required: true,
    trim: true,
    validate: {
      validator: (v) => EGYPT_PHONE_REGEX.test(v),
      message: 'رقم الهاتف الأول يجب أن يبدأ بـ 01 ويتكون من 11 رقماً'
    }
  },
  phone2: {
    type: String,
    trim: true,
    default: '',
    validate: {
      validator: (v) => !v || EGYPT_PHONE_REGEX.test(v),
      message: 'رقم الهاتف الثاني يجب أن يبدأ بـ 01 ويتكون من 11 رقماً'
    }
  },
  school: { type: String, trim: true, default: '' },
  address: { type: String, trim: true, default: '' },
  payType: {
    type: String,
    enum: ['full', 'partial', 'exempt'],
    required: true,
    default: 'full'
  },
  paidPart: {
    type: Number,
    default: 0,
    min: 0
  },
  accountStatus: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active',
    index: true
  },
  notes: { type: String, trim: true, default: '' }
});

studentSchema.plugin(baseSchemaPlugin);
studentSchema.index({ branchId: 1, barcode: 1 }, { unique: true });

studentSchema.pre('validate', function autoBarcodeAndPayType(next) {
  if (!this.barcode || !String(this.barcode).trim()) {
    const rand = Math.floor(100000 + Math.random() * 900000);
    this.barcode = `CL${Date.now().toString().slice(-4)}${rand}`;
  } else {
    this.barcode = String(this.barcode).trim();
  }

  if (this.payType === 'partial') {
    if (this.paidPart === undefined || this.paidPart === null || Number(this.paidPart) <= 0) {
      this.invalidate('paidPart', 'قيمة الجزء المدفوع مطلوبة وأكبر من صفر عند اختيار دفع جزئي');
    }
  } else {
    this.paidPart = 0;
  }

  next();
});

module.exports = mongoose.model('Student', studentSchema);
