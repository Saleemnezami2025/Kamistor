-- Kamistor Database Schema (PostgreSQL 14+)
-- Create the database first:  createdb kamistor
-- Then run:                    psql -d kamistor -f database/schema.sql

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    full_name VARCHAR(255),
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255),
    username VARCHAR(100) UNIQUE,
    role VARCHAR(30) DEFAULT 'user' CHECK (role IN ('admin', 'tailor', 'vendor', 'user')),
    is_admin BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    phone VARCHAR(50),
    profile_photo TEXT,
    birthday DATE,
    store_credit NUMERIC(10,2) DEFAULT 0,
    email_preferences JSONB
);

-- Products table
CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    price NUMERIC(10,2) NOT NULL,
    category VARCHAR(30) NOT NULL CHECK (category IN ('kids', 'women', 'men')),
    subcategory VARCHAR(100),
    sizes JSONB,
    colors JSONB,
    variants JSONB,
    images JSONB,
    stock INT DEFAULT 0,
    featured BOOLEAN DEFAULT FALSE,
    sale BOOLEAN DEFAULT FALSE,
    original_price NUMERIC(10,2),
    tax_rate NUMERIC(5,2) DEFAULT 0,
    weight NUMERIC(10,2),
    style_tags JSONB,
    occasion JSONB,
    fit_type VARCHAR(20),
    model_height VARCHAR(40),
    model_size VARCHAR(20),
    fit_notes TEXT
);

-- Fit details for databases created before these columns existed
ALTER TABLE products ADD COLUMN IF NOT EXISTS fit_type VARCHAR(20);
ALTER TABLE products ADD COLUMN IF NOT EXISTS model_height VARCHAR(40);
ALTER TABLE products ADD COLUMN IF NOT EXISTS model_size VARCHAR(20);
ALTER TABLE products ADD COLUMN IF NOT EXISTS fit_notes TEXT;

-- Orders table
CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    order_number VARCHAR(50),
    tracking_number VARCHAR(100),
    customer_name VARCHAR(255) NOT NULL,
    customer_email VARCHAR(255) NOT NULL,
    customer_phone VARCHAR(50),
    shipping_address JSONB,
    billing_address JSONB,
    total_amount NUMERIC(10,2) NOT NULL,
    subtotal NUMERIC(10,2),
    shipping_cost NUMERIC(10,2),
    tax_amount NUMERIC(10,2),
    discount_amount NUMERIC(10,2) DEFAULT 0,
    referral_code_used VARCHAR(50),
    status VARCHAR(30) DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled')),
    payment_method VARCHAR(50),
    payment_status VARCHAR(30) DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
    payment_reference VARCHAR(255),
    tracking_updates JSONB,
    estimated_delivery DATE,
    shipped_date TIMESTAMP,
    delivered_date TIMESTAMP,
    items JSONB
);

