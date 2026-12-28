/**
 * =========================================================
 * EXPENSES PAGE CONTROLLER (expenses.js)
 * =========================================================
 */
(function () {
  'use strict';

  const ITEMS_PER_PAGE = 10;
  const CUSTOM_CAT_VALUE = '__CUSTOM__';

  let expenses = [];
  let categories = [];
  let activePeriod = 'month'; // 'today' | 'week' | 'month' | 'year' | 'custom'
  let currentPage = 1;
  let toastTimer = null;

  const els = {
    kpiTotal: document.getElementById('kpiExpTotal'),
    kpiCount: document.getElementById('kpiExpCount'),

    filterCard: document.getElementById('expFilterCard'),
    btnToggleFilter: document.getElementById('btnToggleExpFilter'),
    filterSummary: document.getElementById('expFilterSummary'),

    btnAdd: document.getElementById('btnAddExpense'),
    periodBar: document.getElementById('expPeriodBar'),
    customRangeBox: document.getElementById('expCustomRange'),
    rangeStart: document.getElementById('expRangeStart'),
    rangeEnd: document.getElementById('expRangeEnd'),

    searchInput: document.getElementById('expSearchInput'),
    catFilter: document.getElementById('expCatFilter'),
    btnExportCsv: document.getElementById('btnExportExpCsv'),

    tableBody: document.getElementById('expensesTableBody'),
    countText: document.getElementById('expCountText'),
    pageInfoText: document.getElementById('expPageInfoText'),
    btnPrevPage: document.getElementById('btnPrevExpPage'),
    btnNextPage: document.getElementById('btnNextExpPage'),

    modal: document.getElementById('expenseModal'),
    modalTitle: document.getElementById('expModalTitle'),
    form: document.getElementById('expenseForm'),
    editId: document.getElementById('editExpId'),
    fDate: document.getElementById('fExpDate'),
    fDateText: document.getElementById('fExpDateText'),
    fAmount: document.getElementById('fExpAmount'),
    fCategory: document.getElementById('fExpCategory'),
    fCustomCategory: document.getElementById('fExpCustomCategory'),
    fNote: document.getElementById('fExpNote'),

    toast: document.getElementById('toast')
  };

  /* =======================================================
     HELPERS
     ======================================================= */
  function getLocalIso(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return '';
    const d = new Date(isoDate + 'T00:00:00');
    if (isNaN(d.getTime())) return isoDate;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatMMK(val) {
    const num = Number(val) || 0;
    return 'MMK ' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function escapeHtml(str = '') {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2300);
  }

  function getPeriodBounds(period) {
    const now = new Date();
    const todayIso = getLocalIso(now);

    if (period === 'today') {
      return { start: todayIso, end: todayIso };
    }

    if (period === 'week') {
      // Monday to Sunday of current week
      const d = new Date(now);
      const day = d.getDay(); // 0=Sun
      const diffToMon = (day === 0 ? -6 : 1 - day);
      d.setDate(d.getDate() + diffToMon);
      return { start: getLocalIso(d), end: todayIso };
    }

    if (period === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return { start: getLocalIso(start), end: getLocalIso(end) };
    }

    if (period === 'year') {
      const start = new Date(now.getFullYear(), 0, 1);
      const end = new Date(now.getFullYear(), 11, 31);
      return { start: getLocalIso(start), end: getLocalIso(end) };
    }

    // custom
    return {
      start: els.rangeStart.value || '',
      end: els.rangeEnd.value || ''
    };
  }

  /* =======================================================
     CATEGORIES UI
     ======================================================= */
  function syncCategorySelects() {
    const allCats = [...new Set([
      ...categories,
      ...expenses.map(e => e.category).filter(Boolean)
    ])];

    const prevFilter = els.catFilter.value;
    els.catFilter.innerHTML = '<option value="ALL">အကြောင်းအရာ အားလုံး</option>' +
      allCats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    if (allCats.includes(prevFilter)) els.catFilter.value = prevFilter;

    const prevFormCat = els.fCategory.value;
    els.fCategory.innerHTML = '<option value="">အကြောင်းအရာ ရွေးပါ</option>' +
      allCats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('') +
      `<option value="${CUSTOM_CAT_VALUE}">+ အကြောင်းအရာ အသစ်ထည့်ရန်...</option>`;
    if (allCats.includes(prevFormCat)) els.fCategory.value = prevFormCat;
  }

  /* =======================================================
     FILTER & RENDER
     ======================================================= */
  function getFilteredExpenses() {
    const bounds = getPeriodBounds(activePeriod);
    const cat = els.catFilter.value;
    const q = els.searchInput.value.trim().toLowerCase();

    return expenses
      .filter(e => {
        if (bounds.start && e.date < bounds.start) return false;
        if (bounds.end && e.date > bounds.end) return false;
        if (cat !== 'ALL' && e.category !== cat) return false;
        if (q) {
          const hay = `${e.category} ${e.note} ${e.date} ${e.amount}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
  }

  function render() {
    const filtered = getFilteredExpenses();
    const totalAmt = filtered.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    els.kpiTotal.textContent = formatMMK(totalAmt);
    els.kpiCount.textContent = String(filtered.length);

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));
    if (currentPage > totalPages) currentPage = totalPages;

    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    const pageItems = filtered.slice(start, start + ITEMS_PER_PAGE);

    els.countText.textContent = `${total} မှတ်တမ်း`;
    if (els.filterSummary) {
      const pMap = { today: 'ယနေ့', week: 'ဤအပတ်', month: 'ဤလ', year: 'ဤနှစ်', custom: 'စိတ်ကြိုက်' };
      const parts = [pMap[activePeriod] || 'ဤလ'];
      if (activePeriod === 'custom' && els.rangeStart?.value && els.rangeEnd?.value) {
        parts[0] = `${els.rangeStart.value} – ${els.rangeEnd.value}`;
      }
      const cat = els.catFilter?.value || 'ALL';
      if (cat !== 'ALL') parts.push(cat);
      const qRaw = els.searchInput?.value.trim() || '';
      if (qRaw) parts.push(`"${qRaw}"`);
      parts.push(`${total} ကြိမ်`);
      els.filterSummary.textContent = parts.join(' · ');
    }
    els.pageInfoText.textContent = `စာမျက်နှာ ${currentPage} / ${totalPages}`;
    els.btnPrevPage.disabled = currentPage <= 1;
    els.btnNextPage.disabled = currentPage >= totalPages;

    if (!pageItems.length) {
      els.tableBody.innerHTML = `
        <tr>
          <td colspan="5">
            <div class="exp-empty-state">
              <div class="exp-empty-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"></path>
                  <path d="M3 5v14a2 2 0 0 0 2 2h16v-5"></path>
                  <path d="M18 12a2 2 0 0 0 0 4h4v-4Z"></path>
                </svg>
              </div>
              <div>ဤကာလအတွက် အသုံးစရိတ် မှတ်တမ်းမရှိပါ။</div>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    els.tableBody.innerHTML = pageItems.map(e => `
      <tr data-exp-id="${escapeHtml(e.id)}">
        <td data-part="head" class="exp-date-cell">${escapeHtml(formatDisplayDate(e.date))}</td>
        <td data-part="badge"><span class="cat-badge">${escapeHtml(e.category)}</span></td>
        <td data-field="မှတ်ချက်" class="exp-note-cell">${escapeHtml(e.note || '-')}</td>
        <td data-field="ပမာဏ" class="text-right price-sell">${formatMMK(e.amount)}</td>
        <td data-part="actions" class="text-right">
          <div class="action-group">
            <button class="icon-btn" type="button" title="ပြင်ဆင်ရန်" data-exp-action="edit" aria-label="ပြင်ဆင်ရန်" data-caption="ပြင်">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 20h9"></path>
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
              </svg>
            </button>
            <button class="icon-btn danger" type="button" title="ဖျက်ရန်" data-exp-action="delete" aria-label="ဖျက်ရန်" data-caption="ဖျက်">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                <path d="M10 11v6"></path>
                <path d="M14 11v6"></path>
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
              </svg>
            </button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  /* =======================================================
     MODAL & CRUD
     ======================================================= */
  function updateFormDateText() {
    els.fDateText.textContent = formatDisplayDate(els.fDate.value);
  }

  function openAddModal() {
    els.modalTitle.textContent = 'အသုံးစရိတ် မှတ်တမ်းတင်ရန်';
    els.form.reset();
    els.editId.value = '';
    els.fDate.value = getLocalIso();
    updateFormDateText();
    els.fCategory.value = '';
    els.fCustomCategory.value = '';
    els.fCustomCategory.classList.add('hidden');
    els.fCustomCategory.required = false;
    els.modal.classList.add('open');
  }

  function openEditModal(id) {
    const item = expenses.find(e => e.id === id);
    if (!item) return;

    els.modalTitle.textContent = 'အသုံးစရိတ် ပြင်ဆင်ရန်';
    els.editId.value = item.id;
    els.fDate.value = item.date || getLocalIso();
    updateFormDateText();
    els.fAmount.value = item.amount || 0;
    els.fCategory.value = item.category || '';
    els.fCustomCategory.value = '';
    els.fCustomCategory.classList.add('hidden');
    els.fCustomCategory.required = false;
    els.fNote.value = item.note || '';
    els.modal.classList.add('open');
  }

  async function deleteExpense(id) {
    const item = expenses.find(e => e.id === id);
    if (!item) return;
    if (!confirm(`"${item.category} (${formatMMK(item.amount)})" မှတ်တမ်းကို ဖျက်မှာ သေချာပါသလား?`)) return;
    expenses = await ExpenseStore.remove(id);
    render();
    showToast('အသုံးစရိတ် မှတ်တမ်း ဖျက်လိုက်ပါပြီ');
  }

  /* =======================================================
     CSV EXPORT
     ======================================================= */
  function exportCsv() {
    const filtered = getFilteredExpenses();
    if (!filtered.length) {
      showToast('ထုတ်ယူစရာ မှတ်တမ်း မရှိပါ');
      return;
    }

    const headers = ['ID', 'Date', 'Category', 'Note', 'Amount'];
    const rows = filtered.map(e => [
      e.id,
      e.date,
      e.category,
      e.note || '',
      e.amount
    ]);

    const csvContent = '\uFEFF' + [headers, ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `expenses_${getLocalIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV ထုတ်ယူပြီးပါပြီ');
  }

  /* =======================================================
     EVENTS
     ======================================================= */
  function bindEvents() {
    els.btnAdd.addEventListener('click', openAddModal);

    els.btnToggleFilter?.addEventListener('click', () => {
      const isOpen = els.filterCard.classList.toggle('is-open');
      els.btnToggleFilter.setAttribute('aria-expanded', String(isOpen));
    });

    // Period Tabs
    els.periodBar.addEventListener('click', (e) => {
      const btn = e.target.closest('.exp-period-btn');
      if (!btn) return;
      activePeriod = btn.dataset.period;
      els.periodBar.querySelectorAll('.exp-period-btn').forEach(b => {
        b.classList.toggle('active', b === btn);
      });
      els.customRangeBox.classList.toggle('hidden', activePeriod !== 'custom');
      currentPage = 1;
      render();
    });

    els.rangeStart.addEventListener('change', () => { currentPage = 1; render(); });
    els.rangeEnd.addEventListener('change', () => { currentPage = 1; render(); });
    els.searchInput.addEventListener('input', () => { currentPage = 1; render(); });
    els.catFilter.addEventListener('change', () => { currentPage = 1; render(); });
    els.btnExportCsv.addEventListener('click', exportCsv);

    // Pagination
    els.btnPrevPage.addEventListener('click', () => { if (currentPage > 1) { currentPage--; render(); } });
    els.btnNextPage.addEventListener('click', () => { currentPage++; render(); });

    // Date Picker inside Modal
    els.fDate.addEventListener('change', updateFormDateText);
    els.fDate.addEventListener('click', () => {
      if (typeof els.fDate.showPicker === 'function') {
        try { els.fDate.showPicker(); } catch {}
      }
    });

    // Category dropdown custom toggle
    els.fCategory.addEventListener('change', () => {
      const isCustom = els.fCategory.value === CUSTOM_CAT_VALUE;
      els.fCustomCategory.classList.toggle('hidden', !isCustom);
      els.fCustomCategory.required = isCustom;
      if (isCustom) els.fCustomCategory.focus();
    });

    // Form Submit
    els.form.addEventListener('submit', PosStore.action(async (e) => {
      e.preventDefault();
      const id = els.editId.value;
      const amount = Math.max(0, Number(els.fAmount.value) || 0);
      if (amount <= 0) {
        showToast('ပမာဏ မှန်ကန်စွာ ထည့်ပါ');
        return;
      }

      let category = els.fCategory.value;
      if (category === CUSTOM_CAT_VALUE) {
        category = els.fCustomCategory.value.trim();
      }
      if (!category) {
        showToast('အကြောင်းအရာ ရွေးချယ်ပါ');
        return;
      }

      const payload = {
        date: els.fDate.value || getLocalIso(),
        amount,
        category,
        note: els.fNote.value.trim(),
        ...(!id && {
          channel: window.AppSession ? window.AppSession.getChannel() : 'shop',
          recordedBy: window.AppSession ? window.AppSession.getRole() : 'admin'
        })
      };

      if (id) {
        await ExpenseStore.update(id, payload);
        showToast('အသုံးစရိတ် ပြင်ဆင်ပြီးပါပြီ');
      } else {
        await ExpenseStore.add(payload);
        currentPage = 1;
        showToast('အသုံးစရိတ် မှတ်တမ်းတင်ပြီးပါပြီ');
      }

      expenses = await ExpenseStore.getAll();
      categories = await ExpenseStore.getCategories();
      syncCategorySelects();
      render();
      els.modal.classList.remove('open');
    }, showToast));

    // Table Edit / Delete
    els.tableBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-exp-action]');
      if (!btn) return;
      const tr = btn.closest('tr[data-exp-id]');
      if (!tr) return;
      const id = tr.dataset.expId;
      const action = btn.dataset.expAction;

      if (action === 'edit') openEditModal(id);
      else if (action === 'delete') deleteExpense(id);
    });

    // Close Modal
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => document.getElementById(btn.dataset.close)?.classList.remove('open'));
    });
    els.modal.addEventListener('click', (e) => {
      if (e.target === els.modal) els.modal.classList.remove('open');
    });
  }

  /* =======================================================
     INIT
     ======================================================= */
  async function init() {
    const today = getLocalIso();
    const firstOfMonth = getLocalIso(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    els.rangeStart.value = firstOfMonth;
    els.rangeEnd.value = today;

    bindEvents();
    categories = await ExpenseStore.getCategories();
    expenses = await ExpenseStore.getAll();
    syncCategorySelects();
    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
