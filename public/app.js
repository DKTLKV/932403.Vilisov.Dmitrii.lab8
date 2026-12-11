const API = '/api';

const els = {
  totalIncome: document.getElementById('total-income'),
  totalExpense: document.getElementById('total-expense'),
  balance: document.getElementById('balance'),

  filterType: document.getElementById('filter-type'),
  filterFrom: document.getElementById('filter-from'),
  filterTo: document.getElementById('filter-to'),
  btnApply: document.getElementById('btn-apply-filters'),
  btnReset: document.getElementById('btn-reset-filters'),

  chart: document.getElementById('chart'),
  chartEmpty: document.getElementById('chart-empty'),
  tbody: document.getElementById('transactions-body'),
  listEmpty: document.getElementById('list-empty'),
  count: document.getElementById('transactions-count'),

  modal: document.getElementById('modal'),
  form: document.getElementById('transaction-form'),
  modalTitle: document.getElementById('modal-title'),
  formId: document.getElementById('form-id'),
  formType: document.getElementById('form-type'),
  formAmount: document.getElementById('form-amount'),
  formCategory: document.getElementById('form-category'),
  formDate: document.getElementById('form-date'),
  formDescription: document.getElementById('form-description'),
  formError: document.getElementById('form-error'),
  btnAdd: document.getElementById('btn-add'),
  btnSave: document.getElementById('btn-save'),
  categoriesList: document.getElementById('categories-list'),

  toast: document.getElementById('toast'),
};


function formatMoney(value) {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function showToast(message, duration = 2500) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    els.toast.hidden = true;
  }, duration);
}

function clearFieldErrors() {
  ['error-amount', 'error-category', 'error-date'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = '';
  });
  els.formError.hidden = true;
  els.formError.textContent = '';
}

function getFilters() {
  const params = new URLSearchParams();
  if (els.filterType.value) params.set('type', els.filterType.value);
  if (els.filterFrom.value) params.set('dateFrom', els.filterFrom.value);
  if (els.filterTo.value) params.set('dateTo', els.filterTo.value);
  return params;
}


