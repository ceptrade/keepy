[README.md](https://github.com/user-attachments/files/24717131/README.md)
# Operations Hub - Property Management PWA

A production-ready Progressive Web App for managing short-let and Airbnb operations, including turnover cleanings, inventory management, maintenance tasks, and team coordination.

## 🚀 Features

### Core Functionality
- **Role-Based Access Control**: Admin, Cleaner, Handyman, and Contractor roles with granular permissions
- **Turnover Job Management**: Automated job creation from checkout events with 3pm deadline enforcement
- **Inventory Tracking**: Per-property inventory with par levels and low-stock alerts
- **Maintenance Module**: Manual job creation with trade-specific contractor assignment
- **Issue Reporting**: Mandatory photo/video evidence linked to specific bookings
- **Real-time Notifications**: In-app, push, and WhatsApp notification support

### Status Color Coding
- 🔴 **Red**: Needs cleaning (not started)
- 🟡 **Yellow**: Cleaning in progress
- 🟢 **Green**: Ready for guests (completed)

### Key Workflows

#### 1. Turnover Jobs
- Automatically created after checkout
- Standardized checklist (admin-configurable)
- Mandatory completion media (photos/videos)
- 3:00 PM deadline with warnings
- Status tracking and progress monitoring

#### 2. Inventory Management
Default categories:
- Linen (per-property tracking)
- Towels
- Toilet roll
- Coffee pods
- Cleaning chemicals
- Bin bags

Features:
- Par level thresholds
- Automatic alerts for low stock
- Audit trail for all adjustments
- Issue reporting with booking linkage

#### 3. Maintenance
- Manual job creation
- Trade-specific contractor assignment
- Priority levels (high/medium/low)
- Photo/video documentation
- Contractor profiles with ratings and rates

## 👥 User Roles & Permissions

### Admin/Operations
- Full control over all features
- Create/edit roles and permissions
- Assign jobs to team members
- View all properties and bookings
- Access to dashboards and reports
- Manage team and settings

### Cleaner
- View assigned turnover jobs
- Update job status and checklists
- Upload completion media
- Report missing/damaged items
- Add notes and comments
- Cannot adjust inventory directly

### Handyman
- View assigned maintenance jobs
- Update job status
- Upload photos/videos
- Report issues
- Add comments

### Contractor
- View assigned jobs only
- Update job status
- Upload evidence
- Add job notes
- Limited permissions

## 🔐 Authentication

### Login System
- Email and password authentication
- Invite-link based user creation
- Admin can deactivate users
- Session management

### Demo Accounts
```
Admin:
- Email: admin@example.com
- Password: admin123

Cleaner:
- Email: cleaner@example.com
- Password: clean123

Handyman:
- Email: handyman@example.com
- Password: fix123
```

## 📱 PWA Features

### Offline Capability
- Service worker for offline access
- Cached core assets
- View assigned jobs offline
- Queue actions for sync when online
- Background sync for job updates

### Installable
- Add to home screen on mobile
- Desktop app experience
- Native-like performance
- Push notification support

### Performance
- Mobile-first responsive design
- Optimized asset loading
- Efficient state management
- Fast navigation

## 🔗 Tokeet Integration

### Integration Points
- Property import
- Booking/reservation sync
- Check-in/out dates
- Guest information
- Booking references

### Implementation Options
1. **Full API Integration** (recommended)
   - Real-time sync
   - Automated job creation
   - Bidirectional updates

2. **Fallback Methods**
   - iCal feed import
   - CSV file upload
   - Manual entry with integration-ready structure

### Data Synced
- Properties (name, address)
- Bookings (guest name, dates, reference)
- Check-in/out events (triggers turnover jobs)

## 📊 Dashboard Views

### Admin Dashboard
- Today's turnovers by status
- Overdue/at-risk jobs
- Inventory alerts
- Maintenance queue
- Team performance metrics
- Filterable by property, staff, date

### Staff Dashboard
- My assigned jobs
- Today's schedule
- Deadline countdowns
- Quick access to checklists
- Media upload shortcuts
- Issue reporting

## 🔔 Notification System

### Notification Types

**Admin Alerts:**
- Job not started by X time
- Job not completed by 3pm
- Missing/damaged inventory reported
- Low stock below par level
- Maintenance issues raised
- Photos/comments uploaded

**Staff Alerts:**
- New job assigned
- Reminder before 3pm deadline
- Overdue job alert

### Notification Channels
1. **In-App**: Real-time updates in the interface
2. **Push**: Browser/mobile push notifications
3. **WhatsApp**: Integration-ready (requires setup)

### Configuration
- Admin can enable/disable per notification type
- Per-role notification preferences
- Per-user overrides available

## 📦 Inventory System

### Structure
- Per-property tracking
- Category-based organization
- Item-level counts
- Par level thresholds

### Features
- Real-time count updates
- Low stock alerts
- Automatic inventory reduction on issue reports
- Complete audit trail
- History of all adjustments

### Issue Reporting Workflow
1. Staff selects item
2. Chooses issue type (missing/damaged/low stock)
3. Uploads mandatory photo/video
4. Adds description
5. System auto-adjusts inventory
6. Issue linked to booking
7. Admin receives alert

## 🔧 Maintenance Module

### Job Creation
- Manual creation by admin (or authorized staff)
- Property selection
- Priority assignment
- Trade type specification
- Due date setting
- Description and notes

### Contractor Profiles
Each profile includes:
- Trade types (electrician, plumber, roofer, etc.)
- Rates (hourly/daily/callout)
- Internal score (admin-defined)
- Performance metrics:
  - On-time completion %
  - Quality ratings
  - Job history
- Internal admin notes
- Contact information

### Status Tracking
- Pending
- Assigned
- In Progress
- Completed
- Color-coded for quick identification

## ⚙️ Admin Settings

### Master Checklist
- Global checklist for all properties
- Mark items as required/optional
- Add/edit/remove items
- Changes apply to future jobs

### Role Permissions
Granular control over:
- View jobs
- Update job status
- Upload media
- Add comments
- Report missing items
- Adjust inventory
- Create maintenance
- See guest details

### Notification Settings
- Enable/disable per notification type
- Configure which roles receive each type
- Set timing for reminders
- WhatsApp integration setup

### Team Management
- Invite new users
- Assign roles
- Activate/deactivate accounts
- View team performance
- Edit user details

## 📈 Data Model

### Core Entities

**Properties**
- ID, name, address
- Inventory tracking
- Job history

**Bookings**
- ID, property reference
- Guest name
- Check-in/out dates
- Booking reference
- Source (Tokeet)

**Turnover Jobs**
- ID, property, booking
- Status, assigned user
- Checklist with timestamps
- Notes, media, issues
- Creation and completion dates

**Maintenance Jobs**
- ID, property
- Title, description
- Priority, status
- Assigned contractor
- Due date
- Media, comments

**Users**
- ID, email, password (hashed)
- Name, role, active status
- WhatsApp number
- Permissions

**Inventory Items**
- Property ID
- Item name, category
- Current count
- Par level
- Audit trail

**Issues**
- ID, job reference
- Booking reference
- Type (missing/damaged/low stock)
- Item, quantity
- Description, media
- Reporter, timestamp
- Resolution status

## 🛠️ Technical Stack

### Frontend
- React (hooks-based)
- Tailwind CSS (utility-first)
- Lucide React (icons)
- IndexedDB (offline storage)

### PWA
- Service Worker
- Web App Manifest
- Push API
- Background Sync
- Cache API

### State Management
- React useState/useEffect
- Custom hooks for business logic
- Context providers (recommended for production)

### API Integration
- RESTful endpoints (structure ready)
- WebSocket support (for real-time updates)
- Tokeet API integration layer

## 📱 Mobile Optimization

### Design Principles
- Touch-friendly targets (min 44x44px)
- Swipe gestures support
- Bottom navigation for thumb reach
- Optimized for one-handed use
- Fast-loading images
- Progressive enhancement

### Performance
- Code splitting
- Lazy loading
- Image optimization
- Minimal JavaScript bundle
- Efficient re-renders

## 🔒 Security & Privacy

### Authentication
- Secure password storage (hashing required in production)
- Session management
- Token-based API auth (recommended)
- CSRF protection

### Data Protection
- GDPR-compliant data handling
- User data export capability
- Right to deletion
- Audit trails
- Secure media uploads

### Access Control
- Role-based permissions
- Per-user overrides
- Action logging
- Sensitive data masking

## 📤 Export & Reporting

### Available Exports
- Job history (CSV)
- Inventory logs (CSV)
- Team performance reports
- Issue summaries
- Booking data

### Dashboard Analytics
- Completion rates
- Average turnaround time
- Inventory consumption trends
- Contractor performance
- Cost tracking

## 🚀 Deployment

### Requirements
- Node.js 18+ (for build)
- Modern web server (Nginx/Apache)
- HTTPS (required for PWA features)
- Database (PostgreSQL/MySQL recommended)
- File storage (for media uploads)

### Build Process
```bash
# Install dependencies
npm install

# Build for production
npm run build

# Deploy dist/ folder to web server
```

### PWA Setup
1. Serve over HTTPS
2. Register service worker
3. Configure push notifications
4. Set up background sync
5. Test installation

## 🔄 Future Enhancements

### Planned Features
- WhatsApp Business API integration
- Advanced scheduling/calendar
- Reporting dashboard
- Mobile app (React Native)
- QR code check-in
- Guest feedback collection
- Automated restocking
- Integration with PMS systems
- Team chat/messaging
- Time tracking
- Expense management

### Integration Roadmap
- Zapier webhooks
- Google Calendar sync
- QuickBooks integration
- Stripe for contractor payments
- Twilio for SMS

## 📞 Support

### Getting Started
1. Deploy the application
2. Create admin account
3. Configure settings (checklist, roles, notifications)
4. Set up Tokeet integration
5. Invite team members
6. Import properties and bookings
7. Start managing operations

### Best Practices
- Complete turnover checklist training
- Set realistic par levels
- Use photo evidence consistently
- Review issues daily
- Update contractor ratings
- Monitor inventory trends
- Regular team check-ins

## 📄 License

This is a production-ready application designed for property management operations. Customize as needed for your specific business requirements.

## 🤝 Contributing

Built with modern web technologies and best practices for scalability, performance, and user experience.

---

**Version**: 1.0.0  
**Last Updated**: January 2026  
**Status**: Production Ready
