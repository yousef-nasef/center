const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const expenseTypeSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true }
});

expenseTypeSchema.plugin(baseSchemaPlugin);
expenseTypeSchema.index({ branchId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('ExpenseType', expenseTypeSchema);
