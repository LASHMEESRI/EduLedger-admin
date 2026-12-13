import cors from 'cors';
import express from 'express';
import { connectDB, getDbState } from './config/db.ts';
import { sanitizeMiddleware } from './middleware/auth.ts';
import adminRoutes from './routes/adminRoutes.ts';
import authRoutes from './routes/authRoutes.ts';
import publicRoutes from './routes/publicRoutes.ts';
import staffAuthRoutes from './routes/staffAuthRoutes.ts';
import staffPortalRoutes from './routes/staffPortalRoutes.ts';

const app = express();

app.set('trust proxy', 1);

const envOrigins = (process.env.CORS_ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const allowedOrigins = new Set<string>([
  ...(process.env.APP_URL?.trim() ? [process.env.APP_URL.trim()] : []),
  ...(process.env.LEARNSPHERE_URL?.trim() ? [process.env.LEARNSPHERE_URL.trim()] : []),
  ...(process.env.LEARNSPHERE_USER_URL?.trim() ? [process.env.LEARNSPHERE_USER_URL.trim()] : []),
  ...envOrigins,
]);

const publicReadOnlyCors = cors({
  origin: '*',
  methods: ['GET', 'OPTIONS'],
  credentials: false,
});

const isPublicReadOnlyGet = (req: express.Request): boolean => {
  const isGetOrOptions = req.method === 'GET' || req.method === 'OPTIONS';
  if (!isGetOrOptions) return false;

  if (
    req.path === '/api/public/courses' ||
    /^\/api\/public\/courses\/[^/]+$/.test(req.path)
  ) return true;

  if (req.path === '/api/public/reviews') return true;

  if (req.path.startsWith('/api/public/certificates/verify/')) return true;

  return false;
};

const restrictedCors = cors({
  origin: (origin, callback) => {
    if (!origin) {
      callback(null, true);
      return;
    }

    if (
      allowedOrigins.has(origin) ||
      /^https?:\/\/localhost(:\d+)?$/.test(origin) ||
      /^https:\/\/[a-zA-Z0-9-]+\.run\.app$/.test(origin)
    ) {
      callback(null, true);
      return;
    }

    callback(new Error('Origin not allowed by CORS policy'));
  },
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
});

app.use((req, res, next) => {
  if (isPublicReadOnlyGet(req)) {
    publicReadOnlyCors(req, res, next);
    return;
  }
  restrictedCors(req, res, next);
});

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(sanitizeMiddleware);

// Health check remains available even if MongoDB is disconnected.
app.get('/api/health', (_req, res) => {
  const db = getDbState();

  res.json({
    success: true,
    service: 'learnsphere-admin-api',
    dbConnected: db.connected,
    dbConfigured: db.configured,
    dbError: db.error,
  });
});

// Connect MongoDB before processing API requests.
// Vercel may reuse warm function instances and the existing connection.
app.use('/api', async (req, res, next) => {
  try {
    const connected = await connectDB();

    if (!connected) {
      res.status(503).json({
        success: false,
        code: 'DB_UNAVAILABLE',
        message: 'Database connection failed. Check the MONGODB_URI environment variable.',
      });
      return;
    }

    next();
  } catch (error) {
    console.error('MongoDB connection error:', error);
    res.status(503).json({
      success: false,
      code: 'DB_UNAVAILABLE',
      message: 'Unable to connect to the database.',
    });
  }
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/staff-auth', staffAuthRoutes);
app.use('/api/staff-portal', staffPortalRoutes);
app.use('/api/public', publicRoutes);
app.use('/api', adminRoutes);

// API 404 fallback
app.use('/api/*', (_req, res) => {
  res.status(404).json({
    success: false,
    message: 'API endpoint not found.',
  });
});

// Global error handler
app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error('Unhandled server error:', err.message);
    res.status(500).json({
      success: false,
      message: 'Internal server error.',
    });
  }
);

export default app;
