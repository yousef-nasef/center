const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const gradeSchema = new mongoose.Schema({
  examId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Exam',
    required: [true, 'الامتحان مطلوب'],
    index: true
  },
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: [true, 'الطالب مطلوب'],
    index: true
  },
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    default: null,
    index: true
  },
  mark: {
    type: Number,
    required: [true, 'الدرجة مطلوبة'],
    min: [0, 'الدرجة لا يمكن أن تكون سالبة']
  },
  passed: {
    type: Boolean,
    default: false
  },
  notes: { type: String, trim: true, default: '' }
});

gradeSchema.plugin(baseSchemaPlugin);
gradeSchema.index({ branchId: 1, examId: 1, studentId: 1 }, { unique: true });

module.exports = mongoose.model('Grade', gradeSchema);
