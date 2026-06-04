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
  address TEXT,
  role VARCHAR(50) DEFAULT 'AUDIENCE',
  avatar TEXT,
  facebook_link VARCHAR(255),
  x_link VARCHAR(255),
  bio TEXT,
  status VARCHAR(50) DEFAULT 'ACTIVE',
  last_activity_at TIMESTAMP,
  is_verified BOOLEAN DEFAULT FALSE,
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
  seat_map_config JSONB,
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
  benefits TEXT,
  "createdAt" TIMESTAMP DEFAULT NOW(),
  "updatedAt" TIMESTAMP DEFAULT NOW()
);

-- 4. Orders
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id),
  guest_name VARCHAR(255),
  guest_email VARCHAR(255),
  guest_phone VARCHAR(50),
  guest_facebook VARCHAR(255),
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

ALTER TABLE orders ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS guest_name VARCHAR(255);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS guest_email VARCHAR(255);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS guest_phone VARCHAR(50);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS guest_facebook VARCHAR(255);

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

ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'ACTIVE';
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_activity_at TIMESTAMP;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT FALSE;

-- 10. Event Metrics
CREATE TABLE IF NOT EXISTS event_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  concert_id UUID NOT NULL REFERENCES concerts(id) ON DELETE CASCADE,
  metric_date DATE NOT NULL,
  page_views INTEGER DEFAULT 0,
  unique_visitors INTEGER DEFAULT 0,
  conversion_rate DECIMAL(5,2) DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);


CREATE TABLE IF NOT EXISTS checker_assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  checker_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  concert_id UUID NOT NULL REFERENCES concerts(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES users(id),
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(checker_id, concert_id)
);

CREATE TABLE IF NOT EXISTS reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  concert_id UUID NOT NULL REFERENCES concerts(id) ON DELETE CASCADE,
  organizer_id UUID NOT NULL REFERENCES users(id),
  user_id UUID NOT NULL REFERENCES users(id),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  status VARCHAR(50) DEFAULT 'PUBLISHED',
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(concert_id, user_id)
);

ALTER TABLE concerts ADD COLUMN IF NOT EXISTS seat_map_config JSONB;
ALTER TABLE ticket_types ADD COLUMN IF NOT EXISTS benefits TEXT;
-- -- Create an artists table
-- CREATE TABLE artists (
--   id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
--   name VARCHAR(255) NOT NULL,
--   bio TEXT,
--   social_links JSONB
-- );

-- -- Join table for multiple artists per concert (Lineups)
-- CREATE TABLE concert_artists (
--   concert_id UUID REFERENCES concerts(id),
--   artist_id UUID REFERENCES artists(id),
--   is_headliner BOOLEAN DEFAULT FALSE,
--   PRIMARY KEY (concert_id, artist_id)
-- );

-- -- Create a venues table
-- CREATE TABLE venues (
--   id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
--   name VARCHAR(255) NOT NULL,
--   address TEXT,
--   capacity INTEGER
-- );


