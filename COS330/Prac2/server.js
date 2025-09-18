const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const multer = require('multer');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const cors = require('cors');
const { body, validationResult } = require('express-validator');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(64).toString('hex');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
      scriptSrcAttr: ["'unsafe-inline'"],
      fontSrc: ["'self'", "https://cdnjs.cloudflare.com"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"]
    }
  }
}));
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many authentication attempts, please try again later.'
});

const db = new sqlite3.Database('secureus.db');

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    surname TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT DEFAULT 'Guest',
    approved INTEGER DEFAULT 0,
    mfa_secret TEXT,
    mfa_enabled INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename TEXT NOT NULL,
    original_name TEXT NOT NULL,
    file_type TEXT NOT NULL,
    file_path TEXT NOT NULL,
    encrypted INTEGER DEFAULT 0,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users (id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    action TEXT NOT NULL,
    endpoint TEXT NOT NULL,
    ip_address TEXT,
    user_agent TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    success INTEGER DEFAULT 1,
    details TEXT,
    FOREIGN KEY (user_id) REFERENCES users (id)
  )`);

  const adminEmail = 'admin@secureus.com';
  const adminPassword = 'Admin123!';
  
  db.get('SELECT id FROM users WHERE email = ?', [adminEmail], (err, row) => {
    if (!row) {
      bcrypt.hash(adminPassword, 10, (err, hash) => {
        if (!err) {
          db.run(`INSERT INTO users (name, surname, email, password_hash, role, approved) 
                   VALUES (?, ?, ?, ?, ?, ?)`, 
                 ['Admin', 'User', adminEmail, hash, 'Admin', 1]);
          console.log(`Default admin created: ${adminEmail} / ${adminPassword}`);
        }
      });
    }
  });
});

const dirs = ['uploads/images', 'uploads/documents', 'uploads/confidential'];
dirs.forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const type = req.body.type || 'documents';
    cb(null, `uploads/${type}`);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const type = req.body.type;
    if (type === 'images' && !file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image files allowed for images'));
    }
    if (type === 'documents' && !['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'].includes(file.mimetype)) {
      return cb(new Error('Only PDF, DOC, DOCX, and TXT files allowed for documents'));
    }
    if (type === 'confidential' && file.mimetype !== 'text/plain') {
      return cb(new Error('Only text files allowed for confidential documents'));
    }
    cb(null, true);
  }
});

function encryptWithPassword(text, password) {
  try {
    const salt = crypto.randomBytes(32);
    const key = crypto.pbkdf2Sync(password, salt, 10000, 32, 'sha512');
    const iv = crypto.randomBytes(16);
    
    const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    return salt.toString('hex') + ':' + iv.toString('hex') + ':' + encrypted;
  } catch (error) {
    console.error('Encryption error:', error.message);
    throw new Error('Failed to encrypt content');
  }
}

function decryptWithPassword(encryptedData, password) {
  try {
    const parts = encryptedData.split(':');
    if (parts.length !== 3) {
      throw new Error('Invalid encrypted data format');
    }
    
    const salt = Buffer.from(parts[0], 'hex');
    const iv = Buffer.from(parts[1], 'hex');
    const encryptedText = parts[2];
    
    const key = crypto.pbkdf2Sync(password, salt, 10000, 32, 'sha512');
    
    const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
    let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    console.error('Decryption error:', error.message);
    throw new Error('Invalid password or corrupted data');
  }
}

app.use((req, res, next) => {
  const originalJson = res.json;
  const originalStatus = res.status;
  let statusCode = 200;
  let responseData = null;

  res.status = function(code) {
    statusCode = code;
    return originalStatus.call(this, code);
  };

  res.json = function(data) {
    responseData = data;
    
    const logData = {
      user_id: req.user ? req.user.id : null,
      action: req.method,
      endpoint: req.path,
      ip_address: req.ip,
      user_agent: req.get('User-Agent'),
      success: statusCode >= 200 && statusCode < 400 ? 1 : 0,
      details: JSON.stringify({ 
        query: req.query, 
        statusCode: statusCode,
        error: statusCode >= 400 ? (data?.error || data?.message || 'Error') : null
      })
    };

    if ((req.path === '/login' || req.path === '/verify') && statusCode >= 400) {
      const timestamp = new Date().toISOString();
      const errorMsg = data?.error || data?.message || 'Unknown error';
      console.log(`\n🚨 FAILED LOGIN ATTEMPT - ${timestamp}`);
      console.log(`   Endpoint: ${req.path}`);
      console.log(`   IP Address: ${req.ip}`);
      console.log(`   Status Code: ${statusCode}`);
      console.log(`   Error: ${errorMsg}`);
      console.log(`   User Agent: ${req.get('User-Agent')}`);
      console.log('─'.repeat(60));
    }

    db.run(`INSERT INTO audit_logs (user_id, action, endpoint, ip_address, user_agent, success, details) 
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
           [logData.user_id, logData.action, logData.endpoint, logData.ip_address, logData.user_agent, logData.success, logData.details]);
    
    return originalJson.call(this, data);
  };
  
  next();
});

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
}

function optionalAuthenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    req.user = { role: 'Guest' };
    return next();
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      req.user = { role: 'Guest' };
    } else {
      req.user = user;
    }
    next();
  });
}

function requireRole(roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

const PERMISSIONS = {
  'Admin': {
    'images': ['create', 'read', 'write', 'delete'],
    'documents': ['create', 'read', 'write', 'delete'],
    'confidential': ['create', 'read', 'write', 'delete']
  },
  'Manager': {
    'images': ['create', 'read', 'write', 'delete'],
    'documents': ['create', 'read', 'write', 'delete'],
    'confidential': ['create', 'read', 'write']
  },
  'User': {
    'images': ['create', 'read', 'write'],
    'documents': ['create', 'read', 'write'],
    'confidential': ['read']
  },
  'Guest': {
    'images': ['read'],
    'documents': [],
    'confidential': []
  }
};

function checkPermission(resource, action) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const userPermissions = PERMISSIONS[req.user.role];
    if (!userPermissions || !userPermissions[resource] || !userPermissions[resource].includes(action)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    next();
  };
}


app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/register', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/two_factor', authenticateToken, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/dashboard', authenticateToken, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/images_page', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/documents_page', authenticateToken, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/confidential_page', authenticateToken, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/manage_page', authenticateToken, requireRole(['Admin', 'Manager']), (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/analytics_page', authenticateToken, requireRole(['Admin', 'Manager']), (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.post('/register', authLimiter, [
  body('name').trim().isLength({ min: 2 }).escape(),
  body('surname').trim().isLength({ min: 2 }).escape(),
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8 }).matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, surname, email, password } = req.body;

    db.get('SELECT id FROM users WHERE email = ?', [email], async (err, row) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      if (row) {
        return res.status(400).json({ error: 'User already exists' });
      }

      const saltRounds = 12;
      const passwordHash = await bcrypt.hash(password, saltRounds);

      db.run(`INSERT INTO users (name, surname, email, password_hash) VALUES (?, ?, ?, ?)`,
             [name, surname, email, passwordHash], function(err) {
        if (err) {
          return res.status(500).json({ error: 'Failed to create user' });
        }

        res.json({ 
          message: 'User registered successfully. Please wait for admin approval.',
          userId: this.lastID 
        });
      });
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/two_factor', authLimiter, authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    const secret = speakeasy.generateSecret({
      name: `SecureRUS (${req.user.email})`,
      issuer: 'SecureRUS'
    });

    const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url);

    db.run('UPDATE users SET mfa_secret = ? WHERE id = ?', [secret.base32, userId], (err) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to setup MFA' });
      }

      res.json({
        qrCode: qrCodeUrl,
        secret: secret.base32,
        message: 'Scan the QR code with your authenticator app'
      });
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/verify_mfa_setup', authLimiter, authenticateToken, (req, res) => {
  const { token } = req.body;
  const userId = req.user.id;

  if (!token) {
    return res.status(400).json({ error: 'MFA token required' });
  }

  db.get('SELECT mfa_secret FROM users WHERE id = ?', [userId], (err, row) => {
    if (err || !row) {
      return res.status(500).json({ error: 'User not found' });
    }

    const verified = speakeasy.totp.verify({
      secret: row.mfa_secret,
      encoding: 'base32',
      token: token,
      window: 2
    });

    if (verified) {
      db.run('UPDATE users SET mfa_enabled = 1 WHERE id = ?', [userId], (err) => {
        if (err) {
          return res.status(500).json({ error: 'Failed to enable MFA' });
        }
        res.json({ message: 'MFA enabled successfully' });
      });
    } else {
      res.status(400).json({ error: 'Invalid MFA token' });
    }
  });
});

