const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const bookSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  salePrice: { type: Number, required: true, min: 0 },
  qtyReceived: { type: Number, required: true, min: 0 },
  qtyDelivered: { type: Number, default: 0, min: 0 },
  availableQty: { type: Number, default: 0, min: 0 }
});

bookSchema.plugin(baseSchemaPlugin);
bookSchema.index({ branchId: 1, name: 1 });

bookSchema.pre('validate', function syncAvailableQty(next) {
  const received = Number(this.qtyReceived) || 0;
  const delivered = Number(this.qtyDelivered) || 0;
  this.availableQty = Math.max(0, received - delivered);
  next();
});

module.exports = mongoose.model('Book', bookSchema);
