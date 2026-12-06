const mongoose = require('mongoose');

const gradeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    stage: { type: mongoose.Schema.Types.ObjectId, ref: 'Stage', required: true },
    order: { type: Number, default: 1 },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Grade', gradeSchema);
