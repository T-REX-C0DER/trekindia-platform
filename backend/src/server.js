import http from 'http';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { subscribe } from './controllers/emailController.js';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import authRoutes      from './routes/authRoutes.js';
import profileRoutes   from './routes/profileRoutes.js';
import trekRoutes      from './routes/trekRoutes.js';
import stateRoutes     from './routes/stateRoutes.js';
import districtRoutes  from './routes/districtRoutes.js';
import gearRoutes      from './routes/gearRoutes.js';
import communityRoutes from './routes/communityRoutes.js';
import aiRoutes        from './routes/aiRoutes.js';
import sosRoutes       from './routes/sosRoutes.js';
import offlineRoutes   from './routes/offlineRoutes.js';
import { errorMiddleware } from './middleware/errorMiddleware.js';
import { runMigrations }  from './config/initDb.js';

// Kafka KRaft & WebSocket Modules
import kafkaCoordinator from './kafka/coordinator.js';
import wsManager from './websocket/wsServer.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../../');

const app = express();
const PORT = process.env.PORT || 5000;

// Create standard Node.js HTTP server to support both Express & WebSockets
const server = http.createServer(app);

if (!process.env.SESSION_SECRET) throw new Error('Set SESSION_SECRET before starting TrekIndia.');
if (process.env.NODE_ENV === 'production' && !process.env.CLIENT_URL) throw new Error('Set CLIENT_URL to the live website origin.');
await runMigrations();

// CORS configuration
const clientUrl = process.env.CLIENT_URL;
const allowedOrigins = process.env.NODE_ENV === 'production' ? [] : [
  `http://localhost:${PORT}`,
  `http://127.0.0.1:${PORT}`,
  'http://127.0.0.1:5000',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5500',
  'http://127.0.0.1:5500'
];

if (clientUrl && !allowedOrigins.includes(clientUrl)) {
  allowedOrigins.push(new URL(clientUrl).origin);
}

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('CORS policy: origin not allowed by TrekIndia security config.'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Core Middlewares
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// Serve /profile to profile.html
app.get('/profile', (req, res) => {
  res.sendFile(path.join(rootDir, 'profile.html'));
});

// Serve /community to community.html
app.get('/community', (req, res) => {
  res.sendFile(path.join(rootDir, 'community.html'));
});

// Serve /messages to dedicated full-screen messaging page
app.get('/messages', (req, res) => {
  res.sendFile(path.join(rootDir, 'messages.html'));
});


// Only expose the public site. The project root also contains database dumps and server code.
const publicFiles = [
  'index.html', 'info.html', 'auth.html', 'community.html', 'messages.html', 'profile.html', 'trek-detail.html',
  'main.js', 'trail-picker.js', 'auth.js', 'auth-client.js', 'community.js', 'messages.js', 'profile.js', 'trek-detail.js',
  'ai-ecosystem.js', 'trek-api.js', 'map.js', 'offline-storage.js', 'sw.js', 'treks.json',
  'style.css', 'auth.css', 'community.css', 'messages.css', 'profile.css', 'trek-detail.css',
  'ai-ecosystem.css', 'map.css', 'fonts.css', 'Nature.jpg', 'auth_bg.jpg',
  'whitebg_logo_processed.png', 'darkbg_logo_processed.png', 'community_gallery_1_1784286796919.png',
  'trek_pin_parvati_1784286774167.png', 'trek_roopkund_1784286741949.png',
  'trek_valley_flowers_1784286752079.png', 'why_trekindia_1784286784839.png'
];
app.get('/', (req, res) => res.sendFile(path.join(rootDir, 'index.html')));
for (const file of publicFiles) {
  app.get('/' + file, (req, res) => res.sendFile(path.join(rootDir, file)));
}
for (const library of ['leaflet', 'leaflet.markercluster']) {
  app.use('/vendor/' + library, express.static(path.join(rootDir, 'node_modules', library, 'dist')));
}
app.get('/vendor/lucide.min.js', (req, res) => res.sendFile(path.join(rootDir, 'node_modules/lucide/dist/umd/lucide.min.js')));
for (const family of ['@fontsource-variable/inter', '@fontsource-variable/manrope', '@fontsource/instrument-serif']) {
  app.use('/fonts/' + family.split('/')[1], express.static(path.join(rootDir, 'node_modules', family, 'files')));
}

// Health Check API
app.get('/api/health', (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'TrekIndia API is active.',
    kafka: kafkaCoordinator.getStatus(),
    websocket: {
      online_users_count: wsManager.getOnlineUserIds().length
    }
  });
});

// Protected Test Route & User Search
import { requireAuth, requireRole } from './middleware/authMiddleware.js';
import * as communityController from './controllers/communityController.js';
import * as profileController from './controllers/profileController.js';

app.get('/api/users/me', requireAuth, (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.user
  });
});

app.get('/api/users/me/adventure-map', requireAuth, profileController.getAdventureMap);
app.get('/api/users/search', requireAuth, communityController.searchUsers);

// Authentication V1 Routes
app.use('/api/auth', authRoutes);
app.post('/api/newsletter', rateLimit({ windowMs: 60000, max: 10 }), subscribe);

// Profile API Routes
app.use('/api/profile', profileRoutes);

// Trek API Routes
app.use('/api/treks', trekRoutes);

// State API Routes
app.use('/api/states', stateRoutes);

// District API Routes
app.use('/api/districts', districtRoutes);

// Gear API Routes
app.use('/api/gear', gearRoutes);

// Community API Routes
app.use('/api/community', communityRoutes);

// AI Ecosystem Routes
app.use('/api/ai', aiRoutes);

// Internal Visual Ingestion Route
import * as aiController from './controllers/aiController.js';
app.post('/api/internal/visual/posts/:postId/process', requireRole('admin'), aiController.processPostVisuals);

// Emergency SOS Routes
app.use('/api/sos', sosRoutes);

// Offline Companion Routes
app.use('/api/offline', offlineRoutes);

// Centralized Error Handling Middleware
app.use(errorMiddleware);

// Initialize WebSocket Manager on HTTP Server
wsManager.init(server, allowedOrigins);

// Start Kafka Coordinator (Auto-discovery, probe, and reconnect)
kafkaCoordinator.start();

// Graceful Shutdown handling
async function gracefulShutdown(signal) {
  console.log(`\n[Server] Received ${signal}. Starting graceful shutdown...`);
  try {
    await kafkaCoordinator.stop();
    server.close(() => {
      console.log('✅ [Server] HTTP and WebSocket servers closed.');
      process.exit(0);
    });
  } catch (err) {
    console.error('Error during shutdown:', err);
    process.exit(1);
  }
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// Start Server
server.listen(PORT, process.env.HOST, () => {
  console.log(`====================================================`);
  console.log(`🚀 TrekIndia Server running on http://localhost:${PORT}`);
  console.log(`   Community Hub:     http://localhost:${PORT}/community`);
  console.log(`   WebSocket Server:  ws://localhost:${PORT}/ws/messages`);
  console.log(`   Profile Dashboard: http://localhost:${PORT}/profile`);
  console.log(`   Healthcheck:       http://localhost:${PORT}/api/health`);
  console.log(`====================================================`);
});

export default app;
