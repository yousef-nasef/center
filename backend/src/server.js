const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { sendError } = require('./utils/apiResponse');

// Ensure uploads directory exists (use /tmp/uploads on Vercel serverless)
const uploadsRootDir = process.env.VERCEL
  ? path.join('/tmp', 'uploads')
  : path.join(__dirname, '..', 'uploads');
fs.mkdirSync(path.join(uploadsRootDir, 'logos'), { recursive: true });

// Register all Mongoose models at startup before routes run
require('./models/Branch');
require('./models/Role');
require('./models/User');
require('./models/CompanyData');
require('./models/Hall');
require('./models/HallBooking');
require('./models/CashMovement');
require('./models/Stage');
require('./models/Section');
require('./models/Subject');
require('./models/Book');
require('./models/BookDelivery');
require('./models/Job');
require('./models/Employee');
require('./models/Group');
require('./models/ScheduleSlot');
require('./models/Student');
require('./models/Attendance');
require('./models/Cash');
require('./models/CashTransfer');
require('./models/FeePayment');
require('./models/Installment');
require('./models/Return');
require('./models/ExpenseType');
require('./models/Expense');
require('./models/IncomeType');
require('./models/Income');
require('./models/Supplier');
require('./models/Asset');
require('./models/AssetInstallment');
require('./models/EmployeeAttendance');
require('./models/SalaryPayment');
require('./models/Exam');
require('./models/Grade');
require('./models/WaSession');
require('./models/MessageLog');

const authRoutes = require('./routes/auth');
const usersRoutes = require('./routes/users');
const rolesRoutes = require('./routes/roles');
const cashMovementsRoutes = require('./routes/cashMovements');
const setupRoutes = require('./routes/setup');
const dashboardRoutes = require('./routes/dashboard');
const lookupsRoutes = require('./routes/lookups');
const jobsRoutes = require('./routes/jobs');
const teachersRoutes = require('./routes/teachers');
const groupsRoutes = require('./routes/groups');
const scheduleSlotsRoutes = require('./routes/scheduleSlots');
const financeRoutes = require('./routes/finance');
const assetsRoutes = require('./routes/assets');
const staffRoutes = require('./routes/staff');
const examsRoutes = require('./routes/exams');
const whatsappRoutes = require('./routes/whatsapp');
const reportsRoutes = require('./routes/reports');
const adminRoutes = require('./routes/admin');

// Legacy/existing scaffolding routes kept mounted for forward compatibility
const centerRoutes = require('./routes/center');
const academicRoutes = require('./routes/academic');
const operationsRoutes = require('./routes/operations');
const studentsRoutes = require('./routes/students');
const attendanceRoutes = require('./routes/attendance');
const transactionsRoutes = require('./routes/transactions');

const app = express();

const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors((req, callback) => {
    const origin = req.header('Origin');
    if (!origin) return callback(null, { origin: true });
    const host = req.header('Host');
    const isSameOrigin =
      Boolean(host) && (origin === `https://${host}` || origin === `http://${host}`);
    const isCloudflarePages = /^https:\/\/([a-z0-9-]+\.)?pages\.dev$/i.test(origin);
    const isAllowed =
      isSameOrigin ||
      isCloudflarePages ||
      allowedOrigins.includes(origin) ||
      (process.env.RENDER_EXTERNAL_URL && origin === process.env.RENDER_EXTERNAL_URL) ||
      (process.env.NODE_ENV !== 'production' && origin === 'http://localhost:4200');
    return callback(null, { origin: isAllowed, credentials: true });
  })
);
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true }));

// Static serving for uploaded logos and assets
app.use('/uploads', express.static(uploadsRootDir));

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    data: { status: 'ok', service: 'centerlogeen-api' },
    message: 'API is healthy',
    total: 1
  });
});

// Ensure MongoDB connection is ready for all /api/* requests (cached in serverless mode)
app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

// M0: Core, Auth, RBAC, Cash Ledger
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/roles', rolesRoutes);
app.use('/api/cash-movements', cashMovementsRoutes);
app.use('/api/dashboard', dashboardRoutes);

// M1: Setup (Company Data, Halls, Hall Bookings)
app.use('/api/setup', setupRoutes);

// M2: Curriculum & Books + Cascading Lookups
app.use('/api/academic', academicRoutes);
app.use('/api/lookups', lookupsRoutes);

// M3: Teachers, Jobs, Groups & Schedule Slots
app.use('/api/jobs', jobsRoutes);
app.use('/api/teachers', teachersRoutes);
app.use('/api/groups', groupsRoutes);
app.use('/api/schedule-slots', scheduleSlotsRoutes);

// M4: Students & Attendance
app.use('/api/students', studentsRoutes);
app.use('/api/attendance', attendanceRoutes);

// M6: Finance & Safes
app.use('/api/finance', financeRoutes);

// M7: Assets & Suppliers
app.use('/api/assets', assetsRoutes);

// M8: Staff & Payroll
app.use('/api/staff', staffRoutes);

// M9: Exams & Grades
app.use('/api/exams', examsRoutes);

// M5: WhatsApp
app.use('/api/whatsapp', whatsappRoutes);

// M10: Reports
app.use('/api/reports', reportsRoutes);

// M11: Admin & Backup
app.use('/api/admin', adminRoutes);

// Existing scaffolding routes
app.use('/api/center', centerRoutes);
app.use('/api/operations', operationsRoutes);
app.use('/api/transactions', transactionsRoutes);

// 404 handler for unknown API routes
app.use('/api', (req, res) => {
  return sendError(res, 'المسار المطلوب غير موجود', 404);
});

// Unified production serving: serve built Angular RTL app when dist exists
const distBaseDir = path.join(__dirname, '..', '..', 'frontend', 'dist', 'educational-center-frontend');
const distBrowserDir = path.join(distBaseDir, 'browser');
const frontendDistDir = fs.existsSync(path.join(distBrowserDir, 'index.html'))
  ? distBrowserDir
  : fs.existsSync(path.join(distBaseDir, 'index.html'))
  ? distBaseDir
  : null;

if (frontendDistDir) {
  app.use(express.static(frontendDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return next();
    }
    return res.sendFile(path.join(frontendDistDir, 'index.html'));
  });
}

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

if (require.main === module && !process.env.VERCEL) {
  connectDB().then(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`CenterLogeen API running on http://0.0.0.0:${PORT}`);
    });
  });
}

module.exports = app;
