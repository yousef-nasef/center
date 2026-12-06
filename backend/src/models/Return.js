const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const returnSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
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
  reason: { type: String, trim: true, default: '' },
  notes: { type: String, trim: true, default: '' }
});

returnSchema.plugin(baseSchemaPlugin);

module.exports = mongoose.model('Return', returnSchema);
