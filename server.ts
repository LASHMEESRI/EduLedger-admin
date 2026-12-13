import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB, getDbState } from './server/config/db.ts';
import { sanitizeMiddleware } from './server/middleware/auth.ts';
import adminRoutes from './server/routes/adminRoutes.ts';
import authRoutes from './server/routes/authRoutes.ts';
import publicRoutes from './server/routes/publicRoutes.ts';
import staffAuthRoutes from './server/routes/staffAuthRoutes.ts';
import staffPortalRoutes from './server/routes/staffPortalRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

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
    if (req.path === '/api/public/courses' || /^\/api\/public\/courses\/[^/]+$/.test(req.path)) {
      return true;
    }
    if (req.path === '/api/public/reviews') {
      return true;
    }
    if (req.path.startsWith('/api/public/certificates/verify/')) {
      return true;
    }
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

  // Health & MongoDB Atlas connectivity check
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

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/staff-auth', staffAuthRoutes);
  app.use('/api/staff-portal', staffPortalRoutes);
  app.use('/api/public', publicRoutes);
  app.use('/api', adminRoutes);

  // API 404 fallback
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ success: false, message: 'API endpoint not found.' });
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

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LearnSphere Admin Portal running on http://0.0.0.0:${PORT}`);
    void connectDB();
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
