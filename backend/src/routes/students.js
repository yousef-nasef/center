const express = require('express');
const router = express.Router();
const Student = require('../models/Student');

router.get('/', async (req, res, next) => {
  try {
    const query = {};
    if (req.query.q) {
      const regex = new RegExp(req.query.q, 'i');
      query.$or = [{ name: regex }, { barcode: regex }, { phone: regex }, { guardianPhone: regex }];
    }
    const students = await Student.find(query)
      .populate('stage', 'name')
      .populate('grade', 'name')
      .populate('groups', 'name scheduleDay scheduleTime')
      .sort({ createdAt: -1 });
    res.json(students);
  } catch (err) {
    next(err);
  }
});

router.get('/barcode/:code', async (req, res, next) => {
  try {
    const student = await Student.findOne({
      $or: [{ barcode: req.params.code }, { qrCode: req.params.code }]
    })
      .populate('grade', 'name')
      .populate('groups', 'name sessionFee');
    if (!student) {
      return res.status(404).json({ message: 'لم يتم العثور على طالب بهذا الباركود' });
    }
    res.json(student);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const student = await Student.create(req.body);
    const populated = await Student.findById(student._id)
      .populate('stage', 'name')
      .populate('grade', 'name')
      .populate('groups', 'name');
    res.status(201).json(populated);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await Student.findByIdAndDelete(req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
