const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const sectionSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  stageId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Stage',
    required: true,
    index: true
  },
  isActive: { type: Boolean, default: true }
});

sectionSchema.plugin(baseSchemaPlugin);
sectionSchema.index({ branchId: 1, stageId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Section', sectionSchema);
