const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const roleSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, trim: true, default: '' },
  permissions: {
    type: [String],
    default: []
  },
  isSystem: { type: Boolean, default: false }
});

roleSchema.plugin(baseSchemaPlugin);
roleSchema.index({ name: 1, branchId: 1 }, { unique: true });

module.exports = mongoose.model('Role', roleSchema);
