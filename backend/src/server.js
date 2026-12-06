require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { sendError } = require('./utils/apiResponse');

// Register all Mongoose models at startup before routes run
require('./models/Branch');
require('./models/Role');
require('./models/User');
require('./models/CompanyData');
require('./models/Hall');
require('./models/HallBooking');
require('./models/CashMovement');

const authRoutes = require('./routes/auth');
const usersRoutes = require('./routes/users');
const rolesRoutes = require('./routes/roles');
const cashMovementsRoutes = require('./routes/cashMovements');
const setupRoutes = require('./routes/setup');
const dashboardRoutes = require('./routes/dashboard');

// Legacy/existing scaffolding routes kept mounted for forward compatibility
const centerRoutes = require('./routes/center');
const academicRoutes = require('./routes/academic');
const operationsRoutes = require('./routes/operations');
const studentsRoutes = require('./routes/students');
const attendanceRoutes = require('./routes/attendance');
const transactionsRoutes = require('./routes/transactions');

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:4200'
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// Static serving for uploaded logos and assets
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    data: { status: 'ok', service: 'centerlogeen-api' },
    message: 'API is healthy',
    total: 1
  });
});

// M0: Core, Auth, RBAC, Cash Ledger
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/roles', rolesRoutes);
app.use('/api/cash-movements', cashMovementsRoutes);
app.use('/api/dashboard', dashboardRoutes);

// M1: Setup (Company Data, Halls, Hall Bookings)
app.use('/api/setup', setupRoutes);

// Existing scaffolding routes
app.use('/api/center', centerRoutes);
app.use('/api/academic', academicRoutes);
app.use('/api/operations', operationsRoutes);
app.use('/api/students', studentsRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/transactions', transactionsRoutes);

// 404 handler for unknown API routes
app.use('/api', (req, res) => {
  return sendError(res, 'المسار المطلوب غير موجود', 404);
});

// Centralized error handler
app.use((err, req, res, next) => {
  console.error(err);
  if (err.name === 'ValidationError') {
    const firstMsg = Object.values(err.errors || {})[0]?.message || 'بيانات غير صالحة';
    return sendError(res, firstMsg, 400);
  }
  if (err.code === 11000) {
    return sendError(res, 'البيانات المدخلة مكررة بالفعل', 409);
  }
  if (err.name === 'CastError') {
    return sendError(res, 'معرف غير صالح', 400);
  }
  return sendError(res, err.message || 'حدث خطأ داخلي في الخادم', err.status || 500);
});

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  connectDB().then(() => {
    app.listen(PORT, () => {
      console.log(`CenterLogeen API running on http://localhost:${PORT}`);
    });
  });
}

module.exports = app;
