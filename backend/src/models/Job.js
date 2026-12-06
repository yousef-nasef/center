const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const jobSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true }
});

jobSchema.plugin(baseSchemaPlugin);
jobSchema.index({ branchId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Job', jobSchema);
