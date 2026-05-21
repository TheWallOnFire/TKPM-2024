-- TicketBox Database Schema & Seed Data
-- Auto-executed by PostgreSQL Docker container on first run

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Users
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  role VARCHAR(50) DEFAULT 'AUDIENCE',
  created_at TIMESTAMP DEFAULT NOW(),
  "updatedAt" TIMESTAMP DEFAULT NOW()
);

-- 2. Concerts
CREATE TABLE IF NOT EXISTS concerts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  artist_name VARCHAR(255),
  artist_bio TEXT,
  venue VARCHAR(255) NOT NULL,
  address TEXT,
  event_date TIMESTAMP NOT NULL,
  doors_open TIMESTAMP,
  cover_image VARCHAR(255),
  seat_map_svg TEXT,
  status VARCHAR(50) DEFAULT 'DRAFT',
  sale_start_date TIMESTAMP NOT NULL,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 3. Ticket Types
CREATE TABLE IF NOT EXISTS ticket_types (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  concert_id UUID NOT NULL REFERENCES concerts(id) ON DELETE CASCADE,
  name VARCHAR(50) NOT NULL,
  price DECIMAL(12,2) NOT NULL,
  total_quantity INTEGER NOT NULL,
  remaining_quantity INTEGER NOT NULL,
  max_per_user INTEGER DEFAULT 4,
  sale_start TIMESTAMP,
  sale_end TIMESTAMP,
  zone_id VARCHAR(50) NOT NULL,
  "createdAt" TIMESTAMP DEFAULT NOW(),
  "updatedAt" TIMESTAMP DEFAULT NOW()
);

-- 4. Orders
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id),
  concert_id UUID NOT NULL REFERENCES concerts(id),
  total_amount DECIMAL(12,2) NOT NULL,
  status VARCHAR(50) DEFAULT 'PENDING',
  idempotency_key VARCHAR(255) UNIQUE,
  payment_method VARCHAR(50),
  payment_ref VARCHAR(255),
  created_at TIMESTAMP DEFAULT NOW(),
  paid_at TIMESTAMP,
  "updatedAt" TIMESTAMP DEFAULT NOW()
);

-- 5. Order Items
CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  ticket_type_id UUID NOT NULL REFERENCES ticket_types(id),
  quantity INTEGER NOT NULL,
  unit_price DECIMAL(12,2) NOT NULL,
  "createdAt" TIMESTAMP DEFAULT NOW(),
  "updatedAt" TIMESTAMP DEFAULT NOW()
);

-- 6. Tickets
CREATE TABLE IF NOT EXISTS tickets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES orders(id),
  ticket_type_id UUID NOT NULL REFERENCES ticket_types(id),
  user_id UUID NOT NULL REFERENCES users(id),
  qr_code VARCHAR(255) UNIQUE NOT NULL,
  status VARCHAR(50) DEFAULT 'VALID',
  checked_in_at TIMESTAMP,
  checked_in_by UUID REFERENCES users(id),
  "createdAt" TIMESTAMP DEFAULT NOW(),
  "updatedAt" TIMESTAMP DEFAULT NOW()
);

-- 7. Guest List
CREATE TABLE IF NOT EXISTS guest_list (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  concert_id UUID NOT NULL REFERENCES concerts(id) ON DELETE CASCADE,
  guest_name VARCHAR(255) NOT NULL,
  guest_email VARCHAR(255),
  guest_phone VARCHAR(50),
  sponsor_name VARCHAR(255),
  zone VARCHAR(50) DEFAULT 'VIP',
  status VARCHAR(50) DEFAULT 'PENDING',
  csv_batch_id VARCHAR(255),
  imported_at TIMESTAMP DEFAULT NOW(),
  "createdAt" TIMESTAMP DEFAULT NOW(),
  "updatedAt" TIMESTAMP DEFAULT NOW()
);

-- 8. Check-in Sync
CREATE TABLE IF NOT EXISTS check_in_sync (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ticket_id UUID REFERENCES tickets(id),
  guest_id UUID REFERENCES guest_list(id),
  checker_id UUID REFERENCES users(id),
  checked_at TIMESTAMP NOT NULL,
  synced_at TIMESTAMP DEFAULT NOW(),
  device_id VARCHAR(255),
  is_synced BOOLEAN DEFAULT TRUE,
  "createdAt" TIMESTAMP DEFAULT NOW(),
  "updatedAt" TIMESTAMP DEFAULT NOW()
);

-- 9. Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id),
  type VARCHAR(50),
  channel VARCHAR(50),
  content TEXT NOT NULL,
  status VARCHAR(50) DEFAULT 'PENDING',
  sent_at TIMESTAMP,
  "createdAt" TIMESTAMP DEFAULT NOW(),
  "updatedAt" TIMESTAMP DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_tickets_qr_code ON tickets(qr_code);
