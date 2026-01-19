# Operations Hub - Deployment Guide

This guide provides step-by-step instructions for deploying the Operations Hub PWA to production.

## Prerequisites

- Node.js 18+ and npm 9+
- PostgreSQL 14+
- HTTPS certificate (required for PWA features)
- Domain name
- (Optional) AWS S3 for file storage
- (Optional) Tokeet API access
- (Optional) Twilio account for WhatsApp

## 1. Server Setup

### 1.1 Provision Server

Recommended specifications:
- **CPU**: 2+ cores
- **RAM**: 4GB minimum (8GB recommended)
- **Storage**: 50GB SSD
- **OS**: Ubuntu 22.04 LTS

### 1.2 Install Dependencies

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install PostgreSQL 14
sudo apt install -y postgresql postgresql-contrib

# Install Nginx
sudo apt install -y nginx

# Install Certbot for SSL
sudo apt install -y certbot python3-certbot-nginx

# Install PM2 for process management
sudo npm install -g pm2
```

## 2. Database Setup

### 2.1 Create Database

```bash
# Switch to postgres user
sudo -u postgres psql

# In PostgreSQL shell:
CREATE DATABASE operations_hub;
CREATE USER operations_user WITH ENCRYPTED PASSWORD 'your_secure_password';
GRANT ALL PRIVILEGES ON DATABASE operations_hub TO operations_user;
\q
```

### 2.2 Run Migrations

```bash
# Copy database schema
psql -U operations_user -d operations_hub -f database-schema.sql
```

### 2.3 Create Initial Admin User

```bash
# Connect to database
psql -U operations_user -d operations_hub

# Insert admin user (replace with your details)
INSERT INTO users (email, password_hash, name, role)
VALUES (
  'admin@yourdomain.com',
  crypt('your_admin_password', gen_salt('bf', 12)),
  'Admin User',
  'Admin'
);
```

## 3. Application Deployment

### 3.1 Clone and Setup

```bash
# Create app directory
sudo mkdir -p /var/www/operations-hub
cd /var/www/operations-hub

# Copy application files
# (Upload your files via git, scp, or rsync)

# Install dependencies
npm install --production

# Create uploads directory
mkdir -p uploads
chmod 755 uploads
```

### 3.2 Environment Configuration

```bash
# Create .env file
cp .env.example .env
nano .env
```

Configure all required environment variables:

```bash
# Database
DATABASE_URL=postgresql://operations_user:password@localhost:5432/operations_hub

# Application
NODE_ENV=production
PORT=3000
APP_URL=https://yourdomain.com
SESSION_SECRET=$(openssl rand -hex 32)
JWT_SECRET=$(openssl rand -hex 32)

# Generate VAPID keys for push notifications
npm run generate-vapid
# Copy output to .env

# Configure other services (Tokeet, Twilio, etc.)
```

### 3.3 Build Application

```bash
# Build frontend
npm run build

# Test server
npm start
```

## 4. Nginx Configuration

### 4.1 Create Nginx Config

```bash
sudo nano /etc/nginx/sites-available/operations-hub
```

```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com www.yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    client_max_body_size 20M;

    # Root directory for static files
    root /var/www/operations-hub/dist;
    index index.html;

    # Serve static files
    location / {
        try_files $uri $uri/ /index.html;
    }

    # API proxy
    location /api {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # Uploads directory
    location /uploads {
        alias /var/www/operations-hub/uploads;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    # Service worker
    location /service-worker.js {
        add_header Cache-Control "no-cache";
        expires 0;
    }

    # PWA manifest
    location /manifest.json {
        add_header Cache-Control "public, max-age=3600";
    }

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;
}
```

### 4.2 Enable Site

```bash
# Enable configuration
sudo ln -s /etc/nginx/sites-available/operations-hub /etc/nginx/sites-enabled/

# Test configuration
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx
```

## 5. SSL Certificate

```bash
# Obtain SSL certificate
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com

# Test auto-renewal
sudo certbot renew --dry-run
```

## 6. PM2 Process Management

### 6.1 Start Application

```bash
cd /var/www/operations-hub

# Start with PM2
pm2 start server.js --name operations-hub

# Save PM2 configuration
pm2 save

# Setup PM2 to start on boot
pm2 startup systemd
# Run the command that PM2 outputs
```

### 6.2 PM2 Configuration File

Create `ecosystem.config.js`:

```javascript
module.exports = {
  apps: [{
    name: 'operations-hub',
    script: './server.js',
    instances: 'max',
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production'
    },
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true,
    autorestart: true,
    max_memory_restart: '1G'
  }]
};
```

Start with config:
```bash
pm2 start ecosystem.config.js
```

## 7. Monitoring & Logs

### 7.1 PM2 Monitoring

```bash
# View logs
pm2 logs operations-hub

