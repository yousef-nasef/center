const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const expenseSchema = new mongoose.Schema({
  expenseTypeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ExpenseType',
    required: true,
    index: true
  },
  amount: { type: Number, required: true, min: 0.01 },
  cashId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Cash',
    required: true,
    index: true
  },
  date: { type: Date, required: true, default: Date.now, index: true },
  notes: { type: String, trim: true, default: '' }
});

expenseSchema.plugin(baseSchemaPlugin);

module.exports = mongoose.model('Expense', expenseSchema);
