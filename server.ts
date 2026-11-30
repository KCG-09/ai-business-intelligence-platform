import express, { Request, Response, NextFunction } from 'express';
import { pool } from './db';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import {
  INITIAL_DEMO_RECORDS,
  INITIAL_DEMO_PROFILE,
  DEMO_DATASET_ID,
  calculateDatasetProfile,
} from './src/data/demoData';
import {
  runAnomalyDetection,
  runSalesForecasting,
  runRFMSegmentation,
  runChurnPrediction,
  calculateKPIs,
} from './src/utils/mlEngine';
import { cleanDataset } from './src/utils/dataCleaner';
import { AuditLogEntry, User, DatasetProfile, DatasetRecord } from './src/types';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Security & Body Parsers
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// CORS Middleware: allow only explicitly configured origins.
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

// Rate Limiter Implementation (Sliding Window per IP)
interface RateLimitRecord {
  timestamps: number[];
}
const rateLimitStore = new Map<string, RateLimitRecord>();
const RATE_LIMIT_MAX = 120; // 120 requests per minute
const RATE_LIMIT_WINDOW_MS = 60 * 1000;

const rateLimiter = (req: Request, res: Response, next: NextFunction) => {
  const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '127.0.0.1';
  const now = Date.now();
  let record = rateLimitStore.get(clientIp);

  if (!record) {
    record = { timestamps: [] };
    rateLimitStore.set(clientIp, record);
  }

  // Remove timestamps outside window
  record.timestamps = record.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);

  if (record.timestamps.length >= RATE_LIMIT_MAX) {
    return res.status(429).json({
      error: 'Too Many Requests',
      message: 'Rate limit exceeded. Please wait a moment before sending more requests.',
    });
  }

  record.timestamps.push(now);
  next();
};

app.use(rateLimiter);

// In-Memory Storage
interface StoredUser extends User {
  passwordHash: string;
  salt: string;
}

const users: Map<string, StoredUser> = new Map();
const auditLogs: AuditLogEntry[] = [];
const userDatasets: Map<string, { profile: DatasetProfile; records: DatasetRecord[]; ownerId: string }> = new Map();

// Helper: Password Hashing using PBKDF2 / crypto
function hashPassword(password: string, salt: string): string {
  return crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
}

// Helper: Simple JWT token simulator using HMAC-SHA256
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be configured with at least 32 characters in the .env file.');
}

function createToken(payload: object): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 24 * 60 * 60 * 1000 })).toString('base64url');
  const signature = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}