# Monitor processes
pm2 monit

# View status
pm2 status
```

### 7.2 Log Rotation

```bash
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 7
```

## 8. Database Backups

### 8.1 Automated Backups

Create backup script `/usr/local/bin/backup-db.sh`:

```bash
#!/bin/bash
BACKUP_DIR="/var/backups/operations-hub"
DATE=$(date +%Y%m%d_%H%M%S)
DB_NAME="operations_hub"
DB_USER="operations_user"

mkdir -p $BACKUP_DIR
pg_dump -U $DB_USER $DB_NAME | gzip > $BACKUP_DIR/backup_$DATE.sql.gz

# Keep only last 7 days
find $BACKUP_DIR -name "backup_*.sql.gz" -mtime +7 -delete
```

Make executable and schedule:
```bash
sudo chmod +x /usr/local/bin/backup-db.sh

# Add to crontab
sudo crontab -e
# Add line:
0 2 * * * /usr/local/bin/backup-db.sh
```

## 9. Security Hardening

### 9.1 Firewall

```bash
# Configure UFW
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow ssh
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

### 9.2 PostgreSQL Security

```bash
# Edit pg_hba.conf
sudo nano /etc/postgresql/14/main/pg_hba.conf

# Ensure only local connections
local   all             all                                     peer
host    all             all             127.0.0.1/32            scram-sha-256
```

### 9.3 File Permissions

```bash
# Set proper permissions
sudo chown -R www-data:www-data /var/www/operations-hub
sudo chmod -R 755 /var/www/operations-hub
sudo chmod -R 775 /var/www/operations-hub/uploads
```

## 10. Tokeet Integration Setup

### 10.1 Get API Credentials

1. Log into your Tokeet account
2. Go to Settings > API
3. Generate API key
4. Add to `.env` file

### 10.2 Configure Webhook

```bash
# Set webhook URL in Tokeet dashboard
https://yourdomain.com/api/integrations/tokeet/webhook

# Or use API
curl -X POST https://api.tokeet.com/v2/webhooks \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://yourdomain.com/api/integrations/tokeet/webhook",
    "events": ["inquiry.checkout"],
    "active": true
  }'
```

### 10.3 Initial Sync

```bash
# Trigger initial sync
curl -X POST https://yourdomain.com/api/integrations/tokeet/sync \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## 11. Push Notifications Setup

### 11.1 Generate VAPID Keys

```bash
# Install web-push CLI
npm install -g web-push

# Generate keys
web-push generate-vapid-keys

# Add to .env
VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
```

### 11.2 Test Push

```javascript
// Test in browser console
navigator.serviceWorker.register('/service-worker.js')
  .then(registration => {
    return registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: 'YOUR_VAPID_PUBLIC_KEY'
    });
  });
```

## 12. WhatsApp Integration

### 12.1 Twilio Setup

1. Create Twilio account
2. Get WhatsApp-enabled number
3. Configure in `.env`:

```bash
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_WHATSAPP_NUMBER=+14155238886
```

### 12.2 Test WhatsApp

```bash
curl -X POST https://api.twilio.com/2010-04-01/Accounts/$TWILIO_ACCOUNT_SID/Messages.json \
  -u $TWILIO_ACCOUNT_SID:$TWILIO_AUTH_TOKEN \
  -d "From=whatsapp:+14155238886" \
  -d "To=whatsapp:+447700900000" \
  -d "Body=Test message from Operations Hub"
