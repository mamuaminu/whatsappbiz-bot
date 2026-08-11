# WhatsAppBiz Bot 🤖📱

**Auto-reply bot for Nigerian SMBs** — restaurants, shops, salons, service businesses.

Customers message your WhatsApp → Bot takes orders, books appointments, answers FAQs — 24/7. No staff needed.

## Features

- 📋 **Menu Display** — Customers reply `MENU` to see your menu with prices
- 🛒 **Order Taking** — Multi-item orders with automatic price calculation (₦)
- 📅 **Appointment Booking** — Date/time/service capture with confirmation
- 🕐 **Business Hours** — 24/7 automated answers
- 📊 **Dashboard** — Manage orders, appointments, settings, and send messages
- 🔄 **Session-based Flow** — Multi-step conversations without confusion

## Quick Start

```bash
# Install
npm install

# Run
npm start

# Open dashboard
open http://localhost:3000/dashboard
```

## First Setup

1. Run `npm start`
2. Open http://localhost:3000/dashboard
3. Scan the QR code with your WhatsApp (use your **business number**)
4. Wait for "Connected" status
5. Configure your business name, menu, hours in Settings
6. Share your WhatsApp number with customers!

## How Customers Use It

| Customer Types | Bot Response |
|---------------|--------------|
| `MENU` | Shows your menu with prices |
| `1` | Shows menu |
| `2` → item names → `DONE` | Places order |
| `3` → service → date → time | Books appointment |
| `4` | Shows business hours |
| `5` | Shows contact info |
| `STATUS` | Check order status |
| `APPOINTMENTS` | View booked appointments |

## Revenue Model

| Tier | Price | Features |
|------|-------|----------|
| **Free** | ₦0/mo | 1 business, 50 msgs/mo, basic menu |
| **Pro** | ₦5,000/mo | Unlimited msgs, analytics, order management |
| **Business** | ₦15,000/mo | Multi-business, team seats, priority support, API |

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/status` | Bot connection status |
| GET | `/api/qr` | QR code as base64 PNG |
| GET | `/api/config` | Business configuration |
| POST | `/api/config` | Update configuration |
| GET | `/api/orders` | List all orders |
| PATCH | `/api/orders/:id` | Update order status |
| GET | `/api/appointments` | List appointments |
| PATCH | `/api/appointments/:id` | Update appointment |
| GET | `/api/stats` | Dashboard statistics |
| POST | `/api/send` | Send message to customer |
| POST | `/api/restart` | Restart WhatsApp connection |

## Environment Variables

Edit `.env` file:

```env
PORT=3000
BUSINESS_NAME=My Business
AUTO_REPLY_ENABLED=true
SESSION_PATH=./session
NODE_ENV=production
```

## Deployment

### PM2 (Production)
```bash
npm install -g pm2
pm2 start index.js --name whatsappbiz
pm2 save
pm2 startup
```

### Docker
```bash
docker build -t whatsappbiz-bot .
docker run -d -p 3000:3000 --name whatsappbiz whatsappbiz-bot
```

## Nigeria Market Fit

- WhatsApp is the #1 communication channel for Nigerian SMBs
- No affordable automation tools exist for this segment
- Restaurants, salons, clinics, and retailers all need 24/7 responses
- Nigerian SMBs pay in Naira via Paystack/Flutterwave (tier upgrade ready)

## Tech Stack

- Node.js 22+ / Express
- whatsapp-web.js (WhatsApp Web API)
- Puppeteer (headless Chrome)
- JSON file storage (upgradeable to SQLite/PostgreSQL)
- Deploy: Railway, Render, VPS, PM2

## Next Steps

- [ ] Paystack/Flutterwave integration for tier upgrades
- [ ] Multiple business support (Business tier)
- [ ] WhatsApp Business API (official, not Web)
- [ ] Email notifications for new orders
- [ ]Analytics dashboard with charts
- [ ] Multi-language support (Hausa, Yoruba, Igbo)
- [ ] Menu image support
- [ ] Scheduled auto-reply (out-of-hours)
- [ ] NPS/customer feedback collection

---

Built by [@mamuaminu](https://github.com/mamuaminu) | WhatsAppBiz Bot © 2026
