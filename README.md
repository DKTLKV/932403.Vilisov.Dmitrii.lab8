# Трекер личного бюджета (Вариант 6)

Полноценное веб-приложение для учёта доходов и расходов.

**Стек:** HTML5, CSS3 (Flex/Grid), JavaScript (ES6+), Node.js, Express, SQLite3.

---

## Возможности

- **CRUD** транзакций (создание, просмотр, редактирование, удаление)
- Фильтрация по типу (доход / расход) и периоду дат
- Сводная статистика: доходы, расходы, баланс
- Диаграмма по категориям (CSS bar-chart)
- Модальное окно добавления / редактирования
- Валидация суммы (`amount > 0`) на клиенте и сервере
- Адаптивная вёрстка (mobile-first)
- Семантическая разметка + `aria`-атрибуты

---

## Структура проекта

```
budget-app/
├── db/
│   └── init.sql          
├── public/
│   ├── index.html
│   ├── style.css
│   └── app.js
├── server.js             
├── package.json
└── README.md
```

---

## Установка и запуск

### 1. Требования
- Node.js ≥ 18
- npm

### 2. Установка зависимостей

```bash
cd budget-app
npm install
```

### 3. Запуск

```bash
npm start
```

Сервер поднимется на **http://localhost:3002**

При каждом запуске БД пересоздаётся из `db/init.sql` (с тестовыми данными).

---

## Схема БД

```sql
CREATE TABLE transactions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  type        TEXT    NOT NULL CHECK(type IN ('income', 'expense')),
  amount      REAL    NOT NULL CHECK(amount > 0),
  category    TEXT    NOT NULL,
  date        TEXT    NOT NULL,   -- YYYY-MM-DD
  description TEXT    DEFAULT ''
);
```

---

## API

| Метод    | URL                          | Описание                          |
|----------|------------------------------|-----------------------------------|
| GET      | `/api/transactions`          | Список (фильтры: `type`, `dateFrom`, `dateTo`, `category`) |
| GET      | `/api/transactions/:id`      | Одна транзакция                   |
| POST     | `/api/transactions`          | Создать                           |
| PUT      | `/api/transactions/:id`      | Обновить                          |
| DELETE   | `/api/transactions/:id`      | Удалить                           |
| GET      | `/api/stats`                 | Баланс + суммы по категориям      |
| GET      | `/api/categories`            | Список уникальных категорий       |

### Примеры запросов (cURL)

**Список всех транзакций:**
```bash
curl http://localhost:3002/api/transactions
```

**Фильтр: только расходы за ноябрь 2025:**
```bash
curl "http://localhost:3002/api/transactions?type=expense&dateFrom=2025-11-01&dateTo=2025-11-30"
```

**Создать доход:**
```bash
curl -X POST http://localhost:3002/api/transactions \
  -H "Content-Type: application/json" \
  -d '{"type":"income","amount":50000,"category":"Зарплата","date":"2025-12-05","description":"Аванс"}'
```

**Обновить:**
```bash
curl -X PUT http://localhost:3002/api/transactions/1 \
  -H "Content-Type: application/json" \
  -d '{"amount":90000}'
```

**Удалить:**
```bash
curl -X DELETE http://localhost:3002/api/transactions/1
```

**Статистика:**
```bash
curl "http://localhost:3002/api/stats?dateFrom=2025-11-01&dateTo=2025-12-31"
```

---

## Критерии качества (ревью)

| Критерий              | Реализация                                      |
|-----------------------|-------------------------------------------------|
| Читаемость            | Понятные имена, разделение UI / API / render    |
| Семантика             | `header`, `main`, `section`, `table`, `label`   |
| Доступность           | `aria-*`, `role`, `label`, фокус в модалке      |
| Валидация             | Клиент + сервер, `amount > 0`                   |
| Обработка ошибок      | 400 / 404 / 500 с понятными сообщениями         |
| Адаптив               | Mobile-first, Grid/Flex                         |
| Защита от XSS         | `textContent` / экранирование при вставке HTML  |


