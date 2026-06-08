async function ensureRuntimeSchema(sequelize) {
  await sequelize.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp";');
  await sequelize.query('ALTER TABLE concerts ADD COLUMN IF NOT EXISTS seat_map_config JSONB;');
  await sequelize.query('ALTER TABLE ticket_types ADD COLUMN IF NOT EXISTS benefits TEXT;');
  
  await sequelize.query('ALTER TABLE concerts ADD COLUMN IF NOT EXISTS genres VARCHAR(255)[] DEFAULT \'{}\';');
  await sequelize.query('ALTER TABLE concerts ADD COLUMN IF NOT EXISTS end_time TIMESTAMP;');
  await sequelize.query('ALTER TABLE concerts ADD COLUMN IF NOT EXISTS sale_end_date TIMESTAMP;');
  await sequelize.query('ALTER TABLE concerts ADD COLUMN IF NOT EXISTS min_price DECIMAL(12, 2);');
  await sequelize.query('ALTER TABLE concerts ADD COLUMN IF NOT EXISTS max_price DECIMAL(12, 2);');
  await sequelize.query('ALTER TABLE concerts ADD COLUMN IF NOT EXISTS total_tickets INTEGER DEFAULT 0;');
  await sequelize.query('ALTER TABLE concerts ADD COLUMN IF NOT EXISTS available_tickets INTEGER DEFAULT 0;');

  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS sponsors (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      name VARCHAR(255) NOT NULL,
      contact_info TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);

  await sequelize.query('ALTER TABLE guest_list ADD COLUMN IF NOT EXISTS sponsor_id UUID REFERENCES sponsors(id) ON DELETE SET NULL;');
  await sequelize.query('ALTER TABLE guest_list ADD COLUMN IF NOT EXISTS guest_name VARCHAR(255);');
  await sequelize.query('ALTER TABLE guest_list ADD COLUMN IF NOT EXISTS guest_email VARCHAR(255);');
  await sequelize.query('ALTER TABLE guest_list ADD COLUMN IF NOT EXISTS guest_phone VARCHAR(50);');
  await sequelize.query('ALTER TABLE guest_list ADD COLUMN IF NOT EXISTS sponsor_name VARCHAR(255);');
  await sequelize.query('ALTER TABLE guest_list ADD COLUMN IF NOT EXISTS zone VARCHAR(50) DEFAULT \'VIP\';');
  await sequelize.query('ALTER TABLE guest_list ADD COLUMN IF NOT EXISTS csv_batch_id VARCHAR(255);');
  await sequelize.query('ALTER TABLE guest_list ADD COLUMN IF NOT EXISTS imported_at TIMESTAMP DEFAULT NOW();');
  await sequelize.query('ALTER TABLE guest_list ALTER COLUMN guest_name DROP NOT NULL;');
  await sequelize.query('ALTER TABLE guest_list ADD COLUMN IF NOT EXISTS total_quota INTEGER DEFAULT 0;');
  await sequelize.query('ALTER TABLE guest_list ADD COLUMN IF NOT EXISTS imported_count INTEGER DEFAULT 0;');
  
  await sequelize.query('ALTER TABLE tickets ALTER COLUMN order_id DROP NOT NULL;');
  await sequelize.query('ALTER TABLE tickets ALTER COLUMN user_id DROP NOT NULL;');
  await sequelize.query('ALTER TABLE tickets ADD COLUMN IF NOT EXISTS guest_list_id UUID REFERENCES guest_list(id) ON DELETE SET NULL;');
  await sequelize.query('ALTER TABLE tickets ADD COLUMN IF NOT EXISTS guest_name VARCHAR(255);');
  await sequelize.query('ALTER TABLE tickets ADD COLUMN IF NOT EXISTS guest_email VARCHAR(255);');
  await sequelize.query('ALTER TABLE tickets ADD COLUMN IF NOT EXISTS guest_phone VARCHAR(50);');

  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS checker_assignments (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      checker_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      concert_id UUID NOT NULL REFERENCES concerts(id) ON DELETE CASCADE,
      assigned_by UUID REFERENCES users(id),
      created_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(checker_id, concert_id)
    );
  `);

  await sequelize.query(`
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
  `);

  await sequelize.query('CREATE INDEX IF NOT EXISTS idx_checker_assignments_checker ON checker_assignments(checker_id);');
  await sequelize.query('CREATE INDEX IF NOT EXISTS idx_reviews_organizer ON reviews(organizer_id);');
}

module.exports = { ensureRuntimeSchema };
