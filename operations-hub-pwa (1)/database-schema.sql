-- Operations Hub Database Schema
-- PostgreSQL 14+

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =====================
-- USERS & AUTHENTICATION
-- =====================

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'Cleaner',
    active BOOLEAN DEFAULT true,
    whatsapp VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP,
    CONSTRAINT valid_role CHECK (role IN ('Admin', 'Cleaner', 'Handyman', 'Contractor'))
);

CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(50) UNIQUE NOT NULL,
    permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE user_permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    permission VARCHAR(100) NOT NULL,
    granted BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================
-- PROPERTIES & BOOKINGS
-- =====================

CREATE TABLE properties (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    address TEXT,
    tokeet_id VARCHAR(100) UNIQUE,
    active BOOLEAN DEFAULT true,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID REFERENCES properties(id) ON DELETE CASCADE,
    tokeet_id VARCHAR(100) UNIQUE,
    guest_name VARCHAR(255) NOT NULL,
    guest_email VARCHAR(255),
    guest_phone VARCHAR(20),
    check_in DATE NOT NULL,
    check_out DATE NOT NULL,
    booking_reference VARCHAR(100),
    status VARCHAR(50) DEFAULT 'confirmed',
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT valid_dates CHECK (check_out > check_in)
);

-- =====================
-- TURNOVER JOBS
-- =====================

CREATE TABLE turnover_jobs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID REFERENCES properties(id) ON DELETE CASCADE,
    booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
    turnover_date DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'needs-cleaning',
    assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
    deadline TIMESTAMP NOT NULL, -- 3:00 PM on turnover date
    started_at TIMESTAMP,
    completed_at TIMESTAMP,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT valid_status CHECK (status IN ('needs-cleaning', 'in-progress', 'completed'))
);

CREATE TABLE turnover_checklist_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    job_id UUID REFERENCES turnover_jobs(id) ON DELETE CASCADE,
    item_text TEXT NOT NULL,
    required BOOLEAN DEFAULT true,
    completed BOOLEAN DEFAULT false,
    completed_by UUID REFERENCES users(id),
    completed_at TIMESTAMP,
    issue_found BOOLEAN DEFAULT false,
    issue_description TEXT,
    display_order INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE job_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    job_id UUID REFERENCES turnover_jobs(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id),
    note_text TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE job_media (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    job_id UUID REFERENCES turnover_jobs(id) ON DELETE CASCADE,
    media_type VARCHAR(20) NOT NULL, -- 'photo' or 'video'
    file_path TEXT NOT NULL,
    file_size INTEGER,
    mime_type VARCHAR(100),
    uploaded_by UUID REFERENCES users(id),
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    metadata JSONB DEFAULT '{}'::jsonb,
    CONSTRAINT valid_media_type CHECK (media_type IN ('photo', 'video'))
);

-- =====================
-- MAINTENANCE JOBS
-- =====================

CREATE TABLE maintenance_jobs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID REFERENCES properties(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    priority VARCHAR(20) DEFAULT 'medium',
    status VARCHAR(50) DEFAULT 'pending',
    assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
    due_date DATE,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP,
    CONSTRAINT valid_priority CHECK (priority IN ('low', 'medium', 'high')),
    CONSTRAINT valid_status CHECK (status IN ('pending', 'assigned', 'in-progress', 'completed'))
);

CREATE TABLE maintenance_media (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    job_id UUID REFERENCES maintenance_jobs(id) ON DELETE CASCADE,
    media_type VARCHAR(20) NOT NULL,
    file_path TEXT NOT NULL,
    uploaded_by UUID REFERENCES users(id),
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT valid_media_type CHECK (media_type IN ('photo', 'video'))
);

CREATE TABLE maintenance_comments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    job_id UUID REFERENCES maintenance_jobs(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id),
    comment_text TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================
-- CONTRACTORS
-- =====================

CREATE TABLE contractor_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    trade_types TEXT[] NOT NULL DEFAULT '{}',
    rate_type VARCHAR(20), -- 'hourly', 'daily', 'callout'
    rate_amount DECIMAL(10,2),
    internal_score DECIMAL(3,2), -- 0.00 to 5.00
    internal_notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT valid_rate_type CHECK (rate_type IN ('hourly', 'daily', 'callout', NULL))
);

