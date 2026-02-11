-- DB schema for Sberbank course project (minimal)

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('superadmin','admin','user')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- Только один superadmin в системе
CREATE UNIQUE INDEX IF NOT EXISTS unique_superadmin ON users ((role)) WHERE role='superadmin';

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);


CREATE TABLE IF NOT EXISTS audit_log (
  id SERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_user_id INT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  details TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_created_at ON audit_log(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_log(actor_user_id);

CREATE TABLE IF NOT EXISTS records (
  id SERIAL PRIMARY KEY,
  full_name TEXT NOT NULL,
  account_no TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL,
  account_type TEXT NOT NULL DEFAULT 'current' CHECK (account_type IN ('current','settlement','savings','deposit')),
  start_month INT NOT NULL DEFAULT 1 CHECK (start_month BETWEEN 1 AND 12),
  term_months INT NOT NULL DEFAULT 12 CHECK (term_months BETWEEN 1 AND 60),
  year INT NOT NULL,
  m1 NUMERIC(14,2) NOT NULL DEFAULT 0,
  m2 NUMERIC(14,2) NOT NULL DEFAULT 0,
  m3 NUMERIC(14,2) NOT NULL DEFAULT 0,
  m4 NUMERIC(14,2) NOT NULL DEFAULT 0,
  m5 NUMERIC(14,2) NOT NULL DEFAULT 0,
  m6 NUMERIC(14,2) NOT NULL DEFAULT 0,
  m7 NUMERIC(14,2) NOT NULL DEFAULT 0,
  m8 NUMERIC(14,2) NOT NULL DEFAULT 0,
  m9 NUMERIC(14,2) NOT NULL DEFAULT 0,
  m10 NUMERIC(14,2) NOT NULL DEFAULT 0,
  m11 NUMERIC(14,2) NOT NULL DEFAULT 0,
  m12 NUMERIC(14,2) NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_records_year ON records(year);
CREATE INDEX IF NOT EXISTS idx_records_full_name ON records(full_name);


-- Seed users (password_hash supports "plain:" for demo; will be upgraded to PBKDF2 on first login)
-- Password policy for new users: exactly 8 chars, only [A-Za-z0-9]
INSERT INTO users (username, password_hash, role)
VALUES
('root',  'plain:root1234',  'superadmin'),
('admin',  'plain:admin123',  'admin'),
('admin2', 'plain:Admin222', 'admin'),
('user',   'plain:User1234',  'user')
ON CONFLICT (username) DO NOTHING;


INSERT INTO records (full_name, account_no, category, account_type, start_month, term_months, year, m1,m2,m3,m4,m5,m6,m7,m8,m9,m10,m11,m12)
VALUES
  ('Иванов Иван Иванович', '1000001', 'Стандарт', 'current', 1, 12, 2026, 500,0,1000,2000,1500,3000,500,200,2000,1000,1000,3000),
  ('Петров Пётр Петрович', '1000002', 'Премиум', 'savings', 1, 12, 2026, 1000,0,0,0,200,1500,2000,0,500,3000,1000,100),
  ('Сидоров Сидор Сидорович', '1000003', 'Премиум', 'deposit', 1, 12, 2026, 2000,2000,500,1500,100,0,2000,500,500,3000,500,2000),
  ('Кузнецова Анна Сергеевна', '1000004', 'Премиум', 'current', 1, 12, 2026, 100,0,0,500,0,500,3000,1000,2000,2000,200,0),
  ('Смирнов Алексей Викторович', '1000005', 'Стандарт', 'savings', 1, 12, 2026, 500,100,1500,0,1000,3000,500,200,100,2000,200,500),
  ('Попова Мария Андреевна', '1000006', 'Пенсионный', 'deposit', 1, 12, 2026, 1500,200,3000,1000,200,2000,100,3000,0,100,1000,1500),
  ('Васильев Дмитрий Олегович', '1000007', 'Накопительный', 'current', 1, 12, 2026, 3000,2000,0,1500,0,0,2000,0,0,200,2000,3000),
  ('Морозова Елена Игоревна', '1000008', 'Премиум', 'savings', 1, 12, 2026, 1000,500,0,3000,200,3000,2000,1500,500,0,3000,100),
  ('Волков Кирилл Павлович', '1000009', 'Накопительный', 'deposit', 1, 12, 2026, 500,1000,0,0,1500,100,0,0,0,3000,500,2000),
  ('Фёдорова Ольга Николаевна', '1000010', 'Премиум', 'current', 1, 12, 2026, 0,200,1500,0,0,1000,0,500,0,200,0,0),
  ('Соловьёв Артём Денисович', '1000011', 'Пенсионный', 'current', 1, 12, 2026, 2000,1500,100,1500,2000,1500,3000,3000,0,0,0,0),
  ('Павлова Наталья Владимировна', '1000012', 'Премиум', 'savings', 1, 12, 2026, 0,3000,100,0,1000,0,0,0,200,0,2000,200),
  ('Егоров Максим Ильич', '1000013', 'Стандарт', 'deposit', 1, 12, 2026, 3000,2000,0,2000,3000,200,3000,3000,0,3000,1500,500),
  ('Николаева Дарья Романовна', '1000014', 'Накопительный', 'current', 1, 12, 2026, 0,1000,1000,500,200,3000,1500,3000,0,0,2000,0),
  ('Орлов Сергей Михайлович', '1000015', 'Пенсионный', 'savings', 1, 12, 2026, 1500,0,1000,3000,2000,0,200,1500,2000,0,100,500),
  ('Андреева Ксения Петровна', '1000016', 'Пенсионный', 'deposit', 1, 12, 2026, 0,1500,0,3000,0,1500,1500,200,2000,0,2000,100),
  ('Макаров Андрей Евгеньевич', '1000017', 'Пенсионный', 'current', 1, 12, 2026, 0,200,2000,1500,1000,0,0,2000,3000,3000,1500,2000),
  ('Зайцева Виктория Артёмовна', '1000018', 'Стандарт', 'savings', 1, 12, 2026, 3000,200,1000,100,0,0,2000,200,1000,500,2000,500),
  ('Романова Юлия Сергеевна', '1000019', 'Пенсионный', 'deposit', 1, 12, 2026, 0,3000,1000,500,0,500,3000,0,1000,200,200,100),
  ('Белов Игорь Анатольевич', '1000020', 'Накопительный', 'current', 1, 12, 2026, 100,1500,200,1500,1500,500,0,0,3000,1500,0,0),
  ('Гусева Татьяна Юрьевна', '1000021', 'Накопительный', 'current', 1, 12, 2026, 1500,2000,1500,3000,200,200,0,200,0,0,1000,500),
  ('Тихонов Никита Максимович', '1000022', 'Накопительный', 'savings', 1, 12, 2026, 1000,100,2000,3000,2000,200,500,2000,0,3000,1000,3000),
  ('Крылова Алина Константиновна', '1000023', 'Стандарт', 'deposit', 1, 12, 2026, 3000,2000,0,1000,0,0,3000,0,3000,0,1500,1000),
  ('Борисов Павел Григорьевич', '1000024', 'Накопительный', 'current', 1, 12, 2026, 100,1500,0,3000,1000,0,3000,0,0,2000,1000,0),
  ('Жукова Светлана Борисовна', '1000025', 'Премиум', 'savings', 1, 12, 2026, 1500,1500,500,0,2000,1000,0,0,1000,1000,2000,0),
  ('Медведев Константин Игоревич', '1000026', 'Накопительный', 'deposit', 1, 12, 2026, 1500,1500,1500,3000,0,1000,2000,2000,500,1000,100,500),
  ('Семенова Полина Алексеевна', '1000027', 'Стандарт', 'current', 1, 12, 2026, 0,0,1500,500,0,200,1500,0,500,0,1000,3000),
  ('Захаров Олег Сергеевич', '1000028', 'Пенсионный', 'savings', 1, 12, 2026, 3000,100,2000,100,2000,200,200,2000,3000,0,2000,0),
  ('Фролова Ирина Павловна', '1000029', 'Пенсионный', 'deposit', 1, 12, 2026, 0,1500,100,1000,3000,1500,0,3000,1000,3000,100,2000),
  ('Комаров Михаил Валерьевич', '1000030', 'Премиум', 'current', 1, 12, 2026, 0,500,0,0,3000,0,100,0,0,0,2000,0)
ON CONFLICT (account_no) DO NOTHING;