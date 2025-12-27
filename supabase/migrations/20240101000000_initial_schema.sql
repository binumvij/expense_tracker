-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Categories Table (Predefined types)
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  is_income BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS: Public read, Admin write (seeded via migration)
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read categories" ON categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "Service role manages categories" ON categories FOR ALL TO service_role USING (true);

-- Seed Categories
INSERT INTO categories (name) VALUES 
('Food'), ('Transport'), ('Utilities'), ('Entertainment'), ('Health'), ('Shopping'), ('Travel'), ('Education'), ('Rent'), ('Income'), ('Other')
ON CONFLICT DO NOTHING;

-- 2. Expense Messages Table (Raw Input Source of Truth)
CREATE TABLE expense_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  raw_text TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE expense_messages ENABLE ROW LEVEL SECURITY;

-- RLS: Users can only see/insert their own messages
CREATE POLICY "Users can insert own messages" ON expense_messages 
  FOR INSERT TO authenticated 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own messages" ON expense_messages 
  FOR SELECT TO authenticated 
  USING (auth.uid() = user_id);

-- 3. Expenses Table (Normalized Data)
CREATE TABLE expenses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  amount DECIMAL(10,2) NOT NULL,
  currency TEXT DEFAULT 'USD',
  category_id UUID REFERENCES categories(id),
  payment_method TEXT,
  expense_date DATE DEFAULT CURRENT_DATE,
  notes TEXT,
  confidence DECIMAL(3,2), -- 0.00 to 1.00
  source_message_id UUID REFERENCES expense_messages(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;

-- RLS: Users can manage their own expenses
CREATE POLICY "Users can manage own expenses" ON expenses
  FOR ALL TO authenticated
  USING (auth.uid() = user_id);

-- 4. Reporting View (Monthly Spend)
-- Note: Views in Supabase/Postgres don't automatically enforce RLS unless defined with security_invoker.
-- However, standard views run with the permissions of the view owner. 
-- We will Use a standard view with RLS enforcement via WHERE clause for extra safety, 
-- or rely on `security_invoker = true` if PG version allows (Supabase PG15+ does).
-- We'll assume modern Postgres and set security_invoker.

CREATE OR REPLACE VIEW monthly_spend_report WITH (security_invoker = true) AS
SELECT 
  user_id,
  to_char(expense_date, 'YYYY-MM') as month,
  SUM(amount) as total_spend,
  COUNT(*) as transaction_count
FROM expenses
GROUP BY user_id, month;

-- 5. Reporting View (Category Breakdown)
CREATE OR REPLACE VIEW category_breakdown_report WITH (security_invoker = true) AS
SELECT 
  e.user_id,
  c.name as category_name,
  SUM(e.amount) as total,
  COUNT(*) as transaction_count
FROM expenses e
LEFT JOIN categories c ON e.category_id = c.id
GROUP BY e.user_id, c.name;
