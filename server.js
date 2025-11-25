require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const http = require('http');
const socketIO = require('socket.io');

// Import routes
const routes = require('./src/routes');
const appRoutes = require('./src/routes/app.routes');
const publicRoutes = require('./src/routes/public.routes');
const errorHandler = require('./src/middleware/errorHandler');
const { verifyToken } = require('./src/utils/jwt');
const ChatService = require('./src/services/chatService');
const db = require('./src/config/database');
const {
  ROOT_NOTIFICATION_ROOM
} = require('./src/config/constants');

const app = express();
const server = http.createServer(app);
const io = socketIO(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Export io instance for use in services
const socketConfig = require('./src/config/socket');
socketConfig.setIO(io);

const PORT = process.env.PORT || 3000;

// Initialize Zrok Service (if enabled)
const zrokService = require('./src/services/zrokService');
const ZROK_ENABLED = process.env.ZROK_ENABLED === 'true';

// Initialize Chat Service
const chatService = new ChatService(io);
app.set('chatService', chatService);

const ensureRootNotificationsTable = async () => {
  try {
    await db.run(`
      CREATE TABLE IF NOT EXISTS root_notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        admin_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        severity TEXT DEFAULT 'info',
        link TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);
    console.log('✓ root_notifications table ready');
  } catch (error) {
    console.error('Failed to ensure root_notifications table', error);
  }
};

const ensurePasswordResetTable = async () => {
  try {
    await db.run(`
      CREATE TABLE IF NOT EXISTS password_resets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        email TEXT NOT NULL,
        otp_hash TEXT NOT NULL,
        expires_at DATETIME NOT NULL,
        verified INTEGER DEFAULT 0,
        reset_token TEXT,
        reset_token_expires DATETIME,
        consumed INTEGER DEFAULT 0,
        attempts INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    await db.run('CREATE INDEX IF NOT EXISTS idx_password_resets_email ON password_resets(email)');
    await db.run('CREATE INDEX IF NOT EXISTS idx_password_resets_token ON password_resets(reset_token)');
    console.log('✓ password_resets table ready');
  } catch (error) {
    console.error('Failed to ensure password_resets table', error);
  }
};

const ensureWalletDepositsTable = async () => {
  try {
    await db.run(`
      CREATE TABLE IF NOT EXISTS wallet_deposits (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        amount REAL NOT NULL,
        order_code TEXT UNIQUE NOT NULL,
        provider TEXT DEFAULT 'vietqr',
        bank_code TEXT,
        payment_url TEXT,
        status TEXT CHECK(status IN ('pending', 'paid', 'failed', 'expired')) DEFAULT 'pending',
        expires_at DATETIME,
        vnp_transaction_no TEXT,
        vnp_response_code TEXT,
        paid_at DATETIME,
        metadata TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);
    console.log('✓ wallet_deposits table ready');
  } catch (error) {
    console.error('Failed to ensure wallet_deposits table', error);
  }
};

const ensureTaskEvidenceColumns = async () => {
  try {
    const taskColumns = await db.query('PRAGMA table_info(tasks)');
    const hasStartImages = taskColumns.some((column) => column.name === 'start_images');
    if (!hasStartImages) {
      await db.run('ALTER TABLE tasks ADD COLUMN start_images TEXT');
      console.log('✓ start_images column added to tasks');
    }
  } catch (error) {
    console.error('Failed to ensure task evidence columns', error);
  }
};

const ensureAdminWalletsTable = async () => {
  try {
    await db.run(`
      CREATE TABLE IF NOT EXISTS admin_wallets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        total_revenue REAL DEFAULT 0,
        total_commission REAL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // Initialize admin wallet if it doesn't exist
    const existing = await db.get('SELECT * FROM admin_wallets LIMIT 1');
    if (!existing) {
      await db.run('INSERT INTO admin_wallets (total_revenue, total_commission) VALUES (0, 0)');
    }
    
    console.log('✓ admin_wallets table ready');
  } catch (error) {
    console.error('Failed to ensure admin_wallets table', error);
  }
};

const ensureTaskAssignmentColumns = async () => {
  try {
    const assignmentColumns = await db.query('PRAGMA table_info(task_assignments)');
    const hasUpdatedAt = assignmentColumns.some((column) => column.name === 'updated_at');
    if (!hasUpdatedAt) {
      // SQLite doesn't allow DEFAULT CURRENT_TIMESTAMP in ALTER TABLE
      // So we add the column without default, then update existing rows
      await db.run('ALTER TABLE task_assignments ADD COLUMN updated_at DATETIME');
      
      // Set updated_at for existing rows (use created_at if available, otherwise current timestamp)
      const hasCreatedAt = assignmentColumns.some((column) => column.name === 'created_at');
      if (hasCreatedAt) {
        await db.run('UPDATE task_assignments SET updated_at = created_at WHERE updated_at IS NULL');
      } else {
        await db.run('UPDATE task_assignments SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL');
      }
      
      console.log('✓ updated_at column added to task_assignments');
    }
  } catch (error) {
    console.error('Failed to ensure task assignment columns', error);
  }
};

ensureRootNotificationsTable();
ensurePasswordResetTable();
ensureWalletDepositsTable();
ensureTaskEvidenceColumns();
ensureTaskAssignmentColumns();
ensureAdminWalletsTable();

// Middleware
app.use(cors());
// Workers upload base64 images when starting/completing tasks, so accept larger payloads
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));
app.use(morgan('dev'));

// Static files
app.use(express.static('public'));

// Attach Socket.IO to request
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Socket.IO Authentication & Connection
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  
  if (!token) {
    return next(new Error('Authentication error'));
  }

  try {
    const decoded = verifyToken(token);
    socket.userId = decoded.userId;
    socket.userType = decoded.type;
    next();
  } catch (error) {
    next(new Error('Authentication error'));
  }
});

