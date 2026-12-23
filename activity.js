/**
 * =========================================================
 * ACTIVITY LOG CONTROLLER (activity.js)
 * Tracks creates, edits, deletes, refunds, returns, PIN events & unusual actions
 * =========================================================
 */
(function () {
  'use strict';

  const ITEMS_PER_PAGE = 20;
  let logs = [];
  let quickFilter = 'all';
  let currentPage = 1;
  let toastTimer = null;

  const MODULE_META = {
    order: { label: 'အရောင်း', cls: 'cat-badge badge-sm' },
    product: { label: 'ကုန်ပစ္စည်း', cls: 'type-badge' },
    purchase: { label: 'ဝယ်ယူမှု', cls: 'cat-badge badge-sm' },
    supplier: { label: 'Supplier', cls: 'type-badge' },
    stock: { label: 'Stock ညှိ', cls: 'expiry-tag soon' },
    delivery: { label: 'Delivery', cls: 'type-badge' },
    customer: { label: 'ဖောက်သည်', cls: 'cat-badge badge-sm' },
    expense: { label: 'အသုံးစရိတ်', cls: 'expiry-tag soon' },
    staff: { label: 'ဝန်ထမ်း', cls: 'cat-badge badge-sm' },
    barcode: { label: 'Barcode', cls: 'expiry-tag' },
    system: { label: 'စနစ်', cls: 'expiry-tag' }
  };

  const ACTION_META = {
    create: { label: 'ထည့်သွင်း', cls: 'status-ok' },
    update: { label: 'ပြင်ဆင်', cls: 'status-low' },
    delete: { label: 'ဖျက်ခြင်း', cls: 'status-out' },
    alert: { label: 'ထူးခြားမှု', cls: 'status-out' },
    auth: { label: 'ဝင်/PIN', cls: 'status-low' },
    print: { label: 'Print', cls: 'status-ok' }
  };

  const QFILTER_LABELS = {
    all: '',
    unusual: 'ထူးခြားမှုများ',
    create: 'ထည့်သွင်း',
    update: 'ပြင်ဆင်',
    delete: 'ဖျက်ခြင်း',
    auth: 'ဝင်/PIN'
  };

  const els = {
    lockedCard: document.getElementById('activityLockedCard'),
    btnUnlockActivity: document.getElementById('btnUnlockActivity'),
    content: document.getElementById('activityContent'),
    btnClearLogs: document.getElementById('btnClearLogs'),

    kpiTotal: document.getElementById('kpiActTotal'),
    kpiUnusual: document.getElementById('kpiActUnusual'),
    kpiToday: document.getElementById('kpiActToday'),
    subTodayUnusual: document.getElementById('subActTodayUnusual'),
    kpiEdits: document.getElementById('kpiActEdits'),
    subDeletes: document.getElementById('subActDeletes'),

    filterCard: document.getElementById('actFilterCard'),
    btnToggleFilter: document.getElementById('btnToggleActFilter'),
    filterSummary: document.getElementById('actFilterSummary'),
    searchInput: document.getElementById('actSearchInput'),
    quickFilters: document.getElementById('actQuickFilters'),
    moduleFilter: document.getElementById('actModuleFilter'),
    actorFilter: document.getElementById('actActorFilter'),
    datePreset: document.getElementById('actDatePreset'),
    btnExportCsv: document.getElementById('btnExportActCsv'),

    tableBody: document.getElementById('activityTableBody'),
    countText: document.getElementById('actCountText'),
    pageInfoText: document.getElementById('actPageInfoText'),
    btnPrevPage: document.getElementById('btnPrevActPage'),
    btnNextPage: document.getElementById('btnNextActPage'),

    toast: document.getElementById('toast')
  };

  function getLocalTodayIso() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  function daysAgo(isoDate) {
    if (!isoDate) return 0;
    const d = new Date(isoDate + 'T00:00:00');
    if (isNaN(d.getTime())) return 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.max(0, Math.floor((today - d) / (1000 * 60 * 60 * 24)));
  }

  function formatDateTime(ts) {
    const d = new Date(ts);
    if (isNaN(d.getTime())) return { date: '-', time: '' };
    return {
      date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      time: d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    };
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

  function syncAccessLock() {
    const isStaff = window.AppSession && window.AppSession.getRole() === 'staff';
    const hasPin = window.AppSession && window.AppSession.hasOwnerPin();
    const locked = isStaff && hasPin;
    els.lockedCard?.classList.toggle('hidden', !locked);
    els.content?.classList.toggle('hidden', locked);
  }

  function syncActorOptions() {
    const actors = [...new Set(logs.map(l => l.actorName).filter(Boolean))];
    const prev = els.actorFilter.value;
    els.actorFilter.innerHTML = '<option value="ALL">လုပ်ဆောင်သူ အားလုံး</option>' +
      actors.map(a => `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join('');
    if (actors.includes(prev)) els.actorFilter.value = prev;
  }

  function updateFilterSummary() {
    if (!els.filterSummary) return;
    const parts = [];
    if (QFILTER_LABELS[quickFilter]) parts.push(QFILTER_LABELS[quickFilter]);
    if (els.moduleFilter.value !== 'ALL') {
      parts.push(MODULE_META[els.moduleFilter.value]?.label || els.moduleFilter.value);
    }
    if (els.actorFilter.value !== 'ALL') parts.push(els.actorFilter.value);
    if (els.datePreset.value === 'TODAY') parts.push('ယနေ့');
    else if (els.datePreset.value === '7DAYS') parts.push('၇ ရက်');
    else if (els.datePreset.value === '30DAYS') parts.push('၃၀ ရက်');
    const q = els.searchInput.value.trim();
    if (q) parts.push(`"${q}"`);
    els.filterSummary.textContent = parts.length ? parts.join(' · ') : 'အားလုံး';
  }

  function getFilteredLogs() {
    const q = els.searchInput.value.trim().toLowerCase();
    const mod = els.moduleFilter.value;
    const actor = els.actorFilter.value;
    const preset = els.datePreset.value;
    const today = getLocalTodayIso();

    return logs.filter(l => {
      if (quickFilter === 'unusual' && !l.unusual) return false;
      else if (['create', 'update', 'delete', 'auth'].includes(quickFilter) && l.action !== quickFilter) return false;

      if (mod !== 'ALL' && l.module !== mod) return false;
      if (actor !== 'ALL' && l.actorName !== actor) return false;

      if (preset === 'TODAY' && l.date !== today) return false;
      if (preset === '7DAYS' && daysAgo(l.date) > 7) return false;
      if (preset === '30DAYS' && daysAgo(l.date) > 30) return false;

      if (q) {
        const hay = [l.actorName, l.title, l.detail, l.refId, MODULE_META[l.module]?.label].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderKpis() {
    const today = getLocalTodayIso();
    let unusualCount = 0;
    let todayCount = 0;
    let todayUnusual = 0;
    let editsCount = 0;
    let deletesCount = 0;

    logs.forEach(l => {
      if (l.unusual) unusualCount++;
      if (l.date === today) {
        todayCount++;
        if (l.unusual) todayUnusual++;
      }
      if (l.action === 'update' || l.action === 'delete') editsCount++;
      if (l.action === 'delete') deletesCount++;
    });

    els.kpiTotal.textContent = String(logs.length);
    els.kpiUnusual.textContent = String(unusualCount);
    els.kpiToday.textContent = String(todayCount);
    els.subTodayUnusual.textContent = `ထူးခြားမှု ${todayUnusual} ခု`;
    els.kpiEdits.textContent = String(editsCount);
    els.subDeletes.textContent = `ဖျက်ခြင်း ${deletesCount} ခု`;
  }

  function renderTable() {
    updateFilterSummary();
    renderKpis();

    const filtered = getFilteredLogs();
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));
    if (currentPage > totalPages) currentPage = totalPages;

    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    const pageItems = filtered.slice(start, start + ITEMS_PER_PAGE);

    els.countText.textContent = `${total} မှတ်တမ်း`;
    els.pageInfoText.textContent = `စာမျက်နှာ ${currentPage} / ${totalPages}`;
    els.btnPrevPage.disabled = currentPage <= 1;
    els.btnNextPage.disabled = currentPage >= totalPages;

    if (!pageItems.length) {
      els.tableBody.innerHTML = '<tr><td colspan="4" class="empty-state">လုပ်ဆောင်မှုမှတ်တမ်း မရှိသေးပါ။</td></tr>';
      return;
    }

    els.tableBody.innerHTML = pageItems.map(l => {
      const dt = formatDateTime(l.timestamp);
      const mMeta = MODULE_META[l.module] || MODULE_META.system;
      const aMeta = ACTION_META[l.action] || ACTION_META.update;
      const actorPillCls = l.actorRole === 'staff' ? 'cashier-pill act-actor-staff' : 'cashier-pill';

      return `
        <tr class="${l.unusual ? 'row-overdue' : ''}">
          <td>
            <div class="order-date-main">${escapeHtml(dt.date)}</div>
            <div class="product-sku">${escapeHtml(dt.time)}</div>
          </td>
          <td>
            <span class="${actorPillCls}">${escapeHtml(l.actorName)}</span>
            <div class="product-sku mt-4">${l.actorRole === 'staff' ? 'Staff' : 'Owner'}</div>
          </td>
          <td>
            <div class="product-name-row">
              <span class="${mMeta.cls}">${mMeta.label}</span>
              <span class="status-pill ${aMeta.cls}"><span class="dot"></span><span>${aMeta.label}</span></span>
            </div>
            ${l.unusual ? '<div class="mt-4"><span class="expiry-tag expired">⚠️ ထူးခြားမှု</span></div>' : ''}
          </td>
          <td>
            <div class="act-title-cell">${escapeHtml(l.title)}</div>
            ${l.detail ? `<div class="act-detail-cell">${escapeHtml(l.detail)}</div>` : ''}
          </td>
        </tr>
      `;
    }).join('');
  }

  function exportCsv() {
    const filtered = getFilteredLogs();
    if (!filtered.length) {
      showToast('ထုတ်ယူစရာ မှတ်တမ်း မရှိပါ');
      return;
    }
    const headers = ['Date', 'Time', 'Actor', 'Role', 'Module', 'Action', 'Unusual', 'Title', 'Detail', 'RefID'];
    const rows = filtered.map(l => {
      const dt = formatDateTime(l.timestamp);
      return [
        l.date,
        dt.time,
        l.actorName,
        l.actorRole,
        MODULE_META[l.module]?.label || l.module,
        ACTION_META[l.action]?.label || l.action,
        l.unusual ? 'YES' : 'NO',
        l.title,
        l.detail,
        l.refId
      ];
    });
    const csvContent = '\uFEFF' + [headers, ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `activity_logs_${getLocalTodayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV ထုတ်ယူပြီးပါပြီ');
  }

  function bindEvents() {
    els.btnUnlockActivity?.addEventListener('click', () => {
      window.AppSession?.requestAdminUnlock(syncAccessLock);
    });
    document.addEventListener('app:rolechange', syncAccessLock);

    els.btnToggleFilter?.addEventListener('click', () => {
      const open = els.filterCard.classList.toggle('is-open');
      els.btnToggleFilter.setAttribute('aria-expanded', String(open));
    });

    els.searchInput.addEventListener('input', () => { currentPage = 1; renderTable(); });
    els.moduleFilter.addEventListener('change', () => { currentPage = 1; renderTable(); });
    els.actorFilter.addEventListener('change', () => { currentPage = 1; renderTable(); });
    els.datePreset.addEventListener('change', () => { currentPage = 1; renderTable(); });
    els.btnExportCsv.addEventListener('click', exportCsv);

    els.quickFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('.deli-chip');
      if (!btn) return;
      quickFilter = btn.dataset.qfilter;
      els.quickFilters.querySelectorAll('.deli-chip').forEach(b => b.classList.toggle('active', b === btn));
      currentPage = 1;
      renderTable();
    });

    els.btnPrevPage.addEventListener('click', () => { if (currentPage > 1) { currentPage--; renderTable(); } });
    els.btnNextPage.addEventListener('click', () => { currentPage++; renderTable(); });

    els.btnClearLogs?.addEventListener('click', async () => {
      if (!confirm('လုပ်ဆောင်မှုမှတ်တမ်းအဟောင်းအားလုံးကို ရှင်းလင်းမှာ သေချာပါသလား?')) return;
      logs = await ActivityStore.clear();
      syncActorOptions();
      currentPage = 1;
      renderTable();
      showToast('မှတ်တမ်းများ ရှင်းလင်းပြီးပါပြီ');
    });
  }

  async function init() {
    bindEvents();
    syncAccessLock();
    logs = await ActivityStore.getAll();
    syncActorOptions();
    renderTable();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
