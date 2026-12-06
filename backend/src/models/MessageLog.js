const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const messageLogSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    default: null,
    index: true
  },
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    default: null,
    index: true
  },
  recipientPhone: { type: String, required: [true, 'رقم المستلم مطلوب'], trim: true },
  templateType: {
    type: String,
    enum: ['attendance', 'absence', 'exam', 'fees', 'custom'],
    default: 'custom',
    index: true
  },
  body: { type: String, required: [true, 'نص الرسالة مطلوب'], trim: true },
  status: {
    type: String,
    enum: ['queued', 'sent', 'failed'],
    default: 'queued',
    index: true
  },
  error: { type: String, trim: true, default: '' }
});

messageLogSchema.plugin(baseSchemaPlugin);
messageLogSchema.index({ branchId: 1, createdAt: -1 });

module.exports = mongoose.model('MessageLog', messageLogSchema);
