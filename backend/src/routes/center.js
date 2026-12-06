const express = require('express');
const router = express.Router();
const Center = require('../models/Center');
const Room = require('../models/Room');
const Safe = require('../models/Safe');

// Center profile
router.get('/profile', async (req, res, next) => {
  try {
    let center = await Center.findOne();
    if (!center) {
      center = await Center.create({
        name: 'السنتر التعليمي',
        branchName: 'الفرع الرئيسي',
        staffName: 'Center',
        staffRole: 'موظف معتمد'
      });
    }
    res.json(center);
  } catch (err) {
    next(err);
  }
});

router.put('/profile', async (req, res, next) => {
  try {
    let center = await Center.findOne();
    if (!center) {
      center = await Center.create(req.body);
    } else {
      Object.assign(center, req.body);
      await center.save();
    }
    res.json(center);
  } catch (err) {
    next(err);
  }
});

// Rooms
router.get('/rooms', async (req, res, next) => {
  try {
    const rooms = await Room.find().sort({ createdAt: -1 });
    res.json(rooms);
  } catch (err) {
    next(err);
  }
});

router.post('/rooms', async (req, res, next) => {
  try {
    const room = await Room.create(req.body);
    res.status(201).json(room);
  } catch (err) {
    next(err);
  }
});

router.delete('/rooms/:id', async (req, res, next) => {
  try {
    await Room.findByIdAndDelete(req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// Safes
router.get('/safes', async (req, res, next) => {
  try {
    const safes = await Safe.find().sort({ isDefault: -1, createdAt: -1 });
    res.json(safes);
  } catch (err) {
    next(err);
  }
});

router.post('/safes', async (req, res, next) => {
  try {
    const safe = await Safe.create(req.body);
    res.status(201).json(safe);
  } catch (err) {
    next(err);
  }
});

router.delete('/safes/:id', async (req, res, next) => {
  try {
    await Safe.findByIdAndDelete(req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
