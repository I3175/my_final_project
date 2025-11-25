/**
 * Test script for Worker APIs
 * Run with: node tests/worker-api.test.js
 */

const BASE_URL = process.env.API_URL || 'http://localhost:3000/api';

// Test credentials - adjust based on your seed data
const WORKER_CREDENTIALS = {
  email: 'worker1@test.com',
  password: 'password123'
};

let authToken = null;
let testTaskId = null;
let testApplicationId = null;

// Helper functions
async function request(method, endpoint, data = null, token = null) {
  const options = {
    method,
    headers: {
      'Content-Type': 'application/json'
    }
  };

  if (token) {
    options.headers['Authorization'] = `Bearer ${token}`;
  }

  if (data) {
    options.body = JSON.stringify(data);
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, options);
  const result = await response.json();
  
  return {
    status: response.status,
    ok: response.ok,
    ...result
  };
}

async function login() {
  console.log('\n🔐 Testing Login...');
  const result = await request('POST', '/auth/login', WORKER_CREDENTIALS);
  
  if (result.success && result.data?.token) {
    authToken = result.data.token;
    console.log('✅ Login successful');
    return true;
  } else {
    console.log('❌ Login failed:', result.message);
    return false;
  }
}

async function testWalletSummary() {
  console.log('\n💰 Testing Wallet Summary...');
  const result = await request('GET', '/worker/wallet/summary', null, authToken);
  
  if (result.success) {
    console.log('✅ Wallet Summary:', {
      balance: result.data.balance,
      maintenance_fee_paid: result.data.wallet?.maintenance_fee_paid,
      maintenance_fee_remaining: result.data.wallet?.maintenance_fee_remaining,
      pending_payments: result.data.pending_payments,
      completed_payments: result.data.completed_payments
    });
    return result.data;
  } else {
    console.log('❌ Wallet Summary failed:', result.message);
    return null;
  }
}

async function testPayMaintenanceFee(amount = 1000000) {
  console.log('\n💳 Testing Pay Maintenance Fee...');
  const result = await request('POST', '/worker/wallet/maintenance-fee', { amount }, authToken);
  
  if (result.success) {
    console.log('✅ Maintenance Fee paid:', {
      maintenance_fee_paid: result.data.maintenance_fee_paid,
      balance_after: result.data.balance_after
    });
    return result.data;
  } else {
    console.log('❌ Pay Maintenance Fee failed:', result.message);
    return null;
  }
}

async function testGetAvailableTasks() {
  console.log('\n📋 Testing Get Available Tasks...');
  const result = await request('GET', '/worker/tasks', null, authToken);
  
  if (result.success) {
    const tasks = result.data?.tasks || [];
    console.log(`✅ Found ${tasks.length} available tasks`);
    if (tasks.length > 0) {
      testTaskId = tasks[0].id;
      console.log('   First task:', tasks[0].title, `(ID: ${testTaskId})`);
    }
    return tasks;
  } else {
    console.log('❌ Get Available Tasks failed:', result.message);
    return [];
  }
}

async function testGetTaskById(taskId) {
  console.log(`\n📄 Testing Get Task By ID (${taskId})...`);
  const result = await request('GET', `/worker/tasks/${taskId}`, null, authToken);
  
  if (result.success) {
    console.log('✅ Task details:', {
      id: result.data.id,
      title: result.data.title,
      status: result.data.status,
      pricing_type: result.data.pricing_type,
      payment_method: result.data.payment_method
    });
    return result.data;
  } else {
    console.log('❌ Get Task By ID failed:', result.message);
    return null;
  }
}

async function testUpdateTask(taskId, updateData) {
  console.log(`\n✏️ Testing Update Task (${taskId})...`);
  const result = await request('PUT', `/worker/tasks/${taskId}/update`, updateData, authToken);
  
  if (result.success) {
    console.log('✅ Task updated:', result.data);
    return result.data;
  } else {
    console.log('❌ Update Task failed:', result.message);
    return null;
  }
}

async function testGetMyApplications() {
  console.log('\n📝 Testing Get My Applications...');
  const result = await request('GET', '/worker/applications', null, authToken);
  
  if (result.success) {
    const apps = result.data?.applications || [];
    console.log(`✅ Found ${apps.length} applications`);
    
    // Find accepted application
    const acceptedApp = apps.find(app => app.status === 'accepted');
    if (acceptedApp) {
      testApplicationId = acceptedApp.id;
      console.log('   Found accepted application:', acceptedApp.task_title, `(ID: ${testApplicationId})`);
    }
    
    return apps;
  } else {
    console.log('❌ Get My Applications failed:', result.message);
    return [];
  }
}

async function testApplyToTask(taskId) {
  console.log(`\n📨 Testing Apply To Task (${taskId})...`);
  const result = await request('POST', `/worker/tasks/${taskId}/apply`, {
    proposed_price: 500000,
    cover_letter: 'Test application from API test script',
    estimated_days: 5
  }, authToken);
  
  if (result.success) {
    console.log('✅ Application submitted:', result.data);
    return result.data;
  } else {
    console.log('❌ Apply To Task failed:', result.message);
    return null;
  }
}

// Main test runner
async function runTests() {
  console.log('🚀 Starting Worker API Tests...\n');
  console.log('Base URL:', BASE_URL);
  
  // Step 1: Login
  const loggedIn = await login();
  if (!loggedIn) {
    console.log('\n❌ Cannot proceed without authentication');
    return;
  }
  
  // Step 2: Test Wallet Summary
  await testWalletSummary();
  
  // Step 3: Test Pay Maintenance Fee (optional - comment out if balance is low)
  // await testPayMaintenanceFee(1000000);
  
  // Step 4: Get Available Tasks
  const tasks = await testGetAvailableTasks();
  
  // Step 5: Get Task Details
  if (testTaskId) {
    const task = await testGetTaskById(testTaskId);
    
    // Step 6: Test Update Task (if task is accepted)
    if (task && task.status === 'accepted') {
      const updateData = {};
      
      // If unit pricing, add actual_unit_amount
      if (task.pricing_type === 'unit') {
        updateData.actual_unit_amount = 10; // Example: 10 units
      }
      
      // Add completion images
      updateData.completion_images = [
        'https://example.com/image1.jpg',
        'https://example.com/image2.jpg'
      ];
      
      if (Object.keys(updateData).length > 0) {
        await testUpdateTask(testTaskId, updateData);
      }
    }
  }
  
  // Step 7: Get My Applications
  await testGetMyApplications();
  
  // Step 8: Test Apply to Task (if we have a task and haven't applied)
  if (testTaskId && tasks.length > 0) {
    // Check if already applied
    const task = tasks.find(t => t.id === testTaskId);
    if (task && !task.user_application) {
      await testApplyToTask(testTaskId);
    }
  }
  
  console.log('\n✅ All tests completed!\n');
}

// Run tests if this file is executed directly
if (require.main === module) {
  // Check if fetch is available (Node 18+)
  if (typeof fetch === 'undefined') {
    console.error('❌ This script requires Node.js 18+ or a fetch polyfill');
    process.exit(1);
  }
  
  runTests().catch(error => {
    console.error('\n❌ Test execution failed:', error);
    process.exit(1);
  });
}

module.exports = {
  runTests,
  testWalletSummary,
  testPayMaintenanceFee,
  testUpdateTask,
  testGetTaskById
};