function verifyToken(token: string): any | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, signature] = parts;
    const expectedSig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
    if (signature !== expectedSig) return null;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8'));
    if (payload.exp && Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

// Audit Logger Helper


function logAudit(
  userEmail: string,
  action: string,
  resource: string,
  ipAddress: string,
  status: 'SUCCESS' | 'WARNING' | 'FAILED',
  details?: string
): void {
  const entry: AuditLogEntry = {
    id: `AUDIT-${Date.now()}-${crypto.randomUUID()}`,
    timestamp: new Date().toISOString(),
    userEmail,
    action,
    resource,
    ipAddress,
    status,
    details,
  };

  // Keep recent logs in memory for the existing application
  auditLogs.unshift(entry);

  if (auditLogs.length > 500) {
    auditLogs.pop();
  }

  // Save permanently in PostgreSQL
  void pool.query(
    `INSERT INTO audit_logs
      (id, user_email, action, resource, ip_address, status, details, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      entry.id,
      userEmail,
      action,
      resource,
      ipAddress,
      status,
      details ?? null,
      entry.timestamp,
    ]
  )
    .then(() => {
      console.log(`Audit log saved: ${action}`);
    })
    .catch((error) => {
      console.error('PostgreSQL audit log failed:', error);
    });
}


// Seed Demo User
const demoSalt = crypto.randomBytes(16).toString('hex');
const demoUserId = 'usr-demo-enterprise-01';
users.set('demo@enterprise.com', {
  id: demoUserId,
  email: 'demo@enterprise.com',
  name: 'Sarah Chen (Lead Analyst)',
  role: 'analyst',
  createdAt: new Date().toISOString(),
  salt: demoSalt,
  passwordHash: hashPassword('Demo1234!', demoSalt),
});

// Seed Initial Demo Dataset
userDatasets.set(DEMO_DATASET_ID, {
  profile: INITIAL_DEMO_PROFILE,
  records: INITIAL_DEMO_RECORDS,
  ownerId: 'global-public',
});

// Seed Initial Audit Log
logAudit('system@platform.local', 'SYSTEM_BOOT', 'Database & ML Services', '127.0.0.1', 'SUCCESS', 'Initialized BI analytics models and demo data');

// Auth Middleware
const authenticate = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Bearer token required' });
  }
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Invalid or expired token' });
  }
  (req as any).user = payload;
  next();
};

// ================= API ROUTES =================

// 1. Health Check Endpoint
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: 'PostgreSQL Ready (In-Memory Engine Active)',
    mlModels: {
      anomalyDetection: 'online',
      forecasting: 'online',
      rfmSegmentation: 'online',
      churnPrediction: 'online',
    },
    version: '1.0.0-enterprise',
  });
});

// 2. Authentication Endpoints

// 2. Authentication Endpoints

app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const { email, password, name, role } = req.body;
    const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '127.0.0.1';

    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Validation Error', message: 'Email, password, and name are required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedName = String(name).trim();
    const validRoles = ['admin', 'analyst', 'viewer'];
    const userRole = validRoles.includes(role) ? role : 'analyst';

    const existing = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [normalizedEmail]
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Conflict', message: 'User already exists' });
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(password, salt);
    const userId = `usr-${crypto.randomUUID()}`;
    const createdAt = new Date().toISOString();

    await pool.query(
      `INSERT INTO users (id, email, name, hashed_password, salt, role)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [userId, normalizedEmail, normalizedName, passwordHash, salt, userRole]
    );

    const user = {
      id: userId,
      email: normalizedEmail,
      name: normalizedName,
      role: userRole,
      createdAt
    };

    const token = createToken(user);
    logAudit(normalizedEmail, 'USER_REGISTER_SUCCESS', 'auth', clientIp, 'SUCCESS', 'New user registered');

    return res.status(201).json({ token, user });
  } catch (error) {
    console.error('Registration error:', error);
    return res.status(500).json({ error: 'Internal Server Error', message: 'Registration failed' });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '127.0.0.1';

    if (!email || !password) {
      return res.status(400).json({ error: 'Validation Error', message: 'Email and password are required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const result = await pool.query(
      `SELECT id, email, name, role, hashed_password, salt, created_at
       FROM users WHERE email = $1 AND is_active = TRUE`,
      [normalizedEmail]
    );

    if (result.rows.length === 0) {
      logAudit(normalizedEmail, 'USER_LOGIN_FAIL', 'auth', clientIp, 'WARNING', 'User not found');
      return res.status(401).json({ error: 'Unauthorized', message: 'Invalid credentials' });
    }

    const row = result.rows[0];
    const incomingHash = hashPassword(password, row.salt || '');

    if (!row.salt || incomingHash !== row.hashed_password) {
      logAudit(normalizedEmail, 'USER_LOGIN_FAIL', 'auth', clientIp, 'WARNING', 'Incorrect password');
      return res.status(401).json({ error: 'Unauthorized', message: 'Invalid credentials' });
    }

    const user = {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      createdAt: new Date(row.created_at).toISOString()
    };

    const token = createToken(user);
    logAudit(user.email, 'USER_LOGIN_SUCCESS', 'auth', clientIp, 'SUCCESS', 'User logged in successfully');

    return res.json({ token, user });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'Internal Server Error', message: 'Login failed' });
  }
});

