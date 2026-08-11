require('dotenv').config();
const express = require('express');
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const bodyParser = require('body-parser');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(bodyParser.json());
app.use(express.static('public'));

// ─── Session Store ───────────────────────────────────────────────────────────
const SESSION_DIR = process.env.SESSION_PATH || './session';
if (!fs.existsSync(SESSION_DIR)) fs.mkdirSync(SESSION_DIR, { recursive: true });

const DATA_DIR = './data';
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const CONFIG_FILE = path.join(DATA_DIR, 'business.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const APPOINTMENTS_FILE = path.join(DATA_DIR, 'appointments.json');

function loadConfig() {
  if (fs.existsSync(CONFIG_FILE)) {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
  }
  const def = {
    name: process.env.BUSINESS_NAME || 'My Business',
    autoReply: true,
    welcomeMessage: "👋 Welcome to {business_name}! How can we help you today?\n\n1️⃣ View Menu\n2️⃣ Place Order\n3️⃣ Book Appointment\n4️⃣ Our Hours\n5️⃣ Contact Us",
    menuMessage: "🍽️ *{business_name} Menu*\n\n*Appetizers*\n🥤 Soft Drink — ₦500\n🥗 Salad — ₦1,500\n\n*Main Courses*\n🍛 Jollof Rice + Chicken — ₦3,000\n🍝 Pasta — ₦2,500\n🍔 Burger Combo — ₦4,000\n\n*Desserts*\n🧁 Cake — ₦1,200\n🍦 Ice Cream — ₦800",
    hoursMessage: "🕐 *Business Hours*\n\nMon-Fri: 8:00 AM - 9:00 PM\nSaturday: 9:00 AM - 10:00 PM\nSunday: 10:00 AM - 8:00 PM",
    contactMessage: "📞 *Contact Us*\n\n📱 WhatsApp: +234 XXX XXX XXXX\n📍 Address: 123 Main Street, Lagos\n📧 Email: hello@mybusiness.com",
    notUnderstoodMessage: "🤖 Sorry, I didn't understand that. Reply with a number (1-5) or type *MENU* to see our menu."
  };
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(def, null, 2));
  return def;
}

function saveConfig(cfg) {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2));
}

function loadOrders() {
  if (fs.existsSync(ORDERS_FILE)) return JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf-8'));
  return [];
}
function saveOrders(orders) { fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2)); }
function loadAppointments() {
  if (fs.existsSync(APPOINTMENTS_FILE)) return JSON.parse(fs.readFileSync(APPOINTMENTS_FILE, 'utf-8'));
  return [];
}
function saveAppointments(appts) { fs.writeFileSync(APPOINTMENTS_FILE, JSON.stringify(appts, null, 2)); }

// ─── WhatsApp Client ─────────────────────────────────────────────────────────
let whatsappClient = null;
let clientStatus = 'not_connected';
let qrCodeData = null;

function createClient() {
  const client = new Client({
    authStrategy: new LocalAuth({ dataPath: SESSION_DIR }),
    puppeteer: {
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    }
  });

  client.on('qr', (qr) => {
    console.log('📱 Scan the QR code below:');
    qrcode.generate(qr, { small: true });
    qrCodeData = qr;
    clientStatus = 'qr_ready';
  });

  client.on('authenticated', () => {
    console.log('✅ WhatsApp authenticated!');
    clientStatus = 'authenticated';
    qrCodeData = null;
  });

  client.on('auth_failure', (msg) => {
    console.error('❌ Auth failure:', msg);
    clientStatus = 'auth_failure';
  });

  client.on('disconnected', () => {
    console.log('⚠️ WhatsApp disconnected');
    clientStatus = 'disconnected';
  });

  client.on('ready', () => {
    console.log('✅ WhatsApp Bot is READY!');
    clientStatus = 'ready';
    qrCodeData = null;
  });

  client.on('message', async (message) => {
    try { await handleMessage(message); }
    catch (err) { console.error('Message handler error:', err.message); }
  });

  client.initialize();
  return client;
}

// Menu prices for order total calculation
const PRICES = {
  'jollof rice': 3000, 'jollof rice + chicken': 3000,
  'pasta': 2500, 'burger combo': 4000,
  'soft drink': 500, 'salad': 1500, 'cake': 1200, 'ice cream': 800
};

