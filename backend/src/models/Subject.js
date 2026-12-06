const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const subjectSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  isActive: { type: Boolean, default: true }
});

subjectSchema.plugin(baseSchemaPlugin);
subjectSchema.index({ branchId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Subject', subjectSchema);
