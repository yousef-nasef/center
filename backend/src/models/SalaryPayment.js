const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const salaryPaymentSchema = new mongoose.Schema({
  employeeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Employee',
    required: [true, 'الموظف مطلوب'],
    index: true
  },
  month: {
    type: Number,
    required: [true, 'الشهر مطلوب'],
    min: [1, 'الشهر يجب أن يكون بين 1 و 12'],
    max: [12, 'الشهر يجب أن يكون بين 1 و 12']
  },
  year: {
    type: Number,
    required: [true, 'السنة مطلوبة'],
    min: [2020, 'السنة غير صالحة'],
    max: [2100, 'السنة غير صالحة']
  },
  payDate: { type: Date, required: [true, 'تاريخ الصرف مطلوب'], default: Date.now },
  baseSalary: { type: Number, required: [true, 'الراتب الأساسي مطلوب'], min: 0 },
  deductions: { type: Number, required: true, default: 0, min: 0 },
  bonus: { type: Number, required: true, default: 0, min: 0 },
  netPaid: { type: Number, required: true, min: 0 },
  cashId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Cash',
    required: [true, 'الخزينة مطلوبة']
  },
  notes: { type: String, trim: true, default: '' }
});

salaryPaymentSchema.plugin(baseSchemaPlugin);
salaryPaymentSchema.index(
  { branchId: 1, employeeId: 1, month: 1, year: 1 },
  { unique: true }
);

module.exports = mongoose.model('SalaryPayment', salaryPaymentSchema);
