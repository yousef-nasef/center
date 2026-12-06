const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const stageSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  isActive: { type: Boolean, default: true }
});

stageSchema.plugin(baseSchemaPlugin);
stageSchema.index({ branchId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Stage', stageSchema);