CREATE INDEX IF NOT EXISTS idx_tickets_order_id ON tickets(order_id);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_concert_id ON orders(concert_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_ticket_types_concert_id ON ticket_types(concert_id);
CREATE INDEX IF NOT EXISTS idx_guest_list_concert_id ON guest_list(concert_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);

-- =============================================
-- SEED DATA
-- =============================================

-- Admin user (password: admin123 - bcrypt hash)
INSERT INTO users (id, email, password_hash, full_name, phone, role)
VALUES (
  'a0000000-0000-0000-0000-000000000001',
  'admin@ticketbox.vn',
  '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
  'Admin TicketBox',
  '0901234567',
  'ADMIN'
) ON CONFLICT (id) DO NOTHING;

-- Checker user (password: checker123)
INSERT INTO users (id, email, password_hash, full_name, phone, role)
VALUES (
  'c0000000-0000-0000-0000-000000000001',
  'checker@ticketbox.vn',
  '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
  'Nhân viên soát vé',
  '0909876543',
  'CHECKER'
) ON CONFLICT (id) DO NOTHING;

-- Sample audience user (password: user123)
INSERT INTO users (id, email, password_hash, full_name, phone, role)
VALUES (
  'b0000000-0000-0000-0000-000000000001',
  'user@ticketbox.vn',
  '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
  'Nguyễn Văn A',
  '0912345678',
  'AUDIENCE'
) ON CONFLICT (id) DO NOTHING;

-- Concert 1: Anh Trai Say Hi
INSERT INTO concerts (id, title, description, artist_name, venue, address, event_date, doors_open, status, sale_start_date, created_by)
VALUES (
  'e0000000-0000-0000-0000-000000000001',
  'Anh Trai Say Hi - Concert 2024',
  'Đêm nhạc hoành tráng quy tụ 30 anh trai đình đám nhất Việt Nam. Hứa hẹn mang đến những tiết mục bùng nổ và sân khấu triệu đô.',
  'Anh Trai Say Hi',
  'SVĐ Mỹ Đình',
  'Số 1 Lê Đức Thọ, Nam Từ Liêm, Hà Nội',
  '2024-12-28 19:00:00',
  '2024-12-28 17:00:00',
  'PUBLISHED',
  '2024-11-01 09:00:00',
  'a0000000-0000-0000-0000-000000000001'
) ON CONFLICT (id) DO NOTHING;

-- Concert 2: Chi Dep Dap Gio
INSERT INTO concerts (id, title, description, artist_name, venue, address, event_date, doors_open, status, sale_start_date, created_by)
VALUES (
  'e0000000-0000-0000-0000-000000000002',
  'Chị Đẹp Đạp Gió Rẽ Sóng 2024',
  'Concert kết hợp âm nhạc và vũ đạo đỉnh cao từ dàn chị đẹp tài năng nhất showbiz Việt.',
  'Chị Đẹp',
  'Nhà thi đấu Phú Thọ',
  '1 Lữ Gia, Phường 15, Quận 11, TP.HCM',
  '2025-01-15 20:00:00',
  '2025-01-15 18:00:00',
  'PUBLISHED',
  '2024-12-01 09:00:00',
  'a0000000-0000-0000-0000-000000000001'
) ON CONFLICT (id) DO NOTHING;

-- Ticket types for Concert 1
INSERT INTO ticket_types (id, concert_id, name, price, total_quantity, remaining_quantity, max_per_user, zone_id)
VALUES
  ('d0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'SVIP', 5000000.00, 500, 500, 2, 'ZONE_SVIP'),
  ('d0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001', 'VIP', 3500000.00, 1200, 1200, 4, 'ZONE_VIP'),
  ('d0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000001', 'GA', 1500000.00, 3000, 3000, 6, 'ZONE_GA')
ON CONFLICT (id) DO NOTHING;

-- Ticket types for Concert 2
INSERT INTO ticket_types (id, concert_id, name, price, total_quantity, remaining_quantity, max_per_user, zone_id)
VALUES
  ('d0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000002', 'SVIP', 4500000.00, 300, 300, 2, 'ZONE_SVIP'),
  ('d0000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000002', 'VIP', 2800000.00, 800, 800, 4, 'ZONE_VIP'),
  ('d0000000-0000-0000-0000-000000000006', 'e0000000-0000-0000-0000-000000000002', 'GA', 1200000.00, 2000, 2000, 6, 'ZONE_GA')
ON CONFLICT (id) DO NOTHING;

-- Guest list sample for Concert 1
INSERT INTO guest_list (concert_id, guest_name, guest_email, guest_phone, sponsor_name, zone, status)
VALUES
  ('e0000000-0000-0000-0000-000000000001', 'Trần Văn B', 'tranvanb@gmail.com', '0987654321', 'Sponsor ABC', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Lê Thị C', 'lethic@gmail.com', '0976543210', 'Sponsor XYZ', 'SVIP', 'APPROVED')
ON CONFLICT DO NOTHING;

SELECT 'TicketBox seed data loaded successfully!' AS status;
