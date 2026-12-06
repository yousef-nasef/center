const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const groupSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  cost: { type: Number, required: true, min: 0 },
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
  subjectId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: true,
    index: true
  },
  teacherId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Employee',
    required: true,
    index: true
  },
  payMode: {
    type: String,
    enum: ['monthly', 'session'],
    default: 'monthly'
  },
  isActive: { type: Boolean, default: true }
});

groupSchema.plugin(baseSchemaPlugin);
groupSchema.index({ branchId: 1, name: 1 });

module.exports = mongoose.model('Group', groupSchema);