app.post('/login', authLimiter, [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      if (!user.approved) {
        return res.status(403).json({ error: 'Account pending approval' });
      }

      const validPassword = await bcrypt.compare(password, user.password_hash);
      if (!validPassword) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      if (user.mfa_enabled) {
        const tempToken = jwt.sign({ 
          id: user.id, 
          email: user.email, 
          mfa_pending: true 
        }, JWT_SECRET, { expiresIn: '10m' });

        res.json({ 
          message: 'MFA verification required',
          tempToken: tempToken,
          requiresMFA: true 
        });
      } else {
        const token = jwt.sign({ 
          id: user.id, 
          email: user.email, 
          role: user.role 
        }, JWT_SECRET, { expiresIn: '24h' });

        res.json({ 
          message: 'Login successful',
          token: token,
          user: { 
            id: user.id, 
            email: user.email, 
            name: user.name, 
            surname: user.surname, 
            role: user.role 
          }
        });
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/verify', authLimiter, [
  body('token').notEmpty(),
  body('mfaCode').notEmpty()
], (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { token, mfaCode } = req.body;

    jwt.verify(token, JWT_SECRET, (err, decoded) => {
      if (err || !decoded.mfa_pending) {
        return res.status(401).json({ error: 'Invalid or expired token' });
      }

      db.get('SELECT * FROM users WHERE id = ?', [decoded.id], (err, user) => {
        if (err || !user) {
          return res.status(500).json({ error: 'User not found' });
        }

        const verified = speakeasy.totp.verify({
          secret: user.mfa_secret,
          encoding: 'base32',
          token: mfaCode,
          window: 2
        });

        if (verified) {
          const fullToken = jwt.sign({ 
            id: user.id, 
            email: user.email, 
            role: user.role 
          }, JWT_SECRET, { expiresIn: '24h' });

          res.json({ 
            message: 'Login successful',
            token: fullToken,
            user: { 
              id: user.id, 
              email: user.email, 
              name: user.name, 
              surname: user.surname, 
              role: user.role 
            }
          });
        } else {
          res.status(401).json({ error: 'Invalid MFA code' });
        }
      });
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/manage', authenticateToken, requireRole(['Admin', 'Manager']), (req, res) => {
  db.all('SELECT id, name, surname, email, role, approved, created_at FROM users ORDER BY created_at DESC', (err, users) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json({ users });
  });
});

app.post('/manage/approve', authenticateToken, requireRole(['Admin', 'Manager']), [
  body('userId').isInt()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { userId } = req.body;

  db.run('UPDATE users SET approved = 1, role = ? WHERE id = ?', ['User', userId], function(err) {
    if (err) {
      return res.status(500).json({ error: 'Failed to approve user' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ message: 'User approved successfully and promoted to User role' });
  });
});

app.post('/manage/role', authenticateToken, requireRole(['Admin']), [
  body('userId').isInt(),
  body('role').isIn(['Admin', 'Manager', 'User', 'Guest'])
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { userId, role } = req.body;

  db.run('UPDATE users SET role = ? WHERE id = ?', [role, userId], function(err) {
    if (err) {
      return res.status(500).json({ error: 'Failed to assign role' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ message: 'Role assigned successfully' });
  });
});

app.post('/manage/revoke', authenticateToken, requireRole(['Admin']), [
  body('userId').isInt()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { userId } = req.body;

  db.run('UPDATE users SET approved = 0 WHERE id = ?', [userId], function(err) {
    if (err) {
      return res.status(500).json({ error: 'Failed to revoke user' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ message: 'User access revoked successfully' });
  });
});


app.all('/images', optionalAuthenticateToken, (req, res) => {
  if (req.method === 'POST' && req.get('content-type') && req.get('content-type').includes('multipart/form-data')) {
   
    checkPermission('images', 'create')(req, res, () => {
      handleFileUpload(req, res, 'images');
    });
    return;
  }

  const action = req.body.action || req.query.action;
  
  if (!action) {
    return res.status(400).json({ error: 'Action parameter required' });
  }

  switch (action) {
    case 'list':
      handleList(req, res, 'images');
      break;
    case 'create':
      checkPermission('images', 'create')(req, res, () => {
        handleFileUpload(req, res, 'images');
      });
      break;
    case 'read':
      checkPermission('images', 'read')(req, res, () => {
        handleFileRead(req, res, 'images');
      });
      break;
    case 'write':
      checkPermission('images', 'write')(req, res, () => {
        handleFileWrite(req, res, 'images');
      });
      break;
    case 'delete':
      checkPermission('images', 'delete')(req, res, () => {
        handleFileDelete(req, res, 'images');
      });
      break;
    default:
      res.status(400).json({ error: 'Invalid action' });
  }
});


app.all('/documents', authenticateToken, (req, res) => {
  
  if (req.method === 'POST' && req.get('content-type') && req.get('content-type').includes('multipart/form-data')) {
   
    checkPermission('documents', 'create')(req, res, () => {
      handleFileUpload(req, res, 'documents');
    });
    return;
  }

  const action = req.body.action || req.query.action;
  
  if (!action) {
    return res.status(400).json({ error: 'Action parameter required' });
  }

  switch (action) {
    case 'list':
      checkPermission('documents', 'read')(req, res, () => {
        handleList(req, res, 'documents');
      });
      break;
    case 'create':
      checkPermission('documents', 'create')(req, res, () => {
        handleFileUpload(req, res, 'documents');
      });
      break;
    case 'read':
      checkPermission('documents', 'read')(req, res, () => {
        handleFileRead(req, res, 'documents');
      });
      break;
    case 'write':
      checkPermission('documents', 'write')(req, res, () => {
        handleFileWrite(req, res, 'documents');
      });
      break;
    case 'delete':
      checkPermission('documents', 'delete')(req, res, () => {
        handleFileDelete(req, res, 'documents');
      });
      break;
    default:
      res.status(400).json({ error: 'Invalid action' });
  }
});


app.all('/confidential', authenticateToken, (req, res) => {
  const action = req.body.action || req.query.action;
  
  if (!action) {
    return res.status(400).json({ error: 'Action parameter required' });
  }

  
  if (['create', 'write'].includes(action)) {
    const mfaCode = req.body.mfaCode || req.query.mfaCode;
    if (!mfaCode) {
      return res.status(400).json({ error: 'MFA verification required for confidential operations' });
    }

    db.get('SELECT mfa_secret, mfa_enabled FROM users WHERE id = ?', [req.user.id], (err, user) => {
      if (err || !user || !user.mfa_enabled) {
        return res.status(500).json({ error: 'MFA not properly configured' });
      }

      const verified = speakeasy.totp.verify({
        secret: user.mfa_secret,
        encoding: 'base32',
        token: mfaCode,
        window: 2
      });

      if (!verified) {
        return res.status(401).json({ error: 'Invalid MFA code' });
      }

      proceedWithConfidentialAction();
    });
  } else {
    proceedWithConfidentialAction();
  }

  function proceedWithConfidentialAction() {
          switch (action) {
        case 'list':
          checkPermission('confidential', 'read')(req, res, () => {
            handleList(req, res, 'confidential');
          });
          break;
      case 'create':
        checkPermission('confidential', 'create')(req, res, () => {
          handleConfidentialUpload(req, res);
        });
        break;
      case 'read':
        checkPermission('confidential', 'read')(req, res, () => {
          handleConfidentialRead(req, res);
        });
        break;
      case 'write':
        checkPermission('confidential', 'write')(req, res, () => {
          handleConfidentialWrite(req, res);
        });
        break;
      case 'delete':
        checkPermission('confidential', 'delete')(req, res, () => {
          handleFileDelete(req, res, 'confidential');
        });
        break;
      default:
        res.status(400).json({ error: 'Invalid action' });
    }
  }
});

function handleList(req, res, fileType) {
  db.all(`SELECT f.*, u.name, u.surname FROM files f 
          LEFT JOIN users u ON f.created_by = u.id 
          WHERE f.file_type = ? ORDER BY f.created_at DESC`, 
         [fileType], (err, files) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json({ files });
  });
}

function handleFileUpload(req, res, fileType) {
  req.body.type = fileType;
  
  upload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const fileData = {
      filename: req.file.filename,
      original_name: req.file.originalname,
      file_type: fileType,
      file_path: req.file.path,
      created_by: req.user.id,
      encrypted: 0
    };

    db.run(`INSERT INTO files (filename, original_name, file_type, file_path, created_by, encrypted) 
            VALUES (?, ?, ?, ?, ?, ?)`,
           [fileData.filename, fileData.original_name, fileData.file_type, fileData.file_path, fileData.created_by, fileData.encrypted],
           function(err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to save file record' });
      }
      res.json({ 
        message: 'File uploaded successfully',
        fileId: this.lastID,
        filename: fileData.original_name
      });
    });
  });
}

function handleFileRead(req, res, fileType) {
  const fileId = req.body.fileId || req.query.fileId;
  
  if (!fileId) {
    return res.status(400).json({ error: 'File ID required' });
  }

  db.get('SELECT * FROM files WHERE id = ? AND file_type = ?', [fileId, fileType], (err, file) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }

    if (fs.existsSync(file.file_path)) {
      res.download(file.file_path, file.original_name);
    } else {
      res.status(404).json({ error: 'File not found on disk' });
    }
  });
}

