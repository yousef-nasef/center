const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const waSessionSchema = new mongoose.Schema({
  branchId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Branch',
    unique: true,
    required: true
  },
  status: {
    type: String,
    enum: ['disconnected', 'qr', 'connected'],
    default: 'disconnected',
    index: true
  },
  phoneNumber: { type: String, trim: true, default: '' },
  qrDataUrl: { type: String, default: '' },
  lastConnectedAt: { type: Date, default: null },
  mode: {
    type: String,
    enum: ['baileys', 'simulation'],
    default: 'simulation'
  }
});

waSessionSchema.plugin(baseSchemaPlugin);

module.exports = mongoose.model('WaSession', waSessionSchema);
