const path = require('path');
const fs = require('fs');
const multer = require('multer');

const uploadsDir = process.env.VERCEL
  ? path.join('/tmp', 'uploads', 'logos')
  : path.join(__dirname, '..', '..', 'uploads', 'logos');
fs.mkdirSync(uploadsDir, { recursive: true });

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const ALLOWED_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
    const safeExt = ALLOWED_EXTS.has(ext) ? ext : '.png';
    const branchPart = req.branchId ? String(req.branchId) : 'branch';
    cb(null, `logo-${branchPart}-${Date.now()}${safeExt}`);
  }
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (ALLOWED_MIME_TYPES.has(file.mimetype) && ALLOWED_EXTS.has(ext)) {
    return cb(null, true);
  }
  const err = new Error('صيغة الشعار غير مدعومة. الصيغ المسموحة: PNG, JPG, WEBP');
  err.status = 400;
  return cb(err);
};

const logoUpload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 3 * 1024 * 1024 } // 3MB
});

module.exports = {
  logoUpload,
  uploadsDir
};
