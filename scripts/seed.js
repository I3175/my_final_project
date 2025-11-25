const bcrypt = require('bcryptjs');
const db = require('../src/config/database');

const hashPassword = async (password) => {
  return await bcrypt.hash(password, 10);
};

async function seedDatabase() {
  console.log('🌱 Starting database seeding...\n');

  try {
    // 1. Create Users
    console.log('Creating users...');
    const passwordHash = await hashPassword('password123');
    
    const users = [
      // Admin
      {
        email: 'admin@taskmaster.com',
        password: passwordHash,
        type: 'admin',
        full_name: 'Admin User',
        phone: '0901234567',
        is_verified: 1,
        is_active: 1
      },
      // Clients
      {
        email: 'client1@test.com',
        password: passwordHash,
        type: 'client',
        full_name: 'Nguyễn Văn A',
        phone: '0901111111',
        bio: 'Khách hàng thường xuyên',
        address: '123 Đường ABC, Quận 1, TP.HCM',
        balance: 5000000,
        is_verified: 1,
        is_active: 1
      },
      {
        email: 'client2@test.com',
        password: passwordHash,
        type: 'client',
        full_name: 'Trần Thị B',
        phone: '0902222222',
        bio: 'Doanh nghiệp nhỏ',
        address: '456 Đường XYZ, Quận 2, TP.HCM',
        balance: 3000000,
        is_verified: 1,
        is_active: 1
      },
      // Workers
      {
        email: 'worker1@test.com',
        password: passwordHash,
        type: 'worker',
        full_name: 'Lê Văn C',
        phone: '0903333333',
        bio: 'Chuyên dọn dẹp và giặt ủi với 5 năm kinh nghiệm',
        address: '789 Đường DEF, Quận 3, TP.HCM',
        rating: 4.5,
        total_reviews: 12,
        balance: 0,
        is_verified: 1,
        is_active: 1
      },
      {
        email: 'worker2@test.com',
        password: passwordHash,
        type: 'worker',
        full_name: 'Phạm Thị D',
        phone: '0904444444',
        bio: 'Chuyên chăm sóc người già và thú cưng',
        address: '321 Đường GHI, Quận 4, TP.HCM',
        rating: 4.8,
        total_reviews: 25,
        balance: 0,
        is_verified: 1,
        is_active: 1
      },
      {
        email: 'worker3@test.com',
        password: passwordHash,
        type: 'worker',
        full_name: 'Hoàng Văn E',
        phone: '0905555555',
        bio: 'Thợ dọn dẹp chuyên nghiệp',
        address: '654 Đường JKL, Quận 5, TP.HCM',
        rating: 4.2,
        total_reviews: 8,
        balance: 0,
        is_verified: 1,
        is_active: 1
      }
    ];

    const userIds = {};
    for (const user of users) {
      const result = await db.run(
        `INSERT INTO users (email, password, type, full_name, phone, bio, address, rating, total_reviews, balance, is_verified, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          user.email,
          user.password,
          user.type,
          user.full_name,
          user.phone,
          user.bio || null,
          user.address || null,
          user.rating || 0,
          user.total_reviews || 0,
          user.balance || 0,
          user.is_verified || 0,
          user.is_active || 1
        ]
      );
      userIds[user.email] = result.id;
      console.log(`  ✓ Created user: ${user.email} (ID: ${result.id})`);
    }

    // 2. Create Categories (optional, có thể dùng để nhóm services)
    console.log('\nCreating categories...');
    const categories = [
      { name: 'Dọn dẹp & Vệ sinh', description: 'Dọn dẹp nhà cửa, văn phòng, giặt ủi, vệ sinh sâu', icon: '🧹' },
      { name: 'Chăm sóc', description: 'Chăm sóc người già, thú cưng, trông trẻ', icon: '❤️' },
      { name: 'Nấu ăn & Mua sắm', description: 'Nấu ăn tại nhà, mua sắm hộ', icon: '🍳' },
      { name: 'Sửa chữa & Tổ chức', description: 'Sửa chữa nhà cửa, sắp xếp đồ đạc', icon: '🔧' }
    ];

    const categoryIds = {};
    for (const cat of categories) {
      const result = await db.run(
        `INSERT INTO categories (name, description, icon, is_active) VALUES (?, ?, ?, 1)`,
        [cat.name, cat.description, cat.icon]
      );
      categoryIds[cat.name] = result.id;
      console.log(`  ✓ Created category: ${cat.name} (ID: ${result.id})`);
    }

    // 3. Create Services (theo nghiệp vụ)
    console.log('\nCreating services...');
    const services = [
      // Services chính
      {
        name: 'Cleaning',
        icon: '🧹',
        description: 'Dọn dẹp nhà cửa, văn phòng. Dụng cụ: client tự cung cấp',
        pricing_type: 'hourly',
        default_price: 50000, // 50.000đ/h
        min_hours: 1,
        max_hours: 8,
        is_active: 1,
        is_coming_soon: 0
      },
      {
        name: 'Elder Care',
        icon: '👴',
        description: 'Chăm sóc người già',
        pricing_type: 'hourly',
        default_price: 40000, // 40.000đ/h
        min_hours: 1,
        max_hours: null,
        is_active: 1,
        is_coming_soon: 0
      },
      {
        name: 'Pet Care',
        icon: '🐕',
        description: 'Chăm sóc thú cưng',
        pricing_type: 'hourly',
        default_price: 30000, // 30.000đ/h
        min_hours: 1,
        max_hours: null,
        is_active: 1,
        is_coming_soon: 0
      },
      {
        name: 'Laundry',
        icon: '👕',
        description: 'Giặt ủi quần áo',
        pricing_type: 'unit', // Tính theo kg
        default_price: 20000, // Giá mặc định (gói cơ bản)
        min_unit: 3, // Tối thiểu 3kg
        is_active: 1,
        is_coming_soon: 0
      },
      // Services sắp ra mắt
      {
        name: 'Cooking',
        icon: '🍳',
        description: 'Nấu ăn tại nhà',
        pricing_type: 'hourly',
        default_price: 0,
        is_active: 0,
        is_coming_soon: 1
      },
      {
        name: 'Babysitting',
        icon: '👶',
        description: 'Trông trẻ',
        pricing_type: 'hourly',
        default_price: 0,
        is_active: 0,
        is_coming_soon: 1
      },
      {
        name: 'Deep Cleaning',
        icon: '✨',
        description: 'Dọn dẹp sâu',
        pricing_type: 'hourly',
        default_price: 0,
        is_active: 0,
        is_coming_soon: 1
      },
      {
        name: 'Home Repair',
        icon: '🔧',
        description: 'Sửa chữa nhà cửa',
        pricing_type: 'hourly',
        default_price: 0,
        is_active: 0,
        is_coming_soon: 1
      },
      {
        name: 'House Organizing',
        icon: '📦',
        description: 'Sắp xếp nhà cửa',
        pricing_type: 'hourly',
        default_price: 0,
        is_active: 0,
        is_coming_soon: 1
      },
      {
        name: 'Shopping',
        icon: '🛒',
        description: 'Mua sắm hộ',
        pricing_type: 'hourly',
        default_price: 0,
        is_active: 0,
        is_coming_soon: 1
      }
    ];

    const serviceIds = {};
    for (const svc of services) {
      const result = await db.run(
        `INSERT INTO services (name, icon, description, pricing_type, default_price, min_hours, max_hours, min_unit, is_active, is_coming_soon)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          svc.name,
          svc.icon,
          svc.description,
          svc.pricing_type,
          svc.default_price,
          svc.min_hours || null,
          svc.max_hours || null,
          svc.min_unit || null,
          svc.is_active,
          svc.is_coming_soon
        ]
      );
      serviceIds[svc.name] = result.id;
      console.log(`  ✓ Created service: ${svc.name} (ID: ${result.id})${svc.is_coming_soon ? ' [Coming Soon]' : ''}`);
    }

    // 4. Create Service Skills (cho Laundry - đây là các gói dịch vụ quyết định giá)
    console.log('\nCreating service skills (Laundry packages)...');
    const serviceSkills = [
      {
        service_id: serviceIds['Laundry'],
        name: 'Giặt + Sấy + Gấp',
        price_per_unit: 20000, // 20.000đ/kg
        is_service_type: 1 // Đây là loại gói dịch vụ
      },
      {
        service_id: serviceIds['Laundry'],
        name: 'Giặt ủi + Sấy + Gấp',
        price_per_unit: 25000, // 25.000đ/kg
        is_service_type: 1
      }
    ];

    const serviceSkillIds = {};
    for (const ss of serviceSkills) {
      const result = await db.run(
        `INSERT INTO service_skills (service_id, name, price_per_unit, is_service_type) VALUES (?, ?, ?, ?)`,
        [ss.service_id, ss.name, ss.price_per_unit, ss.is_service_type]
      );
      serviceSkillIds[ss.name] = result.id;
      console.log(`  ✓ Created service skill: ${ss.name} (ID: ${result.id}) - ${ss.price_per_unit.toLocaleString('vi-VN')}đ/kg`);
    }

    // 5. Create Skills (optional - chỉ là checkbox, không ảnh hưởng giá)
    console.log('\nCreating skills (optional checkboxes)...');
    const skills = [
      // Dọn dẹp & Vệ sinh skills
      { category_id: categoryIds['Dọn dẹp & Vệ sinh'], name: 'Dọn phòng ngủ' },
      { category_id: categoryIds['Dọn dẹp & Vệ sinh'], name: 'Vệ sinh nhà tắm' },
      { category_id: categoryIds['Dọn dẹp & Vệ sinh'], name: 'Hút bụi' },
      { category_id: categoryIds['Dọn dẹp & Vệ sinh'], name: 'Lau nhà' },
      { category_id: categoryIds['Dọn dẹp & Vệ sinh'], name: 'Rửa bát' },
      { category_id: categoryIds['Dọn dẹp & Vệ sinh'], name: 'Cho đồ vào máy giặt' },
      { category_id: categoryIds['Dọn dẹp & Vệ sinh'], name: 'Vệ sinh sâu' },
      { category_id: categoryIds['Dọn dẹp & Vệ sinh'], name: 'Giặt ủi' },
      // Chăm sóc skills
      { category_id: categoryIds['Chăm sóc'], name: 'Chăm sóc người già' },
      { category_id: categoryIds['Chăm sóc'], name: 'Theo dõi đơn thuốc' },
      { category_id: categoryIds['Chăm sóc'], name: 'Cho ăn + trông thú cưng' },
      { category_id: categoryIds['Chăm sóc'], name: 'Dắt đi dạo' },
      { category_id: categoryIds['Chăm sóc'], name: 'Tắm cho thú cưng' },
      { category_id: categoryIds['Chăm sóc'], name: 'Trông trẻ' },
      // Nấu ăn & Mua sắm skills
      { category_id: categoryIds['Nấu ăn & Mua sắm'], name: 'Nấu ăn Việt Nam' },
      { category_id: categoryIds['Nấu ăn & Mua sắm'], name: 'Nấu ăn Âu Á' },
      { category_id: categoryIds['Nấu ăn & Mua sắm'], name: 'Mua sắm thực phẩm' },
      { category_id: categoryIds['Nấu ăn & Mua sắm'], name: 'Mua sắm đồ dùng' },
      // Sửa chữa & Tổ chức skills
      { category_id: categoryIds['Sửa chữa & Tổ chức'], name: 'Sửa chữa điện nước' },
      { category_id: categoryIds['Sửa chữa & Tổ chức'], name: 'Sửa chữa đồ gỗ' },
      { category_id: categoryIds['Sửa chữa & Tổ chức'], name: 'Sắp xếp tủ quần áo' },
      { category_id: categoryIds['Sửa chữa & Tổ chức'], name: 'Tổ chức không gian' }
    ];

    const skillIds = {};
    for (const skill of skills) {
      const result = await db.run(
        `INSERT INTO skills (category_id, name) VALUES (?, ?)`,
        [skill.category_id, skill.name]
      );
      skillIds[skill.name] = result.id;
      console.log(`  ✓ Created skill: ${skill.name} (ID: ${result.id})`);
    }

    // 6. Create Worker Skills (workers có các skills)
    console.log('\nCreating worker skills...');
    const workerSkills = [
      // Worker 1: Chuyên dọn dẹp
      { worker_id: userIds['worker1@test.com'], skill_id: skillIds['Dọn phòng ngủ'], experience_years: 5 },
      { worker_id: userIds['worker1@test.com'], skill_id: skillIds['Vệ sinh nhà tắm'], experience_years: 5 },
      { worker_id: userIds['worker1@test.com'], skill_id: skillIds['Hút bụi'], experience_years: 4 },
      { worker_id: userIds['worker1@test.com'], skill_id: skillIds['Lau nhà'], experience_years: 5 },
      { worker_id: userIds['worker1@test.com'], skill_id: skillIds['Rửa bát'], experience_years: 3 },
      // Worker 2: Chuyên chăm sóc
      { worker_id: userIds['worker2@test.com'], skill_id: skillIds['Chăm sóc người già'], experience_years: 6 },
      { worker_id: userIds['worker2@test.com'], skill_id: skillIds['Theo dõi đơn thuốc'], experience_years: 4 },
      { worker_id: userIds['worker2@test.com'], skill_id: skillIds['Cho ăn + trông thú cưng'], experience_years: 5 },
      { worker_id: userIds['worker2@test.com'], skill_id: skillIds['Dắt đi dạo'], experience_years: 5 },
      { worker_id: userIds['worker2@test.com'], skill_id: skillIds['Tắm cho thú cưng'], experience_years: 3 },
      // Worker 3: Dọn dẹp cơ bản
      { worker_id: userIds['worker3@test.com'], skill_id: skillIds['Dọn phòng ngủ'], experience_years: 2 },
      { worker_id: userIds['worker3@test.com'], skill_id: skillIds['Lau nhà'], experience_years: 2 },
      { worker_id: userIds['worker3@test.com'], skill_id: skillIds['Hút bụi'], experience_years: 2 }
    ];

    for (const ws of workerSkills) {
      await db.run(
        `INSERT INTO worker_skills (worker_id, skill_id, experience_years) VALUES (?, ?, ?)`,
        [ws.worker_id, ws.skill_id, ws.experience_years]
      );
    }
    console.log(`  ✓ Created ${workerSkills.length} worker skills`);

    // 7. Create Worker Wallets (QUAN TRỌNG: Worker phải nạp 1 triệu phí duy trì)
    console.log('\nCreating worker wallets...');
    const workerWallets = [
      {
        worker_id: userIds['worker1@test.com'],
        credit_balance: 500000, // Ví tín dụng
        cash_balance: 500000, // Ví tiền mặt
        maintenance_fee: 1000000, // Đã nạp đủ 1 triệu
        operating_capital: 0,
        total_earnings: 5000000
      },
      {
        worker_id: userIds['worker2@test.com'],
        credit_balance: 300000,
        cash_balance: 700000,
        maintenance_fee: 1000000, // Đã nạp đủ 1 triệu
        operating_capital: 0,
        total_earnings: 8000000
      },
      {
        worker_id: userIds['worker3@test.com'],
        credit_balance: 0,
        cash_balance: 0,
        maintenance_fee: 500000, // Chưa nạp đủ (thiếu 500k)
        operating_capital: 0,
        total_earnings: 0
      }
    ];

    for (const ww of workerWallets) {
      await db.run(
        `INSERT INTO worker_wallets (worker_id, credit_balance, cash_balance, maintenance_fee, operating_capital, total_earnings)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [ww.worker_id, ww.credit_balance, ww.cash_balance, ww.maintenance_fee, ww.operating_capital, ww.total_earnings]
      );
    }
    console.log(`  ✓ Created ${workerWallets.length} worker wallets`);
    console.log(`  ⚠️  Worker 3 chưa nạp đủ phí duy trì (thiếu 500k)`);

    // 8. Create Tasks (mẫu theo nghiệp vụ)
    console.log('\nCreating tasks...');
    const tasks = [
      // Task 1: Cleaning (theo giờ)
      {
        client_id: userIds['client1@test.com'],
        category_id: categoryIds['Dọn dẹp & Vệ sinh'],
        service_id: serviceIds['Cleaning'],
        title: 'Dọn dẹp nhà 2 phòng ngủ',
        description: 'Cần dọn dẹp nhà 2 phòng ngủ, phòng khách, nhà bếp. Dụng cụ tôi sẽ cung cấp.',
        budget: 200000, // 4 giờ * 50.000đ
        location: '123 Đường ABC, Quận 1, TP.HCM',
        status: 'waiting',
        payment_method: 'app', // Thanh toán qua app
        pricing_type: 'hourly',
        hours: 4,
        required_skills: JSON.stringify(['Dọn phòng ngủ', 'Hút bụi', 'Lau nhà']) // Optional skills
      },
      // Task 2: Elder Care (theo giờ)
      {
        client_id: userIds['client1@test.com'],
        category_id: categoryIds['Chăm sóc'],
        service_id: serviceIds['Elder Care'],
        title: 'Chăm sóc bà nội 4 giờ/ngày',
        description: 'Cần người chăm sóc bà nội 80 tuổi, theo dõi đơn thuốc, cho ăn uống.',
        budget: 160000, // 4 giờ * 40.000đ
        location: '123 Đường ABC, Quận 1, TP.HCM',
        status: 'waiting',
        payment_method: 'direct', // Thanh toán trực tiếp
        pricing_type: 'hourly',
        hours: 4,
        required_skills: JSON.stringify(['Chăm sóc người già', 'Theo dõi đơn thuốc'])
      },
      // Task 3: Pet Care (theo giờ)
      {
        client_id: userIds['client2@test.com'],
        category_id: categoryIds['Chăm sóc'],
        service_id: serviceIds['Pet Care'],
        title: 'Chăm sóc chó cưng 2 giờ',
        description: 'Cần người cho ăn, dắt đi dạo và tắm cho chó cưng.',
        budget: 60000, // 2 giờ * 30.000đ
        location: '456 Đường XYZ, Quận 2, TP.HCM',
        status: 'accepted',
        payment_method: 'app',
        pricing_type: 'hourly',
        hours: 2,
        required_skills: JSON.stringify(['Cho ăn + trông thú cưng', 'Dắt đi dạo', 'Tắm cho thú cưng'])
      },
      // Task 4: Laundry (theo kg) - Gói cơ bản
      {
        client_id: userIds['client2@test.com'],
        category_id: categoryIds['Dọn dẹp & Vệ sinh'],
        service_id: serviceIds['Laundry'],
        title: 'Giặt ủi 5kg quần áo',
        description: 'Cần giặt, sấy và gấp 5kg quần áo. Ước lượng ban đầu 5kg.',
        budget: 100000, // 5kg * 20.000đ (gói cơ bản)
        location: '456 Đường XYZ, Quận 2, TP.HCM',
        status: 'in_progress',
        payment_method: 'app',
        pricing_type: 'unit',
        unit_amount: 5, // Ước lượng ban đầu
        actual_unit_amount: null, // Worker sẽ cập nhật sau khi cân
        service_skill_id: serviceSkillIds['Giặt + Sấy + Gấp']
      },
      // Task 5: Laundry (theo kg) - Gói cao cấp
      {
        client_id: userIds['client1@test.com'],
        category_id: categoryIds['Dọn dẹp & Vệ sinh'],
        service_id: serviceIds['Laundry'],
        title: 'Giặt ủi 8kg quần áo cao cấp',
        description: 'Cần giặt ủi, sấy và gấp 8kg quần áo. Ước lượng 8kg.',
        budget: 200000, // 8kg * 25.000đ (gói cao cấp)
        location: '123 Đường ABC, Quận 1, TP.HCM',
        status: 'waiting',
        payment_method: 'app',
        pricing_type: 'unit',
        unit_amount: 8,
        service_skill_id: serviceSkillIds['Giặt ủi + Sấy + Gấp']
      }
    ];

    const taskIds = {};
    for (const task of tasks) {
      const result = await db.run(
        `INSERT INTO tasks (client_id, category_id, service_id, title, description, budget, location, status, payment_method, pricing_type, hours, unit_amount, actual_unit_amount, service_skill_id, required_skills)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          task.client_id,
          task.category_id || null,
          task.service_id || null,
          task.title,
          task.description,
          task.budget,
          task.location,
          task.status,
          task.payment_method || null,
          task.pricing_type || null,
          task.hours || null,
          task.unit_amount || null,
          task.actual_unit_amount || null,
          task.service_skill_id || null,
          task.required_skills || null
        ]
      );
      taskIds[task.title] = result.id;
      console.log(`  ✓ Created task: ${task.title} (ID: ${result.id}) - ${task.status}`);
    }

    // 9. Create Task Applications
    console.log('\nCreating task applications...');
    const applications = [
      {
        task_id: taskIds['Dọn dẹp nhà 2 phòng ngủ'],
        worker_id: userIds['worker1@test.com'],
        proposed_price: 200000,
        cover_letter: 'Tôi có 5 năm kinh nghiệm dọn dẹp, đảm bảo sạch sẽ và nhanh chóng.',
        estimated_days: 1,
        status: 'pending'
      },
      {
        task_id: taskIds['Chăm sóc bà nội 4 giờ/ngày'],
        worker_id: userIds['worker2@test.com'],
        proposed_price: 160000,
        cover_letter: 'Tôi có 6 năm kinh nghiệm chăm sóc người già, đã từng chăm sóc nhiều bệnh nhân.',
        estimated_days: 1,
        status: 'pending'
      },
      {
        task_id: taskIds['Chăm sóc chó cưng 2 giờ'],
        worker_id: userIds['worker2@test.com'],
        proposed_price: 60000,
        cover_letter: 'Tôi rất yêu thú cưng, có kinh nghiệm chăm sóc chó mèo.',
        estimated_days: 1,
        status: 'accepted'
      },
      {
        task_id: taskIds['Giặt ủi 5kg quần áo'],
        worker_id: userIds['worker1@test.com'],
        proposed_price: 100000,
        cover_letter: 'Chuyên giặt ủi, đảm bảo sạch sẽ và gấp gọn gàng.',
        estimated_days: 1,
        status: 'accepted'
      }
    ];

    const applicationIds = {};
    for (const app of applications) {
      const result = await db.run(
        `INSERT INTO task_applications (task_id, worker_id, proposed_price, cover_letter, estimated_days, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [app.task_id, app.worker_id, app.proposed_price, app.cover_letter, app.estimated_days, app.status]
      );
      applicationIds[`${app.task_id}-${app.worker_id}`] = result.id;
      console.log(`  ✓ Created application (ID: ${result.id}) - ${app.status}`);
    }

    // 10. Create Task Assignments (for accepted applications)
    console.log('\nCreating task assignments...');
    const acceptedApps = applications.filter(a => a.status === 'accepted');
    for (const app of acceptedApps) {
      await db.run(
        `INSERT INTO task_assignments (task_id, worker_id, application_id, agreed_price, started_at)
         VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [
          app.task_id,
          app.worker_id,
          applicationIds[`${app.task_id}-${app.worker_id}`],
          app.proposed_price
        ]
      );
    }
    console.log(`  ✓ Created ${acceptedApps.length} task assignments`);

    // 11. Create Reviews
    console.log('\nCreating reviews...');
    const reviews = [
      {
        task_id: taskIds['Chăm sóc chó cưng 2 giờ'],
        reviewer_id: userIds['client2@test.com'],
        reviewee_id: userIds['worker2@test.com'],
        rating: 5,
        comment: 'Rất hài lòng, chăm sóc tận tình và cẩn thận.',
        tags: JSON.stringify(['chuyên nghiệp', 'tận tâm'])
      }
    ];

    for (const review of reviews) {
      await db.run(
        `INSERT INTO reviews (task_id, reviewer_id, reviewee_id, rating, comment, tags)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [review.task_id, review.reviewer_id, review.reviewee_id, review.rating, review.comment, review.tags]
      );
    }
    console.log(`  ✓ Created ${reviews.length} reviews`);

    console.log('\n✅ Database seeding completed successfully!');
    console.log('\n📋 Test Accounts:');
    console.log('  Admin:  admin@taskmaster.com / password123');
    console.log('  Client: client1@test.com / password123');
    console.log('  Client: client2@test.com / password123');
    console.log('  Worker: worker1@test.com / password123 (Đã nạp đủ phí duy trì)');
    console.log('  Worker: worker2@test.com / password123 (Đã nạp đủ phí duy trì)');
    console.log('  Worker: worker3@test.com / password123 (Chưa nạp đủ phí duy trì)');
    console.log('\n📊 Services:');
    console.log('  ✓ Cleaning: 50.000đ/h (1-8h)');
    console.log('  ✓ Elder Care: 40.000đ/h');
    console.log('  ✓ Pet Care: 30.000đ/h');
    console.log('  ✓ Laundry: 20-25.000đ/kg (min 3kg)');
    console.log('  ⏳ Coming Soon: Cooking, Babysitting, Deep Cleaning, Home Repair, House Organizing, Shopping');

  } catch (error) {
    console.error('❌ Error seeding database:', error);
    throw error;
  } finally {
    if (db.close) {
      await db.close();
    }
    process.exit(0);
  }
}

// Run the script
seedDatabase();
