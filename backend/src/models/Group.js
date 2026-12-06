const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    grade: { type: mongoose.Schema.Types.ObjectId, ref: 'Grade', required: true },
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
    scheduleDay: { type: String, required: true, trim: true },
    scheduleTime: { type: String, required: true, trim: true },
    sessionFee: { type: Number, required: true, min: 0, default: 0 },
    maxStudents: { type: Number, min: 1, default: 30 },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Group', groupSchema);
