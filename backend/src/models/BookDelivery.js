const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const bookDeliverySchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true,
    index: true
  },
  bookId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Book',
    required: true,
    index: true
  },
  price: { type: Number, required: true, min: 0 },
  paid: { type: Number, required: true, min: 0 },
  remaining: { type: Number, required: true, min: 0 },
  cashId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Cash',
    required: true,
    index: true
  },
  notes: { type: String, trim: true, default: '' },
  deliveryDate: { type: Date, default: Date.now, index: true }
});

bookDeliverySchema.plugin(baseSchemaPlugin);

bookDeliverySchema.pre('validate', function computeRemaining(next) {
  const price = Number(this.price) || 0;
  const paid = Number(this.paid) || 0;
  this.remaining = Math.max(0, price - paid);
  next();
});

module.exports = mongoose.model('BookDelivery', bookDeliverySchema);
