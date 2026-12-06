const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const branchSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  code: { type: String, trim: true, default: '' },
  phone: { type: String, trim: true, default: '' },
  address: { type: String, trim: true, default: '' },
  isActive: { type: Boolean, default: true }
});

branchSchema.plugin(baseSchemaPlugin);

module.exports = mongoose.model('Branch', branchSchema);
