/* CashClone demo wallet - all data stays in this browser/WebView. */
(function () {
  'use strict';

  const STORAGE_KEY = 'cashclone.state.v1';
  const MAX_AMOUNT = 25000;
  const MINUTE = 60 * 1000;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;

  const usd = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  });

  const FILTERS = [
    { id: 'all', label: 'All' },
    { id: 'in', label: 'Money in' },
    { id: 'out', label: 'Money out' },
    { id: 'requests', label: 'Requests' }
  ];

  const CARD_ACTIONS = {
    'toggle-freeze': {
      key: 'frozen',
      on: 'Card frozen. New purchases are blocked.',
      off: 'Card unfrozen. You can use it again.'
    },
    'toggle-online': {
      key: 'online',
      on: 'Online purchases turned on.',
      off: 'Online purchases turned off.'
    },
    'toggle-contactless': {
      key: 'contactless',
      on: 'Contactless payments turned on.',
      off: 'Contactless payments turned off.'
    },
    'toggle-atm': {
      key: 'atm',
      on: 'ATM withdrawals turned on.',
      off: 'ATM withdrawals turned off.'
    }
  };

  const $ = function (id) {
    return document.getElementById(id);
  };

  function icon(name) {
    return '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
  }

  function escapeHtml(value) {
    const map = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    };
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return map[ch];
    });
  }

  function formatUSD(value) {
    return usd.format(Number(value) || 0);
  }

  function roundMoney(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  function parseAmount(raw) {
    if (typeof raw !== 'string') return null;
    const cleaned = raw.trim().replace(/^\$/, '').replace(/,/g, '');
    if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
    const amount = Number(cleaned);
    if (!Number.isFinite(amount) || amount <= 0) return null;
    return roundMoney(amount);
  }

  function safeColor(value) {
    return /^#[0-9a-f]{3,8}$/i.test(String(value || '')) ? value : '#6d4aff';
  }

  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return parts.slice(0, 2).map(function (part) {
      return part.charAt(0).toUpperCase();
    }).join('');
  }

  function relativeTime(timestamp) {
    const time = Number(timestamp) || 0;
    const diff = Date.now() - time;
    if (!time || diff < MINUTE) return 'Just now';
    const minutes = Math.floor(diff / MINUTE);
    if (minutes < 60) return minutes + 'm ago';
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + 'h ago';
    const days = Math.floor(hours / 24);
    if (days === 1) return 'Yesterday';
    if (days < 7) return days + 'd ago';
    const date = new Date(time);
    const options = { month: 'short', day: 'numeric' };
    if (date.getFullYear() !== new Date().getFullYear()) options.year = 'numeric';
    return date.toLocaleDateString('en-US', options);
  }

  function fullDate(timestamp) {
    const date = new Date(Number(timestamp));
    if (Number.isNaN(date.getTime())) return 'Unknown';
    return date.toLocaleString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  }

  function displayTxId(id) {
    const compact = String(id || '').replace(/[^a-z0-9]/gi, '').toUpperCase();
    return 'CC-' + compact.slice(-10).padStart(10, '0');
  }

  function newId(prefix) {
    return (prefix || 't') + '_' + Date.now().toString(36) + '_' +
      Math.random().toString(36).slice(2, 7);
  }

  /* ---------- State ---------- */

  function defaultState() {
    const now = Date.now();
    return {
      version: 1,
      user: {
        name: 'Alex Morgan',
        tag: '$alexm',
        email: 'alex.morgan@example.com',
        phone: '+1 (555) 014-4821'
      },
      balance: 1284.50,
      hideBalance: false,
      card: {
        number: '4147821039264831',
        expiry: '09/29',
        cvv: '482',
        frozen: false,
        online: true,
        contactless: true,
        atm: false
      },
      contacts: [
        { id: 'c1', name: 'Maya Patel', tag: '$mayap', color: '#6d4aff' },
        { id: 'c2', name: 'Jordan Lee', tag: '$jordanl', color: '#c2410c' },
        { id: 'c3', name: 'Sam Rivera', tag: '$samr', color: '#1268c4' },
        { id: 'c4', name: 'Priya Shah', tag: '$priyashah', color: '#b4235a' },
        { id: 'c5', name: 'Noah Kim', tag: '$noahk', color: '#7a5c00' }
      ],
      transactions: [
        {
          id: 'seed-1',
          type: 'in',
          status: 'completed',
          title: 'Maya Patel',
          tag: '$mayap',
          note: 'Dinner split',
          amount: 42.50,
          category: 'person',
          method: 'CashClone balance',
          createdAt: now - 2 * HOUR
        },
        {
          id: 'seed-2',
          type: 'out',
          status: 'completed',
          title: 'Coffee Lab',
          tag: 'Card \u2022\u2022\u2022\u2022 4831',
          note: 'Card purchase',
          amount: 6.80,
          category: 'card',
          method: 'CashClone Card \u2022\u2022\u2022\u2022 4831',
          createdAt: now - 5 * HOUR
        },
        {
          id: 'seed-3',
          type: 'out',
          status: 'completed',
          title: 'Jordan Lee',
          tag: '$jordanl',
          note: 'Concert tickets',
          amount: 25,
          category: 'person',
          method: 'CashClone balance',
          createdAt: now - DAY - 3 * HOUR
        },
        {
          id: 'seed-4',
          type: 'request',
          status: 'pending',
          title: 'Priya Shah',
          tag: '$priyashah',
          note: 'Brunch',
          amount: 18,
          category: 'person',
          method: 'CashClone request',
          createdAt: now - DAY - 7 * HOUR
        },
        {
          id: 'seed-5',
          type: 'out',
          status: 'completed',
          title: 'Cash Out',
          tag: 'Bank \u2022\u2022\u2022\u2022 4821',
          note: 'To linked bank',
          amount: 100,
          category: 'bank',
          method: 'Bank \u2022\u2022\u2022\u2022 4821',
          createdAt: now - 2 * DAY
        },
        {
          id: 'seed-6',
          type: 'in',
          status: 'completed',
          title: 'Add Cash',
          tag: 'Bank \u2022\u2022\u2022\u2022 4821',
          note: 'From linked bank',
          amount: 250,
          category: 'bank',
          method: 'Bank \u2022\u2022\u2022\u2022 4821',
          createdAt: now - 3 * DAY
        },
        {
          id: 'seed-7',
          type: 'in',
          status: 'completed',
          title: 'Sam Rivera',
          tag: '$samr',
          note: 'Rent share',
          amount: 75,
          category: 'person',
          method: 'CashClone balance',
          createdAt: now - 4 * DAY
        }
      ]
    };
  }

  function loadState() {
    const fresh = defaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fresh;
      const saved = JSON.parse(raw);
      if (
        !saved ||
        saved.version !== 1 ||
        !Array.isArray(saved.transactions) ||
        !Array.isArray(saved.contacts) ||
        typeof saved.balance !== 'number' ||
        !Number.isFinite(saved.balance)
      ) {
        return fresh;
      }
      return {
        ...fresh,
        ...saved,
        user: { ...fresh.user, ...(saved.user || {}) },
        card: { ...fresh.card, ...(saved.card || {}) }
      };
    } catch (error) {
      return fresh;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      /* The app still works if storage is blocked; data just won't persist. */
    }
  }

  let state = loadState();

  const ui = {
    screen: 'home',
    filter: 'all',
    recipient: null,
    cardDetails: false,
    activeSheet: null,
    sheetMode: null,
    cashMode: null,
    detailId: null,
    lastFocused: null,
    closeTimer: null,
    toastTimer: null
  };

  /* ---------- Transaction helpers ---------- */

  function sortedTransactions() {
    return state.transactions.slice().sort(function (a, b) {
      return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
    });
  }

  function txIcon(tx) {
    if (tx.category === 'card') return 'bag';
    if (tx.type === 'request') return 'clock';
    if (tx.category === 'bank') return 'bank';
    if (tx.type === 'in') return 'arrow-down-left';
    return 'arrow-up-right';
  }

  function txIconClass(tx) {
    if (tx.type === 'request') return 'request';
    if (tx.category === 'card') return 'card';
    return tx.type;
  }

  function txAmount(tx) {
    const absolute = formatUSD(tx.amount);
    if (tx.type === 'in') return '+' + absolute;
    if (tx.type === 'out') return '\u2212' + absolute;
    return absolute;
  }

  function transactionRow(tx) {
    const time = relativeTime(tx.createdAt);
    const sub = tx.note ? tx.note + ' \u00b7 ' + time : time;
    const pending = tx.type === 'request' && tx.status === 'pending';
    const amountClass = 'tx-amount' +
      (tx.type === 'in' ? ' positive' : '') +
      (pending ? ' pending' : '');
    const label = [
      tx.title,
      tx.note,
      txAmount(tx),
      pending ? 'Pending request' : tx.status,
      time
    ].filter(Boolean).join(', ');

    return (
      '<button class="tx-item" type="button" data-tx="' + escapeHtml(tx.id) +
      '" aria-label="' + escapeHtml(label) + '">' +
        '<span class="tx-icon ' + txIconClass(tx) + '">' + icon(txIcon(tx)) + '</span>' +
        '<span class="tx-main">' +
          '<span class="tx-title">' + escapeHtml(tx.title) + '</span>' +
          '<span class="tx-sub">' + escapeHtml(sub) + '</span>' +
        '</span>' +
        '<span class="tx-right">' +
          '<span class="' + amountClass + '">' + escapeHtml(txAmount(tx)) + '</span>' +
          (pending ? '<span class="tx-status">Pending</span>' : '') +
        '</span>' +
      '</button>'
    );
  }

  function emptyState(title, text, iconName) {
    return (
      '<div class="empty">' +
        '<span class="empty-icon">' + icon(iconName) + '</span>' +
        '<h3>' + escapeHtml(title) + '</h3>' +
        '<p>' + escapeHtml(text) + '</p>' +
      '</div>'
    );
  }

  /* ---------- Render ---------- */

  function renderBalance() {
    const balanceEl = $('home-balance');
    const toggleBtn = $('toggle-balance');
    balanceEl.textContent = state.hideBalance ? '\u2022\u2022\u2022\u2022\u2022\u2022' : formatUSD(state.balance);
    balanceEl.setAttribute('aria-label', state.hideBalance ? 'Balance hidden' : 'Cash balance ' + formatUSD(state.balance));
    toggleBtn.setAttribute('aria-pressed', String(state.hideBalance));
    toggleBtn.setAttribute('aria-label', state.hideBalance ? 'Show balance' : 'Hide balance');
    toggleBtn.innerHTML = icon(state.hideBalance ? 'eye-off' : 'eye');
    $('home-avatar').textContent = initials(state.user.name);
  }

  function renderPeople() {
    if (!state.contacts.length) {
      $('people-list').innerHTML = '<p class="section-hint">No contacts yet.</p>';
      return;
    }
    $('people-list').innerHTML = state.contacts.map(function (contact) {
      const firstName = String(contact.name || '').trim().split(/\s+/)[0] || contact.name;
      return (
        '<button class="person" type="button" data-send-to="' + escapeHtml(contact.id) +
        '" aria-label="Send money to ' + escapeHtml(contact.name) + '">' +
          '<span class="avatar" style="--avatar:' + safeColor(contact.color) + '" aria-hidden="true">' +
            escapeHtml(initials(contact.name)) +
          '</span>' +
          '<span class="person-name">' + escapeHtml(firstName) + '</span>' +
        '</button>'
      );
    }).join('');
  }

  function renderHomeActivity() {
    const recent = sortedTransactions().slice(0, 4);
    $('home-activity').innerHTML = recent.length
      ? recent.map(transactionRow).join('')
      : emptyState('No activity yet', 'Send or request money to get started.', 'activity');
  }

  function cardNumberDisplay() {
    const digits = String(state.card.number || '').replace(/\D/g, '');
    const last4 = digits.slice(-4).padStart(4, '\u2022');
    if (!ui.cardDetails) return '\u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 ' + last4;
    const groups = digits.match(/.{1,4}/g);
    return groups ? groups.join(' ') : last4;
  }

  function renderCard() {
    const card = state.card;
    const frozen = Boolean(card.frozen);
    const number = cardNumberDisplay();
    const last4 = String(card.number || '').replace(/\D/g, '').slice(-4);
    const expiry = ui.cardDetails ? escapeHtml(card.expiry || '') : '\u2022\u2022/\u2022\u2022';
    const cvv = ui.cardDetails ? escapeHtml(card.cvv || '') : '\u2022\u2022\u2022';

    $('card-visual').innerHTML =
      '<div class="cash-card' + (frozen ? ' is-frozen' : '') +
      '" aria-label="CashClone debit card ending in ' + escapeHtml(last4) +
      (frozen ? ', frozen' : '') + '">' +
        '<div class="card-top">' +
          '<span class="card-brand"><span class="card-brand-mark" aria-hidden="true">$</span>CashClone</span>' +
          '<span class="card-kind">Debit</span>' +
        '</div>' +
        '<div class="card-chip-row" aria-hidden="true">' +
          '<span class="card-chip"></span>' +
          '<span class="card-contactless">' + icon('contactless') + '</span>' +
        '</div>' +
        '<div class="card-number">' + escapeHtml(number) + '</div>' +
        '<div class="card-bottom">' +
          '<div class="card-meta"><span>Card holder</span><strong>' + escapeHtml(String(state.user.name).toUpperCase()) + '</strong></div>' +
          '<div class="card-meta"><span>Expires</span><strong>' + expiry + '</strong></div>' +
          '<div class="card-meta"><span>CVV</span><strong>' + cvv + '</strong></div>' +
        '</div>' +
        (frozen ? '<div class="card-frozen-badge">' + icon('lock') + 'Frozen</div>' : '') +
      '</div>';

    const detailsBtn = $('toggle-card-details');
    detailsBtn.setAttribute('aria-pressed', String(ui.cardDetails));
    detailsBtn.innerHTML = icon(ui.cardDetails ? 'eye-off' : 'eye') +
      '<span>' + (ui.cardDetails ? 'Hide details' : 'Show details') + '</span>';

    $('card-status').innerHTML =
      '<span class="status-card-icon' + (frozen ? ' frozen' : '') + '">' +
        icon(frozen ? 'lock' : 'shield') +
      '</span>' +
      '<span class="status-card-text">' +
        '<strong>' + (frozen ? 'Card is frozen' : 'Card is active') + '</strong>' +
        '<span>' + (frozen
          ? 'New purchases are blocked. Unfreeze it to start spending again.'
          : 'You can spend with your card right now.') + '</span>' +
      '</span>';

    $('card-controls').innerHTML =
      settingRow({
        iconName: 'lock',
        iconClass: frozen ? ' neutral' : '',
        labelId: 'freeze-label',
        title: 'Freeze card',
        text: 'Block new purchases right away',
        action: 'toggle-freeze',
        checked: frozen
      }) +
      settingRow({
        iconName: 'globe',
        labelId: 'online-label',
        title: 'Online purchases',
        text: 'Allow payments on websites and apps',
        action: 'toggle-online',
        checked: Boolean(card.online)
      }) +
      settingRow({
        iconName: 'contactless',
        labelId: 'contactless-label',
        title: 'Contactless payments',
        text: 'Tap to pay in stores',
        action: 'toggle-contactless',
        checked: Boolean(card.contactless)
      }) +
      settingRow({
        iconName: 'cash',
        labelId: 'atm-label',
        title: 'ATM withdrawals',
        text: 'Allow cash withdrawals at ATMs',
        action: 'toggle-atm',
        checked: Boolean(card.atm)
      });
  }

  function settingRow(options) {
    return (
      '<div class="setting-row">' +
        '<span class="setting-icon' + (options.iconClass || '') + '">' + icon(options.iconName) + '</span>' +
        '<span class="setting-text">' +
          '<strong id="' + options.labelId + '">' + escapeHtml(options.title) + '</strong>' +
          '<span>' + escapeHtml(options.text) + '</span>' +
        '</span>' +
        (options.action
          ? '<button class="switch" type="button" role="switch" aria-checked="' +
            String(Boolean(options.checked)) + '" aria-labelledby="' + options.labelId +
            '" data-action="' + options.action + '"></button>'
          : '') +
      '</div>'
    );
  }

  function renderProfile() {
    const user = state.user;
    $('profile-content').innerHTML =
      '<div class="profile-head">' +
        '<span class="avatar" aria-hidden="true">' + escapeHtml(initials(user.name)) + '</span>' +
        '<h2 class="profile-name">' + escapeHtml(user.name) + '</h2>' +
        '<button class="cashtag-btn" type="button" data-copy="tag" aria-label="Copy Cashtag ' +
          escapeHtml(user.tag) + '">' + escapeHtml(user.tag) + icon('copy') + '</button>' +
        '<p class="profile-tagline">Your Cashtag is how friends find you on CashClone.</p>' +
      '</div>' +

      '<h3 class="profile-section-title">Account</h3>' +
      '<div class="panel">' +
        '<div class="setting-row">' +
          '<span class="setting-icon neutral">' + icon('user') + '</span>' +
          '<span class="setting-text"><strong>Personal info</strong><span>' +
            escapeHtml(user.email) + ' \u00b7 ' + escapeHtml(user.phone) +
          '</span></span>' +
        '</div>' +
        '<div class="setting-row">' +
          '<span class="setting-icon">' + icon('bank') + '</span>' +
          '<span class="setting-text"><strong>Linked bank</strong><span>Bank \u2022\u2022\u2022\u2022 4821 \u00b7 Instant transfers</span></span>' +
        '</div>' +
        '<div class="setting-row">' +
          '<span class="setting-icon">' + icon('shield') + '</span>' +
          '<span class="setting-text"><strong>Wallet status</strong><span>Demo wallet \u00b7 Data stays on this device</span></span>' +
        '</div>' +
      '</div>' +

      '<h3 class="profile-section-title">Preferences</h3>' +
      '<div class="panel">' +
        '<div class="setting-row">' +
          '<span class="setting-icon">' + icon(state.hideBalance ? 'eye-off' : 'eye') + '</span>' +
          '<span class="setting-text">' +
            '<strong id="hide-balance-label">Hide balance</strong>' +
            '<span>Mask your cash balance on the Home screen</span>' +
          '</span>' +
          '<button class="switch" type="button" role="switch" aria-checked="' +
            String(Boolean(state.hideBalance)) + '" aria-labelledby="hide-balance-label" data-action="toggle-hide-balance"></button>' +
        '</div>' +
      '</div>' +

      '<h3 class="profile-section-title">Demo data</h3>' +
      '<div class="panel">' +
        '<div class="setting-row">' +
          '<span class="setting-icon danger">' + icon('reset') + '</span>' +
          '<span class="setting-text">' +
            '<strong id="reset-label">Reset demo wallet</strong>' +
            '<span>Restore the starting balance and sample activity</span>' +
          '</span>' +
          '<button class="btn btn-danger btn-reset" type="button" data-sheet="reset" aria-labelledby="reset-label">Reset</button>' +
        '</div>' +
      '</div>' +

      '<p class="profile-footer">CashClone 1.0.0 \u00b7 Demo app<br>' +
        'No real money, bank connection, or card network is used.</p>';
  }

  function renderActivity() {
    $('activity-filters').innerHTML = FILTERS.map(function (filter) {
      return '<button class="filter-chip" type="button" data-filter="' + filter.id +
        '" aria-pressed="' + String(ui.filter === filter.id) + '">' +
        escapeHtml(filter.label) + '</button>';
    }).join('');

    const all = sortedTransactions();
    const list = all.filter(function (tx) {
      if (ui.filter === 'in') return tx.type === 'in';
      if (ui.filter === 'out') return tx.type === 'out';
      if (ui.filter === 'requests') return tx.type === 'request';
      return true;
    });

    if (list.length) {
      $('activity-list').innerHTML = list.map(transactionRow).join('');
      return;
    }

    const messages = {
      all: ['No activity yet', 'Send or request money to get started.', 'activity'],
      in: ['No money in yet', 'Money you receive will show up here.', 'arrow-down-left'],
      out: ['No money out yet', 'Payments you send will show up here.', 'arrow-up-right'],
      requests: ['No requests yet', 'Ask someone for money and track it here.', 'clock']
    };
    const empty = messages[ui.filter] || messages.all;
    $('activity-list').innerHTML = emptyState(empty[0], empty[1], empty[2]);
  }

  function renderAll() {
    renderBalance();
    renderProfile();
    renderPeople();
    renderHomeActivity();
    renderCard();
    renderActivity();
  }

  function setScreen(name) {
    const names = ['home', 'card', 'activity', 'profile'];
    const target = names.includes(name) ? name : 'home';
    ui.screen = target;

    document.querySelectorAll('.screen').forEach(function (screen) {
      const active = screen.dataset.screen === target;
      screen.hidden = !active;
      screen.classList.toggle('is-active', active);
    });

    document.querySelectorAll('.tab').forEach(function (tab) {
      const active = tab.dataset.go === target;
      tab.classList.toggle('is-active', active);
      if (active) {
        tab.setAttribute('aria-current', 'page');
      } else {
        tab.removeAttribute('aria-current');
      }
    });

    $('screens').scrollTop = 0;
    document.title = target.charAt(0).toUpperCase() + target.slice(1) + ' \u00b7 CashClone';
  }

  /* ---------- Toast & clipboard ---------- */

  function hideToast() {
    window.clearTimeout(ui.toastTimer);
    ui.toastTimer = null;
    $('toast').classList.remove('is-visible');
  }

  function showToast(message) {
    const toast = $('toast');
    window.clearTimeout(ui.toastTimer);
    toast.textContent = message;
    toast.classList.add('is-visible');
    ui.toastTimer = window.setTimeout(function () {
      toast.classList.remove('is-visible');
      ui.toastTimer = null;
    }, 2600);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(String(text));
        return true;
      }
    } catch (error) {
      /* Fall through to the legacy method. */
    }
    try {
      const area = document.createElement('textarea');
      area.value = String(text);
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand('copy');
      area.remove();
      return copied;
    } catch (error) {
      return false;
    }
  }

  /* ---------- Sheets ---------- */

  function openSheet(kind, options) {
    const opts = options || {};
    const overlay = $('overlay');
    const sheet = $('sheet');
    const titleEl = $('sheet-title');
    const bodyEl = $('sheet-body');

    if (ui.closeTimer) {
      window.clearTimeout(ui.closeTimer);
      ui.closeTimer = null;
    }
    hideToast();
    if (overlay.hidden) {
      ui.lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }

    ui.activeSheet = kind;
    let title = '';
    let body = '';

    if (kind === 'transfer') {
      ui.sheetMode = opts.mode === 'request' ? 'request' : 'send';
      title = ui.sheetMode === 'send' ? 'Send money' : 'Request money';
      body = buildTransferForm();
    } else if (kind === 'cash') {
      ui.cashMode = opts.mode === 'out' ? 'out' : 'add';
      title = ui.cashMode === 'add' ? 'Add Cash' : 'Cash Out';
      body = buildCashForm();
    } else if (kind === 'detail') {
      title = 'Details';
      body = buildDetailSheet();
    } else if (kind === 'reset') {
      title = 'Reset demo wallet?';
      body = buildResetSheet();
    } else {
      ui.activeSheet = null;
      return;
    }

    titleEl.textContent = title;
    bodyEl.innerHTML = body;
    overlay.hidden = false;
    sheet.scrollTop = 0;

    window.requestAnimationFrame(function () {
      if (ui.activeSheet !== kind) return;
      overlay.classList.add('is-open');
      sheet.focus({ preventScroll: true });
    });
  }

  function closeSheet() {
    const overlay = $('overlay');
    if (overlay.hidden || ui.closeTimer) return;

    overlay.classList.remove('is-open');
    ui.activeSheet = null;
    ui.recipient = null;
    ui.detailId = null;

    ui.closeTimer = window.setTimeout(function () {
      overlay.hidden = true;
      $('sheet-body').innerHTML = '';
      $('sheet-title').textContent = '';
      ui.closeTimer = null;

      let target = ui.lastFocused;
      if (!target || !document.contains(target)) {
        target = document.querySelector('.tab.is-active');
      }
      if (target && document.contains(target)) {
        target.focus({ preventScroll: true });
      }
      ui.lastFocused = null;
    }, 230);
  }

  function updateRecipientPreview() {
    const preview = $('recipient-preview');
    if (!preview) return;
    if (!ui.recipient) {
      preview.hidden = true;
      preview.innerHTML = '';
      return;
    }
    const contact = ui.recipient;
    const verb = ui.sheetMode === 'request' ? 'Requesting from' : 'Sending to';
    const tag = contact.tag ? ' \u00b7 ' + escapeHtml(contact.tag) : '';
    preview.hidden = false;
    preview.innerHTML =
      '<span class="avatar" style="--avatar:' + safeColor(contact.color) + '" aria-hidden="true">' +
        escapeHtml(initials(contact.name)) +
      '</span>' +
      '<span>' + verb + ' <strong>' + escapeHtml(contact.name) + '</strong>' + tag + '</span>';
  }

  function contactPickerHtml(contact, selectedId) {
    const verb = ui.sheetMode === 'request' ? 'Request from' : 'Send to';
    const firstName = String(contact.name || '').trim().split(/\s+/)[0] || contact.name;
    return (
      '<button class="contact-pick" type="button" data-select-contact="' + escapeHtml(contact.id) +
      '" aria-pressed="' + String(contact.id === selectedId) +
      '" aria-label="' + verb + ' ' + escapeHtml(contact.name) + '">' +
        '<span class="avatar" style="--avatar:' + safeColor(contact.color) + '" aria-hidden="true">' +
          escapeHtml(initials(contact.name)) +
        '</span>' +
        '<span class="contact-pick-name">' + escapeHtml(firstName) + '</span>' +
      '</button>'
    );
  }

  function chipsHtml(values) {
    return values.map(function (value) {
      return '<button class="chip" type="button" data-amount="' + value +
        '" aria-pressed="false">$' + value + '</button>';
    }).join('');
  }

  function buildTransferForm() {
    const isSend = ui.sheetMode === 'send';
    const selectedId = ui.recipient ? ui.recipient.id : null;
    const contacts = state.contacts.map(function (contact) {
      return contactPickerHtml(contact, selectedId);
    }).join('');
    const placeholder = isSend ? "What's it for?" : 'Add a note';

    return (
      '<form class="form" data-form="transfer" novalidate>' +
        '<div>' +
          '<span class="field-label" id="recipient-group-label">' + (isSend ? 'To' : 'From') + '</span>' +
          '<div class="recipient-list" id="recipient-list" role="group" aria-labelledby="recipient-group-label">' +
            contacts +
          '</div>' +
        '</div>' +

        '<div>' +
          '<label class="field-label" for="recipient-input">Or enter a name, $Cashtag, phone, or email</label>' +
          '<input class="input" id="recipient-input" name="recipient" type="text" ' +
            'placeholder="$cashtag, phone, or email" autocomplete="off" autocapitalize="off" ' +
            'spellcheck="false" maxlength="60" aria-describedby="transfer-error">' +
          '<div class="recipient-preview" id="recipient-preview" hidden></div>' +
        '</div>' +

        '<div>' +
          '<label class="field-label" for="amount-input">Amount' +
            (state.hideBalance ? '' : ' <span>\u00b7 ' + formatUSD(state.balance) + ' available</span>') +
          '</label>' +
          '<div class="money-input">' +
            '<span aria-hidden="true">$</span>' +
            '<input id="amount-input" name="amount" type="text" inputmode="decimal" ' +
              'placeholder="0.00" maxlength="10" autocomplete="off" aria-describedby="transfer-error">' +
          '</div>' +
          '<div class="chips" role="group" aria-label="Quick amounts">' + chipsHtml([20, 40, 60, 100]) + '</div>' +
        '</div>' +

        '<div>' +
          '<label class="field-label" for="note-input">Note <span>(optional)</span></label>' +
          '<input class="input" id="note-input" name="note" type="text" placeholder="' + placeholder +
            '" maxlength="80" autocomplete="off">' +
        '</div>' +

        '<p class="form-error" id="transfer-error" role="alert" hidden></p>' +
        '<button class="btn btn-primary btn-block" id="transfer-submit" type="submit">' +
          icon(isSend ? 'arrow-up-right' : 'arrow-down-left') +
          '<span>' + (isSend ? 'Send' : 'Request') + '</span>' +
        '</button>' +
        '<p class="sheet-fine">Demo only. No real money moves.</p>' +
      '</form>'
    );
  }

  function buildCashForm() {
    const isAdd = ui.cashMode === 'add';
    const modeLabel = isAdd ? 'Add Cash' : 'Cash Out';
    const iconName = isAdd ? 'plus' : 'arrow-up-right';

    return (
      '<form class="form" data-form="cash" novalidate>' +
        '<div class="cash-summary">' +
          '<span class="cash-summary-icon">' + icon('bank') + '</span>' +
          '<div><strong>Bank \u2022\u2022\u2022\u2022 4821</strong><span>' +
            (isAdd ? 'Linked bank account' : 'Linked bank account \u00b7 1\u20132 business days') +
          '</span></div>' +
        '</div>' +

        '<div>' +
          '<label class="field-label" for="amount-input">Amount' +
            (!isAdd && !state.hideBalance ? ' <span>\u00b7 ' + formatUSD(state.balance) + ' available</span>' : '') +
          '</label>' +
          '<div class="money-input">' +
            '<span aria-hidden="true">$</span>' +
            '<input id="amount-input" name="amount" type="text" inputmode="decimal" ' +
              'placeholder="0.00" maxlength="10" autocomplete="off" aria-describedby="cash-error">' +
          '</div>' +
          '<div class="chips" role="group" aria-label="Quick amounts">' + chipsHtml([20, 50, 100, 250]) + '</div>' +
        '</div>' +

        '<p class="form-error" id="cash-error" role="alert" hidden></p>' +
        '<button class="btn btn-primary btn-block" id="cash-submit" type="submit">' +
          icon(iconName) + '<span>' + modeLabel + '</span>' +
        '</button>' +
        '<p class="sheet-fine">Demo only. No real bank transfer happens.</p>' +
      '</form>'
    );
  }

  function buildDetailSheet() {
    const tx = state.transactions.find(function (item) {
      return item.id === ui.detailId;
    });

    if (!tx) {
      return (
        '<p class="confirm-copy">This transaction is no longer available.</p>' +
        '<button class="btn btn-secondary btn-block" type="button" data-action="close-sheet">Close</button>'
      );
    }

    const pending = tx.type === 'request' && tx.status === 'pending';
    const completed = tx.status === 'completed';
    const isPerson = tx.category === 'person';
    const rows = [];

    rows.push(['Status', completed ? 'Completed' : 'Pending', completed ? 'status done' : 'status']);

    if (isPerson) {
      const whoLabel = tx.type === 'in' ? 'From' : tx.type === 'out' ? 'To' : 'Requested from';
      rows.push([whoLabel, tx.title + (tx.tag ? ' \u00b7 ' + tx.tag : ''), '']);
    } else {
      rows.push([tx.category === 'bank' ? 'Type' : 'Description', tx.title, '']);
    }

    if (tx.note) rows.push(['Note', tx.note, '']);
    rows.push(['Date', fullDate(tx.createdAt), '']);
    rows.push(['Method', tx.method || 'CashClone balance', '']);
    rows.push(['Transaction ID', displayTxId(tx.id), '']);

    let heading = tx.title;
    if (tx.category === 'card') heading = 'Card purchase';
    else if (isPerson) {
      if (tx.type === 'in') heading = 'Received from ' + tx.title;
      else if (tx.type === 'out') heading = 'Sent to ' + tx.title;
      else heading = 'Request from ' + tx.title;
    }

    return (
      '<div class="detail-hero">' +
        '<span class="tx-icon ' + txIconClass(tx) + '">' + icon(txIcon(tx)) + '</span>' +
        '<div class="detail-amount' + (tx.type === 'in' ? ' positive' : '') + '">' +
          escapeHtml(txAmount(tx)) +
        '</div>' +
        '<div class="detail-title">' + escapeHtml(heading) + '</div>' +
      '</div>' +
      '<dl class="detail-rows">' +
        rows.map(function (row) {
          return '<div class="detail-row"><dt>' + escapeHtml(row[0]) + '</dt><dd' +
            (row[2] ? ' class="' + row[2] + '"' : '') + '>' + escapeHtml(row[1]) + '</dd></div>';
        }).join('') +
      '</dl>' +
      '<div class="detail-actions">' +
        (pending
          ? '<button class="btn btn-danger btn-block" type="button" data-action="cancel-request" data-id="' +
            escapeHtml(tx.id) + '">Cancel request</button>'
          : '') +
        '<button class="btn ' + (pending ? 'btn-secondary' : 'btn-primary') +
          ' btn-block" type="button" data-action="close-sheet">' +
          (pending ? 'Keep request' : 'Done') + '</button>' +
      '</div>'
    );
  }

  function buildResetSheet() {
    return (
      '<p class="confirm-copy">This removes every payment, request, and card change you made in this demo. ' +
        '<strong>Your starting balance and sample activity will come back.</strong> This cannot be undone.</p>' +
      '<div class="detail-actions">' +
        '<button class="btn btn-danger btn-block" type="button" data-action="confirm-reset">Reset wallet</button>' +
        '<button class="btn btn-secondary btn-block" type="button" data-action="close-sheet">Keep my wallet</button>' +
      '</div>'
    );
  }

  function openTransfer(mode, contactId) {
    const chosen = contactId
      ? state.contacts.find(function (contact) { return contact.id === contactId; }) || null
      : null;
    if (ui.closeTimer) {
      window.clearTimeout(ui.closeTimer);
      ui.closeTimer = null;
    }
    ui.recipient = chosen;
    openSheet('transfer', { mode: mode });
  }

  function openCash(mode) {
    ui.recipient = null;
    openSheet('cash', { mode: mode });
  }

  function openTxDetail(id) {
    ui.detailId = id;
    openSheet('detail');
  }

  /* ---------- Forms ---------- */

  function showFormError(id, message) {
    const errorEl = $(id);
    if (!errorEl) return;
    if (!message) {
      errorEl.hidden = true;
      errorEl.innerHTML = '';
      return;
    }
    errorEl.hidden = false;
    errorEl.innerHTML = icon('alert') + '<span>' + escapeHtml(message) + '</span>';
  }

  function syncAmountChips(form) {
    const input = form.querySelector('#amount-input');
    if (!input) return;
    const amount = parseAmount(input.value);
    form.querySelectorAll('.chip').forEach(function (chip) {
      const matches = amount !== null && Number(chip.dataset.amount) === amount;
      chip.setAttribute('aria-pressed', String(matches));
    });
  }

  function updateSubmitLabel(form) {
    const input = form.querySelector('#amount-input');
    if (!input) return;
    const amount = parseAmount(input.value);

    if (form.dataset.form === 'transfer') {
      const btn = form.querySelector('#transfer-submit');
      if (!btn) return;
      const isSend = ui.sheetMode === 'send';
      const base = isSend ? 'Send' : 'Request';
      btn.innerHTML = icon(isSend ? 'arrow-up-right' : 'arrow-down-left') +
        '<span>' + (amount !== null ? base + ' ' + formatUSD(amount) : base) + '</span>';
      return;
    }

    const btn = form.querySelector('#cash-submit');
    if (!btn) return;
    const isAdd = ui.cashMode === 'add';
    const base = isAdd ? 'Add Cash' : 'Cash Out';
    btn.innerHTML = icon(isAdd ? 'plus' : 'arrow-up-right') +
      '<span>' + (amount !== null ? base + ' ' + formatUSD(amount) : base) + '</span>';
  }

  function selectContact(id) {
    const contact = state.contacts.find(function (item) {
      return item.id === id;
    });
    if (!contact) return;

    ui.recipient = contact;
    const list = $('recipient-list');
    if (list) {
      list.querySelectorAll('[data-select-contact]').forEach(function (btn) {
        btn.setAttribute('aria-pressed', String(btn.dataset.selectContact === id));
      });
    }
    const input = $('recipient-input');
    if (input) input.value = '';
    updateRecipientPreview();
    showFormError('transfer-error', '');
  }

  function fillAmount(button) {
    const form = button.closest('form');
    if (!form) return;
    const input = form.querySelector('#amount-input');
    if (!input) return;
    input.value = button.dataset.amount || '';
    syncAmountChips(form);
    updateSubmitLabel(form);
    showFormError(form.dataset.form === 'transfer' ? 'transfer-error' : 'cash-error', '');
  }

  function resolveRecipient(rawText) {
    const text = String(rawText || '').trim();
    if (!text) return null;

    const byTag = state.contacts.find(function (contact) {
      return contact.tag && contact.tag.toLowerCase() === text.toLowerCase();
    });
    if (byTag) return byTag;

    return { id: 'custom', name: text, tag: '', color: '#3f6f4c', custom: true };
  }

  function addTransaction(tx) {
    const record = {
      id: newId('t'),
      status: 'completed',
      category: 'person',
      method: 'CashClone balance',
      createdAt: Date.now(),
      ...tx
    };
    state.transactions.unshift(record);
    return record;
  }

  function handleTransferSubmit(form) {
    const isSend = ui.sheetMode === 'send';
    const rawRecipient = String(form.elements.recipient.value || '').trim();
    const recipient = rawRecipient ? resolveRecipient(rawRecipient) : ui.recipient;
    const amount = parseAmount(form.elements.amount.value);
    const note = String(form.elements.note.value || '').trim().slice(0, 80);
    let error = '';

    if (!recipient) {
      error = isSend
        ? 'Choose a person or enter who to pay.'
        : 'Choose a person or enter who to request from.';
    } else if (amount === null) {
      error = 'Enter an amount greater than $0. Use up to 2 decimal places.';
    } else if (amount > MAX_AMOUNT) {
      error = 'The most you can ' + (isSend ? 'send' : 'request') + ' in one payment is ' +
        formatUSD(MAX_AMOUNT) + '.';
    } else if (isSend && amount > state.balance + 0.000001) {
      error = 'You only have ' + formatUSD(state.balance) + ' available. Add cash or send a smaller amount.';
    }

    if (error) {
      showFormError('transfer-error', error);
      return;
    }

    let successMessage = '';
    if (isSend) {
      state.balance = roundMoney(state.balance - amount);
      addTransaction({
        type: 'out',
        status: 'completed',
        title: recipient.name,
        tag: recipient.tag || '',
        note: note || 'Sent money',
        amount: amount
      });
      successMessage = 'Sent ' + formatUSD(amount) + ' to ' + recipient.name;
    } else {
      addTransaction({
        type: 'request',
        status: 'pending',
        title: recipient.name,
        tag: recipient.tag || '',
        note: note || 'Money request',
        amount: amount,
        method: 'CashClone request'
      });
      successMessage = 'Requested ' + formatUSD(amount) + ' from ' + recipient.name;
    }

    saveState();
    renderAll();
    closeSheet();
    showToast(successMessage);
  }

  function handleCashSubmit(form) {
    const isAdd = ui.cashMode === 'add';
    const amount = parseAmount(form.elements.amount.value);
    let error = '';

    if (amount === null) {
      error = 'Enter an amount greater than $0. Use up to 2 decimal places.';
    } else if (amount > MAX_AMOUNT) {
      error = 'The most you can ' + (isAdd ? 'add' : 'cash out') + ' at once is ' + formatUSD(MAX_AMOUNT) + '.';
    } else if (!isAdd && amount > state.balance + 0.000001) {
      error = 'You only have ' + formatUSD(state.balance) + ' available to cash out.';
    }

    if (error) {
      showFormError('cash-error', error);
      return;
    }

    if (isAdd) {
      state.balance = roundMoney(state.balance + amount);
    } else {
      state.balance = roundMoney(state.balance - amount);
    }

    addTransaction({
      type: isAdd ? 'in' : 'out',
      title: isAdd ? 'Add Cash' : 'Cash Out',
      tag: 'Bank \u2022\u2022\u2022\u2022 4821',
      note: isAdd ? 'From linked bank' : 'To linked bank',
      amount: amount,
      category: 'bank',
      method: 'Bank \u2022\u2022\u2022\u2022 4821'
    });

    saveState();
    renderAll();
    closeSheet();
    setScreen('home');
    showToast(isAdd
      ? formatUSD(amount) + ' added to your balance'
      : formatUSD(amount) + ' cashed out');
  }

  /* ---------- Actions ---------- */

  function setHideBalance(hidden, source) {
    state.hideBalance = Boolean(hidden);
    saveState();
    renderBalance();
    renderProfile();
    if (source === 'profile') {
      const control = document.querySelector('[data-action="toggle-hide-balance"]');
      if (control) control.focus({ preventScroll: true });
    }
    showToast(state.hideBalance ? 'Balance hidden' : 'Balance shown');
  }

  function toggleCardSetting(action) {
    const setting = CARD_ACTIONS[action];
    if (!setting) return;
    state.card[setting.key] = !state.card[setting.key];
    saveState();
    renderCard();
    const control = document.querySelector('[data-action="' + action + '"]');
    if (control) control.focus({ preventScroll: true });
    showToast(state.card[setting.key] ? setting.on : setting.off);
  }

  function cancelRequest(id) {
    const index = state.transactions.findIndex(function (tx) {
      return tx.id === id && tx.type === 'request' && tx.status === 'pending';
    });
    if (index === -1) {
      closeSheet();
      return;
    }
    state.transactions.splice(index, 1);
    saveState();
    renderAll();
    closeSheet();
    showToast('Request canceled');
  }

  function resetWallet() {
    state = defaultState();
    saveState();
    ui.filter = 'all';
    ui.cardDetails = false;
    ui.recipient = null;
    renderAll();
    closeSheet();
    setScreen('home');
    showToast('Demo wallet reset');
  }

  function setFilter(id) {
    if (!FILTERS.some(function (filter) { return filter.id === id; })) return;
    ui.filter = id;
    renderActivity();
    const control = document.querySelector('[data-filter="' + id + '"]');
    if (control) control.focus({ preventScroll: true });
  }

  /* ---------- Events ---------- */

  document.addEventListener('click', function (event) {
    const element = event.target instanceof Element ? event.target.closest('button') : null;
    if (!element || element.disabled) return;
    const data = element.dataset;

    if (data.go) {
      setScreen(data.go);
      return;
    }
    if (data.sendTo) {
      openTransfer('send', data.sendTo);
      return;
    }
    if (data.selectContact) {
      selectContact(data.selectContact);
      return;
    }
    if (data.amount) {
      fillAmount(element);
      return;
    }
    if (data.filter) {
      setFilter(data.filter);
      return;
    }
    if (data.tx) {
      openTxDetail(data.tx);
      return;
    }
    if (data.copy === 'tag') {
      copyText(state.user.tag).then(function (copied) {
        showToast(copied ? 'Cashtag copied' : 'Could not copy. Select the Cashtag and copy it manually.');
      });
      return;
    }
    if (data.sheet) {
      if (data.sheet === 'transfer') openTransfer(data.mode, data.contactId);
      else if (data.sheet === 'cash') openCash(data.mode);
      else if (data.sheet === 'reset') openSheet('reset');
      return;
    }
    if (data.action) {
      if (data.action === 'close-sheet') {
        closeSheet();
      } else if (data.action === 'confirm-reset') {
        resetWallet();
      } else if (data.action === 'cancel-request') {
        cancelRequest(data.id);
      } else if (data.action === 'toggle-hide-balance') {
        setHideBalance(!state.hideBalance, 'profile');
      } else if (CARD_ACTIONS[data.action]) {
        toggleCardSetting(data.action);
      }
    }
  });

  $('toggle-balance').addEventListener('click', function () {
    setHideBalance(!state.hideBalance, 'home');
  });

  $('toggle-card-details').addEventListener('click', function () {
    ui.cardDetails = !ui.cardDetails;
    renderCard();
    $('toggle-card-details').focus({ preventScroll: true });
  });

  $('copy-card-number').addEventListener('click', function () {
    copyText(state.card.number).then(function (copied) {
      showToast(copied ? 'Card number copied' : 'Could not copy the card number. Try again.');
    });
  });

  $('sheet-close').addEventListener('click', closeSheet);

  $('overlay').addEventListener('click', function (event) {
    if (event.target === $('overlay')) closeSheet();
  });

  document.addEventListener('submit', function (event) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.dataset.form) return;
    event.preventDefault();
    if (form.dataset.form === 'transfer') handleTransferSubmit(form);
    else if (form.dataset.form === 'cash') handleCashSubmit(form);
  });

  document.addEventListener('input', function (event) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;

    if (target.id === 'recipient-input') {
      if (ui.recipient && target.value.trim() !== '') {
        ui.recipient = null;
        const list = $('recipient-list');
        if (list) {
          list.querySelectorAll('[data-select-contact]').forEach(function (btn) {
            btn.setAttribute('aria-pressed', 'false');
          });
        }
      }
      updateRecipientPreview();
      showFormError('transfer-error', '');
      return;
    }

    if (target.id === 'amount-input') {
      const form = target.closest('form');
      if (form) {
        syncAmountChips(form);
        updateSubmitLabel(form);
        showFormError(form.dataset.form === 'transfer' ? 'transfer-error' : 'cash-error', '');
      }
      return;
    }

    if (target.id === 'note-input') {
      showFormError('transfer-error', '');
    }
  });

  document.addEventListener('keydown', function (event) {
    const overlay = $('overlay');
    if (overlay.hidden || !ui.activeSheet) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      closeSheet();
      return;
    }

    if (event.key !== 'Tab') return;

    const sheet = $('sheet');
    const focusable = Array.from(sheet.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
    )).filter(function (el) {
      return el.offsetParent !== null;
    });

    if (!focusable.length) {
      event.preventDefault();
      sheet.focus({ preventScroll: true });
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && (document.activeElement === first || document.activeElement === sheet)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  /* ---------- Start ---------- */

  renderAll();
  setScreen('home');
})();
