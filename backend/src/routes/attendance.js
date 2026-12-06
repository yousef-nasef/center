const express = require('express');
const router = express.Router();
const Attendance = require('../models/Attendance');
const Student = require('../models/Student');

router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.group) filter.group = req.query.group;
    const records = await Attendance.find(filter)
      .populate('student', 'name barcode guardianPhone')
      .populate('group', 'name scheduleDay scheduleTime')
      .sort({ date: -1 })
      .limit(100);
    res.json(records);
  } catch (err) {
    next(err);
  }
});

router.post('/scan', async (req, res, next) => {
  try {
    const { barcode, groupId, status = 'present', feePaid = 0, notes = '' } = req.body;
    const student = await Student.findOne({ $or: [{ barcode }, { qrCode: barcode }] });
    if (!student) {
      return res.status(404).json({ message: 'الباركود غير مسجل في النظام' });
    }
    const record = await Attendance.create({
      student: student._id,
      group: groupId,
      status,
      scannedBarcode: barcode,
      feePaid,
      notes,
      date: new Date()
    });
    const populated = await Attendance.findById(record._id)
      .populate('student', 'name barcode guardianPhone')
      .populate('group', 'name');
    res.status(201).json(populated);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
