const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const hallSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  hallCost: { type: Number, required: true, min: 0 },
  studentCost: { type: Number, required: true, min: 0 }
});

hallSchema.plugin(baseSchemaPlugin);
hallSchema.index({ branchId: 1, name: 1 });

module.exports = mongoose.model('Hall', hallSchema);
