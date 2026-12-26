const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./routes/authRoutes');
const partnerRoutes = require('./routes/partnerRoutes');
const medicalRoutes = require('./routes/medicalRoutes');
const businessToolsRoutes = require('./routes/businessToolsRoutes');
const staffRoutes = require('./routes/staffRoutes');
const { router: subscriptionRoutes } = require('./routes/subscriptionRoutes');
const adminRoutes = require('./routes/adminRoutes');
const inmyStaffRoutes = require('./routes/inmyStaffRoutes');
const inmyManagerRoutes = require('./routes/inmyManagerRoutes');
const notesRoutes = require('./routes/notesRoutes');
const publicRoutes = require('./routes/publicRoutes');
const operationsRoutes = require('./routes/operationsRoutes');
const { getFileFromS3 } = require('./utils/s3Storage');

const app = express();
app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : '*',
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});

app.get('/uploads/cloud/*', async (req, res, next) => {
  try {
    const key = req.params[0];
    const obj = await getFileFromS3(key);
    if (!obj) return res.status(404).json({ message: 'File not found' });
    res.setHeader('Content-Type', obj.contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000');
    return res.send(obj.buffer);
  } catch (err) {
    next(err);
  }
});

app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: 'INMY Business Tools API' });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/partner', partnerRoutes);
app.use('/api/medical', medicalRoutes);
app.use('/api/business-tools', businessToolsRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/inmy-staff', inmyStaffRoutes);
app.use('/api/inmy-manager', inmyManagerRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/ops', operationsRoutes);

const frontendDist = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (process.env.NODE_ENV === 'production' && fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return next();
    }
    return res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error('[API Error]', err);
  const status = err.statusCode || 500;
  res.status(status).json({
    message: err.message || 'Internal server error',
  });
});

module.exports = app;
