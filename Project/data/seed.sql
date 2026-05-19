-- TicketBox Database Schema & Seed Data

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Drop existing tables if they exist
DROP TABLE IF EXISTS "notifications" CASCADE;
DROP TABLE IF EXISTS "check_in_sync" CASCADE;
DROP TABLE IF EXISTS "guest_list" CASCADE;
DROP TABLE IF EXISTS "tickets" CASCADE;
DROP TABLE IF EXISTS "order_items" CASCADE;
DROP TABLE IF EXISTS "orders" CASCADE;
DROP TABLE IF EXISTS "ticket_types" CASCADE;
DROP TABLE IF EXISTS "concerts" CASCADE;
DROP TABLE IF EXISTS "users" CASCADE;
DROP TABLE IF EXISTS "idempotency_keys" CASCADE;

-- 3. Create Tables
CREATE TABLE "users" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "email" VARCHAR(255) UNIQUE NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "full_name" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(50),
    "role" VARCHAR(50) CHECK ("role" IN ('AUDIENCE', 'ORGANIZER', 'CHECKER')) DEFAULT 'AUDIENCE',
    "created_at" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "concerts" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "artist_name" VARCHAR(255),
    "artist_bio" TEXT,
    "venue" VARCHAR(255) NOT NULL,
    "address" TEXT,
    "event_date" TIMESTAMP WITH TIME ZONE NOT NULL,
    "doors_open" TIMESTAMP WITH TIME ZONE,
    "cover_image" VARCHAR(255),
    "seat_map_svg" TEXT,
    "status" VARCHAR(50) CHECK ("status" IN ('DRAFT', 'PUBLISHED', 'CANCELLED', 'COMPLETED')) DEFAULT 'DRAFT',
    "sale_start_date" TIMESTAMP WITH TIME ZONE NOT NULL,
    "created_by" UUID REFERENCES "users"("id") ON DELETE SET NULL,
    "created_at" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "ticket_types" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "concert_id" UUID NOT NULL REFERENCES "concerts"("id") ON DELETE CASCADE,
    "name" VARCHAR(50) NOT NULL, -- e.g., GA, SVIP, VIP, CAT1, CAT2
    "price" DECIMAL(12, 2) NOT NULL,
    "total_quantity" INTEGER NOT NULL,
    "remaining_quantity" INTEGER NOT NULL,
    "max_per_user" INTEGER DEFAULT 4,
    "sale_start" TIMESTAMP WITH TIME ZONE,
    "sale_end" TIMESTAMP WITH TIME ZONE,
    "zone_id" VARCHAR(50) NOT NULL
);

CREATE TABLE "orders" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "concert_id" UUID NOT NULL REFERENCES "concerts"("id") ON DELETE CASCADE,
    "total_amount" DECIMAL(12, 2) NOT NULL,
    "status" VARCHAR(50) CHECK ("status" IN ('PENDING', 'PAID', 'FAILED', 'CANCELLED', 'EXPIRED')) DEFAULT 'PENDING',
    "idempotency_key" VARCHAR(255) UNIQUE,
    "payment_method" VARCHAR(50),
    "payment_ref" VARCHAR(255),
    "created_at" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "paid_at" TIMESTAMP WITH TIME ZONE
);

CREATE TABLE "order_items" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "order_id" UUID NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
    "ticket_type_id" UUID NOT NULL REFERENCES "ticket_types"("id") ON DELETE RESTRICT,
    "quantity" INTEGER NOT NULL,
    "unit_price" DECIMAL(12, 2) NOT NULL
);

CREATE TABLE "tickets" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "order_id" UUID NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
    "ticket_type_id" UUID NOT NULL REFERENCES "ticket_types"("id") ON DELETE RESTRICT,
    "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "qr_code" VARCHAR(255) UNIQUE NOT NULL,
    "status" VARCHAR(50) CHECK ("status" IN ('VALID', 'USED', 'CANCELLED')) DEFAULT 'VALID',
    "checked_in_at" TIMESTAMP WITH TIME ZONE,
    "checked_in_by" UUID REFERENCES "users"("id")
);

