const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const cashMovementSchema = new mongoose.Schema({
  cashId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Safe',
    default: null,
    index: true
  },
  direction: {
    type: String,
    enum: ['in', 'out'],
    required: true,
    index: true
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  date: {
    type: Date,
    default: Date.now,
    index: true
  },
  sourceType: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  sourceId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null,
    index: true
  },
  note: {
    type: String,
    trim: true,
    default: ''
  }
});

cashMovementSchema.plugin(baseSchemaPlugin);

module.exports = mongoose.model('CashMovement', cashMovementSchema);
