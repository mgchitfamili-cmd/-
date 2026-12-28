/**
 * =========================================================
 * STAFF MANAGEMENT CONTROLLER (staff.js)
 * - Add / Edit / Toggle Active / Delete Staff
 * - Track sales count & total revenue per staff member
 * - Switch directly into any staff profile from the table
 * =========================================================
 */
(function () {
  'use strict';

  let staffList = [];
  let orders = [];
  let toastTimer = null;

  const els = {
    lockedCard: document.getElementById('staffLockedCard'),
    btnUnlockStaff: document.getElementById('btnUnlockStaff'),
    content: document.getElementById('staffContent'),
    btnAddStaff: document.getElementById('btnAddStaff'),

    kpiTotal: document.getElementById('kpiStaffTotal'),
    subActive: document.getElementById('subStaffActive'),
    kpiActive: document.getElementById('kpiStaffActive'),
    subPinCount: document.getElementById('subStaffPinCount'),
    kpiSales: document.getElementById('kpiStaffSales'),
    subOrders: document.getElementById('subStaffOrders'),
    kpiSalary: document.getElementById('kpiStaffSalary'),

    filterCard: document.getElementById('staffFilterCard'),
    btnToggleFilter: document.getElementById('btnToggleStaffFilter'),
    filterSummary: document.getElementById('staffFilterSummary'),
    searchInput: document.getElementById('staffSearchInput'),
    posFilter: document.getElementById('staffPosFilter'),
    statusFilter: document.getElementById('staffStatusFilter'),
    btnExportCsv: document.getElementById('btnExportStaffCsv'),

    tableBody: document.getElementById('staffTableBody'),
    countText: document.getElementById('staffCountText'),

    modal: document.getElementById('staffModal'),
    modalTitle: document.getElementById('staffModalTitle'),
    form: document.getElementById('staffForm'),
    editId: document.getElementById('editStaffId'),
    fName: document.getElementById('fStaffName'),
    fPhone: document.getElementById('fStaffPhone'),
    fPosition: document.getElementById('fStaffPosition'),
    positionList: document.getElementById('staffPositionList'),
    fRole: document.getElementById('fStaffRole'),
    fPin: document.getElementById('fStaffPin'),
    fSalary: document.getElementById('fStaffSalary'),
    fJoinDate: document.getElementById('fStaffJoinDate'),
    fStatus: document.getElementById('fStaffStatus'),
    fPermDiscount: document.getElementById('fPermDiscount'),
    fPermRefund: document.getElementById('fPermRefund'),
    fPermEditOrder: document.getElementById('fPermEditOrder'),
    fPermViewExpense: document.getElementById('fPermViewExpense'),
    fNote: document.getElementById('fStaffNote'),

    toast: document.getElementById('toast')
  };

  function getLocalTodayIso() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  function formatShortMMK(val) {
    return 'MMK ' + (Number(val) || 0).toLocaleString('en-US');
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
    els.btnAddStaff?.classList.toggle('hidden', locked);
  }

  function getStaffStatsMap() {
    const map = new Map();
    orders.forEach(o => {
      if (o.status === 'refunded') return;
      const key = o.soldByStaffId || (o.soldByRole === 'staff' ? (o.soldByName || '') : '');
      if (!key) return;
      const prev = map.get(key) || { count: 0, total: 0 };
      prev.count += 1;
      prev.total += Number(o.grandTotal) || 0;
      map.set(key, prev);
    });
    return map;
  }

  function syncPositionOptions() {
    const allPos = [...new Set([
      ...(StaffStore.DEFAULT_POSITIONS || []),
      ...staffList.map(s => s.position).filter(Boolean)
    ])];
    els.positionList.innerHTML = allPos.map(p => `<option value="${escapeHtml(p)}"></option>`).join('');

    const prev = els.posFilter.value;
    els.posFilter.innerHTML = '<option value="ALL">ရာထူး အားလုံး</option>' +
      allPos.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('');
    if (allPos.includes(prev)) els.posFilter.value = prev;
  }

  function updateFilterSummary() {
    if (!els.filterSummary) return;
    const parts = [];
    if (els.posFilter.value !== 'ALL') parts.push(els.posFilter.value);
    if (els.statusFilter.value === 'active') parts.push('တာဝန်ထမ်း');
    else if (els.statusFilter.value === 'inactive') parts.push('နားထား');
    const q = els.searchInput.value.trim();
    if (q) parts.push(`"${q}"`);
    els.filterSummary.textContent = parts.length ? parts.join(' · ') : 'အားလုံး';
  }

  function getFilteredStaff() {
    const q = els.searchInput.value.trim().toLowerCase();
    const pos = els.posFilter.value;
    const st = els.statusFilter.value;

    return staffList.filter(s => {
      if (pos !== 'ALL' && s.position !== pos) return false;
      if (st !== 'ALL' && s.status !== st) return false;
      if (q) {
        const hay = [s.name, s.phone, s.position, s.note].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderKpis(statsMap) {
    const active = staffList.filter(s => s.status === 'active');
    const pinCount = active.filter(s => Boolean(s.pin)).length;
    const totalSalary = active.reduce((sum, s) => sum + (Number(s.salary) || 0), 0);

    let staffSalesTotal = 0;
    let staffOrdersCount = 0;
    orders.forEach(o => {
      if (o.status !== 'refunded' && (o.soldByRole === 'staff' || o.soldByStaffId)) {
        staffSalesTotal += Number(o.grandTotal) || 0;
        staffOrdersCount += 1;
      }
    });

    els.kpiTotal.textContent = String(staffList.length);
    els.subActive.textContent = `တာဝန်ထမ်း ${active.length} ဦး`;
    els.kpiActive.textContent = String(active.length);
    els.subPinCount.textContent = `PIN ထားပြီး ${pinCount} ဦး`;
    els.kpiSales.textContent = formatShortMMK(staffSalesTotal);
    els.subOrders.textContent = `အော်ဒါ ${staffOrdersCount} ကြိမ်`;
    els.kpiSalary.textContent = formatShortMMK(totalSalary);
  }

  function renderTable() {
    updateFilterSummary();
    const statsMap = getStaffStatsMap();
    renderKpis(statsMap);

    const filtered = getFilteredStaff();
    els.countText.textContent = `${filtered.length} ဦး`;

    if (!filtered.length) {
      els.tableBody.innerHTML = '<tr><td colspan="6" class="empty-state">ဝန်ထမ်းစာရင်း မရှိသေးပါ။ "+ ဝန်ထမ်း ထည့်မည်" ကိုနှိပ်ပြီး စတင်ထည့်ပါ။</td></tr>';
      return;
    }

    els.tableBody.innerHTML = filtered.map(s => {
      const stById = statsMap.get(s.id) || statsMap.get(s.name) || { count: 0, total: 0 };
      const isActive = s.status === 'active';
      const initial = (s.name || '?').charAt(0).toUpperCase();

      return `
        <tr data-staff-id="${escapeHtml(s.id)}">
          <td data-part="title">
            <div class="product-cell" style="min-width: 180px;">
              <div class="product-thumb" style="width:40px;height:40px;font-size:15px;">${escapeHtml(initial)}</div>
              <div>
                <div class="order-cust-name">${escapeHtml(s.name)}</div>
                <div class="product-sku">${escapeHtml(s.phone || 'ဖုန်းမထည့်ထား')}${s.joinDate ? ' · ' + escapeHtml(s.joinDate) : ''}</div>
              </div>
            </div>
          </td>
          <td data-part="full" data-field="ရာထူး / အဆင့်">
            <div class="product-name-row">
              <span class="cat-badge badge-sm">${escapeHtml(s.position)}</span>
              ${s.role === 'admin' ? '<span class="type-badge">Admin</span>' : ''}
              ${s.pin ? '<span class="pin-mini-badge">PIN</span>' : ''}
            </div>
            ${s.note ? `<div class="product-sku mt-4">${escapeHtml(s.note)}</div>` : ''}
          </td>
          <td data-field="ရောင်းရငွေ" class="text-right">
            <div class="price-sell">${formatShortMMK(stById.total)}</div>
            <div class="product-sku">${stById.count} ကြိမ်</div>
          </td>
          <td data-field="လစာ" class="text-right admin-only-col">
            <div class="price-buy">${s.salary > 0 ? formatShortMMK(s.salary) : '-'}</div>
          </td>
          <td data-part="full" data-field="အခြေအနေ">
            <button type="button" class="settle-pill ${isActive ? 'paid' : 'unpaid'}" data-staff-action="toggle-status" title="အခြေအနေ ပြောင်းရန်">
              ${isActive ? 'တာဝန်ထမ်း ✓' : 'နားထား'}
            </button>
          </td>
          <td data-part="actions" class="text-right">
            <div class="action-group">
              ${isActive ? `<button class="icon-btn btn-ok" type="button" title="ဒီဝန်ထမ်းအဖြစ် ဝင်သုံးရန်" data-staff-action="switch" aria-label="ဒီဝန်ထမ်းအဖြစ် ဝင်သုံးရန်" data-caption="ဝင်မည်">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path>
                  <polyline points="10 17 15 12 10 7"></polyline>
                  <line x1="15" y1="12" x2="3" y2="12"></line>
                </svg>
              </button>` : ''}
              <button class="icon-btn" type="button" title="ပြင်ဆင်ရန်" data-staff-action="edit" aria-label="ပြင်ဆင်ရန်" data-caption="ပြင်">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 20h9"></path>
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                </svg>
              </button>
              <button class="icon-btn danger" type="button" title="ဖျက်ရန်" data-staff-action="delete" aria-label="ဖျက်ရန်" data-caption="ဖျက်">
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
      `;
    }).join('');
  }

  function openAddModal() {
    els.modalTitle.textContent = 'ဝန်ထမ်းအသစ် ထည့်ရန်';
    els.editId.value = '';
    els.fName.value = '';
    els.fPhone.value = '';
    els.fPosition.value = 'အရောင်းဝန်ထမ်း';
    els.fRole.value = 'staff';
    els.fPin.value = '';
    els.fSalary.value = 0;
    els.fJoinDate.value = getLocalTodayIso();
    els.fStatus.value = 'active';
    els.fPermDiscount.checked = true;
    els.fPermRefund.checked = false;
    els.fPermEditOrder.checked = false;
    els.fPermViewExpense.checked = false;
    els.fNote.value = '';
    els.modal.classList.add('open');
    setTimeout(() => els.fName.focus(), 60);
  }

  function openEditModal(id) {
    const s = staffList.find(x => x.id === id);
    if (!s) return;
    els.modalTitle.textContent = `ပြင်ဆင်ရန် — ${s.name}`;
    els.editId.value = s.id;
    els.fName.value = s.name;
    els.fPhone.value = s.phone || '';
    els.fPosition.value = s.position || '';
    els.fRole.value = s.role || 'staff';
    els.fPin.value = s.pin || '';
    els.fSalary.value = s.salary || 0;
    els.fJoinDate.value = s.joinDate || getLocalTodayIso();
    els.fStatus.value = s.status || 'active';
    els.fPermDiscount.checked = Boolean(s.permissions?.canDiscount);
    els.fPermRefund.checked = Boolean(s.permissions?.canRefund);
    els.fPermEditOrder.checked = Boolean(s.permissions?.canEditOrder);
    els.fPermViewExpense.checked = Boolean(s.permissions?.canViewExpense);
    els.fNote.value = s.note || '';
    els.modal.classList.add('open');
  }

  function exportCsv() {
    const filtered = getFilteredStaff();
    if (!filtered.length) {
      showToast('ထုတ်ယူစရာ ဝန်ထမ်းစာရင်း မရှိပါ');
      return;
    }
    const headers = ['ID', 'Name', 'Phone', 'Position', 'Role', 'Salary', 'JoinDate', 'Status', 'Note'];
    const rows = filtered.map(s => [
      s.id, s.name, s.phone, s.position, s.role, s.salary, s.joinDate, s.status, s.note
    ]);
    const csv = '\uFEFF' + [headers, ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `staff_${getLocalTodayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV ထုတ်ယူပြီးပါပြီ');
  }

  function bindEvents() {
    els.btnUnlockStaff?.addEventListener('click', () => {
      window.AppSession?.requestAdminUnlock(syncAccessLock);
    });
    document.addEventListener('app:rolechange', syncAccessLock);

    els.btnAddStaff?.addEventListener('click', openAddModal);
    els.btnToggleFilter?.addEventListener('click', () => {
      const open = els.filterCard.classList.toggle('is-open');
      els.btnToggleFilter.setAttribute('aria-expanded', String(open));
    });

    els.searchInput.addEventListener('input', renderTable);
    els.posFilter.addEventListener('change', renderTable);
    els.statusFilter.addEventListener('change', renderTable);
    els.btnExportCsv.addEventListener('click', exportCsv);

    els.tableBody.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-staff-action]');
      if (!btn) return;
      const tr = btn.closest('tr[data-staff-id]');
      if (!tr) return;
      const id = tr.dataset.staffId;
      const s = staffList.find(x => x.id === id);
      if (!s) return;

      const action = btn.dataset.staffAction;
      if (action === 'edit') {
        openEditModal(id);
      } else if (action === 'toggle-status') {
        const nextSt = s.status === 'active' ? 'inactive' : 'active';
        await StaffStore.update(id, { status: nextSt });
        staffList = await StaffStore.getAll();
        renderTable();
        showToast(nextSt === 'active' ? `${s.name} ကို တာဝန်ထမ်းပြန်ဖွင့်ပြီးပါပြီ` : `${s.name} ကို နားထားအဖြစ် ပြောင်းပြီးပါပြီ`);
      } else if (action === 'switch') {
        window.AppSession?.requestStaffSwitch(s, () => {
          showToast(`${s.name} အဖြစ် ပြောင်းဝင်ပြီးပါပြီ`);
        });
      } else if (action === 'delete') {
        if (!confirm(`"${s.name}" ကို ဝန်ထမ်းစာရင်းမှ ဖျက်မှာ သေချာပါသလား?`)) return;
        staffList = await StaffStore.remove(id);
        syncPositionOptions();
        renderTable();
        showToast('ဝန်ထမ်း ဖျက်လိုက်ပါပြီ');
      }
    });

    els.form.addEventListener('submit', PosStore.action(async (e) => {
      e.preventDefault();
      const rawPin = els.fPin.value.replace(/\D/g, '');
      if (rawPin && (rawPin.length < 4 || rawPin.length > 6)) {
        showToast('PIN ကို ဂဏန်း ၄ လုံးမှ ၆ လုံးအတွင်း ထည့်ပါ');
        els.fPin.focus();
        return;
      }

      const payload = {
        name: els.fName.value.trim(),
        phone: els.fPhone.value.trim(),
        position: els.fPosition.value.trim() || 'အရောင်းဝန်ထမ်း',
        role: els.fRole.value,
        pin: rawPin,
        salary: Math.max(0, Number(els.fSalary.value) || 0),
        joinDate: els.fJoinDate.value || getLocalTodayIso(),
        status: els.fStatus.value,
        permissions: {
          canDiscount: els.fPermDiscount.checked,
          canRefund: els.fPermRefund.checked,
          canEditOrder: els.fPermEditOrder.checked,
          canViewExpense: els.fPermViewExpense.checked
        },
        note: els.fNote.value.trim()
      };

      const id = els.editId.value;
      if (id) {
        await StaffStore.update(id, payload);
        showToast('ဝန်ထမ်းအချက်အလက် ပြင်ဆင်ပြီးပါပြီ');
      } else {
        await StaffStore.add(payload);
        showToast('ဝန်ထမ်းအသစ် ထည့်ပြီးပါပြီ');
      }

      staffList = await StaffStore.getAll();
      syncPositionOptions();
      renderTable();
      els.modal.classList.remove('open');
    }, showToast));

    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => document.getElementById(btn.dataset.close)?.classList.remove('open'));
    });
    els.modal.addEventListener('click', (e) => {
      if (e.target === els.modal) els.modal.classList.remove('open');
    });
  }

  async function init() {
    bindEvents();
    syncAccessLock();
    [staffList, orders] = await Promise.all([
      StaffStore.getAll(),
      OrderStore.getAll()
    ]);
    syncPositionOptions();
    renderTable();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
