const mongoose = require('mongoose');

/**
 * Base schema plugin applied to every CenterLogeen model.
 * Adds branchId (indexed), createdBy (ref User), and timestamps: true.
 */
function baseSchemaPlugin(schema) {
  if (!schema.path('branchId')) {
    schema.add({
      branchId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Branch',
        index: true,
        default: null
      }
    });
  }

  if (!schema.path('createdBy')) {
    schema.add({
      createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
      }
    });
  }

  schema.set('timestamps', true);
}

module.exports = baseSchemaPlugin;