function handleFileWrite(req, res, fileType) {
  handleFileUpload(req, res, fileType);
}

function handleFileDelete(req, res, fileType) {
  const fileId = req.body.fileId || req.query.fileId;
  
  if (!fileId) {
    return res.status(400).json({ error: 'File ID required' });
  }

  db.get('SELECT * FROM files WHERE id = ? AND file_type = ?', [fileId, fileType], (err, file) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }

    if (fs.existsSync(file.file_path)) {
      fs.unlinkSync(file.file_path);
    }

    db.run('DELETE FROM files WHERE id = ?', [fileId], function(err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to delete file record' });
      }
      res.json({ message: 'File deleted successfully' });
    });
  });
}

function handleConfidentialUpload(req, res) {
  const { content, filename, password } = req.body;
  
  if (!content || !filename || !password) {
    return res.status(400).json({ error: 'Content, filename, and password required' });
  }

  const encryptedContent = encryptWithPassword(content, password);
  const filePath = `uploads/confidential/${Date.now()}-${filename}`;

  fs.writeFileSync(filePath, encryptedContent);

  const fileData = {
    filename: path.basename(filePath),
    original_name: filename,
    file_type: 'confidential',
    file_path: filePath,
    created_by: req.user.id,
    encrypted: 1
  };

  db.run(`INSERT INTO files (filename, original_name, file_type, file_path, created_by, encrypted) 
          VALUES (?, ?, ?, ?, ?, ?)`,
         [fileData.filename, fileData.original_name, fileData.file_type, fileData.file_path, fileData.created_by, fileData.encrypted],
         function(err) {
    if (err) {
      return res.status(500).json({ error: 'Failed to save file record' });
    }
    res.json({ 
      message: 'Confidential file created successfully',
      fileId: this.lastID,
      filename: fileData.original_name
    });
  });
}