CREATE TABLE contractor_performance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    contractor_id UUID REFERENCES contractor_profiles(id) ON DELETE CASCADE,
    job_id UUID REFERENCES maintenance_jobs(id) ON DELETE CASCADE,
    on_time BOOLEAN,
    quality_rating DECIMAL(3,2), -- 0.00 to 5.00
    feedback TEXT,
    rated_by UUID REFERENCES users(id),
    rated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================
-- INVENTORY
-- =====================

CREATE TABLE inventory_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    display_order INTEGER,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE inventory_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    category_id UUID REFERENCES inventory_categories(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    unit VARCHAR(50), -- 'each', 'pack', 'bottle', etc.
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(category_id, name)
);

CREATE TABLE property_inventory (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID REFERENCES properties(id) ON DELETE CASCADE,
    item_id UUID REFERENCES inventory_items(id) ON DELETE CASCADE,
    current_count INTEGER DEFAULT 0,
    par_level INTEGER DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(property_id, item_id),
    CONSTRAINT non_negative_count CHECK (current_count >= 0)
);

CREATE TABLE inventory_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID REFERENCES properties(id) ON DELETE CASCADE,
    item_id UUID REFERENCES inventory_items(id) ON DELETE CASCADE,
    change_amount INTEGER NOT NULL, -- positive or negative
    new_count INTEGER NOT NULL,
    reason VARCHAR(255),
    job_id UUID REFERENCES turnover_jobs(id) ON DELETE SET NULL,
    user_id UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT non_negative_new_count CHECK (new_count >= 0)
);

-- =====================
-- ISSUES & REPORTS
-- =====================

CREATE TABLE issues (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    job_id UUID REFERENCES turnover_jobs(id) ON DELETE CASCADE,
    booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
    property_id UUID REFERENCES properties(id) ON DELETE CASCADE,
    item_id UUID REFERENCES inventory_items(id) ON DELETE SET NULL,
    item_name VARCHAR(255), -- For non-inventory items
    issue_type VARCHAR(50) NOT NULL,
    quantity INTEGER DEFAULT 1,
    description TEXT NOT NULL,
    reported_by UUID REFERENCES users(id),
    reported_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resolved BOOLEAN DEFAULT false,
    resolved_by UUID REFERENCES users(id),
    resolved_at TIMESTAMP,
    CONSTRAINT valid_issue_type CHECK (issue_type IN ('missing', 'damaged', 'low-stock', 'other'))
);

CREATE TABLE issue_media (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    issue_id UUID REFERENCES issues(id) ON DELETE CASCADE,
    media_type VARCHAR(20) NOT NULL,
    file_path TEXT NOT NULL,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT valid_media_type CHECK (media_type IN ('photo', 'video'))
);

-- =====================
-- NOTIFICATIONS
-- =====================

CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    notification_type VARCHAR(100) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    data JSONB DEFAULT '{}'::jsonb,
    read BOOLEAN DEFAULT false,
    sent_in_app BOOLEAN DEFAULT false,
    sent_push BOOLEAN DEFAULT false,
    sent_whatsapp BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    read_at TIMESTAMP
);

CREATE TABLE notification_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    notification_type VARCHAR(100) NOT NULL,
    in_app_enabled BOOLEAN DEFAULT true,
    push_enabled BOOLEAN DEFAULT true,
    whatsapp_enabled BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, notification_type)
);

-- =====================
-- SYSTEM SETTINGS
-- =====================

CREATE TABLE system_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value JSONB NOT NULL,
    updated_by UUID REFERENCES users(id),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE master_checklist (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    item_text TEXT NOT NULL,
    required BOOLEAN DEFAULT true,
    display_order INTEGER NOT NULL,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================
-- AUDIT & LOGS
-- =====================

CREATE TABLE audit_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50),
    entity_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================
-- INDEXES
-- =====================

-- Users
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_active ON users(active);

