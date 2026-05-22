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
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 1', 'guest1@ticketbox.vn', '0951827479', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 2', 'guest2@ticketbox.vn', '0972216647', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 3', 'guest3@ticketbox.vn', '0987663911', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 4', 'guest4@ticketbox.vn', '0909677496', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 5', 'guest5@ticketbox.vn', '0976852896', 'Sponsor 1', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 6', 'guest6@ticketbox.vn', '0930945689', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 7', 'guest7@ticketbox.vn', '0947683512', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 8', 'guest8@ticketbox.vn', '0939050237', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 9', 'guest9@ticketbox.vn', '0978767070', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 10', 'guest10@ticketbox.vn', '0957957795', 'Sponsor 1', 'SVIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 11', 'guest11@ticketbox.vn', '0988739427', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 12', 'guest12@ticketbox.vn', '0944783628', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 13', 'guest13@ticketbox.vn', '0961181390', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 14', 'guest14@ticketbox.vn', '0999001182', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 15', 'guest15@ticketbox.vn', '0944298625', 'Sponsor 1', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 16', 'guest16@ticketbox.vn', '0973303177', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 17', 'guest17@ticketbox.vn', '0954457417', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 18', 'guest18@ticketbox.vn', '0975807415', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 19', 'guest19@ticketbox.vn', '0979551297', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 20', 'guest20@ticketbox.vn', '0915694333', 'Sponsor 1', 'SVIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 21', 'guest21@ticketbox.vn', '0985258999', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 22', 'guest22@ticketbox.vn', '0946430582', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 23', 'guest23@ticketbox.vn', '0972868586', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 24', 'guest24@ticketbox.vn', '0925850171', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 25', 'guest25@ticketbox.vn', '0900774073', 'Sponsor 1', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 26', 'guest26@ticketbox.vn', '0951116988', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 27', 'guest27@ticketbox.vn', '0941508196', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 28', 'guest28@ticketbox.vn', '0999275399', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 29', 'guest29@ticketbox.vn', '0905950756', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 30', 'guest30@ticketbox.vn', '0958140902', 'Sponsor 1', 'SVIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 31', 'guest31@ticketbox.vn', '0902388758', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 32', 'guest32@ticketbox.vn', '0956898391', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 33', 'guest33@ticketbox.vn', '0963235464', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 34', 'guest34@ticketbox.vn', '0916183341', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 35', 'guest35@ticketbox.vn', '0905210775', 'Sponsor 1', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 36', 'guest36@ticketbox.vn', '0902240933', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 37', 'guest37@ticketbox.vn', '0981962392', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 38', 'guest38@ticketbox.vn', '0937887855', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 39', 'guest39@ticketbox.vn', '0975263350', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 40', 'guest40@ticketbox.vn', '0949482570', 'Sponsor 1', 'SVIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 41', 'guest41@ticketbox.vn', '0962909425', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 42', 'guest42@ticketbox.vn', '0956323615', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 43', 'guest43@ticketbox.vn', '0997446331', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 44', 'guest44@ticketbox.vn', '0958569252', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 45', 'guest45@ticketbox.vn', '0955489896', 'Sponsor 1', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 46', 'guest46@ticketbox.vn', '0935461428', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 47', 'guest47@ticketbox.vn', '0945047636', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 48', 'guest48@ticketbox.vn', '0903708316', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 49', 'guest49@ticketbox.vn', '0920781306', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 50', 'guest50@ticketbox.vn', '0988553462', 'Sponsor 1', 'SVIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 51', 'guest51@ticketbox.vn', '0947530587', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 52', 'guest52@ticketbox.vn', '0906515485', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 53', 'guest53@ticketbox.vn', '0979537625', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 54', 'guest54@ticketbox.vn', '0971862476', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 55', 'guest55@ticketbox.vn', '0979813560', 'Sponsor 1', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 56', 'guest56@ticketbox.vn', '0940989089', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 57', 'guest57@ticketbox.vn', '0995424035', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 58', 'guest58@ticketbox.vn', '0974167527', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 59', 'guest59@ticketbox.vn', '0982227618', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 60', 'guest60@ticketbox.vn', '0915591445', 'Sponsor 1', 'SVIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 61', 'guest61@ticketbox.vn', '0955211299', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 62', 'guest62@ticketbox.vn', '0909690638', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 63', 'guest63@ticketbox.vn', '0955325497', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 64', 'guest64@ticketbox.vn', '0916537472', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 65', 'guest65@ticketbox.vn', '0989792899', 'Sponsor 1', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 66', 'guest66@ticketbox.vn', '0921270427', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 67', 'guest67@ticketbox.vn', '0937912389', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 68', 'guest68@ticketbox.vn', '0970121346', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 69', 'guest69@ticketbox.vn', '0983465779', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 70', 'guest70@ticketbox.vn', '0913357904', 'Sponsor 1', 'SVIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 71', 'guest71@ticketbox.vn', '0946006149', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 72', 'guest72@ticketbox.vn', '0944213761', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 73', 'guest73@ticketbox.vn', '0949751013', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 74', 'guest74@ticketbox.vn', '0952310568', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 75', 'guest75@ticketbox.vn', '0926170846', 'Sponsor 1', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 76', 'guest76@ticketbox.vn', '0904167006', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 77', 'guest77@ticketbox.vn', '0965520619', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 78', 'guest78@ticketbox.vn', '0964380979', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 79', 'guest79@ticketbox.vn', '0925262764', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 80', 'guest80@ticketbox.vn', '0966632596', 'Sponsor 1', 'SVIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 81', 'guest81@ticketbox.vn', '0995257784', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 82', 'guest82@ticketbox.vn', '0927111889', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 83', 'guest83@ticketbox.vn', '0925375008', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 84', 'guest84@ticketbox.vn', '0967253239', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 85', 'guest85@ticketbox.vn', '0978200651', 'Sponsor 1', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 86', 'guest86@ticketbox.vn', '0948142076', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 87', 'guest87@ticketbox.vn', '0901115020', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 88', 'guest88@ticketbox.vn', '0934361042', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 89', 'guest89@ticketbox.vn', '0910720554', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 90', 'guest90@ticketbox.vn', '0995652135', 'Sponsor 1', 'SVIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 91', 'guest91@ticketbox.vn', '0902268265', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 92', 'guest92@ticketbox.vn', '0918584047', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 93', 'guest93@ticketbox.vn', '0990640232', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 94', 'guest94@ticketbox.vn', '0991912331', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 95', 'guest95@ticketbox.vn', '0995384120', 'Sponsor 1', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 96', 'guest96@ticketbox.vn', '0997217046', 'Sponsor 2', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 97', 'guest97@ticketbox.vn', '0957399411', 'Sponsor 3', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 98', 'guest98@ticketbox.vn', '0926366617', 'Sponsor 4', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 99', 'guest99@ticketbox.vn', '0929591615', 'Sponsor 5', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời 100', 'guest100@ticketbox.vn', '0993969726', 'Sponsor 1', 'SVIP', 'APPROVED')
ON CONFLICT DO NOTHING;

SELECT 'TicketBox seed data loaded successfully!' AS status;
