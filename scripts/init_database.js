const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const bcrypt = require('bcryptjs');

const dbPath = './taskmaster.db';

// --- 1. XÓA DB CŨ & KHỞI TẠO KẾT NỐI ---
// Note: Script này sẽ xóa database cũ và tạo mới với cấu trúc đầy đủ:
// - tasks.status hỗ trợ 'pending_payment'
// - payments.worker_id cho phép NULL (để tạo payment cho task chưa có worker)
if (fs.existsSync(dbPath)) {
  try {
    fs.unlinkSync(dbPath);
    console.log('🗑️  Old database deleted.');
  } catch (err) {
    console.error('Error deleting old DB:', err);
  }
}

const db = new sqlite3.Database(dbPath);

// Helper functions để chạy SQL dạng Promise
const run = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
};

const get = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, result) => {
      if (err) reject(err);
      else resolve(result);
    });
  });
};

const all = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

// --- DỮ LIỆU MẪU ---
const firstNames = ['An', 'Bình', 'Cường', 'Dũng', 'Em', 'Giang', 'Hương', 'Hùng', 'Khánh', 'Lan', 'Minh', 'Nam', 'Oanh', 'Phúc', 'Quân', 'Sơn', 'Thảo', 'Uyên', 'Vinh', 'Yến'];
const lastNames = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng'];
const districts = ['Quận 1', 'Quận 3', 'Quận 5', 'Quận 7', 'Bình Thạnh', 'Tân Bình', 'Gò Vấp', 'Thủ Đức'];
const streets = ['Nguyễn Huệ', 'Lê Lợi', 'CMT8', 'Điện Biên Phủ', 'Nguyễn Thị Minh Khai', 'Pasteur', 'Hai Bà Trưng', 'Phan Văn Trị', 'Quang Trung'];

const getRandomItem = (arr) => arr[Math.floor(Math.random() * arr.length)];
const getRandomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