CREATE TABLE "guest_list" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "concert_id" UUID NOT NULL REFERENCES "concerts"("id") ON DELETE CASCADE,
    "guest_name" VARCHAR(255) NOT NULL,
    "guest_email" VARCHAR(255),
    "guest_phone" VARCHAR(50),
    "sponsor_name" VARCHAR(255),
    "zone" VARCHAR(50) DEFAULT 'VIP',
    "status" VARCHAR(50) CHECK ("status" IN ('PENDING', 'CONFIRMED', 'CHECKED_IN')) DEFAULT 'PENDING',
    "csv_batch_id" VARCHAR(255),
    "imported_at" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "check_in_sync" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "ticket_id" UUID REFERENCES "tickets"("id") ON DELETE CASCADE,
    "guest_id" UUID REFERENCES "guest_list"("id") ON DELETE CASCADE,
    "checker_id" UUID REFERENCES "users"("id"),
    "checked_at" TIMESTAMP WITH TIME ZONE NOT NULL,
    "synced_at" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "device_id" VARCHAR(255),
    "is_synced" BOOLEAN DEFAULT TRUE
);

CREATE TABLE "notifications" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "type" VARCHAR(50),
    "channel" VARCHAR(50), -- e.g., EMAIL, IN_APP, ZALO, SMS
    "content" TEXT NOT NULL,
    "status" VARCHAR(50) CHECK ("status" IN ('PENDING', 'SENT', 'FAILED')) DEFAULT 'PENDING',
    "sent_at" TIMESTAMP WITH TIME ZONE
);

-- 4. Seed Data (Hashed passwords for demo: 'Admin@1234', 'Checker@1234', 'Audience@1234' via standard bcrypt hashes)
INSERT INTO "users" ("id", "email", "password_hash", "full_name", "phone", "role") VALUES
('a0000000-0000-0000-0000-000000000001', 'organizer@ticketbox.vn', '$2b$12$Z0bC/Z9vPq4gP/3.4zBze.R.4N1J687WjGveT2kS4WnK/f5i474wO', 'Nguyễn Ban Tổ Chức', '0901234567', 'ORGANIZER'),
('a0000000-0000-0000-0000-000000000002', 'checker1@ticketbox.vn', '$2b$12$Z0bC/Z9vPq4gP/3.4zBze.R.4N1J687WjGveT2kS4WnK/f5i474wO', 'Trần Soát Vé Cổng A', '0907654321', 'CHECKER'),
('a0000000-0000-0000-0000-000000000003', 'audience@gmail.com', '$2b$12$Z0bC/Z9vPq4gP/3.4zBze.R.4N1J687WjGveT2kS4WnK/f5i474wO', 'Lê Khán Giả', '0912345678', 'AUDIENCE');

INSERT INTO "concerts" ("id", "title", "description", "artist_name", "artist_bio", "venue", "address", "event_date", "doors_open", "status", "sale_start_date", "created_by") VALUES
('c0000000-0000-0000-0000-000000000001', 'Anh Trai Say Hi - Concert 2024', 'Live concert quy tụ dàn anh trai hot nhất Việt Nam hiện nay.', 'Dàn Anh Trai Say Hi', 'Mô tả ngắn về nghệ sĩ...', 'Sân vận động Quân khu 7', 'Hoàng Văn Thụ, Tân Bình, TP.HCM', '2026-10-15 19:00:00+07', '2026-10-15 17:00:00+07', 'PUBLISHED', '2026-06-01 12:00:00+07', 'a0000000-0000-0000-0000-000000000001'),
('c0000000-0000-0000-0000-000000000002', 'Chị Đẹp Đạp Gió Rẽ Sóng 2024', 'Concert đặc biệt với những màn trình diễn đỉnh cao của các chị đẹp.', 'Các Chị Đẹp 2024', 'Mô tả nghệ sĩ...', 'Nhà thi đấu Phú Thọ', 'Lý Thường Kiệt, Quận 11, TP.HCM', '2026-11-20 18:30:00+07', '2026-11-20 16:30:00+07', 'PUBLISHED', '2026-06-15 12:00:00+07', 'a0000000-0000-0000-0000-000000000001');

INSERT INTO "ticket_types" ("id", "concert_id", "name", "price", "total_quantity", "remaining_quantity", "max_per_user", "zone_id") VALUES
('t0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'SVIP', 3000000.00, 200, 200, 2, 'zone_svip'),
('t0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'VIP', 1800000.00, 500, 500, 4, 'zone_vip'),
('t0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000001', 'GA', 800000.00, 2000, 2000, 4, 'zone_ga');