-- Properties & Bookings
CREATE INDEX idx_properties_tokeet_id ON properties(tokeet_id);
CREATE INDEX idx_bookings_property_id ON bookings(property_id);
CREATE INDEX idx_bookings_check_in ON bookings(check_in);
CREATE INDEX idx_bookings_check_out ON bookings(check_out);
CREATE INDEX idx_bookings_tokeet_id ON bookings(tokeet_id);

-- Jobs
CREATE INDEX idx_turnover_jobs_property_id ON turnover_jobs(property_id);
CREATE INDEX idx_turnover_jobs_booking_id ON turnover_jobs(booking_id);
CREATE INDEX idx_turnover_jobs_status ON turnover_jobs(status);
CREATE INDEX idx_turnover_jobs_assigned_to ON turnover_jobs(assigned_to);
CREATE INDEX idx_turnover_jobs_turnover_date ON turnover_jobs(turnover_date);
CREATE INDEX idx_turnover_jobs_deadline ON turnover_jobs(deadline);

CREATE INDEX idx_maintenance_jobs_property_id ON maintenance_jobs(property_id);
CREATE INDEX idx_maintenance_jobs_status ON maintenance_jobs(status);
CREATE INDEX idx_maintenance_jobs_assigned_to ON maintenance_jobs(assigned_to);
CREATE INDEX idx_maintenance_jobs_due_date ON maintenance_jobs(due_date);

-- Inventory
CREATE INDEX idx_property_inventory_property_id ON property_inventory(property_id);
CREATE INDEX idx_property_inventory_item_id ON property_inventory(item_id);
CREATE INDEX idx_inventory_transactions_property_id ON inventory_transactions(property_id);
CREATE INDEX idx_inventory_transactions_created_at ON inventory_transactions(created_at);

-- Issues
CREATE INDEX idx_issues_job_id ON issues(job_id);
CREATE INDEX idx_issues_booking_id ON issues(booking_id);
CREATE INDEX idx_issues_property_id ON issues(property_id);
CREATE INDEX idx_issues_resolved ON issues(resolved);

-- Notifications
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_notifications_read ON notifications(read);
CREATE INDEX idx_notifications_created_at ON notifications(created_at);

-- =====================
-- FUNCTIONS & TRIGGERS
-- =====================

