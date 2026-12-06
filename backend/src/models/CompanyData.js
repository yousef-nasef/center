const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const companyDataSchema = new mongoose.Schema({
  branchId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Branch',
    required: true,
    unique: true
  },
  logoUrl: { type: String, trim: true, default: '' },
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  whatsapp: { type: String, trim: true, default: '' },
  address: { type: String, required: true, trim: true },
  email: { type: String, trim: true, default: '' },
  facebook: { type: String, trim: true, default: '' },
  receiptPrintStyle: {
    type: String,
    enum: ['80mm', '58mm', 'A4', 'A5'],
    default: '80mm'
  },
  receiptNotes: { type: String, trim: true, default: '' }
});

companyDataSchema.plugin(baseSchemaPlugin);

module.exports = mongoose.model('CompanyData', companyDataSchema);