// --- MAIN FUNCTION ---
const setupDatabase = async () => {
  console.log('🚀 Starting Database Setup & Seeding (Focus on CHAT)...');
  console.log('📋 Database structure includes:');
  console.log('   - tasks.status supports "pending_payment"');
  console.log('   - payments.worker_id is nullable (for task payments without worker)');
  
  try {
    // ==========================================
    // PHẦN 1: TẠO BẢNG (Theo đúng code bạn cung cấp)
    // ==========================================
    await run(`CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL, type TEXT CHECK(type IN ('client', 'worker', 'admin')) NOT NULL, full_name TEXT, phone TEXT, avatar TEXT, bio TEXT, address TEXT, rating REAL DEFAULT 0, total_reviews INTEGER DEFAULT 0, balance REAL DEFAULT 0, is_verified INTEGER DEFAULT 0, is_active INTEGER DEFAULT 1, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)`);
    await run(`CREATE TABLE categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, description TEXT, icon TEXT, is_active INTEGER DEFAULT 1, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`);
    await run(`CREATE TABLE services (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, icon TEXT, description TEXT, pricing_type TEXT CHECK(pricing_type IN ('hourly', 'unit')) NOT NULL, default_price REAL NOT NULL, min_hours INTEGER, max_hours INTEGER, min_unit REAL, is_coming_soon INTEGER DEFAULT 0, is_active INTEGER DEFAULT 1, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)`);
    await run(`CREATE TABLE service_skills (id INTEGER PRIMARY KEY AUTOINCREMENT, service_id INTEGER NOT NULL, name TEXT NOT NULL, price_per_unit REAL, is_service_type INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE)`);
    await run(`CREATE TABLE skills (id INTEGER PRIMARY KEY AUTOINCREMENT, category_id INTEGER, name TEXT NOT NULL, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (category_id) REFERENCES categories(id))`);
    await run(`CREATE TABLE worker_skills (id INTEGER PRIMARY KEY AUTOINCREMENT, worker_id INTEGER NOT NULL, skill_id INTEGER NOT NULL, experience_years INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (worker_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE, UNIQUE(worker_id, skill_id))`);
    await run(`CREATE TABLE tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, client_id INTEGER NOT NULL, category_id INTEGER, service_id INTEGER, title TEXT NOT NULL, description TEXT, budget REAL NOT NULL, location TEXT, deadline DATETIME, scheduled_start DATETIME, status TEXT CHECK(status IN ('waiting', 'accepted', 'in_progress', 'completed', 'cancelled', 'disputed', 'open', 'assigned', 'pending_payment')) DEFAULT 'waiting', required_skills TEXT, attached_files TEXT, payment_method TEXT, pricing_type TEXT CHECK(pricing_type IN ('hourly', 'unit')), hours REAL, unit_amount REAL, actual_unit_amount REAL, service_skill_id INTEGER, start_images TEXT, completion_images TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY (category_id) REFERENCES categories(id), FOREIGN KEY (service_id) REFERENCES services(id), FOREIGN KEY (service_skill_id) REFERENCES service_skills(id))`);
    await run(`CREATE TABLE task_applications (id INTEGER PRIMARY KEY AUTOINCREMENT, task_id INTEGER NOT NULL, worker_id INTEGER NOT NULL, proposed_price REAL, cover_letter TEXT, estimated_days INTEGER, status TEXT CHECK(status IN ('pending', 'accepted', 'rejected', 'withdrawn')) DEFAULT 'pending', created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE, FOREIGN KEY (worker_id) REFERENCES users(id) ON DELETE CASCADE, UNIQUE(task_id, worker_id))`);
    await run(`CREATE TABLE task_assignments (id INTEGER PRIMARY KEY AUTOINCREMENT, task_id INTEGER NOT NULL, worker_id INTEGER NOT NULL, application_id INTEGER, agreed_price REAL NOT NULL, started_at DATETIME, completed_at DATETIME, client_confirmed INTEGER DEFAULT 0, worker_confirmed INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE, FOREIGN KEY (worker_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY (application_id) REFERENCES task_applications(id))`);
    await run(`CREATE TABLE payments (id INTEGER PRIMARY KEY AUTOINCREMENT, task_id INTEGER NOT NULL, client_id INTEGER NOT NULL, worker_id INTEGER, amount REAL NOT NULL, platform_fee REAL DEFAULT 0, payment_method TEXT, status TEXT CHECK(status IN ('pending', 'completed', 'refunded', 'failed')) DEFAULT 'pending', transaction_id TEXT, paid_at DATETIME, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (task_id) REFERENCES tasks(id), FOREIGN KEY (client_id) REFERENCES users(id), FOREIGN KEY (worker_id) REFERENCES users(id))`);
    await run(`CREATE TABLE reviews (id INTEGER PRIMARY KEY AUTOINCREMENT, task_id INTEGER NOT NULL, reviewer_id INTEGER NOT NULL, reviewee_id INTEGER NOT NULL, rating INTEGER CHECK(rating >= 1 AND rating <= 5) NOT NULL, comment TEXT, tags TEXT, is_public INTEGER DEFAULT 1, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (task_id) REFERENCES tasks(id), FOREIGN KEY (reviewer_id) REFERENCES users(id), FOREIGN KEY (reviewee_id) REFERENCES users(id))`);
    await run(`CREATE TABLE conversations (id INTEGER PRIMARY KEY AUTOINCREMENT, user1_id INTEGER NOT NULL, user2_id INTEGER NOT NULL, task_id INTEGER, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user1_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY (user2_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL, UNIQUE(user1_id, user2_id))`);
    await run(`CREATE TABLE messages (id INTEGER PRIMARY KEY AUTOINCREMENT, conversation_id INTEGER NOT NULL, sender_id INTEGER NOT NULL, receiver_id INTEGER NOT NULL, content TEXT NOT NULL, task_id INTEGER, attachment TEXT, is_read INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE, FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL)`);
    await run(`CREATE TABLE notifications (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, type TEXT NOT NULL, title TEXT, content TEXT, link TEXT, is_read INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)`);
    await run(`CREATE TABLE IF NOT EXISTS root_notifications (id INTEGER PRIMARY KEY AUTOINCREMENT, admin_id INTEGER NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL, severity TEXT DEFAULT 'info', link TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE CASCADE)`);
    await run(`CREATE TABLE wallet_deposits (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, amount REAL NOT NULL, order_code TEXT UNIQUE NOT NULL, provider TEXT DEFAULT 'vietqr', bank_code TEXT, payment_url TEXT, status TEXT CHECK(status IN ('pending', 'paid', 'failed', 'expired')) DEFAULT 'pending', expires_at DATETIME, vnp_transaction_no TEXT, vnp_response_code TEXT, paid_at DATETIME, metadata TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)`);
    await run(`CREATE TABLE transactions (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, type TEXT CHECK(type IN ('deposit', 'withdrawal', 'payment', 'refund', 'fee', 'income')) NOT NULL, amount REAL NOT NULL, balance_after REAL, reference_id INTEGER, description TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)`);
    await run(`CREATE TABLE worker_wallets (id INTEGER PRIMARY KEY AUTOINCREMENT, worker_id INTEGER NOT NULL UNIQUE, credit_balance REAL DEFAULT 0, cash_balance REAL DEFAULT 0, maintenance_fee REAL DEFAULT 0, operating_capital REAL DEFAULT 0, total_earnings REAL DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (worker_id) REFERENCES users(id) ON DELETE CASCADE)`);
    await run(`CREATE TABLE admin_wallets (id INTEGER PRIMARY KEY AUTOINCREMENT, total_revenue REAL DEFAULT 0, total_commission REAL DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)`);
    
    console.log('✅ Tables created successfully.');

    // ==========================================
    // PHẦN 2: STATIC DATA (Skill & Category - Giữ nguyên)
    // ==========================================
    const categories = [
      { name: 'Dọn dẹp & Vệ sinh', icon: '🧹' },
      { name: 'Chăm sóc', icon: '❤️' },
      { name: 'Nấu ăn & Mua sắm', icon: '🍳' },
      { name: 'Sửa chữa & Tổ chức', icon: '🔧' }
    ];
    for (let cat of categories) await run(`INSERT INTO categories (name, icon) VALUES (?, ?)`, [cat.name, cat.icon]);

    const services = [
      { name: 'Cleaning', icon: '🧹', pricing_type: 'hourly', default_price: 50000 },
      { name: 'Elder Care', icon: '👴', pricing_type: 'hourly', default_price: 40000 },
      { name: 'Pet Care', icon: '🐕', pricing_type: 'hourly', default_price: 30000 },
      { name: 'Laundry', icon: '👕', pricing_type: 'unit', default_price: 20000, min_unit: 3 },
      // Coming soon items...
      { name: 'Cooking', icon: '🍳', pricing_type: 'hourly', default_price: 0, is_coming_soon: 1, is_active: 0 },
      { name: 'Babysitting', icon: '👶', pricing_type: 'hourly', default_price: 0, is_coming_soon: 1, is_active: 0 },
      { name: 'Deep Cleaning', icon: '✨', pricing_type: 'hourly', default_price: 0, is_coming_soon: 1, is_active: 0 },
      { name: 'Shopping', icon: '🛒', pricing_type: 'hourly', default_price: 0, is_coming_soon: 1, is_active: 0 }
    ];
    for (let svc of services) await run(`INSERT INTO services (name, icon, pricing_type, default_price, min_unit, is_coming_soon, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)`, [svc.name, svc.icon, svc.pricing_type, svc.default_price, svc.min_unit, svc.is_coming_soon, svc.is_active]);

    // Helper lấy ID dịch vụ
    const svcIds = {};
    const allSvcs = await all("SELECT id, name FROM services");
    allSvcs.forEach(s => svcIds[s.name] = s.id);

    // Service Skills (Laundry)
    await run(`INSERT INTO service_skills (service_id, name, price_per_unit, is_service_type) VALUES (?, ?, ?, 1)`, [svcIds['Laundry'], 'Giặt + Sấy + Gấp', 20000]);
    await run(`INSERT INTO service_skills (service_id, name, price_per_unit, is_service_type) VALUES (?, ?, ?, 1)`, [svcIds['Laundry'], 'Giặt ủi + Sấy + Gấp', 25000]);
    const laundryPackages = await all(`SELECT id, name, price_per_unit FROM service_skills WHERE service_id = ?`, [svcIds['Laundry']]);

    // Skills checkbox
    const skillsList = ['Hút bụi', 'Lau nhà', 'Rửa bát', 'Dọn phòng ngủ', 'Chăm sóc người già', 'Dắt chó đi dạo', 'Tắm thú cưng'];
    for (let skill of skillsList) await run(`INSERT INTO skills (name, category_id) VALUES (?, 1)`, [skill]);
    const dbSkills = await all("SELECT id FROM skills");

    console.log('✅ Static Data seeded.');

    // ==========================================
    // PHẦN 3: USERS (Tạo nhiều user để test Chat)
    // ==========================================
    const passwordHash = await bcrypt.hash('123456', 10);
    const workerIds = [];
    const clientIds = [];

    // 1 Admin
    await run(`INSERT INTO users (email, password, type, full_name, is_verified) VALUES (?, ?, ?, ?, 1)`, ['admin@taskmaster.com', passwordHash, 'admin', 'Super Admin']);

    // 20 Clients
    for (let i = 1; i <= 20; i++) {
      const name = `${getRandomItem(lastNames)} ${getRandomItem(firstNames)}`;
      const res = await run(`INSERT INTO users (email, password, type, full_name, phone, address, balance, is_verified) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`, 
        [`client${i}@gmail.com`, passwordHash, 'client', name, `09${getRandomInt(10000000, 99999999)}`, `${getRandomInt(1, 200)} ${getRandomItem(streets)}`, getRandomInt(5, 50) * 100000]);
      clientIds.push(res.lastID);
    }

    // 20 Workers
    for (let i = 1; i <= 20; i++) {
      const name = `${getRandomItem(lastNames)} ${getRandomItem(firstNames)}`;
      const res = await run(`INSERT INTO users (email, password, type, full_name, phone, address, rating, total_reviews, is_verified, bio) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`, 
        [`worker${i}@gmail.com`, passwordHash, 'worker', name, `09${getRandomInt(10000000, 99999999)}`, `${getRandomInt(1, 200)} ${getRandomItem(streets)}`, (Math.random() * (5 - 3.5) + 3.5).toFixed(1), getRandomInt(5, 50), `Tôi là ${name}, chuyên gia 5 năm kinh nghiệm.`]);
      workerIds.push(res.lastID);

      // Wallet & Skills cho worker
      await run(`INSERT INTO worker_wallets (worker_id, maintenance_fee, credit_balance) VALUES (?, ?, ?)`, [res.lastID, 1000000, getRandomInt(1, 20) * 50000]);
      const randomSkill = getRandomItem(dbSkills);
      await run(`INSERT INTO worker_skills (worker_id, skill_id, experience_years) VALUES (?, ?, ?)`, [res.lastID, randomSkill.id, getRandomInt(1, 5)]);
    }

    console.log(`✅ Created ${clientIds.length} Clients and ${workerIds.length} Workers.`);

    // ==========================================
    // PHẦN 4: TASKS & CHAT (Trọng tâm)
    // ==========================================
    const taskTitles = {
      'Cleaning': ['Dọn nhà gấp', 'Vệ sinh chung cư', 'Dọn dẹp văn phòng', 'Lau dọn đón Tết', 'Dọn nhà sau tiệc'],
      'Elder Care': ['Chăm bà ốm', 'Trông ông cụ', 'Theo dõi uống thuốc', 'Dắt đi dạo công viên'],
      'Pet Care': ['Trông chó Poodle', 'Tắm cho mèo', 'Dắt chó đi dạo', 'Cho thú cưng ăn'],
      'Laundry': ['Giặt ủi đồ vest', 'Giặt 5kg quần áo', 'Giặt rèm cửa', 'Giặt sấy gấp gọn']
    };

    let taskCount = 0;
    let msgCount = 0;

    // Tạo 60 Tasks
    for (let i = 0; i < 60; i++) {
      const client_id = getRandomItem(clientIds);
      const svcName = getRandomItem(['Cleaning', 'Elder Care', 'Pet Care', 'Laundry']);
      const svcId = svcIds[svcName];
      const status = getRandomItem(['waiting', 'waiting', 'accepted', 'in_progress', 'completed', 'completed', 'cancelled']);
      const createdDate = new Date(Date.now() - getRandomInt(0, 30) * 24 * 60 * 60 * 1000); // Trong vòng 30 ngày

      // Tính tiền
      let budget = 0;
      let hours = null;
      let unit = null;
      let svSkillId = null;
      let pricing_type = '';

      if (svcName === 'Laundry') {
        pricing_type = 'unit';
        unit = getRandomInt(3, 10);
        const pkg = getRandomItem(laundryPackages);
        svSkillId = pkg.id;
        budget = unit * pkg.price_per_unit;
      } else {
        pricing_type = 'hourly';
        hours = getRandomInt(2, 5);
        const price = (svcName === 'Cleaning') ? 50000 : (svcName === 'Elder Care' ? 40000 : 30000);
        budget = hours * price;
      }

      const taskRes = await run(`INSERT INTO tasks (client_id, service_id, title, description, budget, location, status, pricing_type, hours, unit_amount, service_skill_id, created_at, payment_method) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [client_id, svcId, getRandomItem(taskTitles[svcName]), 'Mô tả công việc chi tiết...', budget, `${getRandomInt(1, 200)} ${getRandomItem(streets)}`, status, pricing_type, hours, unit, svSkillId, createdDate.toISOString(), 'app']);
      const taskId = taskRes.lastID;
      taskCount++;

      // --- XỬ LÝ KHI TASK CÓ WORKER (Để tạo Chat) ---
      if (status !== 'waiting' && status !== 'cancelled') {
        const worker_id = getRandomItem(workerIds);
        
        // Application & Assignment
        const appRes = await run(`INSERT INTO task_applications (task_id, worker_id, proposed_price, status) VALUES (?, ?, ?, 'accepted')`, [taskId, worker_id, budget]);
        await run(`INSERT INTO task_assignments (task_id, worker_id, application_id, agreed_price, started_at) VALUES (?, ?, ?, ?, ?)`, [taskId, worker_id, appRes.lastID, budget, createdDate.toISOString()]);

        // >>>>>> TẠO DỮ LIỆU CHAT (CONVERSATION & MESSAGES) <<<<<<
        
        // 1. Tạo Conversation
        // Sắp xếp ID nhỏ đứng trước để đảm bảo tính duy nhất (convention)
        const user1 = Math.min(client_id, worker_id);
        const user2 = Math.max(client_id, worker_id);
        
        // Kiểm tra xem Conversation đã tồn tại chưa (user có thể chat ở task khác rồi)
        let convId;
        const existConv = await get(`SELECT id FROM conversations WHERE user1_id = ? AND user2_id = ?`, [user1, user2]);
        
        if (existConv) {
          convId = existConv.id;
          // Update task_id mới nhất đang bàn
          await run(`UPDATE conversations SET task_id = ? WHERE id = ?`, [taskId, convId]);
        } else {
          const convRes = await run(`INSERT INTO conversations (user1_id, user2_id, task_id) VALUES (?, ?, ?)`, [user1, user2, taskId]);
          convId = convRes.lastID;
        }

        // 2. Tạo Messages (Kịch bản chat giả lập)
        const chatScripts = [
          // Kịch bản 1: Hỏi địa chỉ
          [
            { sender: worker_id, text: 'Chào bạn, mình nhận đơn rồi nhé.' },
            { sender: client_id, text: 'Ok bạn, bạn đến đúng giờ nhé.' },
            { sender: worker_id, text: 'Nhà bạn có hẻm không hay mặt tiền?' },
            { sender: client_id, text: 'Mặt tiền số 123 đó bạn.' }
          ],
          // Kịch bản 2: Dụng cụ
          [
            { sender: worker_id, text: 'Alo, mình mang máy hút bụi theo được không?' },
            { sender: client_id, text: 'Được quá, nhà mình đang bụi lắm.' },
            { sender: worker_id, text: 'Ok khoảng 30p nữa mình tới.' }
          ],
          // Kịch bản 3: Đến nơi
          [
            { sender: worker_id, text: 'Mình đang đứng dưới nhà rồi.' },
            { sender: client_id, text: 'Đợi xíu mình xuống mở cửa.' },
            { sender: client_id, text: 'Bạn gởi xe ở bảo vệ nhé.' }
          ]
        ];

        const selectedScript = getRandomItem(chatScripts);
        let msgTime = new Date(createdDate);

        for (let msg of selectedScript) {
          msgTime = new Date(msgTime.getTime() + getRandomInt(1, 10) * 60000); // Cách nhau vài phút
          await run(`INSERT INTO messages (conversation_id, sender_id, receiver_id, content, task_id, is_read, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)`,
            [convId, msg.sender, (msg.sender === client_id ? worker_id : client_id), msg.text, taskId, msgTime.toISOString()]);
          msgCount++;
        }

        // --- Payment & Review nếu Completed ---
        if (status === 'completed') {
          const completedAt = new Date(createdDate.getTime() + 7200000); // +2h
          await run(`UPDATE task_assignments SET completed_at = ?, client_confirmed = 1, worker_confirmed = 1 WHERE task_id = ?`, [completedAt.toISOString(), taskId]);
          
          // Review
          await run(`INSERT INTO reviews (task_id, reviewer_id, reviewee_id, rating, comment) VALUES (?, ?, ?, ?, ?)`,
            [taskId, client_id, worker_id, getRandomInt(4, 5), 'Làm tốt, thân thiện!']);

          // Payment & Transactions
          const fee = budget * 0.15;
          const earnings = budget - fee;
          const txnId = `TRX${Date.now()}${getRandomInt(10,99)}`;
          
          await run(`INSERT INTO payments (task_id, client_id, worker_id, amount, platform_fee, payment_method, status, transaction_id, paid_at) VALUES (?, ?, ?, ?, ?, ?, 'completed', ?, ?)`,
            [taskId, client_id, worker_id, budget, fee, txnId, completedAt.toISOString()]);
            
          await run(`INSERT INTO transactions (user_id, type, amount, description, created_at) VALUES (?, 'payment', ?, ?, ?)`,
            [client_id, budget, `Thanh toán đơn #${taskId}`, completedAt.toISOString()]);
            
          await run(`INSERT INTO transactions (user_id, type, amount, description, created_at) VALUES (?, 'income', ?, ?, ?)`,
            [worker_id, earnings, `Thu nhập đơn #${taskId}`, completedAt.toISOString()]);
            
          await run(`UPDATE worker_wallets SET total_earnings = total_earnings + ? WHERE worker_id = ?`, [earnings, worker_id]);
        }
        
        // --- Notifications ---
        await run(`INSERT INTO notifications (user_id, type, title, content) VALUES (?, 'system', ?, ?)`,
          [worker_id, 'Công việc mới', `Bạn đã nhận việc: ${getRandomItem(taskTitles[svcName])}`]);
        await run(`INSERT INTO notifications (user_id, type, title, content) VALUES (?, 'system', ?, ?)`,
          [client_id, 'Có người nhận việc', `Worker đã nhận việc của bạn.`]);
      } 
      // Nếu waiting
      else {
         // Tạo vài application pending
         const wId = getRandomItem(workerIds);
         await run(`INSERT INTO task_applications (task_id, worker_id, proposed_price, status) VALUES (?, ?, ?, 'pending')`, [taskId, wId, budget]);
      }
    }

    // ==========================================
    // PHẦN 5: WALLET DEPOSITS
    // ==========================================
    for (let i = 0; i < 10; i++) {
        const uid = getRandomItem(workerIds);
        await run(`INSERT INTO wallet_deposits (user_id, amount, order_code, status, paid_at) VALUES (?, 1000000, ?, 'paid', CURRENT_TIMESTAMP)`, 
            [uid, `ORD${Date.now()}${i}`]);
    }

    console.log(`✅ Tasks seeded: ${taskCount}`);
    console.log(`💬 Messages seeded: ${msgCount} (Check table 'messages' and 'conversations')`);
    console.log('\n🎉 Database ready for testing CHAT & REALTIME features!');
    console.log('------------------------------------------------');
    console.log('Admin: admin@taskmaster.com / 123456');
    console.log('Client: client1@gmail.com -> client20@gmail.com / 123456');
    console.log('Worker: worker1@gmail.com -> worker20@gmail.com / 123456');

  } catch (err) {
    console.error('❌ Error:', err);
  } finally {
    db.close();
  }
};

setupDatabase();