async function fetchJSON(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });

  if (res.status === 204) return null;

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const msg = data.error || data.details?.join(', ') || `Ошибка ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    err.details = data.details;
    throw err;
  }
  return data;
}


function renderSummary(stats) {
  els.totalIncome.textContent = formatMoney(stats.totalIncome);
  els.totalExpense.textContent = formatMoney(stats.totalExpense);
  els.balance.textContent = formatMoney(stats.balance);

  els.balance.style.color = stats.balance >= 0 ? 'var(--income)' : 'var(--expense)';
}

function renderChart(byCategory) {
  els.chart.innerHTML = '';

  if (!byCategory || byCategory.length === 0) {
    els.chart.classList.add('hidden');
    els.chartEmpty.classList.remove('hidden');
    return;
  }

  els.chart.classList.remove('hidden');
  els.chartEmpty.classList.add('hidden');

  const max = Math.max(...byCategory.map((c) => c.total), 1);

  byCategory.forEach((item) => {
    const pct = Math.round((item.total / max) * 100);
    const row = document.createElement('div');
    row.className = 'chart__bar-row';
    row.innerHTML = `
      <span class="chart__label" title="${escapeHtml(item.category)}">${escapeHtml(item.category)}</span>
      <div class="chart__track">
        <div
          class="chart__fill chart__fill--${item.type}"
          style="width: ${pct}%"
          role="presentation"
        ></div>
      </div>
      <span class="chart__value">${formatMoney(item.total)}</span>
    `;
    els.chart.appendChild(row);
  });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function renderTable(rows) {
  els.tbody.innerHTML = '';

  if (!rows.length) {
    els.listEmpty.classList.remove('hidden');
    els.count.textContent = '0 записей';
    return;
  }

  els.listEmpty.classList.add('hidden');
  els.count.textContent = `${rows.length} ${pluralize(rows.length, 'запись', 'записи', 'записей')}`;

  rows.forEach((t) => {
    const tr = document.createElement('tr');
    tr.dataset.id = t.id;
    tr.innerHTML = `
      <td>${formatDate(t.date)}</td>
      <td>
        <span class="badge badge--${t.type}">
          ${t.type === 'income' ? 'Доход' : 'Расход'}
        </span>
      </td>
      <td>${escapeHtml(t.category)}</td>
      <td class="amount--${t.type}">
        ${t.type === 'income' ? '+' : '−'}${formatMoney(t.amount)}
      </td>
      <td>${escapeHtml(t.description || '—')}</td>
      <td>
        <div class="actions">
          <button type="button" class="btn btn--edit" data-action="edit" data-id="${t.id}" aria-label="Редактировать">
            Изменить
          </button>
          <button type="button" class="btn btn--danger" data-action="delete" data-id="${t.id}" aria-label="Удалить">
            Удалить
          </button>
        </div>
      </td>
    `;
    els.tbody.appendChild(tr);
  });
}

function pluralize(n, one, few, many) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
  return many;
}


async function loadAll() {
  const params = getFilters();
  const qs = params.toString() ? `?${params}` : '';

  try {
    const [transactions, stats] = await Promise.all([
      fetchJSON(`${API}/transactions${qs}`),
      fetchJSON(`${API}/stats${qs}`),
    ]);

    renderSummary(stats);
    renderChart(stats.byCategory);
    renderTable(transactions);
  } catch (err) {
    showToast(err.message || 'Не удалось загрузить данные');
    console.error(err);
  }
}

async function loadCategories() {
  try {
    const list = await fetchJSON(`${API}/categories`);
    els.categoriesList.innerHTML = list
      .map((c) => `<option value="${escapeHtml(c)}">`)
      .join('');
  } catch {
    // не критично
  }
}


function openModal(mode = 'create', data = null) {
  clearFieldErrors();
  els.form.reset();
  els.formId.value = '';

  if (mode === 'edit' && data) {
    els.modalTitle.textContent = 'Редактировать транзакцию';
    els.formId.value = data.id;
    els.formType.value = data.type;
    els.formAmount.value = data.amount;
    els.formCategory.value = data.category;
    els.formDate.value = data.date;
    els.formDescription.value = data.description || '';
  } else {
    els.modalTitle.textContent = 'Новая транзакция';
    els.formDate.value = todayISO();
    els.formType.value = 'expense';
  }

  els.modal.hidden = false;
  document.body.style.overflow = 'hidden';
  els.formAmount.focus();
}

function closeModal() {
  els.modal.hidden = true;
  document.body.style.overflow = '';
}


function validateClient() {
  clearFieldErrors();
  let ok = true;

  const amount = Number(els.formAmount.value);
  if (!els.formAmount.value || Number.isNaN(amount) || amount <= 0) {
    document.getElementById('error-amount').textContent = 'Сумма должна быть больше 0';
    ok = false;
  }

  if (!els.formCategory.value.trim()) {
    document.getElementById('error-category').textContent = 'Укажите категорию';
    ok = false;
  }

  if (!els.formDate.value) {
    document.getElementById('error-date').textContent = 'Укажите дату';
    ok = false;
  }

  return ok;
}

async function handleSubmit(e) {
  e.preventDefault();
  if (!validateClient()) return;

  const payload = {
    type: els.formType.value,
    amount: Number(els.formAmount.value),
    category: els.formCategory.value.trim(),
    date: els.formDate.value,
    description: els.formDescription.value.trim(),
  };

  const id = els.formId.value;
  const isEdit = Boolean(id);

  els.btnSave.disabled = true;

  try {
    if (isEdit) {
      await fetchJSON(`${API}/transactions/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      showToast('Транзакция обновлена');
    } else {
      await fetchJSON(`${API}/transactions`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast('Транзакция добавлена');
    }
    closeModal();
    await loadAll();
    await loadCategories();
  } catch (err) {
    els.formError.textContent = err.message;
    els.formError.hidden = false;
  } finally {
    els.btnSave.disabled = false;
  }
}


async function handleDelete(id) {
  if (!confirm('Удалить эту транзакцию?')) return;

  try {
    await fetchJSON(`${API}/transactions/${id}`, { method: 'DELETE' });
    showToast('Транзакция удалена');
    await loadAll();
  } catch (err) {
    showToast(err.message || 'Ошибка удаления');
  }
}


els.btnAdd.addEventListener('click', () => openModal('create'));

els.form.addEventListener('submit', handleSubmit);

els.modal.querySelectorAll('[data-close]').forEach((el) => {
  el.addEventListener('click', closeModal);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !els.modal.hidden) closeModal();
});

els.tbody.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;

  const id = btn.dataset.id;
  const action = btn.dataset.action;

  if (action === 'delete') {
    handleDelete(id);
  } else if (action === 'edit') {
    try {
      const data = await fetchJSON(`${API}/transactions/${id}`);
      openModal('edit', data);
    } catch (err) {
      showToast(err.message);
    }
  }
});

els.btnApply.addEventListener('click', loadAll);
els.btnReset.addEventListener('click', () => {
  els.filterType.value = '';
  els.filterFrom.value = '';
  els.filterTo.value = '';
  loadAll();
});

els.filterType.addEventListener('change', loadAll);

document.addEventListener('DOMContentLoaded', () => {
  loadAll();
  loadCategories();
});
