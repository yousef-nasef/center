const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const EGYPT_PHONE_REGEX = /^01[0-9]{9}$/;
const SSN_REGEX = /^[0-9]{14}$/;

const employeeSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  phone: {
    type: String,
    required: true,
    trim: true,
    validate: {
      validator: (v) => EGYPT_PHONE_REGEX.test(v),
      message: 'رقم الهاتف يجب أن يبدأ بـ 01 ويتكون من 11 رقماً'
    }
  },
  ssn: {
    type: String,
    trim: true,
    default: '',
    validate: {
      validator: (v) => !v || SSN_REGEX.test(v),
      message: 'الرقم القومي يجب أن يتكون من 14 رقماً'
    }
  },
  address: { type: String, trim: true, default: '' },
  jobId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Job',
    required: true,
    index: true
  },
  isTeacher: { type: Boolean, default: true, index: true },
  payType: {
    type: String,
    enum: ['percentage', 'fixed'],
    default: 'percentage'
  },
  salary: { type: Number, default: 0, min: 0 },
  teacherPercent: { type: Number, default: 70, min: 0, max: 100 },
  centerPercent: { type: Number, default: 30, min: 0, max: 100 },
  isActive: { type: Boolean, default: true }
});

employeeSchema.plugin(baseSchemaPlugin);
employeeSchema.index({ branchId: 1, name: 1 });

employeeSchema.pre('validate', function syncPercentages(next) {
  if (this.payType === 'fixed') {
    this.teacherPercent = 0;
    this.centerPercent = 100;
  } else {
    const rawTp = Number(this.teacherPercent ?? 70);
    if (!Number.isFinite(rawTp) || rawTp < 0 || rawTp > 100) {
      this.invalidate('teacherPercent', 'نسبة المدرس يجب أن تكون بين 0 و 100');
      return next();
    }
    this.teacherPercent = Number(rawTp.toFixed(2));
    this.centerPercent = Number((100 - this.teacherPercent).toFixed(2));
  }
  next();
});

module.exports = mongoose.model('Employee', employeeSchema);