-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_tickets_qr_code ON tickets(qr_code);
CREATE INDEX IF NOT EXISTS idx_tickets_order_id ON tickets(order_id);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_concert_id ON orders(concert_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_ticket_types_concert_id ON ticket_types(concert_id);
CREATE INDEX IF NOT EXISTS idx_guest_list_concert_id ON guest_list(concert_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_event_metrics_concert_date ON event_metrics(concert_id, metric_date);
CREATE INDEX IF NOT EXISTS idx_checker_assignments_checker ON checker_assignments(checker_id);
CREATE INDEX IF NOT EXISTS idx_reviews_organizer ON reviews(organizer_id);

-- =============================================
-- SEED DATA
-- =============================================

-- Clear existing data
TRUNCATE TABLE reviews, checker_assignments, event_metrics, check_in_sync, notifications, guest_list, tickets, order_items, orders, ticket_types, concerts, users RESTART IDENTITY CASCADE;

-- 1. Users (Admin, Checker, Organizers, Audiences)
-- Password for all is '123456Aa' (bcrypt hash generated via bcrypt.hash('123456Aa', 10))
INSERT INTO users (id, email, password_hash, full_name, phone, role)
VALUES 
  ('a0000000-0000-0000-0000-000000000001', 'admin@ticketbox.vn', '$2b$10$jI.1q4znYdx1y3KDNi6bC.kg3C6jNgKuNFMDRIHw0nxj7pqc1eYTW', 'Admin TicketBox', '0901234567', 'ADMIN'),
  ('c0000000-0000-0000-0000-000000000001', 'checker@ticketbox.vn', '$2b$10$jI.1q4znYdx1y3KDNi6bC.kg3C6jNgKuNFMDRIHw0nxj7pqc1eYTW', 'Nhân viên soát vé', '0909876543', 'CHECKER'),
  
  -- Organizers
  ('11111111-0000-0000-0000-000000000001', 'dongtay@ticketbox.vn', '$2b$10$jI.1q4znYdx1y3KDNi6bC.kg3C6jNgKuNFMDRIHw0nxj7pqc1eYTW', 'Đông Tây Entertainment', '0988111222', 'ORGANIZER'),
  ('11111111-0000-0000-0000-000000000002', 'yeah1@ticketbox.vn', '$2b$10$jI.1q4znYdx1y3KDNi6bC.kg3C6jNgKuNFMDRIHw0nxj7pqc1eYTW', 'Yeah1 Group', '0988222333', 'ORGANIZER'),
  ('11111111-0000-0000-0000-000000000003', 'vieon@ticketbox.vn', '$2b$10$jI.1q4znYdx1y3KDNi6bC.kg3C6jNgKuNFMDRIHw0nxj7pqc1eYTW', 'VieON Channel', '0988333444', 'ORGANIZER'),
  
  -- Audiences
  ('b0000000-0000-0000-0000-000000000001', 'user@ticketbox.vn', '$2b$10$jI.1q4znYdx1y3KDNi6bC.kg3C6jNgKuNFMDRIHw0nxj7pqc1eYTW', 'Nguyễn Văn A', '0912345678', 'AUDIENCE'),
  ('b0000000-0000-0000-0000-000000000002', 'mai@ticketbox.vn', '$2b$10$jI.1q4znYdx1y3KDNi6bC.kg3C6jNgKuNFMDRIHw0nxj7pqc1eYTW', 'Trần Thị Mai', '0912345679', 'AUDIENCE'),
  ('b0000000-0000-0000-0000-000000000003', 'long@ticketbox.vn', '$2b$10$jI.1q4znYdx1y3KDNi6bC.kg3C6jNgKuNFMDRIHw0nxj7pqc1eYTW', 'Nguyễn Hải Long', '0912345670', 'AUDIENCE')
ON CONFLICT (id) DO NOTHING;

INSERT INTO users (id, email, password_hash, full_name, phone, role, status, last_activity_at, is_verified)
VALUES
  ('c0000000-0000-0000-0000-000000000002', 'checker2@ticketbox.vn', '$2b$10$jI.1q4znYdx1y3KDNi6bC.kg3C6jNgKuNFMDRIHw0nxj7pqc1eYTW', 'Checker Mien Nam', '0909876544', 'CHECKER', 'ACTIVE', '2026-06-02 18:20:00', TRUE),
  ('b0000000-0000-0000-0000-000000000004', 'linh@ticketbox.vn', '$2b$10$jI.1q4znYdx1y3KDNi6bC.kg3C6jNgKuNFMDRIHw0nxj7pqc1eYTW', 'Pham Khanh Linh', '0912345680', 'AUDIENCE', 'ACTIVE', '2026-06-01 10:00:00', FALSE),
  ('b0000000-0000-0000-0000-000000000005', 'minh@ticketbox.vn', '$2b$10$jI.1q4znYdx1y3KDNi6bC.kg3C6jNgKuNFMDRIHw0nxj7pqc1eYTW', 'Le Quang Minh', '0912345681', 'AUDIENCE', 'SUSPENDED', '2026-05-28 09:00:00', FALSE)
ON CONFLICT (id) DO NOTHING;

UPDATE users SET status = 'ACTIVE', last_activity_at = '2026-06-03 08:00:00', is_verified = TRUE WHERE role IN ('ADMIN', 'ORGANIZER', 'CHECKER');
UPDATE users SET status = 'ACTIVE', last_activity_at = '2026-06-02 12:00:00', is_verified = FALSE WHERE role = 'AUDIENCE' AND status IS NULL;

-- 2. Concerts
INSERT INTO concerts (id, title, description, artist_name, artist_bio, venue, address, event_date, doors_open, cover_image, seat_map_svg, status, sale_start_date, created_by)
VALUES 
  (
    'e0000000-0000-0000-0000-000000000001',
    'Anh Trai Say Hi - Live Concert 2025',
    'Đại nhạc hội hoành tráng nhất năm quy tụ dàn Anh Trai Say Hi. Một đêm nhạc bùng nổ với hàng loạt tiết mục đặc sắc, hiệu ứng sân khấu đẳng cấp quốc tế và những khoảnh khắc không thể quên. Đây là sự kiện được mong chờ nhất năm 2025 với sự tham gia của hàng chục nghệ sĩ nổi tiếng.',
    'HIEUTHUHAI, Đức Phúc, Isaac, Erik',
    'HIEUTHUHAI: Rapper/ca sĩ đa tài. Đức Phúc: Ca sĩ với giọng hát nội lực. Isaac: Cựu thành viên nhóm nhạc 365. Erik: Hoàng tử Ballad V-Pop.',
    'Sân vận động Quốc gia Mỹ Đình',
    'Phường Mỹ Đình 1, Quận Nam Từ Liêm, Hà Nội',
    '2025-08-15 19:00:00',
    '2025-08-15 17:00:00',
    'https://images.unsplash.com/photo-1540039155733-d7696d4ebc59?auto=format&fit=crop&q=80&w=1200',
    '<svg viewBox="0 0 800 600" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="600" fill="#121214"/><path d="M 200,500 Q 400,200 600,500" fill="none" stroke="#ec4899" stroke-width="50"/></svg>',
    'PUBLISHED',
    '2025-07-01 10:00:00',
    '11111111-0000-0000-0000-000000000001'
  ),
  (
    'e0000000-0000-0000-0000-000000000002',
    'Chị Đẹp Đạp Gió Rẽ Sóng - The Finale',
    'Đại nhạc hội đánh dấu chặng đường rực rỡ của các Chị Đẹp. Sân khấu ngoài trời hoành tráng tại Sân vận động Thống Nhất với sức chứa lên đến 25.000 khán giả. Hứa hẹn là đêm nhạc bùng nổ nhất mùa thu 2025.',
    'Thu Minh, Thanh Hằng, Mỹ Linh, Phương Thanh',
    'Diva Thu Minh, Siêu mẫu Thanh Hằng, Diva Mỹ Linh và Huyền thoại Rock Phương Thanh sẽ cháy hết mình trên sân khấu Thống Nhất.',
    'Sân vận động Thống Nhất',
    '138 Đào Duy Từ, Phường 6, Quận 10, TP.HCM',
    '2025-11-10 18:00:00',
    '2025-11-10 15:30:00',
    'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?auto=format&fit=crop&q=80&w=1200',
    '<svg viewBox="0 0 800 600" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="600" fill="#121214"/><circle cx="400" cy="300" r="200" fill="none" stroke="#f59e0b" stroke-width="40"/></svg>',
    'PUBLISHED',
    '2025-09-01 08:00:00',
    '11111111-0000-0000-0000-000000000003'
  ),
  (
    'e0000000-0000-0000-0000-000000000003',
    'Rap Việt All-Star Concert',
    'Sự kiện quy tụ tất cả các Rapper hàng đầu Việt Nam từ 3 mùa Rap Việt. Với hệ thống âm thanh ánh sáng chuẩn quốc tế, đêm nhạc hứa hẹn đem lại những nhịp flow cực chất và không khí rực lửa chưa từng có.',
    'Binz, Karik, JustaTee, B Ray, BigDaddy',
    'Các HLV và Giám khảo huyền thoại cùng hàng loạt thí sinh tài năng sẽ khuấy động sân khấu.',
    'SECC',
    '799 Nguyễn Văn Linh, Tân Phú, Quận 7, TP.HCM',
    '2025-10-20 19:30:00',
    '2025-10-20 17:00:00',
    'https://images.unsplash.com/photo-1493225457124-a1a2a5f56468?auto=format&fit=crop&q=80&w=1200',
    '<svg viewBox="0 0 800 600" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="600" fill="#121214"/><rect x="200" y="200" width="400" height="200" fill="none" stroke="#10b981" stroke-width="20"/></svg>',
    'PUBLISHED',
    '2025-09-15 10:00:00',
    '11111111-0000-0000-0000-000000000003'
  ),
  (
    'e0000000-0000-0000-0000-000000000004',
    'The Masked Singer - Lộ Diện',
    'Live concert giải mã toàn bộ những Mascot bí ẩn cuối cùng của Ca Sĩ Mặt Nạ. Cùng tận hưởng những giọng ca vàng của nền âm nhạc đương đại trong một đêm duy nhất.',
    'O Sen, Phượng Hoàng Lửa, Lady Mây',
    'Những giọng ca đầy nội lực đằng sau những lớp mặt nạ lộng lẫy sẽ chính thức tháo mặt nạ và tỏa sáng.',
    'Nhà thi đấu Phú Thọ',
    '1 Lữ Gia, Phường 15, Quận 11, TP.HCM',
    '2025-09-05 20:00:00',
    '2025-09-05 18:00:00',
    'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&q=80&w=1200',
    '<svg viewBox="0 0 800 600" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="600" fill="#121214"/><polygon points="400,100 700,500 100,500" fill="none" stroke="#8b5cf6" stroke-width="30"/></svg>',
    'PUBLISHED',
    '2025-08-01 12:00:00',
    '11111111-0000-0000-0000-000000000002'
  ),
  (
    'e0000000-0000-0000-0000-000000000005',
    'Sun & Moon EDM Festival',
    'Lễ hội âm nhạc điện tử ngoài trời lớn nhất mùa hè với sự góp mặt của các DJ Top 100 thế giới.',
    'DJ Snake, Alan Walker, Hoàng Touliver',
    'DJ Snake và Alan Walker sẽ mang đến những set nhạc bùng nổ cùng sự kết hợp đặc biệt với Touliver.',
    'Công viên Yên Sở',
    'QL1A, Hoàng Liệt, Hoàng Mai, Hà Nội',
    '2025-07-20 16:00:00',
    '2025-07-20 14:00:00',
    'https://images.unsplash.com/photo-1470229722913-7c092b893a77?auto=format&fit=crop&q=80&w=1200',
    '<svg viewBox="0 0 800 600" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="600" fill="#121214"/><circle cx="400" cy="300" r="250" fill="none" stroke="#00dbe9" stroke-width="20"/></svg>',
    'PUBLISHED',
    '2025-06-01 10:00:00',
    '11111111-0000-0000-0000-000000000001'
  ),
  (
    'e0000000-0000-0000-0000-000000000006',
    'Lofi Night - Chill Vibes',
    'Đêm nhạc Lofi Acoustic nhẹ nhàng, không gian ấm cúng, phù hợp để thư giãn cuối tuần.',
    'Vũ., Thái Đinh, Thịnh Suy',
    'Những giọng ca indie ấm áp sẽ mang đến những giai điệu chữa lành tâm hồn.',
    'Dalat Hasfarm Vibe',
    'Trần Hưng Đạo, Phường 10, Đà Lạt',
    '2025-08-10 19:30:00',
    '2025-08-10 18:30:00',
    'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&q=80&w=1200',
    '<svg viewBox="0 0 800 600" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="600" fill="#121214"/><rect x="100" y="100" width="600" height="400" fill="none" stroke="#ffade1" stroke-width="15"/></svg>',
    'PUBLISHED',
    '2025-07-15 09:00:00',
    '11111111-0000-0000-0000-000000000002'
  ),
  (
    'e0000000-0000-0000-0000-000000000007',
    'K-Pop SuperFest 2025',
    'Đại nhạc hội K-Pop hoành tráng với dàn line-up đình đám đến từ Hàn Quốc.',
    'BLACKPINK, EXO, aespa',
    'Những nhóm nhạc hàng đầu K-Pop sẽ đổ bộ Việt Nam với những màn trình diễn đỉnh cao.',
    'Sân vận động Quốc gia Mỹ Đình',
    'Phường Mỹ Đình 1, Quận Nam Từ Liêm, Hà Nội',
    '2025-12-05 19:00:00',
    '2025-12-05 16:00:00',
    'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&q=80&w=1200',
    '<svg viewBox="0 0 800 600" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="600" fill="#121214"/><polygon points="400,50 750,550 50,550" fill="none" stroke="#ff30d4" stroke-width="25"/></svg>',
    'PUBLISHED',
    '2025-10-01 10:00:00',
    '11111111-0000-0000-0000-000000000003'
  ),
  (
    'e0000000-0000-0000-0000-000000000008',
    'Jazz under the Stars',
    'Hòa mình vào không gian lãng mạn với những giai điệu Jazz cổ điển và hiện đại.',
    'Trần Mạnh Tuấn, Tùng Dương',
    'Nghệ sĩ Saxophone Trần Mạnh Tuấn kết hợp cùng giọng ca đương đại Tùng Dương.',
    'Nhà hát Lớn Hà Nội',
    '01 Tràng Tiền, Hoàn Kiếm, Hà Nội',
    '2025-09-20 20:00:00',
    '2025-09-20 19:00:00',
    'https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&q=80&w=1200',
    '<svg viewBox="0 0 800 600" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="600" fill="#121214"/><path d="M 100,300 C 300,100 500,500 700,300" fill="none" stroke="#00767e" stroke-width="20"/></svg>',
    'PUBLISHED',
    '2025-08-01 08:00:00',
    '11111111-0000-0000-0000-000000000001'
  ),
  (
    'e0000000-0000-0000-0000-000000000009',
    'Rock Storm - Sự Trở Lại',
    'Cơn bão Rock tái xuất với những ban nhạc huyền thoại và các thế hệ Rocker mới.',
    'Bức Tường, Ngũ Cung, Microwave',
    'Đêm diễn bùng nổ của những ban nhạc Rock hàng đầu Việt Nam.',
    'Sân vận động Hoa Lư',
    '2 Đinh Tiên Hoàng, Đa Kao, Quận 1, TP.HCM',
    '2025-11-25 18:30:00',
    '2025-11-25 17:00:00',
    'https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee?auto=format&fit=crop&q=80&w=1200',
    '<svg viewBox="0 0 800 600" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="600" fill="#121214"/><line x1="100" y1="100" x2="700" y2="500" stroke="#ffb4ab" stroke-width="30"/><line x1="700" y1="100" x2="100" y2="500" stroke="#ffb4ab" stroke-width="30"/></svg>',
    'PUBLISHED',
    '2025-10-15 12:00:00',
    '11111111-0000-0000-0000-000000000002'
  ),
  (
    'e0000000-0000-0000-0000-000000000010',
    'Comedy Night - Cười Xuyên Việt',
    'Show hài kịch đặc sắc cuối năm với những tiểu phẩm mới nhất và giao lưu trực tiếp khán giả.',
    'Trấn Thành, Trường Giang, Lê Dương Bảo Lâm',
    'Dàn danh hài đình đám sẽ mang đến những tràng cười sảng khoái.',
    'Nhà hát Hòa Bình',
    '240 Đường 3 Tháng 2, Phường 12, Quận 10, TP.HCM',
    '2025-12-28 20:00:00',
    '2025-12-28 19:00:00',
    'https://images.unsplash.com/photo-1585699324551-f6c309eedeca?auto=format&fit=crop&q=80&w=1200',
    '<svg viewBox="0 0 800 600" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="600" fill="#121214"/><path d="M 200,400 Q 400,500 600,400" fill="none" stroke="#f1daff" stroke-width="25"/></svg>',
    'DRAFT',
    '2025-11-01 10:00:00',
    '11111111-0000-0000-0000-000000000003'
  )
ON CONFLICT (id) DO NOTHING;

-- 3. Ticket Types
INSERT INTO ticket_types (id, concert_id, name, price, total_quantity, remaining_quantity, max_per_user, zone_id)
VALUES
  -- Anh Trai Say Hi
  ('d0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'SVIP - Sân khấu gần', 5500000.00, 200, 45, 2, 'ZONE_SVIP'),
  ('d0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001', 'VIP - Khu vực ưu tiên', 3800000.00, 2000, 820, 4, 'ZONE_VIP'),
  ('d0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000001', 'CAT 1 - Hạng nhất', 2500000.00, 5000, 2340, 4, 'ZONE_CAT1'),
  ('d0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001', 'CAT 2 - Hạng nhì', 1500000.00, 8000, 5600, 6, 'ZONE_CAT2'),
  ('d0000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000001', 'GA - Khán đài', 800000.00, 14800, 10200, 6, 'ZONE_GA'),

  -- Chi Dep
  ('d0000000-0000-0000-0000-000000000006', 'e0000000-0000-0000-0000-000000000002', 'SVIP - Platinum', 5000000.00, 300, 82, 2, 'ZONE_SVIP'),
  ('d0000000-0000-0000-0000-000000000007', 'e0000000-0000-0000-0000-000000000002', 'VIP - Gold', 3500000.00, 3000, 1650, 4, 'ZONE_VIP'),
  ('d0000000-0000-0000-0000-000000000008', 'e0000000-0000-0000-0000-000000000002', 'CAT 1', 2200000.00, 5000, 3200, 4, 'ZONE_CAT1'),
  ('d0000000-0000-0000-0000-000000000009', 'e0000000-0000-0000-0000-000000000002', 'GA - General', 600000.00, 10700, 8900, 8, 'ZONE_GA'),

  -- Rap Viet
  ('d0000000-0000-0000-0000-000000000010', 'e0000000-0000-0000-0000-000000000003', 'FANZ', 4500000.00, 500, 500, 4, 'ZONE_FANZ'),
  ('d0000000-0000-0000-0000-000000000011', 'e0000000-0000-0000-0000-000000000003', 'VIP', 2500000.00, 2000, 2000, 4, 'ZONE_VIP'),
  ('d0000000-0000-0000-0000-000000000012', 'e0000000-0000-0000-0000-000000000003', 'GA', 990000.00, 8000, 8000, 8, 'ZONE_GA'),

  -- The Masked Singer
  ('d0000000-0000-0000-0000-000000000013', 'e0000000-0000-0000-0000-000000000004', 'Diamond', 6000000.00, 100, 5, 2, 'ZONE_DIAMOND'),
  ('d0000000-0000-0000-0000-000000000014', 'e0000000-0000-0000-0000-000000000004', 'Platinum', 4000000.00, 500, 230, 4, 'ZONE_PLATINUM'),
  ('d0000000-0000-0000-0000-000000000015', 'e0000000-0000-0000-0000-000000000004', 'Gold', 2000000.00, 2000, 1500, 4, 'ZONE_GOLD'),

  -- Sun & Moon EDM
  ('d0000000-0000-0000-0000-000000000016', 'e0000000-0000-0000-0000-000000000005', 'VVIP', 8000000.00, 50, 50, 2, 'ZONE_VVIP'),
  ('d0000000-0000-0000-0000-000000000017', 'e0000000-0000-0000-0000-000000000005', 'GA - Early Bird', 1200000.00, 2000, 2000, 6, 'ZONE_GA_EARLY'),
  ('d0000000-0000-0000-0000-000000000018', 'e0000000-0000-0000-0000-000000000005', 'GA - Regular', 1800000.00, 8000, 8000, 6, 'ZONE_GA_REG'),

  -- Lofi Night
  ('d0000000-0000-0000-0000-000000000019', 'e0000000-0000-0000-0000-000000000006', 'VIP - Có bàn', 1500000.00, 100, 20, 4, 'ZONE_VIP'),
  ('d0000000-0000-0000-0000-000000000020', 'e0000000-0000-0000-0000-000000000006', 'Standard', 600000.00, 400, 150, 4, 'ZONE_STD'),

  -- K-Pop SuperFest
  ('d0000000-0000-0000-0000-000000000021', 'e0000000-0000-0000-0000-000000000007', 'Platinum', 9800000.00, 200, 200, 2, 'ZONE_PLAT'),
  ('d0000000-0000-0000-0000-000000000022', 'e0000000-0000-0000-0000-000000000007', 'CAT 1', 6800000.00, 3000, 3000, 4, 'ZONE_CAT1'),
  ('d0000000-0000-0000-0000-000000000023', 'e0000000-0000-0000-0000-000000000007', 'CAT 2', 4500000.00, 5000, 5000, 4, 'ZONE_CAT2'),
  ('d0000000-0000-0000-0000-000000000024', 'e0000000-0000-0000-0000-000000000007', 'GA', 2500000.00, 15000, 15000, 4, 'ZONE_GA'),

  -- Jazz under the Stars
  ('d0000000-0000-0000-0000-000000000025', 'e0000000-0000-0000-0000-000000000008', 'Premium', 3500000.00, 150, 40, 4, 'ZONE_PREM'),
  ('d0000000-0000-0000-0000-000000000026', 'e0000000-0000-0000-0000-000000000008', 'Classic', 1800000.00, 350, 120, 6, 'ZONE_CLASSIC'),

  -- Rock Storm
  ('d0000000-0000-0000-0000-000000000027', 'e0000000-0000-0000-0000-000000000009', 'Fan Zone', 1500000.00, 1000, 450, 6, 'ZONE_FAN'),
  ('d0000000-0000-0000-0000-000000000028', 'e0000000-0000-0000-0000-000000000009', 'GA', 500000.00, 5000, 2300, 10, 'ZONE_GA'),

  -- Comedy Night
  ('d0000000-0000-0000-0000-000000000029', 'e0000000-0000-0000-0000-000000000010', 'VIP', 2500000.00, 500, 500, 4, 'ZONE_VIP'),
  ('d0000000-0000-0000-0000-000000000030', 'e0000000-0000-0000-0000-000000000010', 'Normal', 800000.00, 1500, 1500, 6, 'ZONE_NORMAL')
ON CONFLICT (id) DO NOTHING;

UPDATE concerts
SET seat_map_config = '{
  "zones": [
    {"id":"SVIP","label":"SVIP","side":"center","level":"floor","color":"#ec4899"},
    {"id":"VIP","label":"VIP","side":"center","level":"floor","color":"#f59e0b"},
    {"id":"CAT1","label":"CAT 1","side":"left-right","level":"lower","color":"#06b6d4"},
    {"id":"CAT2","label":"CAT 2","side":"left-right","level":"upper","color":"#10b981"},
    {"id":"GA","label":"GA","side":"rear","level":"upper","color":"#8b5cf6"}
  ]
}'::jsonb
WHERE seat_map_config IS NULL;

UPDATE ticket_types
SET benefits = CASE
  WHEN zone_id ILIKE '%SVIP%' OR zone_id ILIKE '%VVIP%' THEN 'VIP lounge, priority gate, welcome fruit, dedicated photo area, premium gift'
  WHEN zone_id ILIKE '%VIP%' OR zone_id ILIKE '%DIAMOND%' OR zone_id ILIKE '%PLAT%' THEN 'Priority gate, better viewing area, welcome drink, event gift'
  WHEN zone_id ILIKE '%CAT1%' OR zone_id ILIKE '%FAN%' THEN 'Near-stage viewing area, priority merchandise queue'
  WHEN zone_id ILIKE '%CAT2%' THEN 'Reserved upper/lower tier zone, standard entry'
  ELSE 'Standard entry'
END
WHERE benefits IS NULL;

-- 4. Orders
INSERT INTO orders (id, user_id, concert_id, total_amount, status, idempotency_key, payment_method, payment_ref, created_at, paid_at)
VALUES
  ('f0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 5000000.00, 'PAID', 'idem-user-1-001', 'VNPAY', 'VNPAY-9812739128', '2026-05-28 10:30:00', '2026-05-28 10:32:00'),
  ('f0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000002', 3500000.00, 'PAID', 'idem-user-2-001', 'MOMO', 'MOMO-12309812', '2026-05-29 14:15:00', '2026-05-29 14:16:00'),
  ('f0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000004', 6000000.00, 'PAID', 'idem-user-3-001', 'CREDIT_CARD', 'VISA-0912', '2026-05-30 11:00:00', '2026-05-30 11:01:00'),
  ('f0000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000005', 2400000.00, 'PAID', 'idem-user-4-001', 'MOMO', 'MOMO-55501004', '2026-05-31 09:20:00', '2026-05-31 09:21:00'),
  ('f0000000-0000-0000-0000-000000000005', 'b0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000008', 3500000.00, 'PAID', 'idem-user-1-002', 'VNPAY', 'VNPAY-55501005', '2026-06-01 13:40:00', '2026-06-01 13:42:00'),
  ('f0000000-0000-0000-0000-000000000006', 'b0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000006', 1200000.00, 'PAID', 'idem-user-2-002', 'MOMO', 'MOMO-55501006', '2026-06-01 20:30:00', '2026-06-01 20:31:00'),
  ('f0000000-0000-0000-0000-000000000007', 'b0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000009', 3000000.00, 'PAID', 'idem-user-3-002', 'VNPAY', 'VNPAY-55501007', '2026-06-02 15:15:00', '2026-06-02 15:16:00'),
  ('f0000000-0000-0000-0000-000000000008', 'b0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000003', 4500000.00, 'PAID', 'idem-user-4-002', 'CREDIT_CARD', 'VISA-55501008', '2026-06-02 18:00:00', '2026-06-02 18:02:00'),
  ('f0000000-0000-0000-0000-000000000009', 'b0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000007', 9800000.00, 'PAID', 'idem-user-1-003', 'VNPAY', 'VNPAY-55501009', '2026-06-03 08:10:00', '2026-06-03 08:11:00'),
  ('f0000000-0000-0000-0000-000000000010', 'b0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001', 5500000.00, 'PAID', 'idem-user-2-003', 'MOMO', 'MOMO-55501010', '2026-06-03 09:30:00', '2026-06-03 09:31:00')
ON CONFLICT (id) DO NOTHING;

-- 5. Order Items
INSERT INTO order_items (order_id, ticket_type_id, quantity, unit_price)
VALUES
  ('f0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003', 2, 2500000.00),
  ('f0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000007', 1, 3500000.00),
  ('f0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000013', 1, 6000000.00),
  ('f0000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000017', 2, 1200000.00),
  ('f0000000-0000-0000-0000-000000000005', 'd0000000-0000-0000-0000-000000000025', 1, 3500000.00),
  ('f0000000-0000-0000-0000-000000000006', 'd0000000-0000-0000-0000-000000000020', 2, 600000.00),
  ('f0000000-0000-0000-0000-000000000007', 'd0000000-0000-0000-0000-000000000027', 2, 1500000.00),
  ('f0000000-0000-0000-0000-000000000008', 'd0000000-0000-0000-0000-000000000010', 1, 4500000.00),
  ('f0000000-0000-0000-0000-000000000009', 'd0000000-0000-0000-0000-000000000021', 1, 9800000.00),
  ('f0000000-0000-0000-0000-000000000010', 'd0000000-0000-0000-0000-000000000001', 1, 5500000.00);

-- 6. Tickets
INSERT INTO tickets (id, order_id, ticket_type_id, user_id, qr_code, status)
VALUES
  ('22222222-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000001', 'TBOX-ATSH-001-CAT1-A12-2025', 'VALID'),
  ('22222222-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000001', 'TBOX-ATSH-002-CAT1-A13-2025', 'VALID'),
  ('22222222-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000007', 'b0000000-0000-0000-0000-000000000002', 'TBOX-CDDGRS-003-VIP-V3-2025', 'VALID'),
  ('22222222-0000-0000-0000-000000000004', 'f0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000013', 'b0000000-0000-0000-0000-000000000003', 'TBOX-TMS-001-DIA-D1-2025', 'VALID'),
  ('22222222-0000-0000-0000-000000000005', 'f0000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000017', 'b0000000-0000-0000-0000-000000000004', 'TBOX-EDM-001-GA-E01-2025', 'VALID'),
  ('22222222-0000-0000-0000-000000000006', 'f0000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000017', 'b0000000-0000-0000-0000-000000000004', 'TBOX-EDM-002-GA-E02-2025', 'VALID'),
  ('22222222-0000-0000-0000-000000000007', 'f0000000-0000-0000-0000-000000000005', 'd0000000-0000-0000-0000-000000000025', 'b0000000-0000-0000-0000-000000000001', 'TBOX-JAZZ-001-PREM-P01-2025', 'VALID'),
  ('22222222-0000-0000-0000-000000000008', 'f0000000-0000-0000-0000-000000000006', 'd0000000-0000-0000-0000-000000000020', 'b0000000-0000-0000-0000-000000000002', 'TBOX-LOFI-001-STD-S01-2025', 'VALID'),
  ('22222222-0000-0000-0000-000000000009', 'f0000000-0000-0000-0000-000000000006', 'd0000000-0000-0000-0000-000000000020', 'b0000000-0000-0000-0000-000000000002', 'TBOX-LOFI-002-STD-S02-2025', 'VALID'),
  ('22222222-0000-0000-0000-000000000010', 'f0000000-0000-0000-0000-000000000007', 'd0000000-0000-0000-0000-000000000027', 'b0000000-0000-0000-0000-000000000003', 'TBOX-ROCK-001-FAN-F01-2025', 'VALID'),
  ('22222222-0000-0000-0000-000000000011', 'f0000000-0000-0000-0000-000000000007', 'd0000000-0000-0000-0000-000000000027', 'b0000000-0000-0000-0000-000000000003', 'TBOX-ROCK-002-FAN-F02-2025', 'VALID'),
  ('22222222-0000-0000-0000-000000000012', 'f0000000-0000-0000-0000-000000000008', 'd0000000-0000-0000-0000-000000000010', 'b0000000-0000-0000-0000-000000000004', 'TBOX-RAPVIET-001-FANZ-Z01-2025', 'VALID'),
  ('22222222-0000-0000-0000-000000000013', 'f0000000-0000-0000-0000-000000000009', 'd0000000-0000-0000-0000-000000000021', 'b0000000-0000-0000-0000-000000000001', 'TBOX-KPOP-001-PLAT-P01-2025', 'VALID'),
  ('22222222-0000-0000-0000-000000000014', 'f0000000-0000-0000-0000-000000000010', 'd0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 'TBOX-ATSH-003-SVIP-S01-2025', 'VALID')
ON CONFLICT (id) DO NOTHING;

-- 7. Guest List
INSERT INTO guest_list (concert_id, guest_name, guest_email, guest_phone, sponsor_name, zone, status)
VALUES
  ('e0000000-0000-0000-0000-000000000001', 'Lê Quỳnh Chi', 'quynhchi@vtv.vn', '0911223344', 'VTV3', 'SVIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Nguyễn Thái Bình', 'thaibinh@samsung.com', '0922334455', 'Samsung Vietnam', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000001', 'Trần Hoài Nam', 'hoainam@vietcombank.com.vn', '0933445566', 'Vietcombank', 'VIP', 'PENDING'),
  ('e0000000-0000-0000-0000-000000000002', 'Phạm Quỳnh Anh', 'quynhanh@grab.com', '0944556677', 'Grab Vietnam', 'SVIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000002', 'Đỗ Trung Hiếu', 'trunghieu@vinamilk.com.vn', '0955667788', 'Vinamilk', 'VIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000003', 'Bùi Xuân Hòa', 'xuanhoa@pepsico.com', '0966778899', 'Suntory PepsiCo', 'FANZ', 'PENDING'),
  ('e0000000-0000-0000-0000-000000000004', 'Vũ Hà My', 'hamy@shopee.vn', '0977889900', 'Shopee Vietnam', 'Diamond', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000005', 'Nguyễn Thị Lý', 'lynguyen@heineken.com', '0988990011', 'Heineken Vietnam', 'VVIP', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000005', 'Trần Bảo Sơn', 'son.tran@tigerbeer.com', '0911002233', 'Tiger Beer', 'VVIP', 'PENDING'),
  ('e0000000-0000-0000-0000-000000000006', 'Phạm Minh Châu', 'chaupham@highlandscoffee.com.vn', '0922113344', 'Highlands Coffee', 'VIP - Có bàn', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000007', 'Lý Hải Minh', 'minh.ly@samsung.com', '0933224455', 'Samsung Galaxy', 'Platinum', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000007', 'Vương Ngọc Anh', 'ngocanh@shopee.vn', '0944335566', 'Shopee Live', 'Platinum', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000008', 'Hoàng Xuân Bắc', 'bac.hoang@vietcombank.com.vn', '0955446677', 'Vietcombank Priority', 'Premium', 'APPROVED'),
  ('e0000000-0000-0000-0000-000000000009', 'Ngô Kiến Quốc', 'quoc.ngo@monster.com', '0966557788', 'Monster Energy', 'Fan Zone', 'PENDING');

UPDATE users SET last_activity_at = '2026-06-02 12:00:00', is_verified = FALSE WHERE role = 'AUDIENCE' AND last_activity_at IS NULL;

UPDATE tickets
SET status = 'USED', checked_in_at = '2026-06-03 08:45:00', checked_in_by = 'c0000000-0000-0000-0000-000000000001'
WHERE id IN (
  '22222222-0000-0000-0000-000000000001',
  '22222222-0000-0000-0000-000000000004',
  '22222222-0000-0000-0000-000000000006',
  '22222222-0000-0000-0000-000000000010'
);

UPDATE guest_list
SET status = 'CHECKED_IN'
WHERE guest_email IN ('quynhchi@vtv.vn', 'hamy@shopee.vn', 'lynguyen@heineken.com');

INSERT INTO check_in_sync (ticket_id, checker_id, checked_at, synced_at, device_id, is_synced)
VALUES
  ('22222222-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', '2026-06-03 08:45:00', '2026-06-03 08:45:05', 'checker-web-01', TRUE),
  ('22222222-0000-0000-0000-000000000004', 'c0000000-0000-0000-0000-000000000001', '2026-06-03 08:47:00', '2026-06-03 08:47:05', 'checker-web-01', TRUE),
  ('22222222-0000-0000-0000-000000000006', 'c0000000-0000-0000-0000-000000000002', '2026-06-03 08:50:00', '2026-06-03 08:50:06', 'checker-mobile-02', TRUE),
  ('22222222-0000-0000-0000-000000000010', 'c0000000-0000-0000-0000-000000000002', '2026-06-03 08:55:00', '2026-06-03 08:55:08', 'checker-mobile-02', TRUE);

INSERT INTO check_in_sync (guest_id, checker_id, checked_at, synced_at, device_id, is_synced)
SELECT id, 'c0000000-0000-0000-0000-000000000001', '2026-06-03 09:00:00', '2026-06-03 09:00:05', 'checker-web-01', TRUE
FROM guest_list
WHERE guest_email IN ('quynhchi@vtv.vn', 'hamy@shopee.vn', 'lynguyen@heineken.com');

INSERT INTO event_metrics (concert_id, metric_date, page_views, unique_visitors, conversion_rate)
VALUES
  ('e0000000-0000-0000-0000-000000000001', '2026-05-28', 12000, 7300, 4.25),
  ('e0000000-0000-0000-0000-000000000001', '2026-05-29', 14800, 8900, 4.70),
  ('e0000000-0000-0000-0000-000000000001', '2026-05-30', 18200, 10400, 5.15),
  ('e0000000-0000-0000-0000-000000000001', '2026-05-31', 21000, 12600, 5.40),
  ('e0000000-0000-0000-0000-000000000005', '2026-06-01', 7600, 4200, 3.20),
  ('e0000000-0000-0000-0000-000000000008', '2026-06-02', 3900, 2100, 2.95),
  ('e0000000-0000-0000-0000-000000000004', '2026-05-28', 9300, 5100, 3.95),
  ('e0000000-0000-0000-0000-000000000006', '2026-06-01', 5200, 2800, 3.50),
  ('e0000000-0000-0000-0000-000000000009', '2026-06-02', 6100, 3200, 4.10),
  ('e0000000-0000-0000-0000-000000000002', '2026-05-29', 10100, 5600, 4.05),
  ('e0000000-0000-0000-0000-000000000003', '2026-06-02', 8700, 4900, 3.75),
  ('e0000000-0000-0000-0000-000000000007', '2026-06-03', 15500, 8800, 4.90);

INSERT INTO checker_assignments (checker_id, concert_id, assigned_by)
VALUES
  ('c0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001'),
  ('c0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001'),
  ('c0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001'),
  ('c0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001'),
  ('c0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000001')
ON CONFLICT DO NOTHING;

INSERT INTO reviews (concert_id, organizer_id, user_id, rating, comment, status, created_at)
VALUES
  ('e0000000-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 5, 'Check-in smooth, stage production was professional, and SVIP benefits matched the description.', 'PUBLISHED', '2026-06-03 10:00:00'),
  ('e0000000-0000-0000-0000-000000000004', '11111111-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000003', 4, 'Good show and clear seating zones. Food counter queue could be improved.', 'PUBLISHED', '2026-06-03 10:10:00'),
  ('e0000000-0000-0000-0000-000000000005', '11111111-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000004', 5, 'Fast entry, strong lighting, and the organizer handled crowd flow well.', 'PUBLISHED', '2026-06-03 10:20:00'),
  ('e0000000-0000-0000-0000-000000000009', '11111111-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000003', 4, 'Sound quality was solid and fan zone placement was easy to understand.', 'PUBLISHED', '2026-06-03 10:30:00')
ON CONFLICT DO NOTHING;

SELECT 'TicketBox seed data loaded successfully!' AS status;
