const express = require('express');
const router = express.Router();
const Stage = require('../models/Stage');
const Grade = require('../models/Grade');
const Subject = require('../models/Subject');

// Stages
router.get('/stages', async (req, res, next) => {
  try {
    const stages = await Stage.find().sort({ order: 1, createdAt: 1 });
    res.json(stages);
  } catch (err) {
    next(err);
  }
});

router.post('/stages', async (req, res, next) => {
  try {
    const stage = await Stage.create(req.body);
    res.status(201).json(stage);
  } catch (err) {
    next(err);
  }
});

router.delete('/stages/:id', async (req, res, next) => {
  try {
    await Stage.findByIdAndDelete(req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// Grades
router.get('/grades', async (req, res, next) => {
  try {
    const filter = req.query.stage ? { stage: req.query.stage } : {};
    const grades = await Grade.find(filter).populate('stage', 'name').sort({ order: 1, createdAt: 1 });
    res.json(grades);
  } catch (err) {
    next(err);
  }
});

router.post('/grades', async (req, res, next) => {
  try {
    const grade = await Grade.create(req.body);
    const populated = await grade.populate('stage', 'name');
    res.status(201).json(populated);
  } catch (err) {
    next(err);
  }
});

router.delete('/grades/:id', async (req, res, next) => {
  try {
    await Grade.findByIdAndDelete(req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// Subjects
router.get('/subjects', async (req, res, next) => {
  try {
    const filter = req.query.grade ? { grade: req.query.grade } : {};
    const subjects = await Subject.find(filter)
      .populate({ path: 'grade', select: 'name stage', populate: { path: 'stage', select: 'name' } })
      .sort({ createdAt: -1 });
    res.json(subjects);
  } catch (err) {
    next(err);
  }
});

router.post('/subjects', async (req, res, next) => {
  try {
    const subject = await Subject.create(req.body);
    const populated = await subject.populate('grade', 'name');
    res.status(201).json(populated);
  } catch (err) {
    next(err);
  }
});

router.delete('/subjects/:id', async (req, res, next) => {
  try {
    await Subject.findByIdAndDelete(req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
