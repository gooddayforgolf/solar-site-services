const express = require('express');
const multer = require('multer');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');

const app = express();

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
const PORT = process.env.PORT || 3000;
const ADMIN_PIN = process.env.ADMIN_PIN || 'changeme123';
const MAX_FILE_SIZE_MB = parseInt(process.env.MAX_FILE_SIZE_MB, 10) || 50;
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

// On Railway, the RAILWAY_PUBLIC_DOMAIN env var is auto-set
let PUBLIC_URL = process.env.BASE_URL || '';

// Ensure directories exist
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// Simple JSON database
// ---------------------------------------------------------------------------
function readDB() {
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return { packs: [] };
  }
}

function writeDB(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

if (!fs.existsSync(DB_PATH)) {
  writeDB({ packs: [] });
}

// Helper: current base URL
function getBaseUrl() {
  if (PUBLIC_URL) return PUBLIC_URL.replace(/\/+$/, '');
  // Railway auto-sets RAILWAY_PUBLIC_DOMAIN
  const railwayDomain = process.env.RAILWAY_PUBLIC_DOMAIN;
  if (railwayDomain) return `https://${railwayDomain}`;
  return `http://localhost:${PORT}`;
}

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "blob:"],
      frameSrc: ["'self'", "blob:"],
      objectSrc: ["'self'", "blob:"],
      connectSrc: ["'self'"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

const viewerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
});

const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
});

// ---------------------------------------------------------------------------
// Auth middleware
// ---------------------------------------------------------------------------
function requirePin(req, res, next) {
  const pin = req.headers['x-admin-pin'] || req.query.pin;
  if (!pin || pin !== ADMIN_PIN) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

// ---------------------------------------------------------------------------
// Multer config
// ---------------------------------------------------------------------------
const storage = multer.diskStorage({
  destination(req, file, cb) {
    const token = req.uploadToken || uuidv4();
    req.uploadToken = token;
    const dir = path.join(UPLOADS_DIR, token);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename(req, file, cb) {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, safe);
  },
});

const ALLOWED_MIMES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
];

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE_MB * 1024 * 1024 },
  fileFilter(req, file, cb) {
    if (ALLOWED_MIMES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${file.mimetype} is not allowed`));
    }
  },
});

// ---------------------------------------------------------------------------
// API: Get public URL (so the frontend always knows the current tunnel URL)
// ---------------------------------------------------------------------------
app.get('/api/status', adminLimiter, requirePin, (req, res) => {
  res.json({ publicUrl: getBaseUrl(), tunnel: !!PUBLIC_URL && !process.env.BASE_URL });
});

// ---------------------------------------------------------------------------
// ADMIN ROUTES
// ---------------------------------------------------------------------------

app.post('/api/upload', adminLimiter, requirePin, (req, res) => {
  const singleUpload = upload.single('file');

  singleUpload(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' });
    }

    const token = req.uploadToken;
    const baseUrl = getBaseUrl();
    const viewUrl = `${baseUrl}/view/${token}`;

    let qrDataUrl;
    try {
      qrDataUrl = await QRCode.toDataURL(viewUrl, {
        width: 400,
        margin: 2,
        color: { dark: '#085041', light: '#FFFFFF' },
      });
    } catch (qrErr) {
      return res.status(500).json({ error: 'Failed to generate QR code' });
    }

    const pack = {
      token,
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: req.file.size,
      mimetype: req.file.mimetype,
      uploadedAt: new Date().toISOString(),
      viewUrl,
    };

    const db = readDB();
    db.packs.push(pack);
    writeDB(db);

    res.json({ ...pack, qrDataUrl });
  });
});

app.get('/api/packs', adminLimiter, requirePin, (req, res) => {
  const db = readDB();
  // Recalculate viewUrls with current base URL so they stay fresh
  const baseUrl = getBaseUrl();
  const packs = db.packs.map(p => ({
    ...p,
    viewUrl: `${baseUrl}/view/${p.token}`,
  }));
  res.json(packs);
});

app.delete('/api/packs/:token', adminLimiter, requirePin, (req, res) => {
  const { token } = req.params;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) {
    return res.status(400).json({ error: 'Invalid token' });
  }

  const db = readDB();
  const idx = db.packs.findIndex(p => p.token === token);
  if (idx === -1) {
    return res.status(404).json({ error: 'Pack not found' });
  }

  const packDir = path.join(UPLOADS_DIR, token);
  try {
    fs.rmSync(packDir, { recursive: true, force: true });
  } catch {
    // Directory may already be gone
  }

  db.packs.splice(idx, 1);
  writeDB(db);
  res.json({ success: true });
});

app.post('/api/packs/:token/qr', adminLimiter, requirePin, async (req, res) => {
  const { token } = req.params;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) {
    return res.status(400).json({ error: 'Invalid token' });
  }

  const db = readDB();
  const pack = db.packs.find(p => p.token === token);
  if (!pack) {
    return res.status(404).json({ error: 'Pack not found' });
  }

  const baseUrl = getBaseUrl();
  const viewUrl = `${baseUrl}/view/${token}`;

  try {
    const qrDataUrl = await QRCode.toDataURL(viewUrl, {
      width: 400,
      margin: 2,
      color: { dark: '#085041', light: '#FFFFFF' },
    });
    res.json({ qrDataUrl, viewUrl });
  } catch {
    res.status(500).json({ error: 'Failed to generate QR code' });
  }
});

// ---------------------------------------------------------------------------
// VIEWER ROUTES
// ---------------------------------------------------------------------------

app.get('/view/:token', viewerLimiter, (req, res) => {
  const { token } = req.params;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) {
    return res.status(404).sendFile(path.join(__dirname, 'public', '404.html'));
  }

  const db = readDB();
  const pack = db.packs.find(p => p.token === token);
  if (!pack) {
    return res.status(404).sendFile(path.join(__dirname, 'public', '404.html'));
  }

  res.sendFile(path.join(__dirname, 'public', 'viewer.html'));
});

app.get('/api/view/:token', viewerLimiter, (req, res) => {
  const { token } = req.params;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) {
    return res.status(404).json({ error: 'Not found' });
  }

  const db = readDB();
  const pack = db.packs.find(p => p.token === token);
  if (!pack) {
    return res.status(404).json({ error: 'Not found' });
  }

  res.json({
    filename: pack.originalName,
    size: pack.size,
    mimetype: pack.mimetype,
    uploadedAt: pack.uploadedAt,
  });
});

app.get('/api/view/:token/file', viewerLimiter, (req, res) => {
  const { token } = req.params;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) {
    return res.status(404).json({ error: 'Not found' });
  }

  const db = readDB();
  const pack = db.packs.find(p => p.token === token);
  if (!pack) {
    return res.status(404).json({ error: 'Not found' });
  }

  const filePath = path.join(UPLOADS_DIR, token, pack.filename);

  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(path.resolve(UPLOADS_DIR))) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File not found' });
  }

  const disposition = req.query.download === '1' ? 'attachment' : 'inline';
  res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(pack.originalName)}"`);
  res.setHeader('Content-Type', pack.mimetype);
  res.sendFile(resolved);
});

// ---------------------------------------------------------------------------
// 404 catch-all
// ---------------------------------------------------------------------------
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'public', '404.html'));
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`Solar Site Services running on port ${PORT}`);
  console.log(`Base URL: ${getBaseUrl()}`);
});
