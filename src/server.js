require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const { connectDb } = require('./config/db');
const { createApp } = require('./app');

const PORT = process.env.PORT || 5000;

const start = async () => {
  await connectDb(process.env.MONGO_URI);
  const app = createApp({
    mongoUri: process.env.MONGO_URI,
    sessionSecret: process.env.SESSION_SECRET,
    clientOrigin: process.env.CLIENT_ORIGIN
  });

  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: process.env.CLIENT_ORIGIN, credentials: true }
  });

  io.on('connection', (socket) => {
    socket.on('join:workspace', (workspaceId) => {
      if (workspaceId) socket.join(workspaceId.toString());
    });
  });

  app.set('io', io);

  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

start();
