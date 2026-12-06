const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const hallBookingSchema = new mongoose.Schema({
  date: { type: Date, required: true, default: Date.now, index: true },
  from: { type: String, required: true, trim: true },
  to: { type: String, required: true, trim: true },
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    default: null
  },
  teacherId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Employee',
    default: null
  },
  hallId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hall',
    required: true,
    index: true
  },
  totalCost: { type: Number, required: true, min: 0 },
  notes: { type: String, trim: true, default: '' }
});

hallBookingSchema.plugin(baseSchemaPlugin);

module.exports = mongoose.model('HallBooking', hallBookingSchema);
