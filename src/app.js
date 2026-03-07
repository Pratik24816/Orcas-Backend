const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { buildSession } = require('./config/session');

const authRoutes = require('./routes/auth');
const workspaceRoutes = require('./routes/workspaces');
const invitationRoutes = require('./routes/invitations');
const taskRoutes = require('./routes/tasks');
const commentRoutes = require('./routes/comments');
const emailRoutes = require('./routes/email');

const createApp = ({ mongoUri, sessionSecret, clientOrigin }) => {
  const app = express();

  app.use(express.json());
  app.use(cookieParser());
  const allowedOrigins = [clientOrigin, 'http://127.0.0.1:5173', 'http://localhost:5173'];
  app.use(
    cors({
      origin: (origin, cb) => {
        // allow non-browser requests (no origin) like curl or mobile apps
        if (!origin) return cb(null, true);
        if (allowedOrigins.includes(origin)) return cb(null, true);
        return cb(new Error('CORS not allowed'), false);
      },
      credentials: true
    })
  );

  app.use(buildSession({ mongoUri, sessionSecret }));

  app.get('/health', (_, res) => res.json({ ok: true }));

  app.use('/api/auth', authRoutes);
  app.use('/api/workspaces', workspaceRoutes);
  app.use('/api/invitations', invitationRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api', commentRoutes);
  app.use('/api', emailRoutes);

  return app;
};

module.exports = { createApp };
