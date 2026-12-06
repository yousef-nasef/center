const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const incomeTypeSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true }
});

incomeTypeSchema.plugin(baseSchemaPlugin);
incomeTypeSchema.index({ branchId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('IncomeType', incomeTypeSchema);