async function handleMessage(message) {
  const config = loadConfig();
  if (!config.autoReply) return;

  const chat = await message.getChat();
  if (chat.isGroup) return;

  const contact = await message.getContact();
  const phone = contact.number;
  const body = message.body.trim();

  // ── Command shortcuts ──────────────────────────────────────────────────────
  if (body.toUpperCase() === 'MENU') {
    await message.reply(config.menuMessage.replace('{business_name}', config.name));
    return;
  }
  if (body.toUpperCase() === 'STATUS') {
    const orders = loadOrders().filter(o => o.phone === phone && o.status !== 'delivered');
    if (!orders.length) { await message.reply("📦 You have no active orders."); return; }
    let resp = "📦 *Your Orders:*\n";
    orders.forEach(o => { resp += "\n🆔 " + o.id + "\n📝 " + o.items.join(', ') + "\n💰 ₦" + o.total.toLocaleString() + "\n📊 " + o.status + "\n"; });
    await message.reply(resp);
    return;
  }
  if (body.toUpperCase() === 'APPOINTMENTS') {
    const appts = loadAppointments().filter(a => a.phone === phone);
    if (!appts.length) { await message.reply("📅 You have no appointments."); return; }
    let resp = "📅 *Your Appointments:*\n";
    appts.forEach(a => { resp += "\n🆔 " + a.id + "\n📆 " + a.date + " at " + a.time + "\n📋 " + a.service + "\n"; });
    await message.reply(resp);
    return;
  }
  if (body.toUpperCase() === 'CANCEL') {
    await message.reply("To cancel, please contact us directly or reply with your appointment/order ID.");
    return;
  }

  // ── Session-based flow ─────────────────────────────────────────────────────
  let session = userSessions.get(phone);
  if (!session) { session = { step: 'main' }; userSessions.set(phone, session); }

  if (session.step === 'main') {
    if (body === '1') {
      await message.reply(config.menuMessage.replace('{business_name}', config.name)); return;
    }
    if (body === '2') {
      session.step = 'ordering'; session.data = { items: [] };
      await message.reply("🛒 *Place Your Order*\n\nWhat would you like? (e.g. Jollof Rice, Burger Combo)\n\nReply *DONE* when finished.\nReply *CANCEL* to cancel.");
      return;
    }
    if (body === '3') {
      session.step = 'booking'; session.data = {};
      await message.reply("📅 *Book an Appointment*\n\nWhat service do you need? (e.g. Haircut, Spa, Consultation)\n\nReply *CANCEL* to cancel.");
      return;
    }
    if (body === '4') {
      await message.reply(config.hoursMessage.replace('{business_name}', config.name)); return;
    }
    if (body === '5') {
      await message.reply(config.contactMessage); return;
    }
    await message.reply(config.welcomeMessage.replace('{business_name}', config.name));
    return;
  }

  // ── Order flow ─────────────────────────────────────────────────────────────
  if (session.step === 'ordering') {
    if (body.toUpperCase() === 'CANCEL') { userSessions.delete(phone); await message.reply("❌ Order cancelled."); return; }
    if (body.toUpperCase() === 'DONE') {
      if (!session.data.items.length) { await message.reply("🛒 Your order is empty. Add items or type *CANCEL*."); return; }
      let total = 0;
      session.data.items.forEach(item => { total += PRICES[item.toLowerCase()] || 2000; });
      const order = { id: uuidv4().split('-')[0].toUpperCase(), phone, items: session.data.items, total, status: 'received', createdAt: new Date().toISOString() };
      const orders = loadOrders(); orders.push(order); saveOrders(orders);
      userSessions.delete(phone);
      await message.reply("✅ *Order Confirmed!*\n\n🆔 Order ID: *" + order.id + "*\n📝 Items: " + order.items.join(', ') + "\n💰 Total: ₦" + total.toLocaleString() + "\n\nWe'll notify you when ready!");
      return;
    }
    session.data.items.push(body);
    await message.reply("✅ Added: *" + body + "*\n\nCurrent: " + session.data.items.join(', ') + "\n\nAdd more or reply *DONE*.");
    return;
  }

  // ── Booking flow ───────────────────────────────────────────────────────────
  if (session.step === 'booking') {
    if (body.toUpperCase() === 'CANCEL') { userSessions.delete(phone); await message.reply("❌ Booking cancelled."); return; }
    session.data.service = body; session.step = 'booking_date';
    await message.reply("📆 Service: *" + body + "*\n\nWhat date? (e.g. 2026-08-15)\n\nReply *CANCEL* to cancel.");
    return;
  }
  if (session.step === 'booking_date') {
    if (body.toUpperCase() === 'CANCEL') { userSessions.delete(phone); await message.reply("❌ Booking cancelled."); return; }
    session.data.date = body; session.step = 'booking_time';
    await message.reply("📆 Date: *" + body + "*\n\nWhat time? (e.g. 10:00 AM)\n\nReply *CANCEL* to cancel.");
    return;
  }
  if (session.step === 'booking_time') {
    if (body.toUpperCase() === 'CANCEL') { userSessions.delete(phone); await message.reply("❌ Booking cancelled."); return; }
    const appt = { id: uuidv4().split('-')[0].toUpperCase(), phone, service: session.data.service, date: session.data.date, time: body, status: 'confirmed', createdAt: new Date().toISOString() };
    const appts = loadAppointments(); appts.push(appt); saveAppointments(appts);
    userSessions.delete(phone);
    await message.reply("✅ *Appointment Booked!*\n\n🆔 ID: *" + appt.id + "*\n📋 Service: " + appt.service + "\n📆 Date: " + appt.date + "\n🕐 Time: " + appt.time + "\n\nSee you then! Reply *APPOINTMENTS* to view bookings.");
    return;
  }

  await message.reply(config.notUnderstoodMessage);
}

