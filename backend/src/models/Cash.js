const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const cashSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  keeperName: { type: String, trim: true, default: '' },
  keeperPhone: { type: String, trim: true, default: '' },
  openingBalance: { type: Number, required: true, default: 0, min: 0 },
  isActive: { type: Boolean, default: true }
});

cashSchema.plugin(baseSchemaPlugin);
cashSchema.index({ branchId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Cash', cashSchema);
