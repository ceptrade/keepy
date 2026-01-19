import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Calendar, CheckSquare, Home, Users, Package, Wrench, Bell, Settings, LogOut, Menu, X, Upload, Camera, AlertCircle, Clock, CheckCircle, AlertTriangle, Filter, Plus, Edit, Trash2, Eye, EyeOff, Download, MessageSquare, Star, DollarSign, TrendingUp, Search } from 'lucide-react';

// ======================
// MOCK DATA & CONSTANTS
// ======================

const MOCK_PROPERTIES = [
  { id: 'p1', name: 'Oceanview Villa', address: '123 Beach Road' },
  { id: 'p2', name: 'Downtown Loft', address: '456 City Center' },
  { id: 'p3', name: 'Garden Cottage', address: '789 Park Lane' },
  { id: 'p4', name: 'Mountain Retreat', address: '321 Alpine Way' }
];

const MOCK_BOOKINGS = [
  { id: 'b1', propertyId: 'p1', guestName: 'Sarah Johnson', checkIn: '2026-01-18', checkOut: '2026-01-20', reference: 'TKT-2024-001' },
  { id: 'b2', propertyId: 'p2', guestName: 'Mike Chen', checkIn: '2026-01-19', checkOut: '2026-01-21', reference: 'TKT-2024-002' },
  { id: 'b3', propertyId: 'p3', guestName: 'Emma Davis', checkIn: '2026-01-19', checkOut: '2026-01-22', reference: 'TKT-2024-003' },
  { id: 'b4', propertyId: 'p1', guestName: 'James Wilson', checkIn: '2026-01-21', checkOut: '2026-01-24', reference: 'TKT-2024-004' }
];

const DEFAULT_CHECKLIST = [
  { id: 'c1', item: 'Strip and remake beds', required: true },
  { id: 'c2', item: 'Clean all bathrooms', required: true },
  { id: 'c3', item: 'Vacuum and mop floors', required: true },
  { id: 'c4', item: 'Clean kitchen and appliances', required: true },
  { id: 'c5', item: 'Dust all surfaces', required: true },
  { id: 'c6', item: 'Empty trash bins', required: true },
  { id: 'c7', item: 'Check and refill consumables', required: true },
  { id: 'c8', item: 'Check all lights and switches', required: false },
  { id: 'c9', item: 'Inspect for damage', required: true },
  { id: 'c10', item: 'Take completion photos', required: true }
];

const INVENTORY_CATEGORIES = [
  { id: 'cat1', name: 'Linen', items: ['Single Sheet Set', 'Double Sheet Set', 'King Sheet Set', 'Pillow Cases', 'Duvet Covers'] },
  { id: 'cat2', name: 'Towels', items: ['Bath Towel', 'Hand Towel', 'Face Cloth', 'Beach Towel'] },
  { id: 'cat3', name: 'Toilet Roll', items: ['Toilet Paper (4-pack)', 'Toilet Paper (12-pack)'] },
  { id: 'cat4', name: 'Coffee Pods', items: ['Espresso Pods', 'Americano Pods', 'Decaf Pods'] },
  { id: 'cat5', name: 'Cleaning Chemicals', items: ['Multi-Surface Cleaner', 'Glass Cleaner', 'Bathroom Cleaner', 'Floor Cleaner', 'Bleach'] },
  { id: 'cat6', name: 'Bin Bags', items: ['Kitchen Bin Bags', 'Bathroom Bin Bags', 'Recycling Bags'] }
];

const TRADE_TYPES = ['Electrician', 'Plumber', 'Roofer', 'Carpenter', 'Painter', 'HVAC', 'Locksmith', 'General Handyman'];

// ======================
// UTILITY FUNCTIONS
// ======================

const generateId = () => Math.random().toString(36).substr(2, 9);

