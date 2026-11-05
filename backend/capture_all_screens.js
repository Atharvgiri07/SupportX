const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
require('dotenv').config({ path: 'D:/project/SupportX/backend/.env' });
const connectDB = require('./config/db');
require('./models/Department');
const User = require('./models/User');
const Ticket = require('./models/Ticket');
const generateToken = require('./utils/generateToken');
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = 'D:/project/SupportX/screenshots';
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

async function run() {
  await connectDB();
  
  const adminUser = await User.findOne({ role: 'admin' }).populate('department', 'name');
  const employeeUser = await User.findOne({ role: 'employee' }).populate('department', 'name');
  const sampleTicket = await Ticket.findOne({});
  
  console.log('Admin:', adminUser ? adminUser.name : 'none');
  console.log('Employee:', employeeUser ? employeeUser.name : 'none');
  
  const adminToken = generateToken(adminUser);
  const employeeToken = generateToken(employeeUser);

  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1440,900']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  console.log('1. Capturing Landing Page...');
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 2000));
  await page.screenshot({ path: path.join(outDir, '01_landing.png') });

  console.log('2. Capturing Login Page...');
  await page.goto('http://localhost:5173/login', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 1000));
  await page.screenshot({ path: path.join(outDir, '02_login.png') });

  console.log('3. Capturing Admin Register Page...');
  await page.goto('http://localhost:5173/admin-register', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 1000));
  await page.screenshot({ path: path.join(outDir, '03_admin_register.png') });

  async function setAuth(u, t) {
    const jsonUser = JSON.stringify({
      _id: u._id,
      name: u.name,
      email: u.email,
      role: u.role,
      department: u.department,
      phone: u.phone,
      avatar: u.avatar,
      twoFactorEnabled: u.twoFactorEnabled,
      token: t
    });
    await page.evaluate((usr, tok) => {
      localStorage.setItem('supportx_token', tok);
      localStorage.setItem('supportx_user', usr);
    }, jsonUser, t);
  }

  await setAuth(adminUser, adminToken);

  console.log('4. Capturing Admin Dashboard...');
  await page.goto('http://localhost:5173/dashboard', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 2500));
  await page.screenshot({ path: path.join(outDir, '04_admin_dashboard.png') });

  console.log('5. Capturing Create Ticket Page...');
  await page.goto('http://localhost:5173/create-ticket', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 1500));
  await page.screenshot({ path: path.join(outDir, '05_create_ticket.png') });

  console.log('6. Capturing All Tickets Page...');
  await page.goto('http://localhost:5173/all-tickets', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 2000));
  await page.screenshot({ path: path.join(outDir, '06_all_tickets.png') });

  console.log('7. Capturing Department Analytics...');
  await page.goto('http://localhost:5173/department-analytics', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 2000));
  await page.screenshot({ path: path.join(outDir, '07_department_analytics.png') });

  console.log('8. Capturing AI Reports Page...');
  await page.goto('http://localhost:5173/ai-reports', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 2000));
  await page.screenshot({ path: path.join(outDir, '08_ai_reports.png') });

  console.log('9. Capturing Real-Time Chat...');
  await page.goto('http://localhost:5173/chat', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 2000));
  await page.screenshot({ path: path.join(outDir, '09_realtime_chat.png') });

  console.log('10. Capturing Employees Page...');
  await page.goto('http://localhost:5173/employees', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 1500));
  await page.screenshot({ path: path.join(outDir, '10_employees.png') });

  console.log('11. Capturing Departments Page...');
  await page.goto('http://localhost:5173/departments', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 1500));
  await page.screenshot({ path: path.join(outDir, '11_departments.png') });

  console.log('12. Capturing Activity Logs...');
  await page.goto('http://localhost:5173/activity-logs', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 1500));
  await page.screenshot({ path: path.join(outDir, '12_activity_logs.png') });

  await setAuth(employeeUser, employeeToken);

  console.log('13. Capturing Employee Dashboard...');
  await page.goto('http://localhost:5173/dashboard', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 2500));
  await page.screenshot({ path: path.join(outDir, '13_employee_dashboard.png') });

  console.log('14. Capturing My Tickets...');
  await page.goto('http://localhost:5173/tickets', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 2000));
  await page.screenshot({ path: path.join(outDir, '14_my_tickets.png') });

  if (sampleTicket) {
    console.log('15. Capturing Ticket Detail:', sampleTicket._id);
    await page.goto('http://localhost:5173/tickets/' + sampleTicket._id, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 2500));
    await page.screenshot({ path: path.join(outDir, '15_ticket_detail.png') });
  }

  console.log('16. Capturing Leaderboard...');
  await page.goto('http://localhost:5173/leaderboard', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 2000));
  await page.screenshot({ path: path.join(outDir, '16_leaderboard.png') });

  console.log('17. Capturing My Profile...');
  await page.goto('http://localhost:5173/profile', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 1500));
  await page.screenshot({ path: path.join(outDir, '17_my_profile.png') });

  await browser.close();
  console.log('SUCCESS: All screenshots saved to', outDir);
  process.exit(0);
}

run().catch(err => {
  console.error('ERROR:', err);
  process.exit(1);
});
