const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const employeeAttendanceSchema = new mongoose.Schema({
  employeeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Employee',
    required: [true, 'الموظف مطلوب'],
    index: true
  },
  date: {
    type: String,
    required: [true, 'التاريخ مطلوب'],
    trim: true,
    validate: {
      validator: (v) => DATE_REGEX.test(v),
      message: 'صيغة التاريخ يجب أن تكون YYYY-MM-DD'
    },
    index: true
  },
  checkInTime: { type: String, trim: true, default: '' },
  checkOutTime: { type: String, trim: true, default: '' },
  notes: { type: String, trim: true, default: '' }
});

employeeAttendanceSchema.plugin(baseSchemaPlugin);
employeeAttendanceSchema.index({ branchId: 1, employeeId: 1, date: -1 });

module.exports = mongoose.model('EmployeeAttendance', employeeAttendanceSchema);
