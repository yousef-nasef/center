const mongoose = require('mongoose');
const baseSchemaPlugin = require('./plugins/baseSchema');

const examSchema = new mongoose.Schema({
  name: { type: String, required: [true, 'اسم الامتحان مطلوب'], trim: true },
  sectionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Section',
    required: [true, 'الصف / القسم مطلوب'],
    index: true
  },
  month: {
    type: Number,
    required: [true, 'الشهر مطلوب'],
    min: [1, 'الشهر يجب أن يكون بين 1 و 12'],
    max: [12, 'الشهر يجب أن يكون بين 1 و 12'],
    index: true
  },
  maxMark: {
    type: Number,
    required: [true, 'الدرجة العظمى مطلوبة'],
    min: [1, 'الدرجة العظمى يجب أن تكون 1 على الأقل']
  },
  passMark: {
    type: Number,
    required: [true, 'درجة النجاح مطلوبة'],
    min: [0, 'درجة النجاح لا يمكن أن تكون سالبة']
  }
});

examSchema.plugin(baseSchemaPlugin);
examSchema.index({ branchId: 1, sectionId: 1, month: 1 });

examSchema.pre('validate', function checkPassMark(next) {
  if (Number(this.passMark) > Number(this.maxMark)) {
    this.invalidate('passMark', 'درجة النجاح لا يمكن أن تتجاوز الدرجة العظمى');
  }
  next();
});

module.exports = mongoose.model('Exam', examSchema);
