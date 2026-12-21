import path from 'path';
import dotenv from 'dotenv';
dotenv.config({ path: path.resolve(__dirname, '../.env') });

import http from 'http';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { Server as SocketIOServer } from 'socket.io';
import { connectDB, disconnectDB } from '../../subhankari-database/src/config/db';
import { seedIfEmpty } from '../../subhankari-database/src/db/seed';
import documentsRouter from './routes/documents';
import authRouter from './routes/auth';
import { setupYjsSocketServer } from './services/yjsSync';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';

const PORT = Number(process.env.PORT || 5000);
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

const app = express();
const server = http.createServer(app);

const io = new SocketIOServer(server, {
  cors: {
    origin: CORS_ORIGIN.split(',').map((s) => s.trim()),
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true,
  },
  maxHttpBufferSize: 5e6,
});

app.use(
  cors({
    origin: CORS_ORIGIN.split(',').map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));

app.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'SyncDoc Backend',
    health: '/api/health',
    keepalive: '/api/keepalive',
  });
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'SyncDoc Backend',
    timestamp: new Date().toISOString(),
  });
});

// Dedicated cron-job keep-alive endpoint (keeps Render server + MongoDB Atlas warm)
app.get(['/api/keepalive', '/api/ping'], async (_req, res) => {
  const startedAt = Date.now();
  try {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
      await connectDB();
    }
    await mongoose.connection.db?.admin().ping();
    res.json({
      status: 'ok',
      service: 'SyncDoc Backend',
      mongodb: 'connected',
      dbPingMs: Date.now() - startedAt,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({
      status: 'error',
      service: 'SyncDoc Backend',
      mongodb: 'disconnected',
      message: err instanceof Error ? err.message : 'Database ping failed',
      timestamp: new Date().toISOString(),
    });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/documents', documentsRouter);
app.use(notFoundHandler);
app.use(errorHandler);

setupYjsSocketServer(io);

async function start() {
  try {
    await connectDB();
    await seedIfEmpty();

    server.listen(PORT, () => {
      console.log(`[Server] SyncDoc API + Yjs Socket.io running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('[Server] Startup failed:', err);
    process.exit(1);
  }
}

process.on('SIGINT', async () => {
  await disconnectDB();
  server.close(() => process.exit(0));
});

process.on('SIGTERM', async () => {
  await disconnectDB();
  server.close(() => process.exit(0));
});

void start();
