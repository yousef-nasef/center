require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { ALL_PERMISSION_KEYS } = require('./config/permissions');

const Branch = require('./models/Branch');
const Role = require('./models/Role');
const User = require('./models/User');
const CompanyData = require('./models/CompanyData');
const Hall = require('./models/Hall');
const HallBooking = require('./models/HallBooking');
const Safe = require('./models/Safe');
const Stage = require('./models/Stage');
const Section = require('./models/Section');
const Subject = require('./models/Subject');
const Job = require('./models/Job');
const Cash = require('./models/Cash');
const ExpenseType = require('./models/ExpenseType');
const IncomeType = require('./models/IncomeType');

async function seed() {
  await connectDB();

  // 1. Default Branch
  let branch = await Branch.findOne({ code: 'MAIN' });
  if (!branch) {
    branch = await Branch.create({
      name: 'الفرع الرئيسي',
      code: 'MAIN',
      phone: '01000000000',
      address: 'القاهرة - مصر',
      isActive: true
    });
    branch.branchId = branch._id;
    await branch.save();
    console.log('Created default branch:', branch.name);
  } else {
    console.log('Default branch exists:', branch.name);
  }

  // 2. SuperAdmin Role with all permissions
  let superAdminRole = await Role.findOne({ name: 'SuperAdmin', branchId: branch._id });
  if (!superAdminRole) {
    superAdminRole = await Role.create({
      name: 'SuperAdmin',
      description: 'صلاحيات كاملة لإدارة النظام',
      permissions: ALL_PERMISSION_KEYS,
      isSystem: true,
      branchId: branch._id
    });
    console.log('Created SuperAdmin role');
  } else {
    superAdminRole.permissions = ALL_PERMISSION_KEYS;
    superAdminRole.isSystem = true;
    await superAdminRole.save();
    console.log('Updated SuperAdmin role permissions');
  }

  // 3. Default Admin User (admin / 123456)
  let adminUser = await User.findOne({ username: 'admin' }).select('+password');
  if (!adminUser) {
    adminUser = await User.create({
      name: 'مدير النظام',
      username: 'admin',
      password: process.env.DEFAULT_ADMIN_PASSWORD || '123456',
      roleId: superAdminRole._id,
      branchId: branch._id,
      active: true
    });
    console.log('Created default admin user: admin / 123456');
  } else {
    adminUser.roleId = superAdminRole._id;
    adminUser.branchId = branch._id;
    adminUser.active = true;
    await adminUser.save();
    console.log('Default admin user exists: admin');
  }

  // 4. Default Company Data (singleton per branch)
  let company = await CompanyData.findOne({ branchId: branch._id });
  if (!company) {
    company = await CompanyData.create({
      name: 'سنتر لوجين التعليمي',
      phone: '01001234567',
      whatsapp: '01001234567',
      address: 'شارع التحرير - القاهرة',
      email: 'info@centerlogeen.com',
      facebook: 'https://facebook.com/centerlogeen',
      receiptPrintStyle: '80mm',
      receiptNotes: 'شكراً لتعاملكم مع سنتر لوجين التعليمي — يرجى الاحتفاظ بالإيصال',
      branchId: branch._id,
      createdBy: adminUser._id
    });
    console.log('Created default CompanyData');
  }

  // 5. Default Safe (if none exists)
  const safeCount = await Safe.countDocuments();
  if (safeCount === 0) {
    await Safe.create({
      name: 'الخزينة الرئيسية',
      balance: 0,
      isActive: true
    });
    console.log('Created default Safe');
  }

  // 6. Sample Halls (if none exist for this branch)
  let halls = await Hall.find({ branchId: branch._id });
  if (halls.length === 0) {
    halls = await Hall.insertMany([
      {
        name: 'القاعة الرئيسية (A1)',
        hallCost: 250,
        studentCost: 25,
        branchId: branch._id,
        createdBy: adminUser._id
      },
      {
        name: 'قاعة التفوق (B2)',
        hallCost: 180,
        studentCost: 20,
        branchId: branch._id,
        createdBy: adminUser._id
      }
    ]);
    console.log('Created sample halls:', halls.length);
  }

  // 7. Sample Hall Booking (if none exist)
  const bookingCount = await HallBooking.countDocuments({ branchId: branch._id });
  if (bookingCount === 0 && halls.length > 0) {
    await HallBooking.create({
      date: new Date(),
      from: '14:00',
      to: '16:00',
      hallId: halls[0]._id,
      totalCost: halls[0].hallCost,
      notes: 'حجز تجريبي للمجموعة المسائية',
      branchId: branch._id,
      createdBy: adminUser._id
    });
    console.log('Created sample hall booking');
  }

  // 8. Default Jobs, Stages, Sections & Subjects for M2/M3 (if none exist)
  if ((await Job.countDocuments({ branchId: branch._id })) === 0) {
    await Job.insertMany([
      { name: 'مدرس', branchId: branch._id, createdBy: adminUser._id },
      { name: 'سكرتارية واستقبال', branchId: branch._id, createdBy: adminUser._id }
    ]);
    console.log('Created default jobs');
  }

  if ((await Stage.countDocuments({ branchId: branch._id })) === 0) {
    const [prepStage, secStage] = await Stage.insertMany([
      { name: 'المرحلة الإعدادية', branchId: branch._id, createdBy: adminUser._id },
      { name: 'المرحلة الثانوية', branchId: branch._id, createdBy: adminUser._id }
    ]);
    await Section.insertMany([
      { name: 'الصف الأول الإعدادي', stageId: prepStage._id, branchId: branch._id, createdBy: adminUser._id },
      { name: 'الصف الثالث الإعدادي', stageId: prepStage._id, branchId: branch._id, createdBy: adminUser._id },
      { name: 'الصف الأول الثانوي', stageId: secStage._id, branchId: branch._id, createdBy: adminUser._id },
      { name: 'الصف الثالث الثانوي', stageId: secStage._id, branchId: branch._id, createdBy: adminUser._id }
    ]);
    console.log('Created sample stages and sections');
  }

  if ((await Subject.countDocuments({ branchId: branch._id })) === 0) {
    await Subject.insertMany([
      { name: 'اللغة العربية', branchId: branch._id, createdBy: adminUser._id },
      { name: 'اللغة الإنجليزية', branchId: branch._id, createdBy: adminUser._id },
      { name: 'الرياضيات', branchId: branch._id, createdBy: adminUser._id },
      { name: 'الفيزياء', branchId: branch._id, createdBy: adminUser._id }
    ]);
    console.log('Created sample subjects');
  }

  // 9. Default Cash Safe, ExpenseTypes & IncomeTypes for M6 (if none exist)
  if ((await Cash.countDocuments({ branchId: branch._id })) === 0) {
    await Cash.create({
      name: 'الخزينة الرئيسية',
      keeperName: 'الإدارة',
      keeperPhone: '01000000000',
      openingBalance: 0,
      branchId: branch._id,
      createdBy: adminUser._id
    });
    console.log('Created default Cash safe');
  }

  if ((await ExpenseType.countDocuments({ branchId: branch._id })) === 0) {
    await ExpenseType.insertMany([
      { name: 'إيجار ومرافق', branchId: branch._id, createdBy: adminUser._id },
      { name: 'طباعة وتصوير', branchId: branch._id, createdBy: adminUser._id },
      { name: 'ضيافة ونظافة', branchId: branch._id, createdBy: adminUser._id }
    ]);
    console.log('Created default expense types');
  }

  if ((await IncomeType.countDocuments({ branchId: branch._id })) === 0) {
    await IncomeType.insertMany([
      { name: 'إيجار قاعات خارجي', branchId: branch._id, createdBy: adminUser._id },
      { name: 'إيرادات متنوعة', branchId: branch._id, createdBy: adminUser._id }
    ]);
    console.log('Created default income types');
  }

  console.log('Seed completed successfully.');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
