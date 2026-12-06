const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    guardianPhone: { type: String, required: true, trim: true },
    barcode: { type: String, required: true, unique: true, trim: true, index: true },
    qrCode: { type: String, trim: true },
    stage: { type: mongoose.Schema.Types.ObjectId, ref: 'Stage' },
    grade: { type: mongoose.Schema.Types.ObjectId, ref: 'Grade', required: true },
    groups: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Group' }],
    balance: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

studentSchema.pre('validate', function (next) {
  if (!this.barcode) {
    const random = Math.floor(100000 + Math.random() * 900000);
    this.barcode = `STD-${Date.now().toString().slice(-4)}${random}`;
  }
  if (!this.qrCode) {
    this.qrCode = this.barcode;
  }
  next();
});

module.exports = mongoose.model('Student', studentSchema);