```

## 13. Performance Optimization

### 13.1 Enable Gzip

Add to Nginx config:
```nginx
gzip on;
gzip_vary on;
gzip_min_length 1024;
gzip_types text/plain text/css text/xml text/javascript application/javascript application/json;
```

### 13.2 Database Optimization

```sql
-- Create indexes (if not already in schema)
CREATE INDEX CONCURRENTLY idx_jobs_date ON turnover_jobs(turnover_date);
CREATE INDEX CONCURRENTLY idx_inventory_property ON property_inventory(property_id);

-- Analyze tables
ANALYZE turnover_jobs;
ANALYZE property_inventory;
ANALYZE bookings;
```

### 13.3 Node.js Optimization

```bash
# Set NODE_ENV
export NODE_ENV=production

# Increase memory limit if needed
node --max-old-space-size=2048 server.js
```

## 14. Maintenance

### 14.1 Updates

```bash
# Pull latest code
cd /var/www/operations-hub
git pull origin main

# Install dependencies
npm install

# Rebuild
npm run build

# Restart
pm2 restart operations-hub
```

### 14.2 Health Checks

Create monitoring script:
```bash
#!/bin/bash
STATUS=$(curl -s -o /dev/null -w "%{http_code}" https://yourdomain.com/api/health)

if [ $STATUS -ne 200 ]; then
  echo "Site down! Status: $STATUS"
  pm2 restart operations-hub
fi
```

## 15. Troubleshooting

### 15.1 Common Issues

**Application won't start:**
```bash
# Check logs
pm2 logs operations-hub --lines 100

# Check environment variables
pm2 env operations-hub
```

**Database connection errors:**
```bash
# Test connection
psql -U operations_user -d operations_hub -c "SELECT 1;"

# Check PostgreSQL status
sudo systemctl status postgresql
```

**Nginx errors:**
```bash
# Check error log
sudo tail -f /var/log/nginx/error.log

# Test configuration
sudo nginx -t
```

### 15.2 Reset Database

```bash
# Backup first!
pg_dump -U operations_user operations_hub > backup.sql

# Drop and recreate
sudo -u postgres psql -c "DROP DATABASE operations_hub;"
sudo -u postgres psql -c "CREATE DATABASE operations_hub OWNER operations_user;"

# Restore schema
psql -U operations_user -d operations_hub -f database-schema.sql
```

## 16. Scaling

### 16.1 Horizontal Scaling

- Use load balancer (Nginx, HAProxy)
- Multiple application servers
- Shared PostgreSQL database
- Shared file storage (AWS S3)

### 16.2 Database Scaling

- Read replicas for reporting
- Connection pooling (PgBouncer)
- Partitioning large tables

## 17. Monitoring & Alerts

### 17.1 Application Monitoring

Consider integrating:
- Sentry (error tracking)
- New Relic (APM)
- DataDog (infrastructure)

### 17.2 Uptime Monitoring

- UptimeRobot
- Pingdom
- StatusCake

## Support

For issues or questions:
- Check logs: `pm2 logs operations-hub`
- Review documentation
- Check GitHub issues

---

**Deployment Checklist:**

- [ ] Server provisioned with required specs
- [ ] Dependencies installed (Node.js, PostgreSQL, Nginx)
- [ ] Database created and schema imported
- [ ] Admin user created
- [ ] Environment variables configured
- [ ] Application files deployed
- [ ] Frontend built
- [ ] Nginx configured and SSL enabled
- [ ] PM2 process manager setup
- [ ] Tokeet integration configured
- [ ] Push notifications enabled
- [ ] WhatsApp integration setup (optional)
- [ ] Backups configured
- [ ] Monitoring enabled
- [ ] Security hardening complete
- [ ] Load testing performed
- [ ] Documentation reviewed

**Post-Deployment:**

- [ ] Invite team members
- [ ] Import properties from Tokeet
- [ ] Configure master checklist
- [ ] Set inventory par levels
- [ ] Test turnover job creation
- [ ] Verify notifications
- [ ] Train staff on system
- [ ] Monitor performance for first week

---

Congratulations! Your Operations Hub PWA is now deployed and ready for production use.