-- Cart Items table
CREATE TABLE IF NOT EXISTS cart_items (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    product_id VARCHAR(36) NOT NULL,
    quantity INT NOT NULL,
    size VARCHAR(20),
    color VARCHAR(50),
    user_email VARCHAR(255) NOT NULL,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- Wishlist table
CREATE TABLE IF NOT EXISTS wishlist (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    user_email VARCHAR(255) NOT NULL,
    product_id VARCHAR(36) NOT NULL,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- Categories table
CREATE TABLE IF NOT EXISTS categories (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    name VARCHAR(100) NOT NULL,
    category_type VARCHAR(30) DEFAULT 'subcategory' CHECK (category_type IN ('main', 'subcategory')),
    parent_category VARCHAR(30) CHECK (parent_category IN ('women', 'men', 'kids')),
    slug VARCHAR(100) NOT NULL,
    description TEXT,
    image TEXT,
    sort_order INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    parent_id VARCHAR(36)
);

-- Reviews table
CREATE TABLE IF NOT EXISTS reviews (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    product_id VARCHAR(36) NOT NULL,
    order_id VARCHAR(36),
    user_email VARCHAR(255) NOT NULL,
    user_name VARCHAR(255),
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    title VARCHAR(255),
    content TEXT NOT NULL,
    images JSONB,
    verified_purchase BOOLEAN DEFAULT TRUE,
    status VARCHAR(30) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    admin_notes TEXT,
    helpful_count INT DEFAULT 0,
    size_purchased VARCHAR(20),
    fit_feedback VARCHAR(30) CHECK (fit_feedback IN ('runs_small', 'true_to_size', 'runs_large')),
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- Made-to-measure garment catalog (managed by admin, shown on the Custom Made page)
CREATE TABLE IF NOT EXISTS custom_products (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    name VARCHAR(255) NOT NULL,
    style VARCHAR(100) NOT NULL,
    description TEXT,
    base_price NUMERIC(10,2) NOT NULL DEFAULT 0,
    image TEXT,
    available_fabrics JSONB,
    available_colors JSONB,
    customization_options JSONB,
    production_time_days INT DEFAULT 14,
    is_active BOOLEAN DEFAULT TRUE,
    sort_order INT DEFAULT 0
);

-- Made-to-measure orders and their production workflow
-- status: pending -> confirmed -> assigned -> cutting -> stitching -> finishing
--         -> quality_check -> ready_to_ship -> shipped -> delivered (or cancelled)
CREATE TABLE IF NOT EXISTS custom_orders (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    order_number VARCHAR(50) NOT NULL UNIQUE,
    user_id VARCHAR(36),
    customer_name VARCHAR(255) NOT NULL,
    customer_email VARCHAR(255) NOT NULL,
    customer_phone VARCHAR(50),
    customer_address JSONB,
    custom_product_id VARCHAR(36),
    garment_name VARCHAR(255),
    clothing_style VARCHAR(100),
    fabric_type VARCHAR(100),
    color VARCHAR(100),
    measurements JSONB,
    customizations JSONB,
    price NUMERIC(10,2) NOT NULL DEFAULT 0,
    payment_status VARCHAR(30) DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    assigned_tailor_id VARCHAR(36),
    assigned_tailor_name VARCHAR(255),
    assigned_date TIMESTAMP,
    due_date DATE,
    production_notes TEXT,
    history JSONB,
    carrier VARCHAR(100),
    tracking_number VARCHAR(100),
    shipped_date TIMESTAMP,
    delivered_date TIMESTAMP
);

-- Store Settings table
CREATE TABLE IF NOT EXISTS store_settings (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    store_name VARCHAR(255) DEFAULT 'Kamistor Online Shop',
    store_email VARCHAR(255),
    store_phone VARCHAR(50),
    store_address TEXT,
    currency VARCHAR(10) DEFAULT 'usd',
    tax_rate NUMERIC(5,2) DEFAULT 8,
    free_shipping_threshold NUMERIC(10,2) DEFAULT 50,
    shipping_cost NUMERIC(10,2) DEFAULT 10,
    enable_reviews BOOLEAN DEFAULT TRUE,
    enable_wishlist BOOLEAN DEFAULT TRUE,
    maintenance_mode BOOLEAN DEFAULT FALSE,
    order_notifications BOOLEAN DEFAULT TRUE,
    email_notifications BOOLEAN DEFAULT TRUE
);

-- Admin Access table
CREATE TABLE IF NOT EXISTS admin_access (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    access_code VARCHAR(255) NOT NULL
);

-- Referral Codes table
CREATE TABLE IF NOT EXISTS referral_codes (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    code VARCHAR(50) NOT NULL UNIQUE,
    user_id VARCHAR(36) NOT NULL,
    user_email VARCHAR(255) NOT NULL,
    user_full_name VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE
);

-- Referrals table
CREATE TABLE IF NOT EXISTS referrals (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    referrer_email VARCHAR(255) NOT NULL,
    referrer_name VARCHAR(255),
    buyer_email VARCHAR(255) NOT NULL,
    order_id VARCHAR(36) NOT NULL,
    order_value NUMERIC(10,2),
    credits_earned NUMERIC(10,2) NOT NULL
);

-- Style Profiles table
CREATE TABLE IF NOT EXISTS style_profiles (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    user_email VARCHAR(255) NOT NULL,
    gender VARCHAR(30) CHECK (gender IN ('women', 'men', 'kids')),
    age INT,
    style VARCHAR(30) CHECK (style IN ('casual', 'elegant', 'traditional', 'modern')),
    colors JSONB,
    fit VARCHAR(30) CHECK (fit IN ('slim', 'regular', 'loose')),
    body_shape VARCHAR(50),
    size VARCHAR(20),
    occasions JSONB,
    profile_photo TEXT
);

-- User Measurements table
CREATE TABLE IF NOT EXISTS user_measurements (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    user_email VARCHAR(255) NOT NULL,
    chest_bust NUMERIC(5,2),
    waist NUMERIC(5,2),
    hips NUMERIC(5,2),
    height NUMERIC(5,2),
    weight NUMERIC(5,2),
    preferred_fit VARCHAR(30) CHECK (preferred_fit IN ('tight', 'fitted', 'relaxed', 'loose')),
    body_type VARCHAR(30) CHECK (body_type IN ('pear', 'apple', 'hourglass', 'rectangle', 'inverted_triangle'))
);

-- Outfit Bundles table
CREATE TABLE IF NOT EXISTS outfit_bundles (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    product_ids JSONB NOT NULL,
    bundle_price NUMERIC(10,2),
    discount_percentage NUMERIC(5,2),
    bundle_type VARCHAR(30) CHECK (bundle_type IN ('complete_outfit', 'seasonal_set', 'occasion_set')),
    featured BOOLEAN DEFAULT FALSE,
    category VARCHAR(30) NOT NULL CHECK (category IN ('women', 'men', 'kids')),
    occasion JSONB
);

-- Payment Settings table
CREATE TABLE IF NOT EXISTS payment_settings (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    stripe_publishable_key VARCHAR(255),
    stripe_secret_key VARCHAR(255),
    stripe_webhook_secret VARCHAR(255),
    payment_methods_enabled JSONB,
    currency VARCHAR(10) DEFAULT 'usd',
    automatic_payouts BOOLEAN DEFAULT TRUE,
    payout_schedule VARCHAR(30) DEFAULT 'daily' CHECK (payout_schedule IN ('daily', 'weekly', 'monthly'))
);

-- Bank Accounts table
CREATE TABLE IF NOT EXISTS bank_accounts (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    account_name VARCHAR(255) NOT NULL,
    bank_name VARCHAR(255) NOT NULL,
    account_number VARCHAR(255) NOT NULL,
    routing_number VARCHAR(255) NOT NULL,
    account_type VARCHAR(30) CHECK (account_type IN ('checking', 'savings')),
    stripe_account_id VARCHAR(255),
    is_primary BOOLEAN DEFAULT FALSE,
    status VARCHAR(30) DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected'))
);

-- Contact form messages
CREATE TABLE IF NOT EXISTS contact_messages (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    subject VARCHAR(255),
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE
);

-- Newsletter subscribers
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    email VARCHAR(255) NOT NULL UNIQUE,
    is_active BOOLEAN DEFAULT TRUE
);

-- Admin Credentials table
CREATE TABLE IF NOT EXISTS admin_credentials (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    username VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_custom_orders_status ON custom_orders (status);
CREATE INDEX IF NOT EXISTS idx_custom_orders_tailor ON custom_orders (assigned_tailor_id);
CREATE INDEX IF NOT EXISTS idx_custom_orders_email ON custom_orders (customer_email);
CREATE INDEX IF NOT EXISTS idx_products_category ON products (category);
CREATE INDEX IF NOT EXISTS idx_products_featured ON products (featured);
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders (customer_email);
CREATE INDEX IF NOT EXISTS idx_cart_user ON cart_items (user_email);
CREATE INDEX IF NOT EXISTS idx_wishlist_user ON wishlist (user_email);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews (product_id);

-- Keep updated_date current on every UPDATE (MySQL's ON UPDATE CURRENT_TIMESTAMP)
CREATE OR REPLACE FUNCTION set_updated_date() RETURNS trigger AS $$
BEGIN
  NEW.updated_date = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_updated ON users;
CREATE TRIGGER trg_users_updated BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_products_updated ON products;
CREATE TRIGGER trg_products_updated BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_orders_updated ON orders;
CREATE TRIGGER trg_orders_updated BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_cart_items_updated ON cart_items;
CREATE TRIGGER trg_cart_items_updated BEFORE UPDATE ON cart_items FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_wishlist_updated ON wishlist;
CREATE TRIGGER trg_wishlist_updated BEFORE UPDATE ON wishlist FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_categories_updated ON categories;
CREATE TRIGGER trg_categories_updated BEFORE UPDATE ON categories FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_reviews_updated ON reviews;
CREATE TRIGGER trg_reviews_updated BEFORE UPDATE ON reviews FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_custom_products_updated ON custom_products;
CREATE TRIGGER trg_custom_products_updated BEFORE UPDATE ON custom_products FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_custom_orders_updated ON custom_orders;
CREATE TRIGGER trg_custom_orders_updated BEFORE UPDATE ON custom_orders FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_store_settings_updated ON store_settings;
CREATE TRIGGER trg_store_settings_updated BEFORE UPDATE ON store_settings FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_admin_access_updated ON admin_access;
CREATE TRIGGER trg_admin_access_updated BEFORE UPDATE ON admin_access FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_referral_codes_updated ON referral_codes;
CREATE TRIGGER trg_referral_codes_updated BEFORE UPDATE ON referral_codes FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_referrals_updated ON referrals;
CREATE TRIGGER trg_referrals_updated BEFORE UPDATE ON referrals FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_style_profiles_updated ON style_profiles;
CREATE TRIGGER trg_style_profiles_updated BEFORE UPDATE ON style_profiles FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_user_measurements_updated ON user_measurements;
CREATE TRIGGER trg_user_measurements_updated BEFORE UPDATE ON user_measurements FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_outfit_bundles_updated ON outfit_bundles;
CREATE TRIGGER trg_outfit_bundles_updated BEFORE UPDATE ON outfit_bundles FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_payment_settings_updated ON payment_settings;
CREATE TRIGGER trg_payment_settings_updated BEFORE UPDATE ON payment_settings FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_bank_accounts_updated ON bank_accounts;
CREATE TRIGGER trg_bank_accounts_updated BEFORE UPDATE ON bank_accounts FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_admin_credentials_updated ON admin_credentials;
CREATE TRIGGER trg_admin_credentials_updated BEFORE UPDATE ON admin_credentials FOR EACH ROW EXECUTE FUNCTION set_updated_date();

-- ---------------------------------------------------------------------------
-- Partners: tailor & seller applications, marketplace sellers, payouts, notifications
-- ---------------------------------------------------------------------------

-- People applying to sew for Kamistor (tailor) or to sell on Kamistor (seller)
CREATE TABLE IF NOT EXISTS partner_applications (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    type VARCHAR(20) NOT NULL CHECK (type IN ('tailor', 'seller')),
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    city VARCHAR(100),
    state VARCHAR(50),
    business_name VARCHAR(255),
    website VARCHAR(500),
    details JSONB,
    photos JSONB,
    user_id VARCHAR(36),
    password_hash VARCHAR(255),
    admin_note TEXT,
    reviewed_by VARCHAR(255),
    reviewed_date TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_applications_status ON partner_applications (status);

-- A seller's shop on the marketplace (one per seller account)
CREATE TABLE IF NOT EXISTS vendors (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    user_id VARCHAR(36) NOT NULL UNIQUE,
    store_name VARCHAR(255) NOT NULL,
    slug VARCHAR(120) NOT NULL UNIQUE,
    description TEXT,
    logo TEXT,
    location VARCHAR(255),
    commission_rate NUMERIC(5,2) NOT NULL DEFAULT 10,
    auto_approve BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    payout_method VARCHAR(30),
    payout_details TEXT
);

ALTER TABLE products ADD COLUMN IF NOT EXISTS vendor_id VARCHAR(36);
ALTER TABLE products ADD COLUMN IF NOT EXISTS approval_status VARCHAR(20) DEFAULT 'approved';
ALTER TABLE products ADD COLUMN IF NOT EXISTS review_note TEXT;
CREATE INDEX IF NOT EXISTS idx_products_vendor ON products (vendor_id);

-- Each seller ships their own part of an order
CREATE TABLE IF NOT EXISTS vendor_shipments (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    order_id VARCHAR(36) NOT NULL,
    vendor_id VARCHAR(36) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'shipped', 'delivered', 'cancelled')),
    carrier VARCHAR(100),
    tracking_number VARCHAR(100),
    shipped_date TIMESTAMP,
    delivered_date TIMESTAMP,
    UNIQUE (order_id, vendor_id)
);
CREATE INDEX IF NOT EXISTS idx_vendor_shipments_vendor ON vendor_shipments (vendor_id);

-- Tailor pay per garment, finished-work photos for quality check
ALTER TABLE custom_products ADD COLUMN IF NOT EXISTS tailor_fee NUMERIC(10,2) DEFAULT 0;
ALTER TABLE custom_orders ADD COLUMN IF NOT EXISTS tailor_fee NUMERIC(10,2);
ALTER TABLE custom_orders ADD COLUMN IF NOT EXISTS completed_date TIMESTAMP;
ALTER TABLE custom_orders ADD COLUMN IF NOT EXISTS finished_photos JSONB;

-- Monthly payments to sellers and tailors (one record per person per month)
CREATE TABLE IF NOT EXISTS payouts (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    payee_id VARCHAR(36) NOT NULL,
    payee_type VARCHAR(20) NOT NULL CHECK (payee_type IN ('seller', 'tailor')),
    period VARCHAR(7) NOT NULL,
    amount NUMERIC(10,2) NOT NULL,
    method VARCHAR(50),
    reference VARCHAR(255),
    note TEXT,
    paid_by VARCHAR(255),
    UNIQUE (payee_id, payee_type, period)
);

-- In-app notifications (also sent as phone push notifications when enabled)
CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    user_id VARCHAR(36) NOT NULL,
    title VARCHAR(255) NOT NULL,
    body TEXT,
    url VARCHAR(500),
    read_at TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, created_date DESC);

CREATE TABLE IF NOT EXISTS push_subscriptions (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    user_id VARCHAR(36) NOT NULL,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL
);

DROP TRIGGER IF EXISTS trg_partner_applications_updated ON partner_applications;
CREATE TRIGGER trg_partner_applications_updated BEFORE UPDATE ON partner_applications FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_vendors_updated ON vendors;
CREATE TRIGGER trg_vendors_updated BEFORE UPDATE ON vendors FOR EACH ROW EXECUTE FUNCTION set_updated_date();
DROP TRIGGER IF EXISTS trg_vendor_shipments_updated ON vendor_shipments;
CREATE TRIGGER trg_vendor_shipments_updated BEFORE UPDATE ON vendor_shipments FOR EACH ROW EXECUTE FUNCTION set_updated_date();

-- Verification documents from tailors and sellers (photo ID, seller's permit, W-9...).
-- Files are stored privately (backend/private_uploads), never under the public /uploads folder.
CREATE TABLE IF NOT EXISTS partner_documents (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    application_id VARCHAR(36),
    user_id VARCHAR(36),
    doc_type VARCHAR(40) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    original_name VARCHAR(255),
    mime_type VARCHAR(100),
    size_bytes INT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    review_note TEXT,
    reviewed_by VARCHAR(255),
    reviewed_date TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_partner_documents_app ON partner_documents (application_id);
CREATE INDEX IF NOT EXISTS idx_partner_documents_user ON partner_documents (user_id);
DROP TRIGGER IF EXISTS trg_partner_documents_updated ON partner_documents;
CREATE TRIGGER trg_partner_documents_updated BEFORE UPDATE ON partner_documents FOR EACH ROW EXECUTE FUNCTION set_updated_date();

-- Readable product addresses: /products/<slug>
ALTER TABLE products ADD COLUMN IF NOT EXISTS slug VARCHAR(160);
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_slug ON products (slug);

-- Security: sign-outs everywhere on password change, password reset links, admin two-step sign-in
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INT DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS password_resets (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    user_id VARCHAR(36) NOT NULL,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMP NOT NULL,
    used_at TIMESTAMP
);

-- One "helpful" vote per person per review
CREATE TABLE IF NOT EXISTS review_votes (
    review_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (review_id, user_id)
);

-- Required product facts (FTC Textile Act: fiber content and country of origin on every listing)
ALTER TABLE products ADD COLUMN IF NOT EXISTS fiber_content VARCHAR(255);
ALTER TABLE products ADD COLUMN IF NOT EXISTS origin VARCHAR(40);
ALTER TABLE products ADD COLUMN IF NOT EXISTS care_instructions VARCHAR(255);
-- Seller handling time (days before they ship) for delivery estimates
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS processing_days INT DEFAULT 3;

-- Fit Promise: the tailor measures the finished garment at quality check
ALTER TABLE custom_orders ADD COLUMN IF NOT EXISTS finished_measurements JSONB;

-- Sales tax by delivery address (admin-editable). Most specific match wins: state + city, then state.
-- States without a row are not taxed (Kamistor only collects where it is registered, e.g. California).
CREATE TABLE IF NOT EXISTS tax_rates (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    state VARCHAR(2) NOT NULL,
    city VARCHAR(100),
    rate NUMERIC(6,3) NOT NULL,
    note VARCHAR(255)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tax_rates_place ON tax_rates (state, COALESCE(LOWER(city), ''));

-- INFORM Consumers Act (online marketplaces): seller contact details, yearly confirmation, listing reports
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS business_address TEXT;
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(50);
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS contact_email VARCHAR(255);
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS info_certified_at TIMESTAMP;

CREATE TABLE IF NOT EXISTS listing_reports (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    product_id VARCHAR(36),
    vendor_id VARCHAR(36),
    reason VARCHAR(50) NOT NULL,
    details TEXT,
    reporter_email VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
    resolved_note TEXT,
    resolved_date TIMESTAMP
);

-- Automatic emails
CREATE TABLE IF NOT EXISTS stock_alerts (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    product_id VARCHAR(36) NOT NULL,
    size VARCHAR(30) NOT NULL DEFAULT '',
    email VARCHAR(255) NOT NULL,
    notified_at TIMESTAMP,
    UNIQUE (product_id, size, email)
);
-- One row per automatic email sent, so nothing is sent twice
CREATE TABLE IF NOT EXISTS email_log (
    kind VARCHAR(40) NOT NULL,
    ref VARCHAR(120) NOT NULL,
    email VARCHAR(255),
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (kind, ref)
);
-- Marketing opt-out (newsletter, cart reminders, review requests)
CREATE TABLE IF NOT EXISTS email_optouts (
    email VARCHAR(255) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
-- Photo reviews
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS images JSONB;

-- Admin review fixes (2026-11-18): Kamistor's own carrier + tracking number on orders
ALTER TABLE orders ADD COLUMN IF NOT EXISTS carrier VARCHAR(50);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS carrier_tracking VARCHAR(100);

-- Home page "Shop by category" circles, managed in Admin -> Homepage
CREATE TABLE IF NOT EXISTS home_tiles (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    position INT NOT NULL DEFAULT 0,
    name VARCHAR(80) NOT NULL,
    link VARCHAR(255) NOT NULL,
    image TEXT NOT NULL,
    alt VARCHAR(200),
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
INSERT INTO home_tiles (id, position, name, link, image, alt)
SELECT * FROM (VALUES
  ('home-tile-1', 0, 'Women''s Suits', '/women/suits', 'https://images.pexels.com/photos/20690521/pexels-photo-20690521.jpeg?auto=compress&cs=tinysrgb&w=360&h=360&fit=crop', 'Woman in a navy printed suit with a dupatta'),
  ('home-tile-2', 1, 'Party & Wedding', '/women/party-wedding', 'https://images.pexels.com/photos/31874446/pexels-photo-31874446.jpeg?auto=compress&cs=tinysrgb&w=360&h=360&fit=crop', 'Woman in a red embroidered party suit'),
  ('home-tile-3', 2, 'Evening Wear', '/women', 'https://images.pexels.com/photos/28213789/pexels-photo-28213789.jpeg?auto=compress&cs=tinysrgb&w=360&h=360&fit=crop', 'Woman in a black embroidered suit'),
  ('home-tile-4', 3, 'Men''s Shalwar Kameez', '/men/shalwar-kameez', 'https://images.pexels.com/photos/9870336/pexels-photo-9870336.jpeg?auto=compress&cs=tinysrgb&w=360&h=360&fit=crop', 'Man in a white embroidered kurta'),
  ('home-tile-5', 4, 'Kids', '/kids', 'https://images.pexels.com/photos/15142195/pexels-photo-15142195.jpeg?auto=compress&cs=tinysrgb&w=360&h=360&fit=crop', 'Smiling girl in a festive silk outfit'),
  ('home-tile-6', 5, 'Made to Measure', '/CustomClothing', 'https://images.pexels.com/photos/14664890/pexels-photo-14664890.jpeg?auto=compress&cs=tinysrgb&w=360&h=360&fit=crop', 'Man in a black kurta with gold embroidery')
) AS t(id, position, name, link, image, alt)
WHERE NOT EXISTS (SELECT 1 FROM home_tiles);

-- Visitors & AI (Admin -> Visitors & AI). No IP addresses are stored: a visitor id is a
-- one-day hash, location is approximate (country/region/city).
CREATE TABLE IF NOT EXISTS site_visits (
    id BIGSERIAL PRIMARY KEY,
    created_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    visitor_hash VARCHAR(64),
    user_id VARCHAR(36),
    path VARCHAR(500),
    referrer_host VARCHAR(255),
    utm_source VARCHAR(100),
    utm_medium VARCHAR(100),
    utm_campaign VARCHAR(100),
    ai_source VARCHAR(40),
    country VARCHAR(2),
    region VARCHAR(80),
    city VARCHAR(120),
    device VARCHAR(20),
    browser VARCHAR(40),
    os VARCHAR(40)
);
CREATE INDEX IF NOT EXISTS site_visits_date_idx ON site_visits (created_date);
CREATE TABLE IF NOT EXISTS bot_visits (
    id BIGSERIAL PRIMARY KEY,
    created_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    bot VARCHAR(40) NOT NULL,
    company VARCHAR(40),
    purpose VARCHAR(20),
    path VARCHAR(500)
);
CREATE INDEX IF NOT EXISTS bot_visits_date_idx ON bot_visits (created_date);
CREATE TABLE IF NOT EXISTS login_events (
    id BIGSERIAL PRIMARY KEY,
    created_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    user_id VARCHAR(36),
    login VARCHAR(255),
    role VARCHAR(30),
    success BOOLEAN NOT NULL,
    reason VARCHAR(40),
    country VARCHAR(2),
    region VARCHAR(80),
    city VARCHAR(120),
    device VARCHAR(20),
    browser VARCHAR(40),
    os VARCHAR(40)
);
CREATE INDEX IF NOT EXISTS login_events_date_idx ON login_events (created_date);

-- Tailor designs: approved tailors add their own made-to-measure designs from the Atelier.
-- Kamistor reviews each one and sets the customer price; orders for it go straight to that tailor.
-- approval_status: pending (waiting for review) / approved (on the site) / rejected (changes needed)
ALTER TABLE custom_products ADD COLUMN IF NOT EXISTS tailor_id VARCHAR(36);
ALTER TABLE custom_products ADD COLUMN IF NOT EXISTS approval_status VARCHAR(20) DEFAULT 'approved';
ALTER TABLE custom_products ADD COLUMN IF NOT EXISTS review_note TEXT;
ALTER TABLE custom_products ADD COLUMN IF NOT EXISTS images JSONB;
CREATE INDEX IF NOT EXISTS custom_products_tailor_idx ON custom_products (tailor_id);

-- Homepage circles come from Categories: a circle with category_id takes its name, photo and link
-- from that category (name here is only an optional homepage label). Circles without category_id
-- are special links such as Made to Measure.
ALTER TABLE home_tiles ADD COLUMN IF NOT EXISTS category_id VARCHAR(36);
ALTER TABLE home_tiles ALTER COLUMN name DROP NOT NULL;
ALTER TABLE home_tiles ALTER COLUMN link DROP NOT NULL;
ALTER TABLE home_tiles ALTER COLUMN image DROP NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS home_tiles_category_idx ON home_tiles (category_id) WHERE category_id IS NOT NULL;
-- Link existing circles to the category they open, and give that category the circle's photo
UPDATE home_tiles t SET category_id = c.id
  FROM categories c
 WHERE t.category_id IS NULL
   AND t.link = CASE WHEN c.parent_category IS NULL THEN '/' || c.slug ELSE '/' || c.parent_category || '/' || c.slug END
   AND NOT EXISTS (SELECT 1 FROM home_tiles x WHERE x.category_id = c.id);
UPDATE categories c SET image = t.image FROM home_tiles t WHERE t.category_id = c.id AND COALESCE(c.image, '') = '' AND t.image IS NOT NULL;
-- A label the same as the category name isn't needed: the circle follows the category's name
UPDATE home_tiles t SET name = NULL FROM categories c WHERE t.category_id = c.id AND LOWER(TRIM(t.name)) = LOWER(TRIM(c.name));

-- Sections are managed in Admin -> Categories (a category with no parent is a section, like Women),
-- so products and categories are no longer limited to women / men / kids. The app checks that a
-- product's section and type exist (routes/products.js, routes/categories.js).
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_category_check;
ALTER TABLE categories DROP CONSTRAINT IF EXISTS categories_parent_category_check;

-- Private key per order: only the browser that placed it (or the signed-in buyer, or admin) can
-- view it or start/cancel its payment. Order numbers are now random (KAM-7Q4MZ2XK).
ALTER TABLE orders ADD COLUMN IF NOT EXISTS access_key VARCHAR(64);

-- App language a person chose (tailor app: en, fa = Dari, ps = Pashto, ur = Urdu); their notifications use it too
ALTER TABLE users ADD COLUMN IF NOT EXISTS language VARCHAR(5);

-- When a product ran out of stock; products sold out for 30 days are removed automatically (utils/productCleanup.js)
ALTER TABLE products ADD COLUMN IF NOT EXISTS sold_out_since TIMESTAMP;

-- Live chat on the website: the shopper chats with the sales assistant (rules, no AI) and can ask for a person;
-- the team answers from Admin -> Live chat. key_hash: the shopper's browser keeps the key, we keep only its hash.
CREATE TABLE IF NOT EXISTS chat_conversations (
    id VARCHAR(36) PRIMARY KEY,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    key_hash VARCHAR(64) NOT NULL,
    user_id VARCHAR(36),
    name VARCHAR(120),
    email VARCHAR(255),
    language VARCHAR(5) DEFAULT 'en',
    status VARCHAR(20) NOT NULL DEFAULT 'bot',
    page VARCHAR(255),
    last_message_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    unread_admin INT NOT NULL DEFAULT 0,
    unread_customer INT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS chat_conversations_last_idx ON chat_conversations (last_message_at DESC);
CREATE TABLE IF NOT EXISTS chat_messages (
    id BIGSERIAL PRIMARY KEY,
    conversation_id VARCHAR(36) NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    sender VARCHAR(10) NOT NULL,
    body TEXT,
    cards JSONB,
    actions JSONB
);
CREATE INDEX IF NOT EXISTS chat_messages_conv_idx ON chat_messages (conversation_id, id);

-- Last time a product's price went down (subscribers' update email lists recent price drops)
ALTER TABLE products ADD COLUMN IF NOT EXISTS price_dropped_at TIMESTAMP;

-- Made-to-measure card payment (Stripe): the browser that placed the order holds its private key
ALTER TABLE custom_orders ADD COLUMN IF NOT EXISTS access_key VARCHAR(64);
ALTER TABLE custom_orders ADD COLUMN IF NOT EXISTS payment_reference VARCHAR(255);

-- Shipping zones and prices by destination (Admin → Settings → Shipping zones).
-- One row; until the admin saves, the starting prices in backend/utils/shipping.js are used.
CREATE TABLE IF NOT EXISTS shipping_rates (
    id VARCHAR(40) PRIMARY KEY,
    zones JSONB NOT NULL,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
