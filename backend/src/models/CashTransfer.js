const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const cashTransferSchema = new mongoose.Schema({
  fromCashId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Cash',
    required: true,
    index: true
  },
  toCashId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Cash',
    required: true,
    index: true
  },
  amount: { type: Number, required: true, min: 0.01 },
  datetime: { type: Date, required: true, default: Date.now, index: true },
  notes: { type: String, trim: true, default: '' }
});

cashTransferSchema.plugin(baseSchemaPlugin);

module.exports = mongoose.model('CashTransfer', cashTransferSchema);