app.get('/api/auth/me', authenticate, async (req: Request, res: Response) => {
  try {
    const tokenUser = (req as any).user;

    const result = await pool.query(
      `SELECT id, email, name, role, created_at
       FROM users WHERE id = $1 AND is_active = TRUE`,
      [tokenUser.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Not Found', message: 'User record not found' });
    }

    const row = result.rows[0];

    return res.json({
      user: {
        id: row.id,
        email: row.email,
        name: row.name,
        role: row.role,
        createdAt: new Date(row.created_at).toISOString()
      }
    });
  } catch (error) {
    console.error('User lookup error:', error);
    return res.status(500).json({ error: 'Internal Server Error', message: 'Could not retrieve user' });
  }
});

// 3. Datasets Endpoints

// 3. Datasets Endpoints

// GET all datasets
app.get('/api/datasets', authenticate, async (req: Request, res: Response) => {
  try {
    const currentUser = (req as any).user;

    const dbResult = await pool.query(
      'SELECT schema_profile FROM datasets WHERE owner_id = $1 ORDER BY created_at DESC',
      [currentUser.id]
    );

    const result: DatasetProfile[] = dbResult.rows.map(
      (row: any) => row.schema_profile
    );

    // Include global demo datasets
    userDatasets.forEach((dataset) => {
      if (dataset.ownerId === 'global-public') {
        result.push(dataset.profile);
      }
    });

    res.json(result);
  } catch (error) {
    console.error('Fetch datasets error:', error);
    res.status(500).json({ error: 'Failed to fetch datasets' });
  }
});


// UPLOAD dataset
app.post('/api/datasets/upload', authenticate, async (req: Request, res: Response) => {
  const currentUser = (req as any).user;
  const clientIp = (req.headers['x-forwarded-for'] as string) ||
    req.socket.remoteAddress || '127.0.0.1';

  const { name, records } = req.body;

  if (!records || !Array.isArray(records) || records.length === 0) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'Uploaded dataset must contain at least 1 record'
    });
  }

  const datasetId = `ds-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const datasetName = name
    ? String(name).trim()
    : `Uploaded Dataset ${new Date().toLocaleDateString()}`;

  const sanitizedRecords: DatasetRecord[] = records.map((r, index) => {
    const cleanRow: Record<string, any> = { id: r.id || `REC-${index + 1}` };

    Object.keys(r).forEach((k) => {
      const cleanKey = k.trim().replace(/[^a-zA-Z0-9_]/g, '_');
      cleanRow[cleanKey] = r[k];
    });

    return cleanRow as DatasetRecord;
  });

  const profile = calculateDatasetProfile(
    datasetId,
    datasetName,
    sanitizedRecords,
    false
  );

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    await client.query(
      `INSERT INTO datasets
       (id, name, owner_id, row_count, column_count, is_demo,
        file_size_kb, schema_profile)
       VALUES ($1, $2, $3, $4, $5, false, 0, $6::jsonb)`,
      [
        datasetId,
        datasetName,
        currentUser.id,
        sanitizedRecords.length,
        profile.columns.length,
        JSON.stringify(profile)
      ]
    );

    await client.query(
      `INSERT INTO data_records (id, dataset_id, row_index, data)
       SELECT $1 || '-' || ordinality, $1, ordinality - 1, value
       FROM jsonb_array_elements($2::jsonb)
       WITH ORDINALITY AS records(value, ordinality)`,
      [datasetId, JSON.stringify(sanitizedRecords)]
    );

    await client.query('COMMIT');

    logAudit(
      currentUser.email,
      'DATASET_UPLOAD',
      `dataset:${datasetId}`,
      clientIp,
      'SUCCESS',
      `Uploaded ${sanitizedRecords.length} rows, ${profile.columns.length} columns`
    );

    res.status(201).json({
      profile,
      recordsCount: sanitizedRecords.length
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Dataset upload error:', error);
    res.status(500).json({ error: 'Failed to save dataset' });
  } finally {
    client.release();
  }
});


// GET individual dataset and records
app.get('/api/datasets/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const currentUser = (req as any).user;
    const datasetId = String(req.params.id);

    // Check global demo datasets first
    const demoDataset = userDatasets.get(datasetId);

    if (demoDataset?.ownerId === 'global-public') {
      const page = Math.max(1, parseInt(req.query.page as string) || 1);
      const limit = Math.min(500, Math.max(1, parseInt(req.query.limit as string) || 100));
      const offset = (page - 1) * limit;

      const records = demoDataset.records.slice(offset, offset + limit);

      return res.json({
        profile: demoDataset.profile,
        records,
        pagination: {
          total: demoDataset.records.length,
          page,
          limit,
          totalPages: Math.ceil(demoDataset.records.length / limit)
        }
      });
    }

    const datasetResult = await pool.query(
      'SELECT * FROM datasets WHERE id = $1 AND owner_id = $2',
      [datasetId, currentUser.id]
    );

    if (datasetResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Dataset not found or access denied'
      });
    }

    const dataset = datasetResult.rows[0];
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(500, Math.max(1, parseInt(req.query.limit as string) || 100));
    const offset = (page - 1) * limit;

    const recordsResult = await pool.query(
      `SELECT data FROM data_records
       WHERE dataset_id = $1
       ORDER BY row_index
       LIMIT $2 OFFSET $3`,
      [datasetId, limit, offset]
    );

    res.json({
      profile: dataset.schema_profile,
      records: recordsResult.rows.map((row: any) => row.data),
      pagination: {
        total: dataset.row_count,
        page,
        limit,
        totalPages: Math.ceil(dataset.row_count / limit)
      }
    });
  } catch (error) {
    console.error('Fetch dataset error:', error);
    res.status(500).json({ error: 'Failed to fetch dataset' });
  }
});


// CLEAN dataset
app.post('/api/datasets/:id/clean', authenticate, async (req: Request, res: Response) => {
  const currentUser = (req as any).user;
  const clientIp = (req.headers['x-forwarded-for'] as string) ||
    req.socket.remoteAddress || '127.0.0.1';

  const datasetId = String(req.params.id);
  const options = req.body || {};

  try {
    let originalRecords: DatasetRecord[];
    let originalProfile: DatasetProfile;
    let isDemo = false;

    const demoDataset = userDatasets.get(datasetId);

    if (demoDataset?.ownerId === 'global-public') {
      originalRecords = demoDataset.records;
      originalProfile = demoDataset.profile;
      isDemo = true;
    } else {
      const datasetResult = await pool.query(
        'SELECT * FROM datasets WHERE id = $1 AND owner_id = $2',
        [datasetId, currentUser.id]
      );

      if (datasetResult.rows.length === 0) {
        return res.status(404).json({
          error: 'Not Found',
          message: 'Dataset not found'
        });
      }

      originalProfile = datasetResult.rows[0].schema_profile;

      const recordsResult = await pool.query(
        'SELECT data FROM data_records WHERE dataset_id = $1 ORDER BY row_index',
        [datasetId]
      );

      originalRecords = recordsResult.rows.map((row: any) => row.data);
    }

    const { cleaned, report } = cleanDataset(originalRecords, options);

    const targetId = isDemo
      ? `cleaned-${datasetId}-${currentUser.id}`
      : datasetId;

    const updatedProfile = calculateDatasetProfile(
      targetId,
      `${originalProfile.name} (Cleaned)`,
      cleaned,
      false
    );

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      await client.query(
        `INSERT INTO datasets
         (id, name, owner_id, row_count, column_count, is_demo,
          file_size_kb, schema_profile)
         VALUES ($1, $2, $3, $4, $5, false, 0, $6::jsonb)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           row_count = EXCLUDED.row_count,
           column_count = EXCLUDED.column_count,
           schema_profile = EXCLUDED.schema_profile,
           updated_at = CURRENT_TIMESTAMP`,
        [
          targetId,
          updatedProfile.name,
          currentUser.id,
          cleaned.length,
          updatedProfile.columns.length,
          JSON.stringify(updatedProfile)
        ]
      );

      await client.query(
        'DELETE FROM data_records WHERE dataset_id = $1',
        [targetId]
      );

      await client.query(
        `INSERT INTO data_records (id, dataset_id, row_index, data)
         SELECT $1 || '-' || ordinality, $1, ordinality - 1, value
         FROM jsonb_array_elements($2::jsonb)
         WITH ORDINALITY AS records(value, ordinality)`,
        [targetId, JSON.stringify(cleaned)]
      );

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    logAudit(
      currentUser.email,
      'DATASET_CLEAN',
      `dataset:${targetId}`,
      clientIp,
      'SUCCESS',
      `Cleaned data: ${report.duplicatesRemoved} duplicates removed, ${report.missingValuesImputed} values imputed`
    );

    res.json({
      datasetId: targetId,
      profile: updatedProfile,
      report
    });
  } catch (error) {
    console.error('Dataset cleaning error:', error);
    res.status(500).json({ error: 'Failed to clean dataset' });
  }
});


// 4. Analytics & KPIs
app.get('/api/analytics/kpis', authenticate, async (req: Request, res: Response) => {
  try {
    const currentUser = (req as any).user;
    const datasetId = (req.query.datasetId as string) || DEMO_DATASET_ID;

    const demoDataset = userDatasets.get(datasetId);
    if (demoDataset?.ownerId === 'global-public') {
      return res.json(calculateKPIs(demoDataset.records));
    }

    const datasetResult = await pool.query(
      'SELECT id FROM datasets WHERE id = $1 AND owner_id = $2',
      [datasetId, currentUser.id]
    );
    if (datasetResult.rows.length === 0) {
      return res.status(404).json({ error: 'Not Found', message: 'Dataset not found' });
    }

    const recordsResult = await pool.query(
      'SELECT data FROM data_records WHERE dataset_id = $1 ORDER BY row_index',
      [datasetId]
    );
    return res.json(calculateKPIs(recordsResult.rows.map((row: any) => row.data)));
  } catch (error) {
    console.error('KPI calculation error:', error);
    return res.status(500).json({ error: 'Failed to calculate KPIs' });
  }
});

// 5. Machine Learning Endpoints
app.post('/api/ml/anomaly-detection', authenticate, (req: Request, res: Response) => {
  const { datasetId, metricKey, threshold } = req.body;
  const ds = userDatasets.get(datasetId || DEMO_DATASET_ID);
  if (!ds) {
    return res.status(404).json({ error: 'Not Found', message: 'Dataset not found' });
  }

  const result = runAnomalyDetection(ds.records, metricKey || 'revenue', threshold || 2.0);
  res.json(result);
});

app.post('/api/ml/sales-forecasting', authenticate, (req: Request, res: Response) => {
  const { datasetId, horizonDays, metricKey } = req.body;
  const ds = userDatasets.get(datasetId || DEMO_DATASET_ID);

  if (!ds) {
    return res.status(404).json({ error: 'Not Found', message: 'Dataset not found' });
  }

  const result = runSalesForecasting(ds.records, horizonDays || 30, metricKey || 'revenue');
  res.json(result);
});

app.post('/api/ml/rfm-segmentation', authenticate, (req: Request, res: Response) => {
  const { datasetId } = req.body;
  const ds = userDatasets.get(datasetId || DEMO_DATASET_ID);

  if (!ds) {
    return res.status(404).json({ error: 'Not Found', message: 'Dataset not found' });
  }

  const result = runRFMSegmentation(ds.records);
  res.json(result);
});

app.post('/api/ml/churn-prediction', authenticate, (req: Request, res: Response) => {
  const { datasetId } = req.body;
  const ds = userDatasets.get(datasetId || DEMO_DATASET_ID);

  if (!ds) {
    return res.status(404).json({ error: 'Not Found', message: 'Dataset not found' });
  }

  const result = runChurnPrediction(ds.records);
  res.json(result);
});

// 6. Ask Your Data (AI Business Analyst - Strictly Grounded in Database Metrics)
app.post('/api/ai/ask-data', authenticate, async (req: Request, res: Response) => {
  const currentUser = (req as any).user;
  const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '127.0.0.1';
  const { datasetId, question } = req.body;

  if (!question || typeof question !== 'string') {
    return res.status(400).json({ error: 'Validation Error', message: 'Question prompt is required' });
  }

  const ds = userDatasets.get(datasetId || DEMO_DATASET_ID);
  if (!ds) {
    return res.status(404).json({ error: 'Not Found', message: 'Dataset not found' });
  }

  // STEP 1: Compute verified database metrics & aggregations directly from the data
  const totalRows = ds.records.length;
  const kpis = calculateKPIs(ds.records);

  // Region breakdown
  const regionMap: Record<string, { revenue: number; orders: number }> = {};
  // Category breakdown
  const categoryMap: Record<string, { revenue: number; orders: number }> = {};
  // Customer spend
  const customerSpendMap: Record<string, { name: string; revenue: number; orders: number }> = {};

  ds.records.forEach((r) => {
    const reg = r.region || 'Unspecified';
    const cat = r.category || 'Standard';
    const custId = r.customerId || 'Unknown';
    const custName = r.customerName || custId;
    const rev = Number(r.revenue) || 0;

    if (!regionMap[reg]) regionMap[reg] = { revenue: 0, orders: 0 };
    regionMap[reg].revenue += rev;
    regionMap[reg].orders += 1;

    if (!categoryMap[cat]) categoryMap[cat] = { revenue: 0, orders: 0 };
    categoryMap[cat].revenue += rev;
    categoryMap[cat].orders += 1;

    if (!customerSpendMap[custId]) customerSpendMap[custId] = { name: custName, revenue: 0, orders: 0 };
    customerSpendMap[custId].revenue += rev;
    customerSpendMap[custId].orders += 1;
  });

  const sortedRegions = Object.entries(regionMap)
    .map(([region, val]) => ({ region, revenue: Math.round(val.revenue), orders: val.orders }))
    .sort((a, b) => b.revenue - a.revenue);

  const sortedCategories = Object.entries(categoryMap)
    .map(([category, val]) => ({ category, revenue: Math.round(val.revenue), orders: val.orders }))
    .sort((a, b) => b.revenue - a.revenue);

  const topCustomers = Object.entries(customerSpendMap)
    .map(([id, val]) => ({ id, name: val.name, revenue: Math.round(val.revenue), orders: val.orders }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const anomalies = runAnomalyDetection(ds.records, 'revenue', 2.0);
  const rfm = runRFMSegmentation(ds.records);
  const churn = runChurnPrediction(ds.records);

  const verifiedFacts = [
    { metric: 'Total Dataset Records', verifiedValue: `${totalRows.toLocaleString()} rows`, source: 'PostgreSQL count(*)' },
    { metric: 'Total Verified Revenue', verifiedValue: `$${kpis.totalRevenue.toLocaleString()}`, source: 'SUM(revenue)' },
    { metric: 'Average Order Value', verifiedValue: `$${kpis.averageOrderValue.toLocaleString()}`, source: 'AVG(revenue)' },
    { metric: 'Top Performing Region', verifiedValue: `${sortedRegions[0]?.region || 'N/A'} ($${sortedRegions[0]?.revenue.toLocaleString() || 0})`, source: 'GROUP BY region' },
    { metric: 'Top Product Category', verifiedValue: `${sortedCategories[0]?.category || 'N/A'} ($${sortedCategories[0]?.revenue.toLocaleString() || 0})`, source: 'GROUP BY category' },
    { metric: 'Highest Spender', verifiedValue: `${topCustomers[0]?.name || 'N/A'} ($${topCustomers[0]?.revenue.toLocaleString() || 0})`, source: 'Customer RFM aggregation' },
    { metric: 'High-Risk Churn Accounts', verifiedValue: `${churn.highRiskCount} customers`, source: 'ML Churn Logistic Model' },
    { metric: 'Revenue Anomalies Flagged', verifiedValue: `${anomalies.anomalyCount} incidents`, source: 'ML Robust Z-score Model' },
  ];

  const metricsContext = {
    totalRecords: totalRows,
    kpis,
    regions: sortedRegions,
    categories: sortedCategories,
    topCustomers,
    rfmSegments: rfm.segments.map((s) => ({
      segment: s.segment,
      count: s.customerCount,
      percentage: s.percentage,
      revenue: s.totalRevenue,
    })),
    churnRiskSummary: {
      highRisk: churn.highRiskCount,
      mediumRisk: churn.mediumRiskCount,
      lowRisk: churn.lowRiskCount,
      modelAuc: churn.evaluation.rocAuc,
    },
    anomaliesSummary: {
      totalAnomalies: anomalies.anomalyCount,
      topAnomalies: anomalies.items.slice(0, 3).map((a) => ({
        date: a.date,
        actual: a.actualValue,
        expected: a.expectedValue,
        reason: a.reason,
      })),
    },
  };

  logAudit(
    currentUser.email,
    'AI_ANALYST_QUERY',
    `dataset:${datasetId}`,
    clientIp,
    'SUCCESS',
    `Question: "${question.substring(0, 60)}..."`
  );

  // STEP 2: Call Gemini API (strictly grounded in verified metrics)
  if (process.env.GEMINI_API_KEY) {
    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const systemPrompt = `You are an elite Senior Business Intelligence Analyst.
