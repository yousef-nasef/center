const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const DAYS_OF_WEEK = [
  'Saturday',
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday'
];

const scheduleSlotSchema = new mongoose.Schema({
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    required: true,
    index: true
  },
  day: {
    type: String,
    enum: DAYS_OF_WEEK,
    required: true,
    index: true
  },
  time: { type: String, required: true, trim: true },
  hallId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hall',
    default: null,
    index: true
  }
});

scheduleSlotSchema.plugin(baseSchemaPlugin);
scheduleSlotSchema.index({ branchId: 1, day: 1, time: 1 });

scheduleSlotSchema.statics.DAYS_OF_WEEK = DAYS_OF_WEEK;

module.exports = mongoose.model('ScheduleSlot', scheduleSlotSchema);
