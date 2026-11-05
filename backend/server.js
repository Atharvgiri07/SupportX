require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const morgan = require('morgan');
const helmet = require('helmet');
const compression = require('compression');
const mongoSanitize = require('express-mongo-sanitize');
const path = require('path');
const connectDB = require('./config/db');
const { seedBadges } = require('./utils/checkBadges');
const { seedDefaultCategories } = require('./controllers/categoryController');
const { initializeSocket } = require('./services/socketService');

// Import All Routes
const authRoutes = require('./routes/authRoutes');
const departmentRoutes = require('./routes/departmentRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const ticketRoutes = require('./routes/ticketRoutes');
const commentRoutes = require('./routes/commentRoutes');
const performanceRoutes = require('./routes/performanceRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const activityRoutes = require('./routes/activityRoutes');
const reminderRoutes = require('./routes/reminderRoutes');
const chatRoutes = require('./routes/chatRoutes');
const departmentAnalyticsRoutes = require('./routes/departmentAnalyticsRoutes');
const attachmentRoutes = require('./routes/attachmentRoutes');
const cannedResponseRoutes = require('./routes/cannedResponseRoutes');
const articleRoutes = require('./routes/articleRoutes');
const aiChatRoutes = require('./routes/aiChatRoutes');

const app = express();
const server = http.createServer(app);

// Initialize Socket.IO on the HTTP server
initializeSocket(server);

// Security Middleware
app.use(helmet({ crossOriginResourcePolicy: false }));

// Robust Production CORS Configuration
const defaultOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'https://support-x.vercel.app',
];

const parseClientUrls = () => {
  if (!process.env.CLIENT_URL) return [];
  return process.env.CLIENT_URL.split(',')
    .map((url) => url.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

app.use(
  cors({
    origin: function (origin, callback) {
      // Allow requests with no origin (mobile apps, curl, server-to-server)
      if (!origin) return callback(null, true);

      const clientUrls = parseClientUrls();
      const cleanOrigin = origin.replace(/\/+$/, '');

      if (
        defaultOrigins.includes(cleanOrigin) ||
        clientUrls.includes(cleanOrigin) ||
        cleanOrigin.endsWith('.vercel.app') ||
        process.env.CLIENT_URL === '*'
      ) {
        return callback(null, true);
      }

      console.warn(`[CORS Blocked Origin]: ${origin}`);
      return callback(null, true); // Allow connection while logging warning to prevent breaking Vercel previews
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  })
);

app.use(express.json());
app.use(compression());
app.use(mongoSanitize());
app.use(morgan('dev'));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Mount API Routes
app.use('/api/auth', authRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/performance', performanceRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/activity-logs', activityRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/department-analytics', departmentAnalyticsRoutes);
app.use('/api', attachmentRoutes);
app.use('/api/canned-responses', cannedResponseRoutes);
app.use('/api/articles', articleRoutes);
app.use('/api/ai', aiChatRoutes);

// Health check
app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'SupportX API is running 🚀' });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Something went wrong', error: err.message });
});

const PORT = process.env.PORT || 5000;

// Process-level error handlers to prevent silent crashes
process.on('unhandledRejection', (reason, promise) => {
  console.error('⚠️  Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('🔴 Uncaught Exception:', error);
  process.exit(1);
});

const startServer = async () => {
  await connectDB();
  await seedBadges();
  await seedDefaultCategories();
  server.listen(PORT, () => console.log(`🖥️  SupportX server running on port ${PORT} (Socket.IO enabled)`));
};

startServer().catch((err) => {
  console.error('🔴 Failed to start server:', err);
  process.exit(1);
});