const formatDate = (date) => {
  const d = new Date(date);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatTime = (date) => {
  const d = new Date(date);
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
};

const getTimeUntilDeadline = (turnoverDate) => {
  const deadline = new Date(turnoverDate);
  deadline.setHours(15, 0, 0, 0);
  const now = new Date();
  const diff = deadline - now;
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  return { hours, minutes, isPast: diff < 0 };
};

// ======================
// MAIN APP COMPONENT
// ======================

const OperationsPWA = () => {
  // Auth & User State
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([
    { id: 'u1', email: 'admin@example.com', password: 'admin123', name: 'Admin User', role: 'Admin', active: true, whatsapp: '+447700900000' },
    { id: 'u2', email: 'cleaner@example.com', password: 'clean123', name: 'Jane Cleaner', role: 'Cleaner', active: true, whatsapp: '+447700900001' },
    { id: 'u3', email: 'handyman@example.com', password: 'fix123', name: 'Bob Handyman', role: 'Handyman', active: true, whatsapp: '+447700900002' }
  ]);

  // Roles & Permissions
  const [roles, setRoles] = useState({
    'Admin': {
      viewJobs: true, updateJobStatus: true, uploadMedia: true, addComments: true,
      reportMissing: true, adjustInventory: true, createMaintenance: true, seeGuestDetails: true
    },
    'Cleaner': {
      viewJobs: true, updateJobStatus: true, uploadMedia: true, addComments: true,
      reportMissing: true, adjustInventory: false, createMaintenance: false, seeGuestDetails: true
    },
    'Handyman': {
      viewJobs: true, updateJobStatus: true, uploadMedia: true, addComments: true,
      reportMissing: true, adjustInventory: false, createMaintenance: false, seeGuestDetails: false
    },
    'Contractor': {
      viewJobs: true, updateJobStatus: true, uploadMedia: true, addComments: true,
      reportMissing: false, adjustInventory: false, createMaintenance: false, seeGuestDetails: false
    }
  });

  // Jobs & Tasks State
  const [turnoverJobs, setTurnoverJobs] = useState([
    {
      id: 'tj1', propertyId: 'p1', bookingId: 'b1', turnoverDate: '2026-01-20',
      status: 'needs-cleaning', assignedTo: 'u2', checklist: DEFAULT_CHECKLIST.map(c => ({ ...c, completed: false })),
      notes: [], media: [], issues: [], createdAt: new Date('2026-01-18').toISOString()
    },
    {
      id: 'tj2', propertyId: 'p2', bookingId: 'b2', turnoverDate: '2026-01-21',
      status: 'in-progress', assignedTo: 'u2', checklist: DEFAULT_CHECKLIST.map(c => ({ ...c, completed: Math.random() > 0.5 })),
      notes: [{ text: 'Kitchen needs extra attention', timestamp: new Date().toISOString(), userId: 'u2' }],
      media: [], issues: [], createdAt: new Date('2026-01-19').toISOString()
    },
    {
      id: 'tj3', propertyId: 'p3', bookingId: 'b3', turnoverDate: '2026-01-22',
      status: 'needs-cleaning', assignedTo: null, checklist: DEFAULT_CHECKLIST.map(c => ({ ...c, completed: false })),
      notes: [], media: [], issues: [], createdAt: new Date('2026-01-19').toISOString()
    }
  ]);

  const [maintenanceJobs, setMaintenanceJobs] = useState([
    {
      id: 'mj1', propertyId: 'p1', title: 'Fix leaking tap', description: 'Bathroom sink tap is dripping',
      priority: 'high', status: 'assigned', assignedTo: 'u3', dueDate: '2026-01-22',
      media: [], comments: [], createdBy: 'u1', createdAt: new Date('2026-01-18').toISOString()
    }
  ]);

  // Inventory State
  const [inventory, setInventory] = useState({
    'p1': {
      'Single Sheet Set': { count: 8, parLevel: 6 },
      'Bath Towel': { count: 12, parLevel: 10 },
      'Toilet Paper (4-pack)': { count: 3, parLevel: 5 },
      'Espresso Pods': { count: 24, parLevel: 20 }
    },
    'p2': {
      'Single Sheet Set': { count: 4, parLevel: 4 },
      'Bath Towel': { count: 6, parLevel: 6 }
    },
    'p3': {
      'Double Sheet Set': { count: 5, parLevel: 4 },
      'Hand Towel': { count: 8, parLevel: 6 }
    }
  });

  const [inventoryLog, setInventoryLog] = useState([]);
  
  // Issues & Alerts
  const [issues, setIssues] = useState([
    {
      id: 'i1', jobId: 'tj1', bookingId: 'b1', propertyId: 'p1', reportedBy: 'u2',
      type: 'missing', item: 'Bath Towel', quantity: 2, description: 'Two bath towels missing',
      media: [], timestamp: new Date('2026-01-19T10:30:00').toISOString(), resolved: false
    }
  ]);

  // Contractor Profiles
  const [contractors, setContractors] = useState([
    {
      id: 'u3', name: 'Bob Handyman', trades: ['Plumber', 'General Handyman'],
      rate: { type: 'hourly', amount: 45 }, score: 4.5, notes: 'Reliable and fast',
      jobHistory: [], performanceMetrics: { onTimePercent: 95, completionQuality: 4.8 }
    }
  ]);

  // Settings & Config
  const [masterChecklist, setMasterChecklist] = useState(DEFAULT_CHECKLIST);
  const [notificationSettings, setNotificationSettings] = useState({
    jobNotStarted: { enabled: true, roles: ['Admin'] },
    jobNotCompleted: { enabled: true, roles: ['Admin'] },
    missingInventory: { enabled: true, roles: ['Admin'] },
    lowStock: { enabled: true, roles: ['Admin'] },
    maintenanceIssue: { enabled: true, roles: ['Admin'] },
    mediaUploaded: { enabled: false, roles: [] },
    newJobAssigned: { enabled: true, roles: ['Cleaner', 'Handyman', 'Contractor'] },
    deadlineReminder: { enabled: true, roles: ['Cleaner', 'Handyman', 'Contractor'] },
    overdueAlert: { enabled: true, roles: ['Cleaner', 'Handyman', 'Contractor'] }
  });

  // UI State
  const [activeView, setActiveView] = useState('dashboard');
  const [selectedJob, setSelectedJob] = useState(null);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(true);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [filterDate, setFilterDate] = useState('all');
  const [filterProperty, setFilterProperty] = useState('all');
  const [filterStaff, setFilterStaff] = useState('all');

  // ======================
  // AUTH FUNCTIONS
  // ======================

  const handleLogin = () => {
    const user = users.find(u => u.email === loginEmail && u.password === loginPassword && u.active);
    if (user) {
      setCurrentUser(user);
      setShowLoginModal(false);
      addNotification('success', `Welcome back, ${user.name}!`);
    } else {
      addNotification('error', 'Invalid credentials or account inactive');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setShowLoginModal(true);
    setActiveView('dashboard');
  };

  const hasPermission = (permission) => {
    if (!currentUser) return false;
    return roles[currentUser.role]?.[permission] || false;
  };

  // ======================
  // NOTIFICATION SYSTEM
  // ======================

  const addNotification = (type, message, actions = []) => {
    const notification = {
      id: generateId(),
      type,
      message,
      actions,
      timestamp: new Date().toISOString(),
      read: false
    };
    setNotifications(prev => [notification, ...prev]);
  };

  const markNotificationRead = (id) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  // ======================
  // JOB MANAGEMENT
  // ======================

  const updateJobStatus = (jobId, newStatus) => {
    setTurnoverJobs(prev => prev.map(job => 
      job.id === jobId ? { ...job, status: newStatus } : job
    ));
    
    if (newStatus === 'completed') {
      const job = turnoverJobs.find(j => j.id === jobId);
      addNotification('success', `Job completed for ${MOCK_PROPERTIES.find(p => p.id === job.propertyId)?.name}`);
    }
  };

  const updateChecklistItem = (jobId, checklistId, completed, issue = null) => {
    setTurnoverJobs(prev => prev.map(job => {
      if (job.id === jobId) {
        return {
          ...job,
          checklist: job.checklist.map(item => 
            item.id === checklistId 
              ? { ...item, completed, issue, completedAt: completed ? new Date().toISOString() : null }
              : item
          )
        };
      }
      return job;
    }));
  };

  const addJobNote = (jobId, noteText) => {
    setTurnoverJobs(prev => prev.map(job => {
      if (job.id === jobId) {
        return {
          ...job,
          notes: [...job.notes, {
            text: noteText,
            timestamp: new Date().toISOString(),
            userId: currentUser.id
          }]
        };
      }
      return job;
    }));
  };

  const uploadJobMedia = (jobId, mediaFile) => {
    // Simulate media upload
    const mediaItem = {
      id: generateId(),
      type: mediaFile.type.startsWith('image') ? 'photo' : 'video',
      url: URL.createObjectURL(mediaFile),
      uploadedBy: currentUser.id,
      timestamp: new Date().toISOString()
    };

    setTurnoverJobs(prev => prev.map(job => {
      if (job.id === jobId) {
        return { ...job, media: [...job.media, mediaItem] };
      }
      return job;
    }));

    addNotification('success', 'Media uploaded successfully');
  };

  const assignJob = (jobId, userId) => {
    setTurnoverJobs(prev => prev.map(job => 
      job.id === jobId ? { ...job, assignedTo: userId } : job
    ));
    
    const user = users.find(u => u.id === userId);
    addNotification('info', `Job assigned to ${user?.name}`);
  };

  // ======================
  // INVENTORY MANAGEMENT
  // ======================

  const adjustInventory = (propertyId, itemName, change, reason) => {
    setInventory(prev => {
      const newInventory = { ...prev };
      if (!newInventory[propertyId]) {
        newInventory[propertyId] = {};
      }
      if (!newInventory[propertyId][itemName]) {
        newInventory[propertyId][itemName] = { count: 0, parLevel: 0 };
      }
      
      newInventory[propertyId][itemName].count += change;
      
      return newInventory;
    });

    const logEntry = {
      id: generateId(),
      propertyId,
      itemName,
      change,
      reason,
      userId: currentUser.id,
      timestamp: new Date().toISOString(),
      newCount: (inventory[propertyId]?.[itemName]?.count || 0) + change
    };
    
    setInventoryLog(prev => [logEntry, ...prev]);

    if (change < 0) {
      const newCount = (inventory[propertyId]?.[itemName]?.count || 0) + change;
      const parLevel = inventory[propertyId]?.[itemName]?.parLevel || 0;
      
      if (newCount < parLevel) {
        addNotification('warning', `Low stock alert: ${itemName} at ${MOCK_PROPERTIES.find(p => p.id === propertyId)?.name}`);
      }
    }
  };

  const reportIssue = (jobId, bookingId, propertyId, issueType, itemName, quantity, description, mediaFiles) => {
    const issue = {
      id: generateId(),
      jobId,
      bookingId,
      propertyId,
      reportedBy: currentUser.id,
      type: issueType,
      item: itemName,
      quantity,
      description,
      media: mediaFiles,
      timestamp: new Date().toISOString(),
      resolved: false
    };

    setIssues(prev => [...prev, issue]);

    // Auto-adjust inventory for missing items
    if (issueType === 'missing' || issueType === 'damaged') {
      adjustInventory(propertyId, itemName, -quantity, `${issueType} - ${description}`);
    }

    addNotification('warning', `Issue reported: ${itemName} - ${issueType}`, [
      { label: 'View', action: () => setActiveView('issues') }
    ]);
  };

  // ======================
  // MAINTENANCE MANAGEMENT
  // ======================

  const createMaintenanceJob = (data) => {
    const job = {
      id: generateId(),
      ...data,
      status: 'pending',
      media: [],
      comments: [],
      createdBy: currentUser.id,
      createdAt: new Date().toISOString()
    };

    setMaintenanceJobs(prev => [...prev, job]);
    addNotification('success', 'Maintenance job created');
  };

  const updateMaintenanceStatus = (jobId, newStatus) => {
    setMaintenanceJobs(prev => prev.map(job => 
      job.id === jobId ? { ...job, status: newStatus } : job
    ));
  };

  // ======================
  // COMPUTED VALUES
  // ======================

  const myJobs = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'Admin') return turnoverJobs;
    return turnoverJobs.filter(job => job.assignedTo === currentUser.id);
  }, [currentUser, turnoverJobs]);

  const todayJobs = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return turnoverJobs.filter(job => job.turnoverDate === today);
  }, [turnoverJobs]);

  const overdueJobs = useMemo(() => {
    const now = new Date();
    return turnoverJobs.filter(job => {
      const deadline = new Date(job.turnoverDate);
      deadline.setHours(15, 0, 0, 0);
      return deadline < now && job.status !== 'completed';
    });
  }, [turnoverJobs]);

  const lowStockAlerts = useMemo(() => {
    const alerts = [];
    Object.entries(inventory).forEach(([propertyId, items]) => {
      Object.entries(items).forEach(([itemName, data]) => {
        if (data.count < data.parLevel) {
          alerts.push({
            propertyId,
            itemName,
            count: data.count,
            parLevel: data.parLevel
          });
        }
      });
    });
    return alerts;
  }, [inventory]);

  // ======================
  // COMPONENTS
  // ======================

  // Login Modal
  const LoginModal = () => (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-gradient-to-br from-slate-900 to-slate-800 p-8 rounded-2xl shadow-2xl max-w-md w-full mx-4 border border-slate-700">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full mb-4">
            <Home className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-3xl font-bold text-white mb-2">Operations Hub</h2>
          <p className="text-slate-400">Sign in to manage your properties</p>
        </div>
        
        <div className="space-y-4">
          <input
            type="email"
            placeholder="Email"
            value={loginEmail}
            onChange={(e) => setLoginEmail(e.target.value)}
            className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            onKeyPress={(e) => e.key === 'Enter' && handleLogin()}
          />
          <input
            type="password"
            placeholder="Password"
            value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value)}
            className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            onKeyPress={(e) => e.key === 'Enter' && handleLogin()}
          />
          <button
            onClick={handleLogin}
            className="w-full px-4 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-semibold rounded-lg hover:shadow-lg transform hover:scale-[1.02] transition-all"
          >
            Sign In
          </button>
        </div>

        <div className="mt-6 pt-6 border-t border-slate-700">
          <p className="text-sm text-slate-400 text-center">Demo Accounts:</p>
          <div className="mt-2 space-y-1 text-xs text-slate-500">
            <p>Admin: admin@example.com / admin123</p>
            <p>Cleaner: cleaner@example.com / clean123</p>
            <p>Handyman: handyman@example.com / fix123</p>
          </div>
        </div>
      </div>
    </div>
  );

  // Sidebar Navigation
  const Sidebar = () => (
    <>
      <div className={`fixed inset-0 bg-black/50 backdrop-blur-sm z-40 lg:hidden ${sidebarOpen ? '' : 'hidden'}`} onClick={() => setSidebarOpen(false)} />
      <aside className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-gradient-to-b from-slate-900 to-slate-800 border-r border-slate-700 transform transition-transform lg:transform-none ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between p-6 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center">
              <Home className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">OpHub</h1>
              <p className="text-xs text-slate-400">{currentUser?.role}</p>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="p-4 space-y-2">
          <NavItem icon={Calendar} label="Dashboard" view="dashboard" />
          <NavItem icon={CheckSquare} label="Turnover Jobs" view="turnovers" />
          <NavItem icon={Wrench} label="Maintenance" view="maintenance" />
          <NavItem icon={Package} label="Inventory" view="inventory" />
          <NavItem icon={AlertCircle} label="Issues" view="issues" />
          {currentUser?.role === 'Admin' && (
            <>
              <NavItem icon={Users} label="Team" view="team" />
              <NavItem icon={Settings} label="Settings" view="settings" />
            </>
          )}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-slate-700">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold">
              {currentUser?.name?.charAt(0)}
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-white">{currentUser?.name}</p>
              <p className="text-xs text-slate-400">{currentUser?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-slate-300 hover:bg-slate-700/50 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );

  const NavItem = ({ icon: Icon, label, view }) => (
    <button
      onClick={() => {
        setActiveView(view);
        setSidebarOpen(false);
      }}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
        activeView === view
          ? 'bg-gradient-to-r from-blue-500/20 to-indigo-600/20 text-white border border-blue-500/30'
          : 'text-slate-300 hover:bg-slate-700/50'
      }`}
    >
      <Icon className="w-5 h-5" />
      <span className="font-medium">{label}</span>
    </button>
  );

  // Status Badge
  const StatusBadge = ({ status }) => {
    const configs = {
      'needs-cleaning': { color: 'bg-red-500/20 text-red-400 border-red-500/30', label: 'Needs Cleaning' },
      'in-progress': { color: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30', label: 'In Progress' },
      'completed': { color: 'bg-green-500/20 text-green-400 border-green-500/30', label: 'Completed' },
      'pending': { color: 'bg-slate-500/20 text-slate-400 border-slate-500/30', label: 'Pending' },
      'assigned': { color: 'bg-blue-500/20 text-blue-400 border-blue-500/30', label: 'Assigned' }
    };

    const config = configs[status] || configs.pending;

    return (
      <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold border ${config.color}`}>
        {config.label}
      </span>
    );
  };

  // Dashboard View
  const DashboardView = () => {
    const todayStats = {
      total: todayJobs.length,
      completed: todayJobs.filter(j => j.status === 'completed').length,
      inProgress: todayJobs.filter(j => j.status === 'in-progress').length,
      notStarted: todayJobs.filter(j => j.status === 'needs-cleaning').length
    };

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold text-white">Dashboard</h2>
            <p className="text-slate-400 mt-1">
              {formatDate(new Date())} • {todayStats.total} jobs today
            </p>
          </div>
          {currentUser?.role === 'Admin' && (
            <button className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-lg hover:shadow-lg transition-all">
              <Plus className="w-4 h-4" />
              <span>New Job</span>
            </button>
          )}
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            icon={CheckCircle}
            label="Completed"
            value={todayStats.completed}
            total={todayStats.total}
            color="green"
          />
          <StatCard
            icon={Clock}
            label="In Progress"
            value={todayStats.inProgress}
            total={todayStats.total}
            color="yellow"
          />
          <StatCard
            icon={AlertCircle}
            label="Not Started"
            value={todayStats.notStarted}
            total={todayStats.total}
            color="red"
          />
          <StatCard
            icon={AlertTriangle}
            label="Overdue"
            value={overdueJobs.length}
            color="orange"
          />
        </div>

        {/* Alerts */}
        {(overdueJobs.length > 0 || lowStockAlerts.length > 0) && (
          <div className="bg-gradient-to-r from-red-500/10 to-orange-500/10 border border-red-500/30 rounded-xl p-4">
            <h3 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-orange-400" />
              Alerts Requiring Attention
            </h3>
            <div className="space-y-2">
              {overdueJobs.map(job => {
                const property = MOCK_PROPERTIES.find(p => p.id === job.propertyId);
                return (
                  <div key={job.id} className="flex items-center justify-between bg-slate-800/50 rounded-lg p-3">
                    <div>
                      <p className="text-sm font-medium text-white">{property?.name}</p>
                      <p className="text-xs text-slate-400">Overdue since 3:00 PM</p>
                    </div>
                    <button
                      onClick={() => {
                        setSelectedJob(job);
                        setActiveView('turnovers');
                      }}
                      className="px-3 py-1 bg-red-500 text-white text-xs rounded-lg hover:bg-red-600 transition-colors"
                    >
                      View Job
                    </button>
                  </div>
                );
              })}
              {lowStockAlerts.slice(0, 3).map((alert, idx) => {
                const property = MOCK_PROPERTIES.find(p => p.id === alert.propertyId);
                return (
                  <div key={idx} className="flex items-center justify-between bg-slate-800/50 rounded-lg p-3">
                    <div>
                      <p className="text-sm font-medium text-white">{alert.itemName} - {property?.name}</p>
                      <p className="text-xs text-slate-400">Stock: {alert.count} / Par Level: {alert.parLevel}</p>
                    </div>
                    <button
                      onClick={() => setActiveView('inventory')}
                      className="px-3 py-1 bg-yellow-500 text-white text-xs rounded-lg hover:bg-yellow-600 transition-colors"
                    >
                      Restock
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Today's Jobs */}
        <div>
          <h3 className="text-xl font-semibold text-white mb-4">Today's Turnovers</h3>
          <div className="grid gap-4">
            {todayJobs.length === 0 ? (
              <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-8 text-center">
                <CheckCircle className="w-12 h-12 text-green-400 mx-auto mb-3" />
                <p className="text-white font-medium">No turnovers scheduled for today</p>
                <p className="text-slate-400 text-sm mt-1">All caught up!</p>
              </div>
            ) : (
              todayJobs.map(job => <JobCard key={job.id} job={job} />)
            )}
          </div>
        </div>
      </div>
    );
  };

  const StatCard = ({ icon: Icon, label, value, total, color }) => {
    const colors = {
      green: 'from-green-500/20 to-emerald-600/20 border-green-500/30',
      yellow: 'from-yellow-500/20 to-amber-600/20 border-yellow-500/30',
      red: 'from-red-500/20 to-rose-600/20 border-red-500/30',
      orange: 'from-orange-500/20 to-red-600/20 border-orange-500/30'
    };

    return (
      <div className={`bg-gradient-to-br ${colors[color]} border rounded-xl p-6`}>
        <div className="flex items-center justify-between mb-2">
          <Icon className="w-8 h-8 text-white opacity-80" />
          <span className="text-3xl font-bold text-white">{value}</span>
        </div>
        <p className="text-sm text-slate-300 font-medium">{label}</p>
        {total !== undefined && (
          <p className="text-xs text-slate-400 mt-1">of {total} total</p>
        )}
      </div>
    );
  };

  const JobCard = ({ job }) => {
    const property = MOCK_PROPERTIES.find(p => p.id === job.propertyId);
    const booking = MOCK_BOOKINGS.find(b => b.id === job.bookingId);
    const assignedUser = users.find(u => u.id === job.assignedTo);
    const timeUntil = getTimeUntilDeadline(job.turnoverDate);
    
    const statusColors = {
      'needs-cleaning': 'border-l-red-500 bg-red-500/5',
      'in-progress': 'border-l-yellow-500 bg-yellow-500/5',
      'completed': 'border-l-green-500 bg-green-500/5'
    };

    return (
      <div
        onClick={() => {
          setSelectedJob(job);
          setActiveView('turnovers');
        }}
        className={`bg-slate-800/50 border border-slate-700 ${statusColors[job.status]} border-l-4 rounded-xl p-4 hover:bg-slate-800 transition-all cursor-pointer`}
      >
        <div className="flex items-start justify-between mb-3">
          <div>
            <h4 className="text-lg font-semibold text-white">{property?.name}</h4>
            <p className="text-sm text-slate-400">{property?.address}</p>
          </div>
          <StatusBadge status={job.status} />
        </div>

        <div className="grid grid-cols-2 gap-4 mb-3">
          <div>
            <p className="text-xs text-slate-400">Guest</p>
            <p className="text-sm text-white font-medium">{booking?.guestName}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Turnover Date</p>
            <p className="text-sm text-white font-medium">{formatDate(job.turnoverDate)}</p>
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-700">
          <div className="flex items-center gap-2">
            {assignedUser ? (
              <>
                <div className="w-6 h-6 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center text-xs text-white font-semibold">
                  {assignedUser.name.charAt(0)}
                </div>
                <span className="text-sm text-slate-300">{assignedUser.name}</span>
              </>
            ) : (
              <span className="text-sm text-slate-400 italic">Unassigned</span>
            )}
          </div>
          
          {job.status !== 'completed' && (
            <div className={`flex items-center gap-1 text-sm ${timeUntil.isPast ? 'text-red-400' : 'text-slate-300'}`}>
              <Clock className="w-4 h-4" />
              <span>
                {timeUntil.isPast 
                  ? 'Overdue' 
                  : `${Math.abs(timeUntil.hours)}h ${Math.abs(timeUntil.minutes)}m`
                }
              </span>
            </div>
          )}
        </div>
      </div>
    );
  };

  // Turnover Jobs View
  const TurnoverJobsView = () => {
    const filteredJobs = turnoverJobs.filter(job => {
      if (filterProperty !== 'all' && job.propertyId !== filterProperty) return false;
      if (filterStaff !== 'all' && job.assignedTo !== filterStaff) return false;
      if (filterDate === 'today') {
        const today = new Date().toISOString().split('T')[0];
        return job.turnoverDate === today;
      }
      return true;
    });

    if (selectedJob) {
      return <JobDetailView job={selectedJob} onBack={() => setSelectedJob(null)} />;
    }

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-3xl font-bold text-white">Turnover Jobs</h2>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3">
          <select
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Dates</option>
            <option value="today">Today Only</option>
          </select>

          <select
            value={filterProperty}
            onChange={(e) => setFilterProperty(e.target.value)}
            className="px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Properties</option>
            {MOCK_PROPERTIES.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>

          {currentUser?.role === 'Admin' && (
            <select
              value={filterStaff}
              onChange={(e) => setFilterStaff(e.target.value)}
              className="px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Staff</option>
              {users.filter(u => u.role === 'Cleaner').map(u => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          )}
        </div>

        {/* Jobs Grid */}
        <div className="grid gap-4">
          {filteredJobs.map(job => <JobCard key={job.id} job={job} />)}
        </div>
      </div>
    );
  };

  // Job Detail View
  const JobDetailView = ({ job, onBack }) => {
    const property = MOCK_PROPERTIES.find(p => p.id === job.propertyId);
    const booking = MOCK_BOOKINGS.find(b => b.id === job.bookingId);
    const assignedUser = users.find(u => u.id === job.assignedTo);
    const [noteText, setNoteText] = useState('');
    const [showMediaUpload, setShowMediaUpload] = useState(false);
    const [selectedFile, setSelectedFile] = useState(null);

    const completedItems = job.checklist.filter(item => item.completed).length;
    const progress = Math.round((completedItems / job.checklist.length) * 100);

    const canComplete = job.checklist.every(item => !item.required || item.completed) && job.media.length > 0;

    const handleFileSelect = (e) => {
      const file = e.target.files[0];
      if (file) {
        setSelectedFile(file);
        uploadJobMedia(job.id, file);
        setShowMediaUpload(false);
      }
    };

    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h2 className="text-2xl font-bold text-white">{property?.name}</h2>
            <p className="text-slate-400">{property?.address}</p>
          </div>
          <StatusBadge status={job.status} />
        </div>

        {/* Job Info */}
        <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <p className="text-sm text-slate-400 mb-1">Guest</p>
              <p className="text-white font-semibold">{booking?.guestName}</p>
              <p className="text-sm text-slate-400">{booking?.reference}</p>
            </div>
            <div>
              <p className="text-sm text-slate-400 mb-1">Turnover Date</p>
              <p className="text-white font-semibold">{formatDate(job.turnoverDate)}</p>
              <p className="text-sm text-slate-400">Deadline: 3:00 PM</p>
            </div>
            <div>
              <p className="text-sm text-slate-400 mb-1">Assigned To</p>
              {assignedUser ? (
                <>
                  <p className="text-white font-semibold">{assignedUser.name}</p>
                  <p className="text-sm text-slate-400">{assignedUser.role}</p>
                </>
              ) : (
                <p className="text-slate-400 italic">Not assigned</p>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-slate-400">Progress</span>
              <span className="text-sm font-semibold text-white">{progress}%</span>
            </div>
            <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-indigo-600 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Checklist */}
        <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <CheckSquare className="w-5 h-5" />
            Checklist ({completedItems}/{job.checklist.length})
          </h3>
          <div className="space-y-2">
            {job.checklist.map(item => (
              <div
                key={item.id}
                className="flex items-start gap-3 p-3 bg-slate-700/30 rounded-lg hover:bg-slate-700/50 transition-colors"
              >
                <input
                  type="checkbox"
                  checked={item.completed}
                  onChange={(e) => updateChecklistItem(job.id, item.id, e.target.checked)}
                  disabled={!hasPermission('updateJobStatus')}
                  className="mt-1 w-5 h-5 rounded border-slate-500 text-blue-500 focus:ring-blue-500 focus:ring-offset-slate-900"
                />
                <div className="flex-1">
                  <p className={`text-sm ${item.completed ? 'text-slate-400 line-through' : 'text-white'}`}>
                    {item.item}
                    {item.required && <span className="text-red-400 ml-1">*</span>}
                  </p>
                  {item.completedAt && (
                    <p className="text-xs text-slate-500 mt-1">
                      Completed: {formatTime(item.completedAt)}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Media */}
        <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Camera className="w-5 h-5" />
              Media ({job.media.length})
            </h3>
            {hasPermission('uploadMedia') && (
              <label className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg cursor-pointer transition-colors">
                <Upload className="w-4 h-4" />
                <span>Upload</span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </label>
            )}
          </div>
          {job.media.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {job.media.map(media => (
                <div key={media.id} className="aspect-square bg-slate-700 rounded-lg overflow-hidden">
                  {media.type === 'photo' ? (
                    <img src={media.url} alt="Job evidence" className="w-full h-full object-cover" />
                  ) : (
                    <video src={media.url} className="w-full h-full object-cover" controls />
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-slate-400 text-center py-8">No media uploaded yet</p>
          )}
        </div>

        {/* Notes */}
        <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <MessageSquare className="w-5 h-5" />
            Notes
          </h3>
          {hasPermission('addComments') && (
            <div className="flex gap-2 mb-4">
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add a note..."
                className="flex-1 px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                onKeyPress={(e) => {
                  if (e.key === 'Enter' && noteText.trim()) {
                    addJobNote(job.id, noteText);
                    setNoteText('');
                  }
                }}
              />
              <button
                onClick={() => {
                  if (noteText.trim()) {
                    addJobNote(job.id, noteText);
                    setNoteText('');
                  }
                }}
                className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
              >
                Add
              </button>
            </div>
          )}
          <div className="space-y-2">
            {job.notes.map((note, idx) => {
              const noteUser = users.find(u => u.id === note.userId);
              return (
                <div key={idx} className="p-3 bg-slate-700/30 rounded-lg">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium text-white">{noteUser?.name}</span>
                    <span className="text-xs text-slate-500">{formatTime(note.timestamp)}</span>
                  </div>
                  <p className="text-sm text-slate-300">{note.text}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        {hasPermission('updateJobStatus') && job.status !== 'completed' && (
          <div className="flex gap-3">
            {job.status === 'needs-cleaning' && (
              <button
                onClick={() => updateJobStatus(job.id, 'in-progress')}
                className="flex-1 px-6 py-3 bg-yellow-500 hover:bg-yellow-600 text-white font-semibold rounded-lg transition-colors"
              >
                Start Job
              </button>
            )}
            {job.status === 'in-progress' && (
              <button
                onClick={() => updateJobStatus(job.id, 'completed')}
                disabled={!canComplete}
                className={`flex-1 px-6 py-3 font-semibold rounded-lg transition-colors ${
                  canComplete
                    ? 'bg-green-500 hover:bg-green-600 text-white'
                    : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                }`}
              >
                {canComplete ? 'Mark Complete' : 'Complete Checklist & Upload Media'}
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  // Inventory View
  const InventoryView = () => {
    const [selectedPropertyForInventory, setSelectedPropertyForInventory] = useState(MOCK_PROPERTIES[0].id);
    const [showAddItem, setShowAddItem] = useState(false);

    const propertyInventory = inventory[selectedPropertyForInventory] || {};

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-3xl font-bold text-white">Inventory Management</h2>
          {hasPermission('adjustInventory') && (
            <button
              onClick={() => setShowAddItem(!showAddItem)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Item</span>
            </button>
          )}
        </div>

        {/* Property Selector */}
        <select
          value={selectedPropertyForInventory}
          onChange={(e) => setSelectedPropertyForInventory(e.target.value)}
          className="px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {MOCK_PROPERTIES.map(p => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>

        {/* Low Stock Alerts */}
        {lowStockAlerts.filter(a => a.propertyId === selectedPropertyForInventory).length > 0 && (
          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4">
            <h3 className="text-lg font-semibold text-yellow-400 mb-3 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              Low Stock Alerts
            </h3>
            <div className="space-y-2">
              {lowStockAlerts
                .filter(a => a.propertyId === selectedPropertyForInventory)
                .map((alert, idx) => (
                  <div key={idx} className="flex items-center justify-between bg-slate-800/50 rounded-lg p-3">
                    <div>
                      <p className="text-sm font-medium text-white">{alert.itemName}</p>
                      <p className="text-xs text-slate-400">Current: {alert.count} / Par: {alert.parLevel}</p>
                    </div>
                    <button className="px-3 py-1 bg-yellow-500 text-white text-xs rounded-lg hover:bg-yellow-600 transition-colors">
                      Order
                    </button>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Inventory by Category */}
        <div className="space-y-4">
          {INVENTORY_CATEGORIES.map(category => {
            const categoryItems = category.items.filter(item => propertyInventory[item]);
            if (categoryItems.length === 0) return null;

            return (
              <div key={category.id} className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
                <h3 className="text-lg font-semibold text-white mb-4">{category.name}</h3>
                <div className="space-y-3">
                  {categoryItems.map(itemName => {
                    const itemData = propertyInventory[itemName];
                    const isLow = itemData.count < itemData.parLevel;

                    return (
                      <div
                        key={itemName}
                        className={`flex items-center justify-between p-4 rounded-lg ${
                          isLow ? 'bg-yellow-500/10 border border-yellow-500/30' : 'bg-slate-700/30'
                        }`}
                      >
                        <div className="flex-1">
                          <p className="text-white font-medium">{itemName}</p>
                          <p className="text-sm text-slate-400">Par Level: {itemData.parLevel}</p>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className={`text-2xl font-bold ${isLow ? 'text-yellow-400' : 'text-white'}`}>
                              {itemData.count}
                            </p>
                            {isLow && <p className="text-xs text-yellow-400">Low Stock</p>}
                          </div>
                          {hasPermission('adjustInventory') && (
                            <div className="flex gap-2">
                              <button
                                onClick={() => adjustInventory(selectedPropertyForInventory, itemName, -1, 'Manual adjustment')}
                                className="p-2 bg-slate-600 hover:bg-slate-500 text-white rounded-lg transition-colors"
                              >
                                -
                              </button>
                              <button
                                onClick={() => adjustInventory(selectedPropertyForInventory, itemName, 1, 'Manual adjustment')}
                                className="p-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
                              >
                                +
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // Issues View
  const IssuesView = () => {
    return (
      <div className="space-y-6">
        <h2 className="text-3xl font-bold text-white">Reported Issues</h2>

        <div className="space-y-4">
          {issues.map(issue => {
            const property = MOCK_PROPERTIES.find(p => p.id === issue.propertyId);
            const booking = MOCK_BOOKINGS.find(b => b.id === issue.bookingId);
            const reporter = users.find(u => u.id === issue.reportedBy);

            return (
              <div key={issue.id} className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-semibold text-white">{issue.item}</h3>
                    <p className="text-sm text-slate-400">{property?.name}</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    issue.type === 'missing' ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
                    issue.type === 'damaged' ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30' :
                    'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
                  }`}>
                    {issue.type.charAt(0).toUpperCase() + issue.type.slice(1)}
                  </span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                  <div>
                    <p className="text-xs text-slate-400">Quantity</p>
                    <p className="text-sm text-white font-medium">{issue.quantity}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Guest</p>
                    <p className="text-sm text-white font-medium">{booking?.guestName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Reported By</p>
                    <p className="text-sm text-white font-medium">{reporter?.name}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Date</p>
                    <p className="text-sm text-white font-medium">{formatDate(issue.timestamp)}</p>
                  </div>
                </div>

                <p className="text-sm text-slate-300 mb-4">{issue.description}</p>

                {currentUser?.role === 'Admin' && !issue.resolved && (
                  <button
                    onClick={() => {
                      setIssues(prev => prev.map(i => 
                        i.id === issue.id ? { ...i, resolved: true } : i
                      ));
                    }}
                    className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg transition-colors"
                  >
                    Mark Resolved
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // Maintenance View
  const MaintenanceView = () => {
    const [showCreateForm, setShowCreateForm] = useState(false);

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-3xl font-bold text-white">Maintenance Jobs</h2>
          {hasPermission('createMaintenance') && (
            <button
              onClick={() => setShowCreateForm(!showCreateForm)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>New Job</span>
            </button>
          )}
        </div>

        <div className="space-y-4">
          {maintenanceJobs.map(job => {
            const property = MOCK_PROPERTIES.find(p => p.id === job.propertyId);
            const assignedUser = users.find(u => u.id === job.assignedTo);

            return (
              <div key={job.id} className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-semibold text-white">{job.title}</h3>
                    <p className="text-sm text-slate-400">{property?.name}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      job.priority === 'high' ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
                      job.priority === 'medium' ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' :
                      'bg-slate-500/20 text-slate-400 border border-slate-500/30'
                    }`}>
                      {job.priority} priority
                    </span>
                    <StatusBadge status={job.status} />
                  </div>
                </div>

                <p className="text-sm text-slate-300 mb-4">{job.description}</p>

                <div className="flex items-center justify-between pt-4 border-t border-slate-700">
                  <div>
                    {assignedUser && (
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center text-xs text-white font-semibold">
                          {assignedUser.name.charAt(0)}
                        </div>
                        <span className="text-sm text-slate-300">{assignedUser.name}</span>
                      </div>
                    )}
                  </div>
                  <div className="text-sm text-slate-400">
                    Due: {formatDate(job.dueDate)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // Settings View
  const SettingsView = () => {
    const [activeTab, setActiveTab] = useState('checklist');

    return (
      <div className="space-y-6">
        <h2 className="text-3xl font-bold text-white">Settings</h2>

        <div className="flex gap-2 border-b border-slate-700">
          {['checklist', 'notifications', 'roles'].map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 font-medium capitalize transition-colors ${
                activeTab === tab
                  ? 'text-white border-b-2 border-blue-500'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === 'checklist' && (
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
            <h3 className="text-lg font-semibold text-white mb-4">Master Checklist</h3>
            <p className="text-sm text-slate-400 mb-6">
              This checklist applies to all properties. Changes will affect future turnover jobs.
            </p>
            <div className="space-y-2">
              {masterChecklist.map(item => (
                <div key={item.id} className="flex items-center gap-3 p-3 bg-slate-700/30 rounded-lg">
                  <input
                    type="checkbox"
                    checked={item.required}
                    onChange={(e) => {
                      setMasterChecklist(prev => prev.map(i =>
                        i.id === item.id ? { ...i, required: e.target.checked } : i
                      ));
                    }}
                    className="w-5 h-5 rounded border-slate-500 text-blue-500 focus:ring-blue-500 focus:ring-offset-slate-900"
                  />
                  <input
                    type="text"
                    value={item.item}
                    onChange={(e) => {
                      setMasterChecklist(prev => prev.map(i =>
                        i.id === item.id ? { ...i, item: e.target.value } : i
                      ));
                    }}
                    className="flex-1 px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button className="p-2 text-red-400 hover:bg-red-500/20 rounded-lg transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
            <button className="mt-4 flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors">
              <Plus className="w-4 h-4" />
              <span>Add Item</span>
            </button>
          </div>
        )}

        {activeTab === 'notifications' && (
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
            <h3 className="text-lg font-semibold text-white mb-4">Notification Settings</h3>
            <div className="space-y-4">
              {Object.entries(notificationSettings).map(([key, setting]) => (
                <div key={key} className="flex items-center justify-between p-4 bg-slate-700/30 rounded-lg">
                  <div>
                    <p className="text-white font-medium capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</p>
                    <p className="text-sm text-slate-400">Enabled for: {setting.roles.join(', ') || 'None'}</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={setting.enabled}
                      onChange={(e) => {
                        setNotificationSettings(prev => ({
                          ...prev,
                          [key]: { ...prev[key], enabled: e.target.checked }
                        }));
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-600 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-800 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'roles' && (
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
            <h3 className="text-lg font-semibold text-white mb-4">Role Permissions</h3>
            <div className="space-y-6">
              {Object.entries(roles).map(([role, permissions]) => (
                <div key={role} className="p-4 bg-slate-700/30 rounded-lg">
                  <h4 className="text-white font-semibold mb-3">{role}</h4>
                  <div className="grid grid-cols-2 gap-3">
                    {Object.entries(permissions).map(([permission, enabled]) => (
                      <label key={permission} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={(e) => {
                            setRoles(prev => ({
                              ...prev,
                              [role]: { ...prev[role], [permission]: e.target.checked }
                            }));
                          }}
                          className="w-4 h-4 rounded border-slate-500 text-blue-500 focus:ring-blue-500 focus:ring-offset-slate-900"
                        />
                        <span className="text-sm text-slate-300 capitalize">
                          {permission.replace(/([A-Z])/g, ' $1').trim()}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Team View
  const TeamView = () => {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-3xl font-bold text-white">Team Management</h2>
          <button className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors">
            <Plus className="w-4 h-4" />
            <span>Invite User</span>
          </button>
        </div>

        <div className="grid gap-4">
          {users.map(user => (
            <div key={user.id} className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold text-lg">
                    {user.name.charAt(0)}
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-white">{user.name}</h3>
                    <p className="text-sm text-slate-400">{user.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-full text-sm font-medium">
                    {user.role}
                  </span>
                  <button
                    className={`px-3 py-1 rounded-full text-sm font-medium ${
                      user.active
                        ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                        : 'bg-red-500/20 text-red-400 border border-red-500/30'
                    }`}
                  >
                    {user.active ? 'Active' : 'Inactive'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // Main Render
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white">
      {showLoginModal && <LoginModal />}
      
      {!showLoginModal && (
        <div className="flex h-screen overflow-hidden">
          <Sidebar />
          
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Header */}
            <header className="bg-slate-900/50 border-b border-slate-700 px-6 py-4">
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-white transition-colors"
                >
                  <Menu className="w-5 h-5" />
                </button>
                
                <div className="flex-1 lg:flex-none" />
                
                <div className="flex items-center gap-3">
                  <button className="relative p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-white transition-colors">
                    <Bell className="w-5 h-5" />
                    {notifications.filter(n => !n.read).length > 0 && (
                      <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-semibold">
                        {notifications.filter(n => !n.read).length}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            </header>

            {/* Main Content */}
            <main className="flex-1 overflow-auto p-6">
              {activeView === 'dashboard' && <DashboardView />}
              {activeView === 'turnovers' && <TurnoverJobsView />}
              {activeView === 'maintenance' && <MaintenanceView />}
              {activeView === 'inventory' && <InventoryView />}
              {activeView === 'issues' && <IssuesView />}
              {activeView === 'team' && <TeamView />}
              {activeView === 'settings' && <SettingsView />}
            </main>
          </div>
        </div>
      )}
    </div>
  );
};

export default OperationsPWA;