io.on('connection', (socket) => {
  console.log(`User id=${socket.userId} (${socket.userType}) connected`);

  // Register user as online
  chatService.userConnected(socket.userId, socket.id);

  // Join user's personal room & global notification room
  socket.join(`user_${socket.userId}`);
  socket.join(ROOT_NOTIFICATION_ROOM);

  // Send initial data to the connected user
  socket.emit('connected', {
    userId: socket.userId,
    onlineUsers: chatService.getOnlineUsersList()
  });

  // user is online
  io.emit('user_status', { userId: socket.userId, isOnline: true });

  // Handle send message event
  socket.on('send_message', async (data) => {
    try {
      const messageData = {
        sender_id: socket.userId,
        receiver_id: data.receiver_id,
        content: data.content,
        task_id: data.task_id || null,
        attachment: data.attachment || null
      };

      await chatService.sendMessage(messageData);
    } catch (error) {
      socket.emit('error', {
        message: 'Failed to send message',
        error: error.message
      });
    }
  });

  // Handle typing indicator
  socket.on('typing', ({ recipientId, isTyping }) => {
    chatService.handleTyping(socket.userId, recipientId, isTyping);
  });

  // Handle mark as read
  socket.on('mark_read', async ({ senderId }) => {
    try {
      await chatService.markAsRead(senderId, socket.userId);
    } catch (error) {
      socket.emit('error', {
        message: 'Failed to mark messages as read',
        error: error.message
      });
    }
  });

  // Handle load conversation
  socket.on('load_conversation', async ({ otherUserId, taskId, limit = 10, offset = 0 }) => {
    try {
      const messages = await chatService.loadConversation(
        socket.userId,
        otherUserId,
        taskId,
        limit,
        offset
      );
      socket.emit('conversation_loaded', { messages });
    } catch (error) {
      socket.emit('error', { message: 'Failed to load conversation' });
    }
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    console.log(`User ${socket.userId} disconnected`);
    chatService.userDisconnected(socket.userId);

    // user is offline
    io.emit('user_status', { userId: socket.userId, isOnline: false });
  });

  // Handle errors
  socket.on('error', (error) => {
    console.error(`Socket error for user ${socket.userId}:`, error);
  });
});

// API Routes
app.use('/api/app', appRoutes);
app.use('/api', routes);

// Public page routes
app.use('/', publicRoutes);

// Error handler (must be last)
app.use(errorHandler);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Start server
server.listen(PORT, async () => {
  console.log(`
╔═══════════════════════════════════════════════════
║   TaskMaster API Server Running       
║   Port: ${PORT}                           
║   Environment: ${process.env.NODE_ENV || 'development'}              
║   Socket.IO: Enabled ✓                 
╚═══════════════════════════════════════════════════
  `);

  // Start Zrok tunnel if enabled
  if (ZROK_ENABLED) {
    try {
      const publicUrl = await zrokService.startTunnel(PORT, 'public');
      if (publicUrl) {
        // Update environment variables for webhook and OAuth
        process.env.APP_URL = publicUrl;
        process.env.BACKEND_URL = publicUrl;
        // Also update FRONTEND_URL if not explicitly set (since frontend and backend share the same URL)
        if (!process.env.FRONTEND_URL || process.env.FRONTEND_URL === 'http://localhost:3000') {
          process.env.FRONTEND_URL = publicUrl;
        }
        
        console.log(`
╔═══════════════════════════════════════════════════
║   Zrok Tunnel Active
║   Public URL: ${publicUrl}
║   Webhook URL: ${publicUrl}/api/payments/vietqr/webhook
║   Google OAuth Callback: ${publicUrl}/api/auth/google/callback
╚═══════════════════════════════════════════════════
        `);
      }
    } catch (error) {
      console.error('Failed to start Zrok tunnel:', error.message);
      console.log('Server will continue running on localhost only');
    }
  }
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  if (ZROK_ENABLED) {
    await zrokService.stopTunnel();
  }
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully...');
  if (ZROK_ENABLED) {
    await zrokService.stopTunnel();
  }
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

module.exports = app;