-- Update timestamp trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply updated_at triggers
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_properties_updated_at BEFORE UPDATE ON properties
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_bookings_updated_at BEFORE UPDATE ON bookings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_turnover_jobs_updated_at BEFORE UPDATE ON turnover_jobs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_maintenance_jobs_updated_at BEFORE UPDATE ON maintenance_jobs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Auto-create turnover job from checkout
CREATE OR REPLACE FUNCTION create_turnover_job_from_checkout()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'checked-out' AND OLD.status != 'checked-out' THEN
        INSERT INTO turnover_jobs (
            property_id,
            booking_id,
            turnover_date,
            deadline,
            status
        ) VALUES (
            NEW.property_id,
            NEW.id,
            NEW.check_out,
            NEW.check_out + TIME '15:00:00',
            'needs-cleaning'
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER booking_checkout_creates_job
    AFTER UPDATE ON bookings
    FOR EACH ROW
    EXECUTE FUNCTION create_turnover_job_from_checkout();

-- Auto-adjust inventory on issue report
CREATE OR REPLACE FUNCTION adjust_inventory_on_issue()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.issue_type IN ('missing', 'damaged') AND NEW.item_id IS NOT NULL THEN
        -- Update property inventory
        UPDATE property_inventory
        SET current_count = GREATEST(0, current_count - NEW.quantity)
        WHERE property_id = NEW.property_id AND item_id = NEW.item_id;
        
        -- Log transaction
        INSERT INTO inventory_transactions (
            property_id,
            item_id,
            change_amount,
            new_count,
            reason,
            job_id,
            user_id
        )
        SELECT 
            NEW.property_id,
            NEW.item_id,
            -NEW.quantity,
            pi.current_count,
            'Issue reported: ' || NEW.issue_type,
            NEW.job_id,
            NEW.reported_by
        FROM property_inventory pi
        WHERE pi.property_id = NEW.property_id AND pi.item_id = NEW.item_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER issue_adjusts_inventory
    AFTER INSERT ON issues
    FOR EACH ROW
    EXECUTE FUNCTION adjust_inventory_on_issue();

-- =====================
-- INITIAL DATA
-- =====================

-- Default roles
INSERT INTO roles (name, permissions) VALUES
('Admin', '{"viewJobs": true, "updateJobStatus": true, "uploadMedia": true, "addComments": true, "reportMissing": true, "adjustInventory": true, "createMaintenance": true, "seeGuestDetails": true}'::jsonb),
('Cleaner', '{"viewJobs": true, "updateJobStatus": true, "uploadMedia": true, "addComments": true, "reportMissing": true, "adjustInventory": false, "createMaintenance": false, "seeGuestDetails": true}'::jsonb),
('Handyman', '{"viewJobs": true, "updateJobStatus": true, "uploadMedia": true, "addComments": true, "reportMissing": true, "adjustInventory": false, "createMaintenance": false, "seeGuestDetails": false}'::jsonb),
('Contractor', '{"viewJobs": true, "updateJobStatus": true, "uploadMedia": true, "addComments": true, "reportMissing": false, "adjustInventory": false, "createMaintenance": false, "seeGuestDetails": false}'::jsonb);

-- Default inventory categories
INSERT INTO inventory_categories (name, display_order) VALUES
('Linen', 1),
('Towels', 2),
('Toilet Roll', 3),
('Coffee Pods', 4),
('Cleaning Chemicals', 5),
('Bin Bags', 6);

-- Default master checklist
INSERT INTO master_checklist (item_text, required, display_order) VALUES
('Strip and remake beds', true, 1),
('Clean all bathrooms', true, 2),
('Vacuum and mop floors', true, 3),
('Clean kitchen and appliances', true, 4),
('Dust all surfaces', true, 5),
('Empty trash bins', true, 6),
('Check and refill consumables', true, 7),
('Check all lights and switches', false, 8),
('Inspect for damage', true, 9),
('Take completion photos', true, 10);

-- =====================
-- VIEWS
-- =====================

-- Overdue jobs view
CREATE VIEW overdue_jobs AS
SELECT 
    tj.*,
    p.name as property_name,
    b.guest_name,
    u.name as assigned_to_name
FROM turnover_jobs tj
JOIN properties p ON tj.property_id = p.id
LEFT JOIN bookings b ON tj.booking_id = b.id
LEFT JOIN users u ON tj.assigned_to = u.id
WHERE tj.deadline < CURRENT_TIMESTAMP
AND tj.status != 'completed';

-- Low stock inventory view
CREATE VIEW low_stock_items AS
SELECT 
    pi.*,
    p.name as property_name,
    i.name as item_name,
    ic.name as category_name
FROM property_inventory pi
JOIN properties p ON pi.property_id = p.id
JOIN inventory_items i ON pi.item_id = i.id
JOIN inventory_categories ic ON i.category_id = ic.id
WHERE pi.current_count < pi.par_level;

-- Contractor performance summary
CREATE VIEW contractor_performance_summary AS
SELECT 
    cp.user_id,
    u.name,
    cp.trade_types,
    cp.internal_score,
    COUNT(DISTINCT cp_perf.job_id) as total_jobs,
    AVG(cp_perf.quality_rating) as avg_quality,
    SUM(CASE WHEN cp_perf.on_time THEN 1 ELSE 0 END)::FLOAT / 
        NULLIF(COUNT(cp_perf.id), 0) * 100 as on_time_percentage
FROM contractor_profiles cp
JOIN users u ON cp.user_id = u.id
LEFT JOIN contractor_performance cp_perf ON cp.id = cp_perf.contractor_id
GROUP BY cp.user_id, u.name, cp.trade_types, cp.internal_score;

-- =====================
-- GRANTS
-- =====================

-- Grant appropriate permissions
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
-- GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;

COMMENT ON DATABASE current_database() IS 'Operations Hub - Property Management System';