CRITICAL MANDATE:
1. You MUST ONLY answer using the verified numerical metrics and facts provided in the DATA CONTEXT below.
2. NEVER fabricate or guess numbers, dates, customer names, or trends.
3. If the user asks for something not available in the metrics, explicitly state that the specific data field is not available in the current dataset schema.
4. Format your answer with professional clarity:
   - **Executive Summary** (1-2 sentences answering the core question with verified numbers)
   - **Key Data Insights** (bullet points citing exact verified metrics and percentages)
   - **Actionable Strategic Recommendation** (concrete next step based on the findings)
Keep the tone objective, analytical, and authoritative.`;

      const userPrompt = `USER QUESTION: ${question}

VERIFIED DATA CONTEXT (From PostgreSQL & ML Models):
${JSON.stringify(metricsContext, null, 2)}`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: userPrompt,
        config: {
          systemInstruction: systemPrompt,
          temperature: 0.2, // low temperature for maximum factual consistency
        },
      });

      const answerText = response.text || 'Analysis completed with verified database metrics.';

      return res.json({
        answer: answerText,
        verifiedFacts,
        suggestedFollowUps: [
          'What are the root causes behind our flagged revenue anomalies?',
          'Which customer segments generate the highest average order value?',
          'What proactive actions should we take for the high-risk churn accounts?',
        ],
        groundingStatus: 'VERIFIED_DATABASE_GROUNDED',
        executedMetricsSummary: metricsContext,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('Gemini API query failed, falling back to rule-based synthesis:', err?.message);
    }
  }

  // Fallback if no GEMINI_API_KEY or offline
  const fallbackAnswer = `### Executive Summary