function handleConfidentialRead(req, res) {
  const fileId = req.body.fileId || req.query.fileId;
  const password = req.body.password || req.query.password;
  
  if (!fileId || !password) {
    return res.status(400).json({ error: 'File ID and password required' });
  }

  db.get('SELECT * FROM files WHERE id = ? AND file_type = ?', [fileId, 'confidential'], (err, file) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }

    if (fs.existsSync(file.file_path)) {
      try {
        const encryptedContent = fs.readFileSync(file.file_path, 'utf8');
        const decryptedContent = decryptWithPassword(encryptedContent, password);
        
        res.json({ 
          filename: file.original_name,
          content: decryptedContent,
          fileId: file.id
        });
      } catch (error) {
        console.error('Error reading/decrypting confidential file:', error.message);
        res.status(500).json({ error: 'Failed to decrypt confidential file' });
      }
    } else {
      res.status(404).json({ error: 'File not found on disk' });
    }
  });
}

function handleConfidentialWrite(req, res) {
  const { fileId, content, password } = req.body;
  
  if (!fileId || !content || !password) {
    return res.status(400).json({ error: 'File ID, content, and password required' });
  }

  db.get('SELECT * FROM files WHERE id = ? AND file_type = ?', [fileId, 'confidential'], (err, file) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }

    const encryptedContent = encryptWithPassword(content, password);
    
    fs.writeFileSync(file.file_path, encryptedContent);

    res.json({ message: 'Confidential file updated successfully' });
  });
}


