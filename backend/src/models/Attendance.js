const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    date: { type: Date, required: true, default: Date.now },
    status: {
      type: String,
      enum: ['present', 'absent', 'late', 'excused'],
      default: 'present'
    },
    scannedBarcode: { type: String, trim: true },
    feePaid: { type: Number, default: 0 },
    notes: { type: String, trim: true, default: '' }
  },
  { timestamps: true }
);

attendanceSchema.index({ student: 1, group: 1, date: -1 });

module.exports = mongoose.model('Attendance', attendanceSchema);
