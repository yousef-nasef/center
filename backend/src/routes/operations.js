const express = require('express');
const router = express.Router();
const Teacher = require('../models/Teacher');
const Group = require('../models/Group');

// Teachers
router.get('/teachers', async (req, res, next) => {
  try {
    const teachers = await Teacher.find().populate('subject', 'name').sort({ createdAt: -1 });
    res.json(teachers);
  } catch (err) {
    next(err);
  }
});

router.post('/teachers', async (req, res, next) => {
  try {
    const teacher = await Teacher.create(req.body);
    const populated = await teacher.populate('subject', 'name');
    res.status(201).json(populated);
  } catch (err) {
    next(err);
  }
});

router.delete('/teachers/:id', async (req, res, next) => {
  try {
    await Teacher.findByIdAndDelete(req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// Groups
router.get('/groups', async (req, res, next) => {
  try {
    const groups = await Group.find()
      .populate('teacher', 'name')
      .populate('subject', 'name')
      .populate('grade', 'name')
      .populate('room', 'name capacity')
      .sort({ createdAt: -1 });
    res.json(groups);
  } catch (err) {
    next(err);
  }
});

router.post('/groups', async (req, res, next) => {
  try {
    const group = await Group.create(req.body);
    const populated = await Group.findById(group._id)
      .populate('teacher', 'name')
      .populate('subject', 'name')
      .populate('grade', 'name')
      .populate('room', 'name capacity');
    res.status(201).json(populated);
  } catch (err) {
    next(err);
  }
});

router.delete('/groups/:id', async (req, res, next) => {
  try {
    await Group.findByIdAndDelete(req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