const userSessions = new Map();

// ─── REST API ────────────────────────────────────────────────────────────────
app.get('/api/status', (req, res) => {
  res.json({ status: clientStatus, business: loadConfig().name, autoReply: loadConfig().autoReply });
});

app.get('/api/qr', (req, res) => {
  if (qrCodeData) {
    qrcode.toDataURL(qrCodeData, (err, url) => {
      if (err) res.json({ qr: qrCodeData, status: clientStatus });
      else res.json({ qr: url, status: clientStatus });
    });
  } else {
    res.json({ qr: null, status: clientStatus });
  }
});

app.get('/api/config', (req, res) => { res.json(loadConfig()); });

app.post('/api/config', (req, res) => {
  const cfg = loadConfig();
  const allowed = ['name', 'welcomeMessage', 'menuMessage', 'hoursMessage', 'contactMessage', 'autoReply'];
  allowed.forEach(key => { if (req.body[key] !== undefined) cfg[key] = req.body[key]; });
  saveConfig(cfg);
  res.json({ success: true, config: cfg });
});

app.get('/api/orders', (req, res) => { res.json(loadOrders()); });
app.patch('/api/orders/:id', (req, res) => {
  const orders = loadOrders();
  const idx = orders.findIndex(o => o.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Order not found' });
  orders[idx] = { ...orders[idx], ...req.body };
  saveOrders(orders);
  res.json({ success: true, order: orders[idx] });
});

app.get('/api/appointments', (req, res) => { res.json(loadAppointments()); });
app.patch('/api/appointments/:id', (req, res) => {
  const appts = loadAppointments();
  const idx = appts.findIndex(a => a.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Appointment not found' });
  appts[idx] = { ...appts[idx], ...req.body };
  saveAppointments(appts);
  res.json({ success: true, appointment: appts[idx] });
});

app.get('/api/stats', (req, res) => {
  const orders = loadOrders();
  const appts = loadAppointments();
  const today = new Date().toISOString().split('T')[0];
  res.json({
    totalOrders: orders.length,
    todayOrders: orders.filter(o => o.createdAt.startsWith(today)).length,
    totalAppointments: appts.length,
    todayAppointments: appts.filter(a => a.date === today).length,
    totalRevenue: orders.reduce((s, o) => s + (o.total || 0), 0)
  });
});

app.post('/api/send', (req, res) => {
  const { phone, message: msg } = req.body;
  if (!phone || !msg) return res.status(400).json({ error: 'phone and message required' });
  if (!whatsappClient || clientStatus !== 'ready') return res.status(503).json({ error: 'WhatsApp not connected' });
  whatsappClient.sendMessage(phone + '@c.us', msg)
    .then(() => res.json({ success: true }))
    .catch(err => res.status(500).json({ error: err.message }));
});

app.post('/api/restart', (req, res) => {
  if (whatsappClient) {
    whatsappClient.destroy().then(() => {
      whatsappClient = createClient();
      res.json({ success: true });
    });
  } else {
    whatsappClient = createClient();
    res.json({ success: true });
  }
});

// ─── Dashboard served from ./public/dashboard.html ────────────────────────

// ─── Start ───────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
whatsappClient = createClient();

app.listen(PORT, () => {
  console.log('\n' + '╔' + '═'.repeat(46) + '╗');
  console.log('║     WhatsAppBiz Bot — RUNNING                ║');
  console.log('╠' + '═'.repeat(46) + '╣');
  console.log('║  🌐 Dashboard: http://localhost:' + PORT + '/dashboard    ║');
  console.log('║  📡 API:       http://localhost:' + PORT + '/api          ║');
  console.log('╚' + '═'.repeat(46) + '╝\n');
});
