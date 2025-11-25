const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');

const dbPath = './taskmaster.db';

if (fs.existsSync(dbPath)) {
  fs.unlinkSync(dbPath);
  console.log('Old database deleted');
}

const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  console.log('Creating database tables...');

  // Users table
  db.run(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      type TEXT CHECK(type IN ('client', 'worker', 'admin')) NOT NULL,
      full_name TEXT,
      phone TEXT,
      avatar TEXT,
      bio TEXT,
      address TEXT,
      rating REAL DEFAULT 0,
      total_reviews INTEGER DEFAULT 0,
      balance REAL DEFAULT 0,
      is_verified INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log('Created: users');

  // Categories
  db.run(`
    CREATE TABLE categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      icon TEXT,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log('Created: categories');

  // Services
  db.run(`
    CREATE TABLE services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      icon TEXT,
      description TEXT,
      pricing_type TEXT CHECK(pricing_type IN ('hourly', 'unit')) NOT NULL,
      default_price REAL NOT NULL,
      min_hours INTEGER,
      max_hours INTEGER,
      min_unit REAL,
      is_coming_soon INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log('Created: services');

  // Service Skills (skills for each service)
  db.run(`
    CREATE TABLE service_skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      service_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      price_per_unit REAL,
      is_service_type INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE
    )
  `);
  console.log('Created: service_skills');

  // Skills
  db.run(`
    CREATE TABLE skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER,
      name TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES categories(id)
    )
  `);
  console.log('Created: skills');

  // Worker Skills
  db.run(`
    CREATE TABLE worker_skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      worker_id INTEGER NOT NULL,
      skill_id INTEGER NOT NULL,
      experience_years INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (worker_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE,
      UNIQUE(worker_id, skill_id)
    )
  `);
  console.log('Created: worker_skills');

  // Tasks
  db.run(`
    CREATE TABLE tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL,
      category_id INTEGER,
      service_id INTEGER,
      title TEXT NOT NULL,
      description TEXT,
      budget REAL NOT NULL,
      location TEXT,
      deadline DATETIME,
      scheduled_start DATETIME,
      status TEXT CHECK(status IN ('waiting', 'accepted', 'in_progress', 'completed', 'cancelled', 'disputed', 'open', 'assigned', 'pending_payment')) DEFAULT 'waiting',
      required_skills TEXT,
      attached_files TEXT,
      payment_method TEXT,
      pricing_type TEXT CHECK(pricing_type IN ('hourly', 'unit')),
      hours REAL,
      unit_amount REAL,
      actual_unit_amount REAL,
      service_skill_id INTEGER,
      completion_images TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES categories(id),
      FOREIGN KEY (service_id) REFERENCES services(id),
      FOREIGN KEY (service_skill_id) REFERENCES service_skills(id)
    )
  `);
  console.log('Created: tasks');

  // Task Applications
  db.run(`
    CREATE TABLE task_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      worker_id INTEGER NOT NULL,
      proposed_price REAL,
      cover_letter TEXT,
      estimated_days INTEGER,
      status TEXT CHECK(status IN ('pending', 'accepted', 'rejected', 'withdrawn')) DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
      FOREIGN KEY (worker_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(task_id, worker_id)
    )
  `);
  console.log('Created: task_applications');

  // Task Assignments
  db.run(`
    CREATE TABLE task_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      worker_id INTEGER NOT NULL,
      application_id INTEGER,
      agreed_price REAL NOT NULL,
      started_at DATETIME,
      completed_at DATETIME,
      client_confirmed INTEGER DEFAULT 0,
      worker_confirmed INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
      FOREIGN KEY (worker_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (application_id) REFERENCES task_applications(id)
    )
  `);
  console.log('Created: task_assignments');

  // Payments
  db.run(`
    CREATE TABLE payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      client_id INTEGER NOT NULL,
      worker_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      platform_fee REAL DEFAULT 0,
      payment_method TEXT,
      status TEXT CHECK(status IN ('pending', 'completed', 'refunded', 'failed')) DEFAULT 'pending',
      transaction_id TEXT,
      paid_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (task_id) REFERENCES tasks(id),
      FOREIGN KEY (client_id) REFERENCES users(id),
      FOREIGN KEY (worker_id) REFERENCES users(id)
    )
  `);
  console.log('Created: payments');

  // Reviews
  db.run(`
    CREATE TABLE reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      reviewer_id INTEGER NOT NULL,
      reviewee_id INTEGER NOT NULL,
      rating INTEGER CHECK(rating >= 1 AND rating <= 5) NOT NULL,
      comment TEXT,
      tags TEXT,
      is_public INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (task_id) REFERENCES tasks(id),
      FOREIGN KEY (reviewer_id) REFERENCES users(id),
      FOREIGN KEY (reviewee_id) REFERENCES users(id)
    )
  `);
  console.log('Created: reviews');

  // Conversations (NEW)
  db.run(`
    CREATE TABLE conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user1_id INTEGER NOT NULL,
      user2_id INTEGER NOT NULL,
      task_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user1_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (user2_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL,
      UNIQUE(user1_id, user2_id)
    )
  `);
  console.log('Created: conversations');

  // Messages (UPDATED)
  db.run(`
    CREATE TABLE messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL,
      sender_id INTEGER NOT NULL,
      receiver_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      task_id INTEGER,
      attachment TEXT,
      is_read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL
    )
  `);
  console.log('Created: messages');

  // Notifications
  db.run(`
    CREATE TABLE notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      title TEXT,
      content TEXT,
      link TEXT,
      is_read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);
  console.log('Created: notifications');

  // Root notifications
  db.run(`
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
  console.log('Created: root_notifications');

  // Wallet deposits
  db.run(`
    CREATE TABLE wallet_deposits (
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
  console.log('Created: wallet_deposits');

  // Transactions
  db.run(`
    CREATE TABLE transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      type TEXT CHECK(type IN ('deposit', 'withdrawal', 'payment', 'refund', 'fee')) NOT NULL,
      amount REAL NOT NULL,
      balance_after REAL,
      reference_id INTEGER,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);
  console.log('Created: transactions');

  // Worker Wallets (separate wallet types for workers)
  db.run(`
    CREATE TABLE worker_wallets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      worker_id INTEGER NOT NULL UNIQUE,
      credit_balance REAL DEFAULT 0,
      cash_balance REAL DEFAULT 0,
      maintenance_fee REAL DEFAULT 0,
      operating_capital REAL DEFAULT 0,
      total_earnings REAL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (worker_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `, (err) => {
    if (err) {
      console.error('Error:', err);
    } else {
      console.log('Created: worker_wallets');
      
      // Admin Wallets (platform revenue and commission)
      db.run(`
        CREATE TABLE admin_wallets (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          total_revenue REAL DEFAULT 0,
          total_commission REAL DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) {
          console.error('Error:', err);
        } else {
          console.log('Created: admin_wallets');
          // Initialize admin wallet with one record
          db.run(`INSERT INTO admin_wallets (total_revenue, total_commission) VALUES (0, 0)`, (err) => {
            if (err && !err.message.includes('UNIQUE')) {
              console.error('Error initializing admin wallet:', err);
            } else {
              console.log('Initialized: admin_wallets');
            }
          });
        }
        console.log('\nDatabase setup completed successfully!');
        console.log('Total tables: 20 (added services, service_skills, worker_wallets, admin_wallets tables)');
        db.close();
      });
    }
  });
});