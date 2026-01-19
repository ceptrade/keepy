# Quick Start Guide

Get Operations Hub running in 15 minutes!

## 🚀 Fast Setup (Development)

### 1. Prerequisites
- Node.js 18+ ([Download](https://nodejs.org/))
- PostgreSQL 14+ ([Download](https://www.postgresql.org/download/))
- Git

### 2. Clone & Install

```bash
# Clone the repository
git clone https://github.com/yourusername/operations-hub-pwa.git
cd operations-hub-pwa

# Install dependencies
npm install
```

### 3. Database Setup

```bash
# Create database
psql -U postgres -c "CREATE DATABASE operations_hub;"
psql -U postgres -c "CREATE USER operations_user WITH ENCRYPTED PASSWORD 'dev123';"
psql -U postgres -c "GRANT ALL PRIVILEGES ON DATABASE operations_hub TO operations_user;"

# Run migrations
psql -U operations_user -d operations_hub -f database-schema.sql
```

### 4. Configure Environment

```bash
# Copy environment template
cp .env.example .env

# Edit .env with your settings (minimum required):
# DATABASE_URL=postgresql://operations_user:dev123@localhost:5432/operations_hub
# JWT_SECRET=your_secret_here_at_least_32_characters
# SESSION_SECRET=your_session_secret_here
```

### 5. Start Development

```bash
# Terminal 1 - Start backend
npm start

# Terminal 2 - Start frontend (in another terminal)
npm run dev
```

### 6. Access the App

- Frontend: http://localhost:5173
- Backend API: http://localhost:3000

### 7. Login

Use demo accounts:
- **Admin**: admin@example.com / admin123
- **Cleaner**: cleaner@example.com / clean123
- **Handyman**: handyman@example.com / fix123

## 🎯 Next Steps

### Add Your First Property
1. Log in as Admin
2. Go to Settings
3. Properties section (coming from Tokeet sync)

### Configure Tokeet Integration
1. Get API key from Tokeet dashboard
2. Add to `.env`: `TOKEET_API_KEY=your_key`
3. Run sync: `curl -X POST http://localhost:3000/api/integrations/tokeet/sync`

### Enable Push Notifications
```bash
# Generate VAPID keys
npm install -g web-push
web-push generate-vapid-keys

# Add to .env
VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
```

### Setup WhatsApp (Optional)
1. Create Twilio account
2. Get WhatsApp-enabled number
3. Add credentials to `.env`:
   ```
   TWILIO_ACCOUNT_SID=...
   TWILIO_AUTH_TOKEN=...
   TWILIO_WHATSAPP_NUMBER=...
   ```

## 📱 Test PWA Features

### Install as App
1. Open in Chrome/Edge
2. Click install icon in address bar
3. Or use browser menu > Install App

### Test Offline
1. Open DevTools (F12)
2. Go to Application > Service Workers
3. Check "Offline"
4. Navigate - app still works!

### Test Notifications
1. Allow notifications when prompted
2. Create a test job
3. Assign to user
4. User receives notification

## 🐛 Troubleshooting

### Database Connection Error
```bash
# Check PostgreSQL is running
sudo systemctl status postgresql

# Test connection
psql -U operations_user -d operations_hub -c "SELECT 1;"
```

### Port Already in Use
```bash
# Change port in .env
PORT=3001

# Or kill process on port 3000
lsof -ti:3000 | xargs kill -9
```

### Build Errors
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
```

### Service Worker Not Registering
- Must use HTTPS (or localhost)
- Clear browser cache
- Check browser DevTools > Application > Service Workers

## 📚 Full Documentation

- [README.md](README.md) - Complete features and architecture
- [DEPLOYMENT.md](DEPLOYMENT.md) - Production deployment guide
- [CONTRIBUTING.md](CONTRIBUTING.md) - How to contribute

## 💡 Tips

- Use Chrome DevTools for debugging
- Check browser console for errors
- Monitor backend logs: `npm start` output
- Test on mobile: use local IP (e.g., http://192.168.1.100:5173)

## 🎉 You're Ready!

Start creating turnover jobs, managing inventory, and coordinating your team!

Need help? Open an issue on GitHub.