app.get('/analytics', authenticateToken, requireRole(['Admin', 'Manager']), (req, res) => {
  
  db.all(`SELECT al.*, u.name, u.surname, u.email, u.role 
          FROM audit_logs al 
          LEFT JOIN users u ON al.user_id = u.id 
          ORDER BY al.timestamp DESC 
          LIMIT 1000`, (err, logs) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    const analytics = {
      totalRequests: logs.length,
      uniqueUsers: new Set(logs.filter(l => l.user_id && l.success === 1).map(l => l.user_id)).size,
      endpointStats: {},
      actionStats: {},
      hourlyActivity: {},
      anomalies: []
    };

    logs.forEach(log => {
      analytics.endpointStats[log.endpoint] = (analytics.endpointStats[log.endpoint] || 0) + 1;
      
      analytics.actionStats[log.action] = (analytics.actionStats[log.action] || 0) + 1;
      
      const hour = new Date(log.timestamp).getHours();
      analytics.hourlyActivity[hour] = (analytics.hourlyActivity[hour] || 0) + 1;
    });

    analytics.anomalies = detectAnomalies(logs);

    res.json({ logs, analytics });
  });
});

function detectAnomalies(logs) {
  const anomalies = [];
  const userActivity = {};
  const ipActivity = {};

  logs.forEach(log => {
    if (log.user_id) {
      userActivity[log.user_id] = userActivity[log.user_id] || [];
      userActivity[log.user_id].push(log);
    }
    
    if (log.ip_address && !(log.endpoint === '/login' && log.success === 0)) {
      ipActivity[log.ip_address] = ipActivity[log.ip_address] || [];
      ipActivity[log.ip_address].push(log);
    }
  });

  const failedLogins = logs.filter(log => 
    (log.endpoint === '/login' || log.endpoint === '/verify') && log.success === 0
  );
  
  if (failedLogins.length >= 3) {
    anomalies.push({
      type: 'login_failed',
      description: `Failed login attempts detected`,
      count: failedLogins.length,
      severity: 'high'
    });
  }

  Object.entries(ipActivity).forEach(([ip, requests]) => {
    if (requests.length > 50) {
      anomalies.push({
        type: 'excessive_requests',
        description: `Excessive requests from IP: ${ip}`,
        count: requests.length,
        severity: 'medium'
      });
    }
  });

  const privilegeEscalation = logs.filter(log => 
    log.endpoint === '/manage/role' && log.success === 0
  );
  
  if (privilegeEscalation.length > 3) {
    anomalies.push({
      type: 'privilege_escalation_attempts',
      description: `Multiple failed attempts to change user roles`,
      count: privilegeEscalation.length,
      severity: 'high'
    });
  }

  const unauthorizedConfidential = logs.filter(log => 
    log.endpoint === '/confidential' && log.success === 0
  );
  
  if (unauthorizedConfidential.length > 5) {
    anomalies.push({
      type: 'unauthorized_confidential_access',
      description: `Multiple failed attempts to access confidential files`,
      count: unauthorizedConfidential.length,
      severity: 'high'
    });
  }

  const loginsByUser = {};
  logs.filter(log => log.endpoint === '/login' && log.success === 1).forEach(log => {
    if (log.user_id) {
      loginsByUser[log.user_id] = loginsByUser[log.user_id] || [];
      loginsByUser[log.user_id].push(log);
    }
  });

  Object.entries(loginsByUser).forEach(([userId, logins]) => {
    const uniqueIPs = new Set(logins.map(l => l.ip_address));
    if (uniqueIPs.size > 3 && logins.length > 5) {
      anomalies.push({
        type: 'suspicious_login_pattern',
        description: `User logged in from ${uniqueIPs.size} different IPs in short timeframe`,
        user_id: userId,
        severity: 'high'
      });
    }
  });

  const confidentialAccess = logs.filter(log => 
    log.endpoint === '/confidential'
  );
  
  confidentialAccess.forEach(log => {
    const timestamp = new Date(log.timestamp);
    const saTime = new Date(timestamp.getTime() + (2 * 60 * 60 * 1000));
    const hour = saTime.getUTCHours();
    
    if (hour < 8 || hour > 18) {
      anomalies.push({
        type: 'off_hours_access',
        description: `Confidential file access outside business hours (${hour}:${saTime.getUTCMinutes().toString().padStart(2, '0')} SAST)`,
        timestamp: log.timestamp,
        user_id: log.user_id,
        severity: 'medium'
      });
    }
  });

  return anomalies;
}

app.listen(PORT, () => {
  console.log(`SecureRUS server running on port ${PORT}`);
  console.log(`Default admin: admin@secureus.com / Admin123!`);
});

module.exports = app;