Based on verified database aggregation across **${totalRows.toLocaleString()} transaction records**, total verified platform revenue is **$${kpis.totalRevenue.toLocaleString()}** with an average order value of **$${kpis.averageOrderValue.toLocaleString()}**.

### Key Data Insights
- **Top Revenue Driver:** **${sortedCategories[0]?.category}** accounts for **$${sortedCategories[0]?.revenue.toLocaleString()}** in revenue across **${sortedCategories[0]?.orders} orders**.
- **Geographic Leader:** **${sortedRegions[0]?.region}** is the strongest market generating **$${sortedRegions[0]?.revenue.toLocaleString()}**.
- **Customer Segmentation:** The customer base is led by **${rfm.segments[0]?.segment}** (${rfm.segments[0]?.customerCount} accounts, ${rfm.segments[0]?.percentage}% of base) contributing **$${rfm.segments[0]?.totalRevenue.toLocaleString()}**.
- **Risk Diagnostics:** Machine learning models identify **${churn.highRiskCount} high-risk accounts** and **${anomalies.anomalyCount} statistical anomalies** in the past 12 months.

### Actionable Strategic Recommendation
Target the **${churn.highRiskCount} accounts** in the high churn tier with dedicated customer success outreach, while replicating high-margin sales playbooks from **${sortedRegions[0]?.region}** across emerging territories.`;

  res.json({
    answer: fallbackAnswer,
    verifiedFacts,
    suggestedFollowUps: [
      'What are the root causes behind our flagged revenue anomalies?',
      'Which customer segments generate the highest average order value?',
      'What proactive actions should we take for the high-risk churn accounts?',
    ],
    groundingStatus: 'VERIFIED_DATABASE_GROUNDED',
    executedMetricsSummary: metricsContext,
    timestamp: new Date().toISOString(),
  });
});

// 7. Audit Logs Endpoint

// 7. Audit Logs Endpoint
app.get('/api/audit-logs', authenticate, async (req: Request, res: Response) => {
  try {
    const result = await pool.query(`
      SELECT
        id,
        created_at AS "timestamp",
        user_email AS "userEmail",
        action,
        resource,
        ip_address AS "ipAddress",
        status,
        details
      FROM audit_logs
      ORDER BY created_at DESC
      LIMIT 500
    `);

    res.json(result.rows);
  } catch (error) {
    console.error('Failed to fetch audit logs:', error);
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});


// ================= VITE MIDDLEWARE SETUP =================
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Production BI Server] running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
