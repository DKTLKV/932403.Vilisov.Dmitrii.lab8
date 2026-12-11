DROP TABLE IF EXISTS transactions;

CREATE TABLE transactions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  type        TEXT    NOT NULL CHECK(type IN ('income', 'expense')),
  amount      REAL    NOT NULL CHECK(amount > 0),
  category    TEXT    NOT NULL,
  date        TEXT    NOT NULL,          
  description TEXT    DEFAULT ''
);

-- Индексы для фильтрации и выборки по периоду
CREATE INDEX idx_transactions_date ON transactions(date);
CREATE INDEX idx_transactions_type ON transactions(type);
CREATE INDEX idx_transactions_category ON transactions(category);

INSERT INTO transactions (type, amount, category, date, description) VALUES
  ('income',  85000, 'Зарплата',   '2026-11-05', 'Основная зарплата за октябрь'),
  ('income',  12000, 'Фриланс',    '2026-11-12', 'Верстка лендинга'),
  ('expense', 18500, 'Жильё',      '2026-11-01', 'Аренда квартиры'),
  ('expense',  4200, 'Продукты',   '2026-11-03', 'Еженедельные покупки'),
  ('expense',  1500, 'Транспорт',  '2026-11-04', 'Проездной'),
  ('expense',  3200, 'Кафе',       '2026-11-08', 'Ужин с друзьями'),
  ('expense',  8900, 'Одежда',     '2026-11-15', 'Куртка на зиму'),
  ('income',   5000, 'Подарки',    '2026-11-20', 'День рождения'),
  ('expense',  2100, 'Продукты',   '2026-11-18', 'Супермаркет'),
  ('expense',  4500, 'Развлечения','2026-11-22', 'Кино + боулинг'),
  ('expense',  1800, 'Связь',      '2026-11-25', 'Мобильный интернет'),
  ('income',  15000, 'Фриланс',    '2026-12-01', 'Доработка сайта'),
  ('expense', 18500, 'Жильё',      '2026-12-01', 'Аренда за декабрь'),
  ('expense',  3800, 'Продукты',   '2026-12-03', 'Продукты на неделю');
