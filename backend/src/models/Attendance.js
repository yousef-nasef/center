const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const attendanceSchema = new mongoose.Schema({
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
  sessionDate: {
    type: String,
    required: true,
    trim: true,
    match: [/^\d{4}-\d{2}-\d{2}$/, 'صيغة تاريخ الحصة يجب أن تكون YYYY-MM-DD'],
    index: true
  },
  time: { type: String, trim: true, default: '' },
  status: {
    type: String,
    enum: ['present'],
    default: 'present'
  }
});

attendanceSchema.plugin(baseSchemaPlugin);
attendanceSchema.index(
  { branchId: 1, studentId: 1, groupId: 1, sessionDate: 1 },
  { unique: true }
);

module.exports = mongoose.model('Attendance', attendanceSchema);
