const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3002;
const DB_PATH = path.join(__dirname, 'db', 'budget.db');
const INIT_SQL = path.join(__dirname, 'db', 'init.sql');

// ---------- Middleware ----------
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Подключение к БД ----------
const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Ошибка открытия БД:', err.message);
    process.exit(1);
  }
  console.log('Подключение к SQLite успешно');
});

// Включаем foreign keys и инициализируем схему при старте
db.serialize(() => {
  const sql = fs.readFileSync(INIT_SQL, 'utf8');
  db.exec(sql, (err) => {
    if (err) {
      console.error('Ошибка инициализации БД:', err.message);
    } else {
      console.log('БД инициализирована (таблица + тестовые данные)');
    }
  });
});

// ---------- Вспомогательные функции ----------

/* Валидация тела транзакции */
function validateTransaction(body, isUpdate = false) {
  const errors = [];

  if (!isUpdate || body.type !== undefined) {
    if (!body.type || !['income', 'expense'].includes(body.type)) {
      errors.push('type должен быть "income" или "expense"');
    }
  }

  if (!isUpdate || body.amount !== undefined) {
    const amount = Number(body.amount);
    if (Number.isNaN(amount) || amount <= 0) {
      errors.push('amount должен быть числом больше 0');
    }
  }

  if (!isUpdate || body.category !== undefined) {
    if (!body.category || String(body.category).trim() === '') {
      errors.push('category обязателен');
    }
  }

  if (!isUpdate || body.date !== undefined) {
    if (!body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
      errors.push('date должен быть в формате YYYY-MM-DD');
    }
  }

  return errors;
}

// ---------- API ----------

/**
 * GET /api/transactions
 * Параметры query: type, dateFrom, dateTo, category, limit, offset
 */
app.get('/api/transactions', (req, res) => {
  const { type, dateFrom, dateTo, category, limit = 100, offset = 0 } = req.query;

  let sql = 'SELECT * FROM transactions WHERE 1=1';
  const params = [];

  if (type && ['income', 'expense'].includes(type)) {
    sql += ' AND type = ?';
    params.push(type);
  }
  if (dateFrom) {
    sql += ' AND date >= ?';
    params.push(dateFrom);
  }
  if (dateTo) {
    sql += ' AND date <= ?';
    params.push(dateTo);
  }
  if (category) {
    sql += ' AND category = ?';
    params.push(category);
  }

  sql += ' ORDER BY date DESC, id DESC LIMIT ? OFFSET ?';
  params.push(Number(limit), Number(offset));

  db.all(sql, params, (err, rows) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Ошибка сервера при получении транзакций' });
    }
    res.json(rows);
  });
});

/** GET /api/transactions/:id */
app.get('/api/transactions/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'Некорректный id' });

  db.get('SELECT * FROM transactions WHERE id = ?', [id], (err, row) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Ошибка сервера' });
    }
    if (!row) return res.status(404).json({ error: 'Транзакция не найдена' });
    res.json(row);
  });
});

/** POST /api/transactions */
app.post('/api/transactions', (req, res) => {
  const errors = validateTransaction(req.body);
  if (errors.length) {
    return res.status(400).json({ error: 'Ошибка валидации', details: errors });
  }

  const { type, amount, category, date, description = '' } = req.body;

  const sql = `
    INSERT INTO transactions (type, amount, category, date, description)
    VALUES (?, ?, ?, ?, ?)
  `;

  db.run(sql, [type, Number(amount), category.trim(), date, description.trim()], function (err) {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Не удалось создать транзакцию' });
    }
    res.status(201).json({
      id: this.lastID,
      type,
      amount: Number(amount),
      category: category.trim(),
      date,
      description: description.trim()
    });
  });
});

/** PUT /api/transactions/:id */
app.put('/api/transactions/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'Некорректный id' });

  const errors = validateTransaction(req.body, true);
  if (errors.length) {
    return res.status(400).json({ error: 'Ошибка валидации', details: errors });
  }

  // Сначала проверяем существование
  db.get('SELECT * FROM transactions WHERE id = ?', [id], (err, existing) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Ошибка сервера' });
    }
    if (!existing) return res.status(404).json({ error: 'Транзакция не найдена' });

    const type = req.body.type ?? existing.type;
    const amount = req.body.amount !== undefined ? Number(req.body.amount) : existing.amount;
    const category = req.body.category !== undefined ? String(req.body.category).trim() : existing.category;
    const date = req.body.date ?? existing.date;
    const description = req.body.description !== undefined
      ? String(req.body.description).trim()
      : existing.description;

    const sql = `
      UPDATE transactions
      SET type = ?, amount = ?, category = ?, date = ?, description = ?
      WHERE id = ?
    `;

    db.run(sql, [type, amount, category, date, description, id], function (err) {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: 'Не удалось обновить транзакцию' });
      }
      res.json({ id, type, amount, category, date, description });
    });
  });
});

/** DELETE /api/transactions/:id */
app.delete('/api/transactions/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'Некорректный id' });

  db.run('DELETE FROM transactions WHERE id = ?', [id], function (err) {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Не удалось удалить транзакцию' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Транзакция не найдена' });
    }
    res.status(204).send();
  });
});

/**
 * GET /api/stats
 * Возвращает баланс, суммы по типам и агрегацию по категориям
 * Query: dateFrom, dateTo, type
 */
app.get('/api/stats', (req, res) => {
  const { dateFrom, dateTo, type } = req.query;

  let where = 'WHERE 1=1';
  const params = [];

  if (dateFrom) {
    where += ' AND date >= ?';
    params.push(dateFrom);
  }
  if (dateTo) {
    where += ' AND date <= ?';
    params.push(dateTo);
  }
  if (type && ['income', 'expense'].includes(type)) {
    where += ' AND type = ?';
    params.push(type);
  }

  const totalsSql = `
    SELECT
      COALESCE(SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END), 0) AS totalIncome,
      COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS totalExpense,
      COUNT(*) AS count
    FROM transactions
    ${where}
  `;

  const byCategorySql = `
    SELECT
      category,
      type,
      SUM(amount) AS total,
      COUNT(*) AS count
    FROM transactions
    ${where}
    GROUP BY category, type
    ORDER BY total DESC
  `;

  db.get(totalsSql, params, (err, totals) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Ошибка при расчёте статистики' });
    }

    db.all(byCategorySql, params, (err, byCategory) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: 'Ошибка при агрегации по категориям' });
      }

      const balance = totals.totalIncome - totals.totalExpense;

      res.json({
        totalIncome: totals.totalIncome,
        totalExpense: totals.totalExpense,
        balance,
        count: totals.count,
        byCategory
      });
    });
  });
});

/** GET /api/categories — список уникальных категорий */
app.get('/api/categories', (req, res) => {
  db.all(
    'SELECT DISTINCT category FROM transactions ORDER BY category',
    [],
    (err, rows) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: 'Ошибка сервера' });
      }
      res.json(rows.map((r) => r.category));
    }
  );
});

// ---------- Fallback для SPA ----------
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ---------- Обработка ошибок ----------
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});

// ---------- Запуск ----------
app.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT}`);
});

// Корректное закрытие БД при остановке
process.on('SIGINT', () => {
  db.close((err) => {
    if (err) console.error(err.message);
    console.log('Соединение с БД закрыто');
    process.exit(0);
  });
});
