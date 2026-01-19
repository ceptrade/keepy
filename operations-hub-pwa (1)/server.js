/**
 * Operations Hub Server
 * Express.js server with REST API endpoints
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const cron = require('node-cron');

const { IntegrationManager } = require('./tokeet-integration');
const { NotificationService, NotificationScheduler } = require('./notification-service');

// Initialize Express
const app = express();
const PORT = process.env.PORT || 3000;

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Initialize services
const integrationManager = new IntegrationManager({
  tokeetApiKey: process.env.TOKEET_API_KEY
});

const notificationService = new NotificationService({
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY,
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY,
  vapidSubject: process.env.VAPID_SUBJECT,
  whatsappProvider: process.env.WHATSAPP_PROVIDER,
  whatsapp: {
    twilioAccountSid: process.env.TWILIO_ACCOUNT_SID,
    twilioAuthToken: process.env.TWILIO_AUTH_TOKEN,
    twilioWhatsAppNumber: process.env.TWILIO_WHATSAPP_NUMBER,
    businessApiUrl: process.env.WHATSAPP_BUSINESS_API_URL,
    businessApiKey: process.env.WHATSAPP_BUSINESS_API_KEY
  }
});

// File upload configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, process.env.UPLOAD_DIRECTORY || './uploads');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.UPLOAD_MAX_SIZE) || 10485760 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = (process.env.ALLOWED_FILE_TYPES || 'image/jpeg,image/png,video/mp4').split(',');
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type'));
    }
  }
});

// Middleware
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(process.env.UPLOAD_DIRECTORY || './uploads'));

// Authentication middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
    req.user = user;
    next();
  });
};

// Permission check middleware
const checkPermission = (permission) => {
  return async (req, res, next) => {
    try {
      const result = await pool.query(
        `SELECT r.permissions 
         FROM users u 
         JOIN roles r ON u.role = r.name 
         WHERE u.id = $1`,
        [req.user.id]
      );

      if (result.rows.length === 0) {
        return res.status(403).json({ error: 'User not found' });
      }

      const permissions = result.rows[0].permissions;
      if (!permissions[permission]) {
        return res.status(403).json({ error: 'Insufficient permissions' });
      }

      next();
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  };
};

// =====================
// AUTH ROUTES
// =====================

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const result = await pool.query(
      'SELECT id, email, password_hash, name, role, active FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = result.rows[0];

    if (!user.active) {
      return res.status(403).json({ error: 'Account inactive' });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Update last login
    await pool.query('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = $1', [user.id]);

    // Generate tokens
    const accessToken = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRY || '7d' }
    );

    res.json({
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, name, role, inviteToken } = req.body;

    // Verify invite token (if required)
    // ... implementation

    const passwordHash = await bcrypt.hash(password, parseInt(process.env.BCRYPT_ROUNDS) || 12);

    const result = await pool.query(
      `INSERT INTO users (email, password_hash, name, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, name, role`,
      [email, passwordHash, name, role || 'Cleaner']
    );

    res.status(201).json({ user: result.rows[0] });
  } catch (error) {
    if (error.code === '23505') {
      res.status(409).json({ error: 'Email already exists' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

// =====================
// TURNOVER JOB ROUTES
// =====================

app.get('/api/jobs', authenticateToken, async (req, res) => {
  try {
    const { status, propertyId, assignedTo, date } = req.query;
    
    let query = `
      SELECT tj.*, p.name as property_name, p.address,
             b.guest_name, b.booking_reference,
             u.name as assigned_to_name
      FROM turnover_jobs tj
      JOIN properties p ON tj.property_id = p.id
      LEFT JOIN bookings b ON tj.booking_id = b.id
      LEFT JOIN users u ON tj.assigned_to = u.id
      WHERE 1=1
    `;
    
    const params = [];
    let paramCount = 1;

    if (status) {
      query += ` AND tj.status = $${paramCount}`;
      params.push(status);
      paramCount++;
    }

    if (propertyId) {
      query += ` AND tj.property_id = $${paramCount}`;
      params.push(propertyId);
      paramCount++;
    }

    if (assignedTo) {
      query += ` AND tj.assigned_to = $${paramCount}`;
      params.push(assignedTo);
      paramCount++;
    }

    if (date) {
      query += ` AND tj.turnover_date = $${paramCount}`;
      params.push(date);
      paramCount++;
    }

    query += ' ORDER BY tj.turnover_date ASC, tj.deadline ASC';

    const result = await pool.query(query, params);
    res.json({ jobs: result.rows });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/jobs/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const jobResult = await pool.query(
      `SELECT tj.*, p.name as property_name, p.address,
              b.guest_name, b.booking_reference, b.check_in, b.check_out,
              u.name as assigned_to_name
       FROM turnover_jobs tj
       JOIN properties p ON tj.property_id = p.id
       LEFT JOIN bookings b ON tj.booking_id = b.id
       LEFT JOIN users u ON tj.assigned_to = u.id
       WHERE tj.id = $1`,
      [id]
    );

    if (jobResult.rows.length === 0) {
      return res.status(404).json({ error: 'Job not found' });
    }

    const job = jobResult.rows[0];

    // Get checklist
    const checklistResult = await pool.query(
      `SELECT * FROM turnover_checklist_items 
       WHERE job_id = $1 
       ORDER BY display_order`,
      [id]
    );

    // Get media
    const mediaResult = await pool.query(
      'SELECT * FROM job_media WHERE job_id = $1 ORDER BY uploaded_at DESC',
      [id]
    );

    // Get notes
    const notesResult = await pool.query(
      `SELECT jn.*, u.name as user_name 
       FROM job_notes jn
       JOIN users u ON jn.user_id = u.id
       WHERE jn.job_id = $1 
       ORDER BY jn.created_at DESC`,
      [id]
    );

    res.json({
      job,
      checklist: checklistResult.rows,
      media: mediaResult.rows,
      notes: notesResult.rows
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.patch('/api/jobs/:id/status', authenticateToken, checkPermission('updateJobStatus'), async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const result = await pool.query(
      `UPDATE turnover_jobs 
       SET status = $1, 
           updated_at = CURRENT_TIMESTAMP,
           started_at = CASE WHEN status = 'needs-cleaning' AND $1 = 'in-progress' THEN CURRENT_TIMESTAMP ELSE started_at END,
           completed_at = CASE WHEN $1 = 'completed' THEN CURRENT_TIMESTAMP ELSE completed_at END
       WHERE id = $2
       RETURNING *`,
      [status, id]
    );

    res.json({ job: result.rows[0] });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/jobs/:id/media', authenticateToken, checkPermission('uploadMedia'), upload.single('file'), async (req, res) => {
  try {
    const { id } = req.params;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const result = await pool.query(
      `INSERT INTO job_media (job_id, media_type, file_path, file_size, mime_type, uploaded_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        id,
        file.mimetype.startsWith('image') ? 'photo' : 'video',
        file.path,
        file.size,
        file.mimetype,
        req.user.id
      ]
    );

    res.json({ media: result.rows[0] });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================
// INVENTORY ROUTES
// =====================

app.get('/api/inventory/:propertyId', authenticateToken, async (req, res) => {
  try {
    const { propertyId } = req.params;

    const result = await pool.query(
      `SELECT pi.*, i.name as item_name, ic.name as category_name
       FROM property_inventory pi
       JOIN inventory_items i ON pi.item_id = i.id
       JOIN inventory_categories ic ON i.category_id = ic.id
       WHERE pi.property_id = $1
       ORDER BY ic.display_order, i.name`,
      [propertyId]
    );

    res.json({ inventory: result.rows });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/inventory/adjust', authenticateToken, checkPermission('adjustInventory'), async (req, res) => {
  try {
    const { propertyId, itemId, change, reason } = req.body;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Update inventory
      const updateResult = await client.query(
        `UPDATE property_inventory 
         SET current_count = GREATEST(0, current_count + $1),
             updated_at = CURRENT_TIMESTAMP
         WHERE property_id = $2 AND item_id = $3
         RETURNING *`,
        [change, propertyId, itemId]
      );

      // Log transaction
      await client.query(
        `INSERT INTO inventory_transactions 
         (property_id, item_id, change_amount, new_count, reason, user_id)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [propertyId, itemId, change, updateResult.rows[0].current_count, reason, req.user.id]
      );

      await client.query('COMMIT');
      res.json({ inventory: updateResult.rows[0] });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================
// INTEGRATION ROUTES
// =====================

app.post('/api/integrations/tokeet/sync', authenticateToken, async (req, res) => {
  try {
    const result = await integrationManager.syncViaTokeet(pool);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/integrations/tokeet/webhook', async (req, res) => {
  try {
    // Verify webhook signature
    // ... implementation

    const result = await integrationManager.tokeet.handleCheckoutWebhook(req.body, pool);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================
// NOTIFICATION ROUTES
// =====================

app.post('/api/notifications/subscribe', authenticateToken, async (req, res) => {
  try {
    const { subscription } = req.body;
    await notificationService.registerPushSubscription(req.user.id, subscription, pool);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================
// START SERVER
// =====================

// Scheduled jobs
const notificationScheduler = new NotificationScheduler(notificationService, pool);
notificationScheduler.start(15); // Check every 15 minutes

// Tokeet sync (if enabled)
if (process.env.ENABLE_TOKEET_INTEGRATION === 'true') {
  cron.schedule(process.env.TOKEET_SYNC_INTERVAL || '0 */2 * * *', async () => {
    console.log('Running Tokeet sync...');
    try {
      await integrationManager.syncViaTokeet(pool);
      console.log('Tokeet sync completed');
    } catch (error) {
      console.error('Tokeet sync failed:', error);
    }
  });
}

app.listen(PORT, () => {
  console.log(`Operations Hub server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  notificationScheduler.stop();
  pool.end();
  process.exit(0);
});

module.exports = app;