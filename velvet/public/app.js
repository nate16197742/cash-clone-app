/* Velvet - creator storefront, studio, checkout, and AI writing tools. */
(function () {
  'use strict';

  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const AVATAR_COLORS = ['#7c3f5c', '#8a5738', '#3e5d89', '#6b4a9f', '#8c3f52', '#3f6d60', '#7d5c30'];
  const MAX_TIP = 500;
  const MAX_POST_PRICE = 500;
  const STORE = 'velvet';
  const AI_TOOLS = [
    { id: 'caption', label: 'Caption', icon: 'pen' },
    { id: 'idea', label: 'Post idea', icon: 'sparkles' },
    { id: 'dm', label: 'Fan reply', icon: 'heart' },
    { id: 'pricing', label: 'Pricing help', icon: 'coin' },
    { id: 'bio', label: 'Bio', icon: 'users' }
  ];
  const TOOL_COPY = {
    caption: {
      label: 'Caption',
      prompt: 'What is the post about?',
      placeholder: 'A slow Sunday morning reset with coffee and a journal\u2026',
      audienceLabel: 'Who is it for?',
      audiencePlaceholder: 'Warm lifestyle audience who loves slow living'
    },
    idea: {
      label: 'Post idea',
      prompt: 'What should the idea be about?',
      placeholder: 'My trip to Palm Springs and the little hotel I loved\u2026',
      audienceLabel: 'Who is it for?',
      audiencePlaceholder: 'Members who love travel diaries'
    },
    dm: {
      label: 'Fan reply',
      prompt: 'What is the fan asking about?',
      placeholder: 'A fan asking for free custom photos\u2026',
      audienceLabel: 'Anything else to know?',
      audiencePlaceholder: 'Kind but persistent fan'
    },
    pricing: {
      label: 'Pricing help',
      prompt: 'What are you selling or launching?',
      placeholder: 'My first members-only photo diary and monthly Q&A\u2026',
      audienceLabel: 'Anything else to know?',
      audiencePlaceholder: 'New fans who have not bought anything yet'
    },
    bio: {
      label: 'Bio',
      prompt: 'What should your bio highlight?',
      placeholder: 'Slow living, travel, and creative freedom\u2026',
      audienceLabel: 'Who will read it?',
      audiencePlaceholder: 'New visitors on my storefront'
    }
  };
  const AI_EXAMPLES = {
    caption: {
      topic: 'a slow Sunday morning reset with coffee and a journal',
      audience: 'warm lifestyle audience who loves slow living'
    },
    idea: {
      topic: 'my trip to Palm Springs and the little hotel I loved',
      audience: 'members who love travel diaries'
    },
    dm: {
      topic: 'a fan asking for free custom photos',
      audience: 'kind but persistent fan'
    },
    pricing: {
      topic: 'my first members-only photo diary and monthly Q&A',
      audience: 'new fans who have not bought anything yet'
    },
    bio: {
      topic: 'slow living, travel, and creative freedom',
      audience: 'new visitors on my storefront'
    }
  };
  const COVER_OPTIONS = [
    { type: 'image', value: 'assets/post-ritual.jpg', label: 'Morning ritual' },
    { type: 'image', value: 'assets/post-palm.jpg', label: 'Palm Springs' },
    { type: 'image', value: 'assets/post-studio.jpg', label: 'Studio' },
    { type: 'image', value: 'assets/cover.jpg', label: 'Velvet curtain' },
    { type: 'gradient', value: 'plum', label: 'Plum' },
    { type: 'gradient', value: 'rose', label: 'Rose' },
    { type: 'gradient', value: 'gold', label: 'Gold' },
    { type: 'gradient', value: 'wine', label: 'Wine' }
  ];
  const ACCESS_HINTS = {
    public: 'Anyone who visits your storefront can read this.',
    members: 'Only active members can open this. Everyone else sees a locked post.',
    paid: 'Fans pay once to unlock this post. You keep 85%.'
  };

  const $ = function (id) { return document.getElementById(id); };

  function icon(name, extraClass) {
    return '<svg class="icon' + (extraClass ? ' ' + extraClass : '') +
      '" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
  }

  function escapeHtml(value) {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) { return map[ch]; });
  }

  function formatUSD(value) {
    return usd.format(Number(value) || 0);
  }

  function formatWholeMoney(value) {
    return '$' + Number(value).toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  function chartMoney(value) {
    if (!value) return '';
    return '$' + (Math.round(Number(value) * 10) / 10);
  }

  function formatCount(value) {
    const n = Number(value) || 0;
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'm';
    if (n >= 10000) return Math.round(n / 1000) + 'k';
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return String(n);
  }

  function parseMoney(value) {
    const text = String(value == null ? '' : value).trim();
    if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
    const amount = Number(text);
    if (!Number.isFinite(amount) || amount <= 0) return null;
    return Math.round((amount + Number.EPSILON) * 100) / 100;
  }

  function safeAsset(value) {
    const text = String(value || '');
    return /^assets\/[a-z0-9._-]+$/i.test(text) ? text : '';
  }

  function safeGradient(value) {
    return ['plum', 'rose', 'gold', 'wine'].includes(value) ? value : 'plum';
  }

  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return parts.slice(0, 2).map(function (part) { return part.charAt(0).toUpperCase(); }).join('');
  }

  function colorFor(name) {
    const text = String(name || '');
    let sum = 0;
    for (let i = 0; i < text.length; i += 1) sum = (sum + text.charCodeAt(i)) % 997;
    return AVATAR_COLORS[sum % AVATAR_COLORS.length];
  }

  function relativeTime(timestamp) {
    const time = Number(timestamp) || 0;
    const diff = Date.now() - time;
    if (!time || diff < 0) return 'Just now';
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return minutes + 'm ago';
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + 'h ago';
    const days = Math.floor(hours / 24);
    if (days === 1) return 'Yesterday';
    if (days < 7) return days + 'd ago';
    return new Date(time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function formatDay(timestamp, withYear) {
    const date = new Date(Number(timestamp));
    if (Number.isNaN(date.getTime())) return '';
    const options = { month: 'short', day: 'numeric' };
    if (withYear) options.year = 'numeric';
    return date.toLocaleDateString('en-US', options);
  }

  function formatMonthDay(timestamp) {
    const date = new Date(Number(timestamp));
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  }

  function fullDate(timestamp) {
    const date = new Date(Number(timestamp));
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString('en-US', { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  function paragraphsHtml(text) {
    return String(text || '').split(/\n{2,}/).map(function (block) {
      return '<p>' + escapeHtml(block).replace(/\n/g, '<br>') + '</p>';
    }).join('');
  }

  function firstName(name) {
    return String(name || '').trim().split(/\s+/)[0] || name;
  }

  function currentHourGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }

  /* ---------- Local prefill (identity comes from the signed-in account) ---------- */

  function loadFanProfile() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE + '_fan_profile') || '{}');
      return { name: String(raw.name || ''), email: String(raw.email || '') };
    } catch (error) {
      return { name: '', email: '' };
    }
  }

  function saveFanProfile(profile) {
    try { localStorage.setItem(STORE + '_fan_profile', JSON.stringify(profile)); } catch (error) { /* optional */ }
  }

  let fanProfile = loadFanProfile();

  function defaultAuth() {
    return { mode: 'signin', name: '', email: '', password: '', role: 'fan', creatorCode: '', busy: false, error: '' };
  }

  /* ---------- UI state ---------- */

  function defaultComposer() {
    return { title: '', caption: '', access: 'public', price: '', cover: 'assets/post-ritual.jpg', gradient: null };
  }

  const ui = {
    screen: 'home',
    activeSheet: null,
    sheetData: {},
    closeTimer: null,
    toastTimer: null,
    lastFocused: null,
    checkout: null,
    pendingIntent: null,
    payoutBusy: false,
    auth: defaultAuth(),
    composer: defaultComposer(),
    ai: {
      tool: 'caption',
      topic: '',
      tone: 'warm',
      audience: '',
      suggestions: null,
      source: null,
      model: null,
      loading: false,
      error: null
    }
  };

  let state = null;

  function currentUser() {
    return state && state.user ? state.user : null;
  }

  function isCreator() {
    const user = currentUser();
    return Boolean(user && user.role === 'creator');
  }

  async function api(path, options) {
    const opts = Object.assign({ headers: {} }, options || {});
    if (opts.body && !opts.headers['Content-Type']) opts.headers['Content-Type'] = 'application/json';
    let response;
    try {
      response = await fetch(path, opts);
    } catch (error) {
      throw new Error('Could not reach the Velvet server. Check your connection and try again.');
    }
    let data = null;
    try { data = await response.json(); } catch (error) { data = null; }
    if (!response.ok) {
      throw new Error((data && data.error) || 'Something went wrong. Please try again.');
    }
    return data;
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
    }, 2800);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(String(text));
        return true;
      }
    } catch (error) {
      /* Try the legacy path below. */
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

  /* ---------- Fan access helpers ---------- */

  function fanStatus() {
    const user = currentUser();
    const paid = user ? state.orders.filter(function (order) {
      return order.status === 'paid' && order.fanId === user.id;
    }) : [];
    const activeMember = paid
      .filter(function (order) { return order.kind === 'membership' && order.expiresAt > Date.now(); })
      .sort(function (a, b) { return (b.paidAt || b.createdAt) - (a.paidAt || a.createdAt); })[0] || null;
    const ownedPosts = new Set(paid.filter(function (order) { return order.kind === 'post'; }).map(function (order) { return order.itemId; }));
    return { paid, activeMember, ownedPosts };
  }

  function tierById(id) {
    return state.tiers.find(function (tier) { return tier.id === id; }) || null;
  }

  function postById(id) {
    return state.posts.find(function (post) { return post.id === id; }) || null;
  }

  function isPostUnlocked(post, fan) {
    if (!post || post.status !== 'published') return false;
    if (post.access === 'public') return true;
    if (post.access === 'members') return Boolean(fan.activeMember);
    if (post.access === 'paid') return fan.ownedPosts.has(post.id);
    return false;
  }

  /* ---------- Shared markup ---------- */

  function postArtHtml(post) {
    const cover = safeAsset(post.cover);
    if (cover) return '<img class="post-img" src="' + escapeHtml(cover) + '" alt="" loading="lazy">';
    return '<span class="post-art gradient-' + safeGradient(post.gradient) + '" aria-hidden="true">' +
      '<span class="art-ring"></span><span class="post-art-mark">V</span>' + icon('sparkles', 'art-spark') + '</span>';
  }

  function postBadge(post, unlocked) {
    if (post.access === 'paid') {
      return unlocked
        ? { text: 'Unlocked', cls: 'rose' }
        : { text: formatUSD(post.price), cls: 'gold' };
    }
    if (post.access === 'members') {
      return unlocked ? { text: 'Member', cls: 'rose' } : { text: 'Members', cls: 'gold' };
    }
    return { text: 'Free', cls: 'plain' };
  }

  function postCardHtml(post, fan) {
    const unlocked = isPostUnlocked(post, fan);
    const locked = !unlocked;
    const badge = postBadge(post, unlocked);
    const cta = post.access === 'members'
      ? 'Join to unlock'
      : 'Unlock for ' + formatUSD(post.price);
    const label = locked ? post.title + ' — ' + cta : post.title;

    return (
      '<button class="post-card' + (locked ? ' is-locked' : '') + '" type="button" data-post="' + escapeHtml(post.id) +
      '" aria-label="' + escapeHtml(label) + '">' +
        '<span class="post-media">' + postArtHtml(post) + '</span>' +
        '<span class="post-badge ' + badge.cls + '">' + escapeHtml(badge.text) + '</span>' +
        (locked
          ? '<span class="post-lock"><span class="post-lock-icon">' + icon(post.access === 'members' ? 'lock' : 'lock') + '</span>' +
            '<span class="post-lock-text">' + escapeHtml(cta) + '</span></span>'
          : '') +
        '<span class="post-title">' + escapeHtml(post.title) + '</span>' +
      '</button>'
    );
  }

  function tierCardHtml(tier, activeTierId) {
    const isCurrent = activeTierId === tier.id;
    const label = isCurrent ? 'Your plan' : activeTierId ? 'Switch to ' + tier.name : 'Join ' + tier.name;
    return (
      '<article class="tier-card' + (tier.popular ? ' is-popular' : '') + '">' +
        (tier.popular ? '<span class="tier-ribbon">Most loved</span>' : '') +
        '<h3 class="tier-name">' + escapeHtml(tier.name) + '</h3>' +
        '<div class="tier-price"><span class="tier-amount"><sup>$</sup>' + escapeHtml(String(tier.price)) + '</span><span class="tier-cadence">/ month</span></div>' +
        '<p class="tier-blurb">' + escapeHtml(tier.blurb) + '</p>' +
        '<ul class="perk-list">' + tier.perks.map(function (perk) {
          return '<li>' + icon('check') + '<span>' + escapeHtml(perk) + '</span></li>';
        }).join('') + '</ul>' +
        '<button class="btn ' + (isCurrent ? 'btn-secondary' : 'btn-primary') + ' btn-block tier-cta" type="button" data-join-tier="' +
          escapeHtml(tier.id) + '"' + (isCurrent ? ' disabled' : '') + '>' + escapeHtml(label) + '</button>' +
      '</article>'
    );
  }

  function methodIcon(method) {
    return method === 'crypto' ? 'coin' : 'card';
  }

  /* ---------- Storefront ---------- */

  function renderStorefront() {
    if (!state) return;
    const creator = state.creator;
    const fan = fanStatus();
    const activeTier = fan.activeMember ? tierById(fan.activeMember.itemId) : null;
    const published = state.posts.filter(function (post) { return post.status === 'published'; });
    const avatar = safeAsset(creator.avatar);
    const cover = safeAsset(creator.cover);

    const memberBanner = fan.activeMember
      ? '<div class="member-banner">' +
          '<span class="member-banner-icon">' + icon('sparkles') + '</span>' +
          '<span class="member-banner-text"><strong>You\u2019re a member \u00b7 ' + escapeHtml(activeTier ? activeTier.name : 'Velvet') + '</strong>' +
          '<span>Member posts are open \u00b7 Renews ' + escapeHtml(formatMonthDay(fan.activeMember.expiresAt)) + '</span></span>' +
        '</div>'
      : '';

    const tiersHtml = state.tiers.map(function (tier) {
      return tierCardHtml(tier, fan.activeMember ? fan.activeMember.itemId : null);
    }).join('');

    const postsHtml = published.length
      ? '<div class="post-grid">' + published.map(function (post) { return postCardHtml(post, fan); }).join('') + '</div>'
      : '<div class="panel empty-panel"><span class="empty-icon">' + icon('pen') + '</span><h3>No posts yet</h3><p>Your published posts will appear on your storefront.</p></div>';

    $('storefront').innerHTML =
      '<div class="store">' +
        '<header class="store-cover">' +
          (cover ? '<img class="cover-img" src="' + escapeHtml(cover) + '" alt="">' : '') +
          '<span class="cover-shade" aria-hidden="true"></span>' +
          '<div class="cover-top">' +
            '<div class="brand brand-light"><span class="brand-word">Velvet</span><span class="brand-dot">.</span></div>' +
            '<button class="preview-pill account-pill" type="button" data-go="account" aria-label="Account">' + icon('user') +
              (currentUser() ? '<span class="account-pill-name">' + escapeHtml(firstName(currentUser().name)) + '</span>' : '<span>Sign in</span>') +
            '</button>' +
          '</div>' +
        '</header>' +

        '<section class="profile-block" aria-labelledby="creator-name">' +
          (avatar
            ? '<img class="profile-avatar" src="' + escapeHtml(avatar) + '" alt="' + escapeHtml(creator.name) + '">'
            : '<span class="profile-avatar profile-avatar-fallback">' + escapeHtml(initials(creator.name)) + '</span>') +
          '<div class="profile-name-row">' +
            '<h1 id="creator-name">' + escapeHtml(creator.name) + '</h1>' +
            '<span class="verified" title="Verified creator" aria-label="Verified creator">' + icon('verified') + '</span>' +
          '</div>' +
          '<p class="profile-handle">@' + escapeHtml(creator.handle) + ' \u00b7 ' + escapeHtml(creator.location) + '</p>' +
          '<p class="profile-tagline">\u201c' + escapeHtml(creator.tagline) + '\u201d</p>' +
          '<p class="profile-bio">' + escapeHtml(creator.bio) + '</p>' +
          '<div class="profile-stats">' +
            '<div><strong>' + formatCount(creator.followers) + '</strong><span>followers</span></div>' +
            '<div><strong>' + escapeHtml(String(state.stats.members)) + '</strong><span>members</span></div>' +
            '<div><strong>' + escapeHtml(String(published.length)) + '</strong><span>posts</span></div>' +
          '</div>' +
          memberBanner +
          '<div class="profile-actions">' +
            '<button class="btn btn-primary" type="button" data-action="open-tip">' + icon('gift') + 'Tip ' + escapeHtml(firstName(creator.name)) + '</button>' +
            '<button class="btn btn-secondary" type="button" data-action="share-page">' + icon('share') + 'Share page</button>' +
          '</div>' +
        '</section>' +

        '<section class="store-section" aria-labelledby="tiers-title">' +
          '<div class="section-head"><h2 id="tiers-title">Memberships</h2><span class="section-hint">One payment \u00b7 30 days</span></div>' +
          '<div class="tiers-row">' + tiersHtml + '</div>' +
          '<p class="section-foot">' + icon('shield') + 'Memberships are one-time payments for 30 days of access. Renew anytime.</p>' +
        '</section>' +

        '<section class="store-section" aria-labelledby="posts-title">' +
          '<div class="section-head"><h2 id="posts-title">Latest posts</h2><span class="section-hint">' +
            escapeHtml(String(published.length)) + (published.length === 1 ? ' post' : ' posts') + '</span></div>' +
          postsHtml +
        '</section>' +

        '<p class="store-footer">Pay by <button type="button" class="footer-link" data-action="open-tip">card</button> or crypto \u00b7 ' +
          (state.meta.paymentsMode === 'live' ? 'Secure checkout by Stripe' : 'Demo checkout is on') + '</p>' +
      '</div>';
  }

  /* ---------- Studio ---------- */

  function orderLabel(order) {
    if (order.kind === 'tip') return 'Tip';
    if (order.kind === 'membership') return order.title;
    return 'Paid post: ' + order.title;
  }

  function renderStudio() {
    if (!state) return;
    const stats = state.stats;
    const meta = state.meta;
    const paidOrders = state.orders.filter(function (order) { return order.status === 'paid'; });
    const recent = paidOrders.slice(0, 5);
    const weekTotal = stats.last7Days.reduce(function (sum, day) { return sum + day.total; }, 0);
    const maxDay = Math.max.apply(null, stats.last7Days.map(function (day) { return day.total; }).concat([1]));
    const chartCols = stats.last7Days.map(function (day) {
      const height = day.total > 0 ? Math.max(10, Math.round((day.total / maxDay) * 100)) : 4;
      return (
        '<div class="chart-col' + (day.isToday ? ' is-today' : '') + '">' +
          '<span class="chart-val">' + escapeHtml(chartMoney(day.total)) + '</span>' +
          '<span class="chart-bar-wrap"><span class="chart-bar" style="height:' + height + '%"></span></span>' +
          '<span class="chart-day">' + escapeHtml(day.label) + '</span>' +
        '</div>'
      );
    }).join('');
    const chartLabel = 'Net earnings for the last 7 days: ' + stats.last7Days.map(function (day) {
      return day.label + ' ' + formatUSD(day.total);
    }).join(', ');

    const supportersHtml = recent.length
      ? recent.map(function (order) {
          return (
            '<div class="support-row">' +
              '<span class="mini-avatar" style="background:' + colorFor(order.fanName) + '" aria-hidden="true">' + escapeHtml(initials(order.fanName)) + '</span>' +
              '<span class="support-main"><strong>' + escapeHtml(order.fanName) + '</strong>' +
                '<span>' + escapeHtml(orderLabel(order)) + ' \u00b7 ' + escapeHtml(relativeTime(order.paidAt || order.createdAt)) + '</span></span>' +
              '<span class="support-right"><strong>+' + escapeHtml(formatUSD(order.amount)) + '</strong>' +
                '<span class="method-tag">' + icon(methodIcon(order.method)) + (order.method === 'crypto' ? 'Crypto' : 'Card') + '</span></span>' +
            '</div>'
          );
        }).join('')
      : '<div class="empty-inline"><p>No payments yet. Share your storefront to get your first supporter.</p></div>';

    const contentHtml = state.posts.length
      ? state.posts.map(function (post) {
          const cover = safeAsset(post.cover);
          const thumb = cover
            ? '<img src="' + escapeHtml(cover) + '" alt="">'
            : '<span class="gradient-' + safeGradient(post.gradient) + '"></span>';
          const isDraft = post.status === 'draft';
          let accessText = 'Free';
          let accessCls = '';
          if (post.access === 'members') { accessText = 'Members'; accessCls = 'pill-gold'; }
          if (post.access === 'paid') { accessText = formatUSD(post.price); accessCls = 'pill-gold'; }
          if (isDraft) { accessText = 'Draft'; accessCls = 'pill-draft'; }
          const metaLine = isDraft
            ? 'Draft \u00b7 Not on storefront \u00b7 Saved ' + relativeTime(post.createdAt)
            : (post.access === 'public' ? 'Public' : post.access === 'members' ? 'Members only' : 'Paid post') +
              ' \u00b7 ' + formatCount(post.views) + ' views \u00b7 ' + formatCount(post.likes) + ' likes';
          return (
            '<div class="content-row">' +
              '<span class="content-thumb" aria-hidden="true">' + thumb + '</span>' +
              '<span class="content-main"><strong>' + escapeHtml(post.title) + '</strong><span>' + escapeHtml(metaLine) + '</span></span>' +
              '<span class="content-side"><span class="pill ' + accessCls + '">' + escapeHtml(accessText) + '</span></span>' +
            '</div>'
          );
        }).join('')
      : '<div class="empty-inline"><p>No drafts or posts yet. Create your first post from the Create tab.</p></div>';

    $('studio').innerHTML =
      '<header class="page-head">' +
        '<div class="eyebrow-row"><p class="eyebrow">Creator studio</p>' +
          '<span class="head-tools"><span class="live-pill"><span class="live-dot"></span>Storefront live</span>' +
          '<button class="mini-btn" type="button" data-action="logout">Sign out</button></span></div>' +
        '<h1>' + currentHourGreeting() + ', ' + escapeHtml(firstName(state.creator.name)) + '.</h1>' +
        '<p class="page-sub">A quiet look at how your little world is growing.</p>' +
      '</header>' +

      '<section class="stat-feature" aria-label="Available balance">' +
        '<div class="stat-feature-copy">' +
          '<span class="stat-label">Available to withdraw</span>' +
          '<strong class="stat-feature-value">' + escapeHtml(formatUSD(stats.available)) + '</strong>' +
          '<span class="stat-note">' + (stats.available > 0 ? 'Ready for your next payout' : 'Your earnings will appear here') + '</span>' +
        '</div>' +
        '<button class="btn btn-dark btn-small" type="button" data-go="wallet">Wallet ' + icon('arrow-right') + '</button>' +
      '</section>' +

      '<div class="stat-strip">' +
        '<div class="stat-mini"><span>This month</span><strong>' + escapeHtml(formatUSD(stats.thisMonth)) + '</strong></div>' +
        '<div class="stat-mini"><span>Members</span><strong>' + escapeHtml(String(stats.members)) + '</strong></div>' +
        '<div class="stat-mini"><span>Total earned</span><strong>' + escapeHtml(formatUSD(stats.lifetime)) + '</strong></div>' +
      '</div>' +

      '<section class="panel chart-card" aria-labelledby="chart-title">' +
        '<div class="panel-head">' +
          '<div><h2 id="chart-title">Last 7 days</h2><p>Net earnings after Velvet\u2019s ' + escapeHtml(String(meta.feeRate)) + '% fee</p></div>' +
          '<strong>' + escapeHtml(formatUSD(weekTotal)) + '</strong>' +
        '</div>' +
        '<div class="chart-cols" role="img" aria-label="' + escapeHtml(chartLabel) + '">' + chartCols + '</div>' +
      '</section>' +

      '<div class="section-head"><h2>Recent supporters</h2><span class="section-hint">' +
        escapeHtml(String(stats.paidOrders)) + (stats.paidOrders === 1 ? ' payment' : ' payments') + '</span></div>' +
      '<div class="panel">' + supportersHtml + '</div>' +

      '<div class="section-head"><h2>Your content</h2><button class="link-btn" type="button" data-go="create">New post</button></div>' +
      '<div class="panel">' + contentHtml + '</div>';
  }

  /* ---------- Create / composer ---------- */

  function coverPickerHtml(composer) {
    return COVER_OPTIONS.map(function (option) {
      const selected = option.type === 'image'
        ? composer.cover === option.value
        : composer.gradient === option.value && !composer.cover;
      const thumb = option.type === 'image'
        ? '<img src="' + escapeHtml(option.value) + '" alt="">'
        : '<span class="gradient-' + safeGradient(option.value) + '"><span class="cover-mark">V</span></span>';
      return (
        '<button class="cover-option' + (selected ? ' is-selected' : '') + '" type="button" data-cover-kind="' + option.type +
        '" data-cover-value="' + escapeHtml(option.value) + '" aria-pressed="' + String(selected) + '" aria-label="' + escapeHtml(option.label) + ' cover">' +
          thumb + '<span class="cover-option-label">' + escapeHtml(option.label) + '</span>' +
        '</button>'
      );
    }).join('');
  }

  function renderCreate() {
    if (!state) return;
    const composer = ui.composer;
    $('create').innerHTML =
      '<header class="page-head">' +
        '<p class="eyebrow">Velvet \u00b7 Composer</p>' +
        '<h1>Create a post</h1>' +
        '<p class="page-sub">Share something worth paying attention to. It goes straight to your storefront.</p>' +
      '</header>' +

      '<form class="panel composer" id="composer-form" data-form="post" novalidate>' +
        '<div class="field">' +
          '<label class="field-label" for="post-title">Title</label>' +
          '<input class="input" id="post-title" name="title" type="text" maxlength="90" placeholder="Give it a title\u2026" autocomplete="off" value="' + escapeHtml(composer.title) + '">' +
        '</div>' +
        '<div class="field">' +
          '<div class="label-row"><label class="field-label" for="post-caption">Caption</label>' +
            '<button class="ai-inline-btn" type="button" data-action="draft-with-ai">' + icon('sparkles') + 'Draft with AI</button></div>' +
          '<textarea class="input textarea" id="post-caption" name="caption" rows="6" maxlength="2000" placeholder="Tell the story\u2026">' + escapeHtml(composer.caption) + '</textarea>' +
          '<div class="field-meta"><span id="caption-count">' + composer.caption.length.toLocaleString('en-US') + ' / 2,000</span><span>Line breaks are kept</span></div>' +
        '</div>' +
        '<div class="field">' +
          '<span class="field-label" id="cover-label">Cover</span>' +
          '<div class="cover-picker" role="group" aria-labelledby="cover-label">' + coverPickerHtml(composer) + '</div>' +
        '</div>' +
        '<div class="field">' +
          '<span class="field-label" id="access-label">Who can see this?</span>' +
          '<div class="access-row" role="group" aria-labelledby="access-label">' +
            '<button class="access-chip" type="button" data-access="public" aria-pressed="' + String(composer.access === 'public') + '">' + icon('globe') + '<span>Public</span></button>' +
            '<button class="access-chip" type="button" data-access="members" aria-pressed="' + String(composer.access === 'members') + '">' + icon('users') + '<span>Members</span></button>' +
            '<button class="access-chip" type="button" data-access="paid" aria-pressed="' + String(composer.access === 'paid') + '">' + icon('lock') + '<span>Paid</span></button>' +
          '</div>' +
          '<p class="field-hint" id="access-hint">' + escapeHtml(ACCESS_HINTS[composer.access]) + '</p>' +
        '</div>' +
        '<div class="field" id="paid-price-field"' + (composer.access === 'paid' ? '' : ' hidden') + '>' +
          '<label class="field-label" for="post-price">Price to unlock</label>' +
          '<div class="money-input money-input-small"><span aria-hidden="true">$</span>' +
            '<input id="post-price" name="price" type="text" inputmode="decimal" maxlength="7" placeholder="8.00" autocomplete="off" value="' + escapeHtml(composer.price) + '">' +
          '</div>' +
          '<p class="field-hint">One-time unlock. Fans keep access to the post after they buy it.</p>' +
        '</div>' +
        '<p class="form-error" id="composer-error" role="alert" hidden></p>' +
        '<div class="composer-actions">' +
          '<button class="btn btn-secondary" type="button" data-action="save-draft">Save draft</button>' +
          '<button class="btn btn-primary" type="submit">' + icon('arrow-right') + 'Publish post</button>' +
        '</div>' +
        '<p class="sheet-fine">Velvet keeps ' + escapeHtml(String(state.meta.feeRate)) + '% of each paid post and membership.</p>' +
      '</form>' +

      '<p class="composer-tip">' + icon('sparkles') + '<span>Not sure what to say? <button class="footer-link" type="button" data-go="ai">Open Velvet AI</button> for captions, ideas, and more.</span></p>';
  }

  function accessHint(access) {
    return ACCESS_HINTS[access] || ACCESS_HINTS.public;
  }

  function syncComposer() {
    const title = $('post-title');
    if (title) ui.composer.title = title.value;
    const caption = $('post-caption');
    if (caption) ui.composer.caption = caption.value;
    const price = $('post-price');
    if (price) ui.composer.price = price.value;
  }

  function updateAccessUI() {
    document.querySelectorAll('[data-access]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.dataset.access === ui.composer.access));
    });
    const priceField = $('paid-price-field');
    if (priceField) priceField.hidden = ui.composer.access !== 'paid';
    const hint = $('access-hint');
    if (hint) hint.textContent = accessHint(ui.composer.access);
    if (ui.composer.access === 'paid') {
      const price = $('post-price');
      if (price) price.focus({ preventScroll: true });
    }
  }

  function updateCoverUI() {
    document.querySelectorAll('[data-cover-kind]').forEach(function (btn) {
      const selected = btn.dataset.coverKind === 'image'
        ? ui.composer.cover === btn.dataset.coverValue
        : ui.composer.gradient === btn.dataset.coverValue && !ui.composer.cover;
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-pressed', String(selected));
    });
  }

  function showComposerError(message) {
    const el = $('composer-error');
    if (!el) return;
    if (!message) {
      el.hidden = true;
      el.innerHTML = '';
      return;
    }
    el.hidden = false;
    el.innerHTML = icon('alert') + '<span>' + escapeHtml(message) + '</span>';
  }

  async function submitPost(action) {
    syncComposer();
    const composer = ui.composer;
    const title = composer.title.trim();
    const caption = composer.caption.trim();
    let error = '';

    if (title.length < 3) error = 'Add a title with at least 3 characters.';
    else if (action === 'published' && caption.length < 10) error = 'Write a caption with at least 10 characters before publishing.';
    else if (composer.access === 'paid') {
      const price = parseMoney(composer.price);
      if (price === null) error = 'Enter a price greater than $0 with up to 2 decimals.';
      else if (price > MAX_POST_PRICE) error = 'Paid posts can cost up to ' + formatUSD(MAX_POST_PRICE) + '.';
    }
    if (error) {
      showComposerError(error);
      return;
    }

    showComposerError('');
    const draftBtn = document.querySelector('[data-action="save-draft"]');
    const publishBtn = document.querySelector('#composer-form button[type="submit"]');
    if (draftBtn) draftBtn.disabled = true;
    if (publishBtn) publishBtn.disabled = true;

    try {
      const response = await api('/api/posts', {
        method: 'POST',
        body: JSON.stringify({
          title,
          caption: composer.caption,
          access: composer.access,
          price: composer.access === 'paid' ? composer.price : 0,
          cover: composer.cover || null,
          gradient: composer.cover ? null : (composer.gradient || 'rose'),
          status: action === 'draft' ? 'draft' : 'published'
        })
      });
      state = response.state;
      ui.composer = defaultComposer();
      renderAll();
      setScreen('create');
      showToast(action === 'draft' ? 'Draft saved to your studio.' : 'Post published to your storefront.');
    } catch (error) {
      showComposerError(error.message);
      if (draftBtn) draftBtn.disabled = false;
      if (publishBtn) publishBtn.disabled = false;
    }
  }

  /* ---------- AI studio ---------- */

  function syncAiFields() {
    const topic = $('ai-topic');
    if (topic) ui.ai.topic = topic.value;
    const tone = $('ai-tone');
    if (tone) ui.ai.tone = tone.value;
    const audience = $('ai-audience');
    if (audience) ui.ai.audience = audience.value;
  }

  function resetAiOutput() {
    ui.ai.suggestions = null;
    ui.ai.source = null;
    ui.ai.model = null;
    ui.ai.error = null;
    ui.ai.loading = false;
  }

  function aiResultHtml() {
    const ai = ui.ai;
    const copy = TOOL_COPY[ai.tool] || TOOL_COPY.caption;

    if (ai.loading) {
      return (
        '<div class="panel ai-loading" role="status">' +
          '<span class="spinner" aria-hidden="true"></span>' +
          '<div><strong>Velvet AI is writing\u2026</strong><p>Three ' + escapeHtml(copy.label.toLowerCase()) + ' options for \u201c' + escapeHtml(ui.ai.topic.trim().slice(0, 60)) + '\u201d</p></div>' +
        '</div>'
      );
    }

    if (ai.error) {
      return (
        '<div class="panel ai-error" role="alert">' +
          '<span class="ai-error-icon">' + icon('alert') + '</span>' +
          '<div><strong>That draft did not come through</strong><p>' + escapeHtml(ai.error) + '</p>' +
          '<button class="mini-btn" type="button" data-action="ai-example">Try an example</button></div>' +
        '</div>'
      );
    }

    if (!ai.suggestions || !ai.suggestions.length) {
      return (
        '<div class="panel ai-empty">' +
          '<span class="ai-empty-icon">' + icon('sparkles') + '</span>' +
          '<h3>Your drafts will land here</h3>' +
          '<p>Pick a tool, add a little context, and let Velvet AI write three options in your voice.</p>' +
        '</div>'
      );
    }

    const canUse = ai.tool !== 'dm' && ai.tool !== 'pricing';
    const cards = ai.suggestions.map(function (suggestion, index) {
      return (
        '<article class="suggestion-card">' +
          '<div class="suggestion-top">' +
            '<span class="suggestion-num">' + String(index + 1).padStart(2, '0') + '</span>' +
            '<div class="suggestion-actions">' +
              '<button class="mini-btn" type="button" data-copy-suggestion="' + index + '">' + icon('copy') + 'Copy</button>' +
              (canUse
                ? '<button class="mini-btn accent" type="button" data-use-suggestion="' + index + '">Use in post ' + icon('arrow-right') + '</button>'
                : '') +
            '</div>' +
          '</div>' +
          '<p class="suggestion-text">' + escapeHtml(suggestion).replace(/\n/g, '<br>') + '</p>' +
        '</article>'
      );
    }).join('');

    const footnote = ai.source === 'live'
      ? icon('sparkles') + '<span>Drafted by ' + escapeHtml(ai.model || 'Baseten AI') + ' through Baseten. Edit before you publish.</span>'
      : icon('sparkles') + '<span>You\u2019re using the offline demo writer. Add <code>BASETEN_API_KEY</code> on the server for live Baseten AI.</span>';

    return (
      '<div class="ai-result-head">' +
        '<h2>' + ai.suggestions.length + ' drafts</h2>' +
        '<span class="source-pill ' + (ai.source === 'live' ? 'live' : 'demo') + '">' +
          (ai.source === 'live' ? 'Live AI' : 'Demo writer') + '</span>' +
      '</div>' +
      '<div class="suggestion-list">' + cards + '</div>' +
      '<p class="ai-footnote">' + footnote + '</p>'
    );
  }

  function renderAI() {
    if (!state) return;
    const ai = ui.ai;
    const copy = TOOL_COPY[ai.tool] || TOOL_COPY.caption;
    const live = state.meta.aiMode === 'live';

    const toolPills = AI_TOOLS.map(function (tool) {
      return (
        '<button class="tool-pill" type="button" data-ai-tool="' + tool.id + '" aria-pressed="' + String(ai.tool === tool.id) + '">' +
          icon(tool.icon) + '<span>' + escapeHtml(tool.label) + '</span>' +
        '</button>'
      );
    }).join('');

    const toneOptions = [
      { id: 'warm', label: 'Warm' },
      { id: 'bold', label: 'Bold' },
      { id: 'playful', label: 'Playful' },
      { id: 'luxe', label: 'Cinematic' }
    ].map(function (tone) {
      return '<option value="' + tone.id + '"' + (ai.tone === tone.id ? ' selected' : '') + '>' + escapeHtml(tone.label) + '</option>';
    }).join('');

    $('ai').innerHTML =
      '<header class="page-head">' +
        '<div class="eyebrow-row"><p class="eyebrow">Creator assistant</p>' +
          '<span class="mode-badge ' + (live ? 'live' : 'demo') + '">' + (live ? 'Live AI' : 'Demo writer') + '</span></div>' +
        '<h1>Velvet <em>AI</em></h1>' +
        '<p class="page-sub">A writing partner for captions, post ideas, fan replies, pricing, and your bio. It drafts. You decide.</p>' +
      '</header>' +

      '<div class="tool-rail" role="group" aria-label="AI tools">' + toolPills + '</div>' +

      '<form class="panel ai-form" data-form="ai" novalidate>' +
        '<div class="field">' +
          '<label class="field-label" for="ai-topic">' + escapeHtml(copy.prompt) + '</label>' +
          '<textarea class="input textarea" id="ai-topic" name="topic" rows="3" maxlength="300" placeholder="' + escapeHtml(copy.placeholder) + '">' + escapeHtml(ai.topic) + '</textarea>' +
        '</div>' +
        '<div class="ai-fields">' +
          '<div class="field">' +
            '<label class="field-label" for="ai-tone">Voice</label>' +
            '<select class="input select" id="ai-tone" name="tone">' + toneOptions + '</select>' +
          '</div>' +
          '<div class="field">' +
            '<label class="field-label" for="ai-audience">' + escapeHtml(copy.audienceLabel) + ' <span>(optional)</span></label>' +
            '<input class="input" id="ai-audience" name="audience" type="text" maxlength="120" placeholder="' + escapeHtml(copy.audiencePlaceholder) + '" autocomplete="off" value="' + escapeHtml(ai.audience) + '">' +
          '</div>' +
        '</div>' +
        '<div class="ai-form-actions">' +
          '<button class="btn btn-secondary btn-compact" type="button" data-action="ai-example">Try an example</button>' +
          '<button class="btn btn-primary" type="submit"' + (ai.loading ? ' disabled' : '') + '>' + icon('sparkles') +
            (ai.loading ? 'Writing\u2026' : 'Generate 3 drafts') + '</button>' +
        '</div>' +
      '</form>' +

      '<div id="ai-result" class="ai-result" tabindex="-1">' + aiResultHtml() + '</div>' +

      '<p class="ai-disclosure">' + icon('shield') + '<span>' + (live
        ? 'Live AI runs through Baseten (' + escapeHtml(state.meta.aiModel) + '). Check every draft before you publish or send it.'
        : 'The offline demo writer creates template-based drafts on this server. Add BASETEN_API_KEY for live Baseten AI.') + '</span></p>';
  }

  async function handleAiSubmit(form) {
    syncAiFields();
    if (ui.ai.topic.trim().length < 2) {
      ui.ai.error = 'Tell Velvet AI what you want to write about.';
      ui.ai.suggestions = null;
      ui.ai.loading = false;
      renderAI();
      const topic = $('ai-topic');
      if (topic) topic.focus({ preventScroll: true });
      return;
    }

    ui.ai.loading = true;
    ui.ai.error = null;
    ui.ai.suggestions = null;
    ui.ai.source = null;
    renderAI();

    try {
      const response = await api('/api/ai/generate', {
        method: 'POST',
        body: JSON.stringify({
          tool: ui.ai.tool,
          topic: ui.ai.topic,
          tone: ui.ai.tone,
          audience: ui.ai.audience
        })
      });
      ui.ai.loading = false;
      ui.ai.suggestions = response.suggestions;
      ui.ai.source = response.source;
      ui.ai.model = response.model;
      ui.ai.error = null;
      renderAI();
      const result = $('ai-result');
      if (result) result.focus({ preventScroll: true });
    } catch (error) {
      ui.ai.loading = false;
      ui.ai.error = error.message;
      ui.ai.suggestions = null;
      renderAI();
      const result = $('ai-result');
      if (result) result.focus({ preventScroll: true });
    }
  }

  function useSuggestionInComposer(index) {
    if (!ui.ai.suggestions || !ui.ai.suggestions[index]) return;
    syncAiFields();
    const suggestion = ui.ai.suggestions[index];
    if (!ui.composer.title.trim()) {
      const raw = ui.ai.topic.trim().slice(0, 60);
      ui.composer.title = raw.charAt(0).toUpperCase() + raw.slice(1);
    }
    ui.composer.caption = suggestion;
    setScreen('create');
    renderCreate();
    const caption = $('post-caption');
    if (caption) caption.focus({ preventScroll: true });
    showToast('Added to your post composer.');
  }

  /* ---------- Wallet ---------- */

  function renderWallet() {
    if (!state) return;
    const stats = state.stats;
    const meta = state.meta;
    const live = meta.paymentsMode === 'live';
    const payouts = state.payouts;

    const payoutRows = payouts.length
      ? payouts.map(function (payout) {
          return (
            '<div class="payout-row">' +
              '<span class="row-icon">' + icon('bank') + '</span>' +
              '<span class="row-main"><strong>Payout \u00b7 ' + escapeHtml(payout.ref) + '</strong>' +
                '<span>' + escapeHtml(formatDay(payout.createdAt, true)) + ' \u00b7 ' + escapeHtml(payout.note || 'Manual payout') + '</span></span>' +
              '<span class="row-right"><strong>' + escapeHtml(formatUSD(payout.amount)) + '</strong><span class="pill pill-green">Paid</span></span>' +
            '</div>'
          );
        }).join('')
      : '<div class="empty-inline"><p>No payouts recorded yet. Your first payout will appear here.</p></div>';

    const setupNote = live
      ? '<p class="live-note">' + icon('shield') + '<span>Live payments run through Stripe Checkout. Crypto payments need the Crypto payment method enabled in your Stripe Dashboard. Payouts here are a manual ledger; send money with your normal Stripe payout settings.</span></p>'
      : '<div class="setup-note">' +
          '<span class="setup-icon">' + icon('sparkles') + '</span>' +
          '<div><strong>Demo checkout is on</strong>' +
          '<p>Card and crypto payments are simulated. To accept real payments, add <code>STRIPE_SECRET_KEY</code> and set <code>PAYMENTS_MODE=live</code> in <code>velvet/.env</code>, then restart. Card and crypto both use Stripe Checkout; crypto must be enabled in your Stripe Dashboard. For live AI, add <code>BASETEN_API_KEY</code>.</p></div>' +
        '</div>';

    $('wallet').innerHTML =
      '<header class="page-head">' +
        '<div class="eyebrow-row"><p class="eyebrow">Velvet \u00b7 Wallet</p><button class="mini-btn" type="button" data-action="logout">Sign out</button></div>' +
        '<h1>Your earnings</h1>' +
        '<p class="page-sub">Money from memberships, paid posts, and tips \u2014 all in one place.</p>' +
      '</header>' +

      '<section class="wallet-hero" aria-label="Wallet balance">' +
        '<div class="wallet-top"><span>Available to withdraw</span><span class="wallet-pill">' + (live ? 'Live ledger' : 'Demo balance') + '</span></div>' +
        '<div class="wallet-amount">' + escapeHtml(formatUSD(stats.available)) + '</div>' +
        '<p class="wallet-note">Velvet keeps ' + escapeHtml(String(meta.feeRate)) + '% of each sale. You keep the rest.</p>' +
        '<div class="wallet-split">' +
          '<div><span>Total earned</span><strong>' + escapeHtml(formatUSD(stats.lifetime)) + '</strong></div>' +
          '<div><span>Paid out</span><strong>' + escapeHtml(formatUSD(stats.payoutsTotal)) + '</strong></div>' +
        '</div>' +
        '<button class="btn btn-light btn-block" type="button" data-action="open-payout"' + (stats.available <= 0 ? ' disabled' : '') + '>' +
          icon('bank') + '<span>' + (stats.available > 0 ? 'Record payout \u00b7 ' + escapeHtml(formatUSD(stats.available)) : 'No balance to withdraw') + '</span>' +
        '</button>' +
      '</section>' +

      '<div class="section-head"><h2>Payment methods</h2><span class="section-hint">Card + crypto</span></div>' +
      '<div class="panel">' +
        '<div class="method-row">' +
          '<span class="row-icon rose">' + icon('card') + '</span>' +
          '<span class="row-main"><strong>Card payments</strong><span>' + (live ? 'Stripe Checkout \u00b7 Visa, MC, Amex' : 'Demo card checkout') + '</span></span>' +
          '<span class="status-badge ' + (live ? 'live' : 'demo') + '"><span class="status-dot"></span>' + (live ? 'Live' : 'Demo') + '</span>' +
        '</div>' +
        '<div class="method-row">' +
          '<span class="row-icon gold">' + icon('coin') + '</span>' +
          '<span class="row-main"><strong>Crypto payments</strong><span>' + (live ? 'Stripe Crypto \u00b7 USDC stablecoin' : 'Simulated USDC, ETH, BTC invoices') + '</span></span>' +
          '<span class="status-badge ' + (live ? 'live' : 'demo') + '"><span class="status-dot"></span>' + (live ? 'Live' : 'Demo') + '</span>' +
        '</div>' +
      '</div>' +
      setupNote +

      '<div class="section-head"><h2>Payout history</h2><span class="section-hint">' + payouts.length + (payouts.length === 1 ? ' payout' : ' payouts') + '</span></div>' +
      '<div class="panel">' + payoutRows + '</div>' +
      '<p class="wallet-foot">A payout entry moves your available balance into payout history. It does not send money to your bank automatically.</p>';
  }

  /* ---------- Account & authentication ---------- */

  function ensureSignedIn(intent) {
    if (currentUser()) return true;
    ui.pendingIntent = intent || null;
    ui.auth = defaultAuth();
    setScreen('account');
    renderAccount();
    const email = $('auth-email');
    if (email) email.focus({ preventScroll: true });
    showToast('Sign in to continue.');
    return false;
  }

  function focusAuthError(message) {
    ui.auth.error = message || '';
    ui.auth.busy = false;
    renderAccount();
    const el = $('auth-error');
    if (el) el.scrollIntoView({ block: 'nearest' });
  }

  function afterAuth(nextState, message) {
    state = nextState;
    const user = currentUser();
    if (user) fanProfile = { name: user.name, email: user.email };
    saveFanProfile(fanProfile);
    ui.auth = defaultAuth();
    const intent = ui.pendingIntent;
    ui.pendingIntent = null;
    renderAll();
    if (intent) {
      setScreen('home');
      openPayment(intent);
    } else {
      setScreen(user && user.role === 'creator' ? 'studio' : 'home');
    }
    showToast(message);
  }

  async function handleAuthSubmit(form) {
    if (ui.auth.busy) return;
    const mode = ui.auth.mode === 'signup' ? 'signup' : 'signin';
    const name = String(form.elements.name ? form.elements.name.value : ui.auth.name || '').trim();
    const email = String(form.elements.email.value || '').trim();
    const password = String(form.elements.password.value || '');
    const code = String(form.elements.creatorCode ? form.elements.creatorCode.value : ui.auth.creatorCode || '').trim();
    ui.auth.name = name;
    ui.auth.email = email;
    ui.auth.password = password;
    ui.auth.creatorCode = code;

    let error = '';
    if (mode === 'signup' && name.length < 2) error = 'Enter your name.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) error = 'Enter a valid email address.';
    else if (!password) error = 'Enter your password.';
    else if (mode === 'signup' && password.length < 8) error = 'Use a password with at least 8 characters.';
    else if (mode === 'signup' && ui.auth.role === 'creator' && state.meta.creatorSetupCodeRequired && !code) error = 'Enter the creator setup code.';
    if (error) {
      focusAuthError(error);
      return;
    }

    ui.auth.busy = true;
    ui.auth.error = '';
    renderAccount();
    const payload = mode === 'signup'
      ? {
          name: name,
          email: email,
          password: password,
          role: state.meta.creatorSetupOpen && ui.auth.role === 'creator' ? 'creator' : 'fan',
          creatorCode: code
        }
      : { email: email, password: password };

    try {
      const response = await api(mode === 'signup' ? '/api/auth/register' : '/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      const user = response.user;
      afterAuth(response.state, mode === 'signup'
        ? 'Welcome to Velvet, ' + firstName(user.name) + '.'
        : 'Signed in as ' + firstName(user.name) + '.');
    } catch (error) {
      focusAuthError(error.message);
    }
  }

  async function demoLogin(role) {
    if (!state || !state.meta.demoAccounts) return;
    const account = state.meta.demoAccounts[role];
    if (!account) return;
    ui.auth = defaultAuth();
    ui.auth.busy = true;
    renderAccount();
    try {
      const response = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: account.email, password: account.password })
      });
      afterAuth(response.state, 'Signed in as ' + firstName(response.user.name) + '.');
    } catch (error) {
      focusAuthError(error.message);
    }
  }

  async function handleLogout() {
    try {
      const response = await api('/api/auth/logout', { method: 'POST', body: JSON.stringify({}) });
      state = response.state;
      ui.auth = defaultAuth();
      ui.pendingIntent = null;
      ui.composer = defaultComposer();
      ui.checkout = null;
      resetAiOutput();
      setScreen('home');
      renderAll();
      showToast('You are signed out.');
    } catch (error) {
      showToast(error.message);
    }
  }

  function renderTabs() {
    const creator = isCreator();
    document.querySelectorAll('.tab').forEach(function (tab) {
      const creatorOnly = tab.dataset.role === 'creator';
      const fanOnly = tab.dataset.role === 'fan';
      tab.hidden = (creatorOnly && !creator) || (fanOnly && creator);
    });
    const bar = $('tabbar');
    if (bar) bar.style.gridTemplateColumns = 'repeat(' + (creator ? 5 : 2) + ', 1fr)';
  }

  function renderAuth() {
    const auth = ui.auth;
    const meta = state.meta;
    const signup = auth.mode === 'signup';
    const demo = meta.demoAccounts;
    const setupOpen = Boolean(meta.creatorSetupOpen);
    const creatorRole = setupOpen && auth.role === 'creator';

    const fields =
      (signup
        ? '<div class="field"><label class="field-label" for="auth-name">Name</label>' +
          '<input class="input" id="auth-name" name="name" type="text" maxlength="60" placeholder="Alex Morgan" autocomplete="name" value="' + escapeHtml(auth.name) + '"></div>'
        : '') +
      '<div class="field"><label class="field-label" for="auth-email">Email</label>' +
        '<input class="input" id="auth-email" name="email" type="email" maxlength="120" placeholder="you@example.com" autocomplete="email" value="' + escapeHtml(auth.email) + '"></div>' +
      '<div class="field"><label class="field-label" for="auth-password">Password</label>' +
        '<input class="input" id="auth-password" name="password" type="password" maxlength="200" placeholder="' + (signup ? 'At least 8 characters' : 'Your password') + '" autocomplete="' + (signup ? 'new-password' : 'current-password') + '" value="' + escapeHtml(auth.password) + '"></div>' +
      (signup && setupOpen
        ? '<div class="field"><span class="field-label" id="auth-role-label">Account type</span>' +
          '<div class="access-row auth-role" role="group" aria-labelledby="auth-role-label">' +
            '<button class="access-chip" type="button" data-auth-role="fan" aria-pressed="' + String(!creatorRole) + '">' + icon('heart') + '<span>Fan</span></button>' +
            '<button class="access-chip" type="button" data-auth-role="creator" aria-pressed="' + String(creatorRole) + '">' + icon('sparkles') + '<span>Creator</span></button>' +
          '</div>' +
          '<p class="field-hint">' + (creatorRole ? 'The creator owns this storefront: studio, posts, AI, and wallet.' : 'Fans buy memberships, paid posts, and tips.') + '</p>' +
        '</div>'
        : '') +
      (creatorRole && meta.creatorSetupCodeRequired
        ? '<div class="field"><label class="field-label" for="auth-code">Creator setup code</label>' +
          '<input class="input" id="auth-code" name="creatorCode" type="text" maxlength="120" autocomplete="off" placeholder="Code from the server settings" value="' + escapeHtml(auth.creatorCode) + '"></div>'
        : '');

    const demoBox = demo
      ? '<div class="setup-note auth-demo"><span class="setup-icon">' + icon('sparkles') + '</span><div>' +
          '<strong>Demo accounts are ready</strong>' +
          '<p>Use a demo account to try both sides of Velvet. No real sign-up needed.</p>' +
          '<div class="auth-demo-buttons">' +
            '<button class="mini-btn accent" type="button" data-action="demo-login" data-demo="creator">' + icon('sparkles') + 'Creator demo</button>' +
            '<button class="mini-btn" type="button" data-action="demo-login" data-demo="fan">' + icon('heart') + 'Fan demo</button>' +
          '</div>' +
          '<p class="auth-demo-creds">Creator: ' + escapeHtml(demo.creator.email) + ' / ' + escapeHtml(demo.creator.password) + '<br>Fan: ' + escapeHtml(demo.fan.email) + ' / ' + escapeHtml(demo.fan.password) + '</p>' +
        '</div></div>'
      : '';

    $('account').innerHTML =
      '<header class="page-head">' +
        '<p class="eyebrow">Velvet \u00b7 Account</p>' +
        '<h1>' + (signup ? 'Create your account' : 'Welcome back') + '</h1>' +
        '<p class="page-sub">Sign in to join memberships, unlock paid posts, send tips, and keep your purchases on your account.</p>' +
      '</header>' +
      '<div class="access-row auth-switch" role="group" aria-label="Sign in or create an account">' +
        '<button class="access-chip" type="button" data-auth-mode="signin" aria-pressed="' + String(!signup) + '">' + icon('lock') + '<span>Sign in</span></button>' +
        '<button class="access-chip" type="button" data-auth-mode="signup" aria-pressed="' + String(signup) + '">' + icon('user') + '<span>Create account</span></button>' +
      '</div>' +
      '<form class="panel composer auth-form" data-form="auth" novalidate>' +
        fields +
        '<p class="form-error" id="auth-error" role="alert"' + (auth.error ? '' : ' hidden') + '>' + (auth.error ? icon('alert') + '<span>' + escapeHtml(auth.error) + '</span>' : '') + '</p>' +
        '<button class="btn btn-primary btn-block" type="submit"' + (auth.busy ? ' disabled' : '') + '>' +
          escapeHtml(auth.busy ? (signup ? 'Creating account\u2026' : 'Signing in\u2026') : (signup ? 'Create account' : 'Sign in')) +
        '</button>' +
        '<p class="sheet-fine">' + (signup && !setupOpen
          ? 'New accounts join as fans of ' + escapeHtml(state.creator.name) + '.'
          : 'Your password is stored as a salted hash. Velvet never shows it again.') + '</p>' +
      '</form>' +
      demoBox;
  }

  function renderAccount() {
    if (!state) return;
    const user = currentUser();
    if (!user) {
      renderAuth();
      return;
    }
    const creator = user.role === 'creator';
    const paidOrders = state.orders.filter(function (order) { return order.status === 'paid'; });
    const purchasesHtml = paidOrders.length
      ? paidOrders.map(function (order) {
          return (
            '<button class="support-row account-order" type="button" data-receipt="' + escapeHtml(order.id) + '">' +
              '<span class="row-icon ' + (order.method === 'crypto' ? 'gold' : 'rose') + '">' + icon(methodIcon(order.method)) + '</span>' +
              '<span class="row-main"><strong>' + escapeHtml(order.title) + '</strong>' +
                '<span>' + escapeHtml(orderLabel(order)) + ' \u00b7 ' + escapeHtml(formatDay(order.paidAt || order.createdAt, true)) + '</span></span>' +
              '<span class="row-right"><strong>' + escapeHtml(formatUSD(order.amount)) + '</strong><span class="pill pill-green">Paid</span></span>' +
            '</button>'
          );
        }).join('')
      : '<div class="empty-inline"><p>No purchases yet. Join a membership, unlock a paid post, or send a tip from the storefront.</p></div>';

    const details = creator
      ? '<div class="section-head"><h2>Creator tools</h2><span class="section-hint">Signed in as creator</span></div>' +
        '<div class="panel">' +
          '<button class="support-row account-order" type="button" data-go="studio"><span class="row-icon rose">' + icon('chart') + '</span>' +
            '<span class="row-main"><strong>Creator studio</strong><span>Earnings, supporters, and content</span></span>' + icon('chevron-right') + '</button>' +
          '<button class="support-row account-order" type="button" data-go="wallet"><span class="row-icon gold">' + icon('wallet') + '</span>' +
            '<span class="row-main"><strong>Wallet</strong><span>Balance and payout history</span></span>' + icon('chevron-right') + '</button>' +
        '</div>'
      : '<div class="section-head"><h2>Your purchases</h2><span class="section-hint">' + paidOrders.length + (paidOrders.length === 1 ? ' payment' : ' payments') + '</span></div>' +
        '<div class="panel">' + purchasesHtml + '</div>';

    $('account').innerHTML =
      '<header class="page-head">' +
        '<p class="eyebrow">Velvet \u00b7 Account</p>' +
        '<h1>' + escapeHtml(user.name) + '</h1>' +
        '<p class="page-sub">' + (creator ? 'You are signed in as the creator.' : 'Memberships and unlocked posts stay on this account.') + '</p>' +
      '</header>' +
      '<section class="panel account-card">' +
        '<span class="mini-avatar account-avatar" style="background:' + colorFor(user.name) + '" aria-hidden="true">' + escapeHtml(initials(user.name)) + '</span>' +
        '<span class="account-card-main"><strong>' + escapeHtml(user.name) + '</strong><span>' + escapeHtml(user.email) + '</span></span>' +
        '<span class="pill ' + (creator ? 'pill-gold' : 'pill-rose') + '">' + (creator ? 'Creator' : 'Fan') + '</span>' +
      '</section>' +
      details +
      '<button class="btn btn-secondary btn-block account-signout" type="button" data-action="logout">Sign out</button>';
  }

  /* ---------- Sheets ---------- */

  function openSheet(kind, data) {
    const overlay = $('overlay');
    const sheet = $('sheet');
    if (ui.closeTimer) {
      window.clearTimeout(ui.closeTimer);
      ui.closeTimer = null;
    }
    hideToast();
    if (overlay.hidden) {
      ui.lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    ui.activeSheet = kind;
    ui.sheetData = data || {};

    let title = '';
    let body = '';
    if (kind === 'payment') {
      title = paymentTitle();
      body = buildPaymentSheet();
    } else if (kind === 'post') {
      const post = postById(ui.sheetData.postId);
      title = post ? post.title : 'Post';
      body = buildPostSheet();
    } else if (kind === 'payout') {
      title = 'Record a payout?';
      body = buildPayoutSheet();
    } else if (kind === 'receipt') {
      const order = state.orders.find(function (item) { return item.id === ui.sheetData.orderId; });
      title = order ? receiptTitle(order) : 'Payment complete';
      body = order ? receiptBody(order) : '<p class="confirm-copy">This payment could not be found.</p><button class="btn btn-secondary btn-block" type="button" data-action="close-sheet">Close</button>';
    } else {
      ui.activeSheet = null;
      return;
    }

    $('sheet-title').textContent = title;
    $('sheet-body').innerHTML = body;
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
    ui.sheetData = {};
    ui.checkout = null;

    ui.closeTimer = window.setTimeout(function () {
      overlay.hidden = true;
      $('sheet-body').innerHTML = '';
      $('sheet-title').textContent = '';
      ui.closeTimer = null;
      let target = ui.lastFocused;
      if (!target || !document.contains(target)) target = document.querySelector('.tab.is-active');
      if (target && document.contains(target)) target.focus({ preventScroll: true });
      ui.lastFocused = null;
    }, 230);
  }

  function confirmMessageHtml(message) {
    return '<div class="confirm-message">' + icon('alert') + '<span>' + escapeHtml(message) + '</span></div>';
  }

  function buildPostSheet() {
    const post = postById(ui.sheetData.postId);
    if (!post) return '<p class="confirm-copy">This post is no longer available.</p><button class="btn btn-secondary btn-block" type="button" data-action="close-sheet">Close</button>';
    const fan = fanStatus();
    const badge = postBadge(post, isPostUnlocked(post, fan));
    const cover = safeAsset(post.cover);
    return (
      '<div class="post-view-cover">' + postArtHtml(post) + '</div>' +
      '<div class="post-view-meta">' +
        '<span class="pill ' + (badge.cls === 'plain' ? '' : 'pill-' + badge.cls) + '">' + escapeHtml(badge.text) + '</span>' +
        '<span>' + escapeHtml(formatDay(post.createdAt, true)) + '</span>' +
        '<span class="meta-stat">' + icon('eye') + formatCount(post.views) + '</span>' +
        '<span class="meta-stat">' + icon('heart') + formatCount(post.likes) + '</span>' +
      '</div>' +
      '<div class="post-view-body">' + paragraphsHtml(post.caption) + '</div>' +
      '<div class="detail-actions">' +
        '<button class="btn btn-primary btn-block" type="button" data-action="close-sheet">Done</button>' +
      '</div>' +
      (cover ? '' : '') +
      '<p class="sheet-fine">' + escapeHtml(state.creator.name) + ' \u00b7 @' + escapeHtml(state.creator.handle) + '</p>'
    );
  }

  function buildPayoutSheet() {
    if (!state) return '';
    const amount = state.stats.available;
    return (
      '<p class="confirm-copy">Record a payout of <strong>' + escapeHtml(formatUSD(amount)) + '</strong>? ' +
        'This moves your available balance into payout history. It does not send money to your bank automatically.</p>' +
      '<p class="form-error" id="payout-error" role="alert" hidden></p>' +
      '<div class="detail-actions">' +
        '<button class="btn btn-primary btn-block" type="button" data-action="confirm-payout">Record payout</button>' +
        '<button class="btn btn-secondary btn-block" type="button" data-action="close-sheet">Not now</button>' +
      '</div>'
    );
  }

  async function confirmPayout() {
    if (ui.payoutBusy) return;
    const amount = state.stats.available;
    const button = document.querySelector('[data-action="confirm-payout"]');
    const errorEl = $('payout-error');
    ui.payoutBusy = true;
    if (button) {
      button.disabled = true;
      button.textContent = 'Recording\u2026';
    }
    if (errorEl) errorEl.hidden = true;
    try {
      const response = await api('/api/payouts', { method: 'POST', body: JSON.stringify({}) });
      state = response.state;
      renderAll();
      closeSheet();
      showToast('Payout of ' + formatUSD(amount) + ' recorded.');
    } catch (error) {
      if (errorEl) {
        errorEl.hidden = false;
        errorEl.innerHTML = icon('alert') + '<span>' + escapeHtml(error.message) + '</span>';
      }
      if (button) {
        button.disabled = false;
        button.textContent = 'Record payout';
      }
    } finally {
      ui.payoutBusy = false;
    }
  }

  function openPayoutSheet() {
    if (!state || !(state.stats.available > 0)) {
      showToast('There is no available balance to pay out yet.');
      return;
    }
    openSheet('payout');
  }

  /* ---------- Checkout ---------- */

  function describeIntent(intent) {
    if (!intent) return null;
    if (intent.kind === 'membership') {
      const tier = tierById(intent.itemId);
      if (!tier) return null;
      return {
        kind: 'membership',
        itemId: tier.id,
        title: tier.name + ' membership',
        subtitle: '30 days of member access \u00b7 one payment',
        amount: tier.price,
        tier
      };
    }
    if (intent.kind === 'post') {
      const post = postById(intent.itemId);
      if (!post) return null;
      return {
        kind: 'post',
        itemId: post.id,
        title: post.title,
        subtitle: 'One-time unlock \u00b7 keep it forever',
        amount: post.price,
        post
      };
    }
    if (intent.kind === 'tip') {
      return {
        kind: 'tip',
        itemId: null,
        title: 'Tip for ' + state.creator.name,
        subtitle: 'One-time tip \u00b7 thank you for supporting independent work',
        amount: parseMoney(ui.checkout && ui.checkout.tipAmount) || 0
      };
    }
    return null;
  }

  function openPayment(intent) {
    if (!state) return;
    if (!ensureSignedIn(intent)) return;
    const info = describeIntent(intent);
    if (!info) {
      showToast('That item is no longer available.');
      return;
    }
    ui.checkout = {
      intent: { kind: info.kind, itemId: info.itemId || null, amount: info.kind === 'tip' ? 5 : info.amount },
      method: 'card',
      stage: 'form',
      orderId: null,
      order: null,
      coin: 'USDC',
      tipAmount: info.kind === 'tip' ? '5' : '',
      fanName: fanProfile.name || (state.user ? state.user.name : ''),
      fanEmail: fanProfile.email || (state.user ? state.user.email : ''),
      busy: false,
      error: ''
    };
    openSheet('payment');
  }

  function receiptTitle(order) {
    if (order.kind === 'membership') return 'Welcome to the circle';
    if (order.kind === 'tip') return 'Tip sent';
    return 'Post unlocked';
  }

  function paymentTitle() {
    const co = ui.checkout;
    if (!co) return 'Checkout';
    if (co.stage === 'receipt' && co.order) return receiptTitle(co.order);
    if (co.stage === 'invoice') return 'Crypto invoice';
    if (co.stage === 'processing') return 'Processing payment';
    return 'Checkout';
  }

  function updatePaymentSheet(focusSelector) {
    if (ui.activeSheet !== 'payment' || !ui.checkout) return;
    $('sheet-title').textContent = paymentTitle();
    $('sheet-body').innerHTML = buildPaymentSheet();
    $('sheet').scrollTop = 0;
    if (focusSelector) {
      const target = document.querySelector(focusSelector);
      if (target) target.focus({ preventScroll: true });
    }
  }

  function syncPaymentFields() {
    const co = ui.checkout;
    if (!co) return;
    const name = $('fan-name');
    if (name) co.fanName = name.value;
    const email = $('fan-email');
    if (email) co.fanEmail = email.value;
    const tip = $('tip-amount');
    if (tip) co.tipAmount = tip.value;
    const coin = $('coin-select');
    if (coin) co.coin = coin.value;
  }

  function payAmount() {
    const co = ui.checkout;
    if (!co) return 0;
    if (co.order) return Number(co.order.amount) || 0;
    const info = describeIntent(co.intent);
    if (co.intent.kind === 'tip') return parseMoney(co.tipAmount) || 0;
    return info ? Number(info.amount) || 0 : 0;
  }

  function payButtonLabel() {
    const co = ui.checkout;
    if (!co) return 'Pay';
    if (co.busy) {
      return co.method === 'card' ? 'Opening secure checkout\u2026' : 'Creating invoice\u2026';
    }
    const amount = formatUSD(payAmount());
    const isDemo = state.meta.paymentsMode === 'demo';
    if (co.method === 'crypto') {
      if (isDemo) return 'Create demo invoice';
      return 'Continue to crypto checkout';
    }
    if (isDemo) return 'Pay ' + amount + ' with card';
    return 'Continue to card checkout';
  }

  function qrSvg(seed) {
    const size = 23;
    let hash = 2166136261;
    const text = String(seed);
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    function next() {
      hash ^= hash << 13;
      hash ^= hash >>> 17;
      hash ^= hash << 5;
      return (hash >>> 0) / 4294967296;
    }
    function finder(x, y) {
      return (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);
    }
    function finderOn(x, y) {
      let lx = x;
      let ly = y;
      if (x >= size - 7) lx = x - (size - 7);
      if (y >= size - 7) ly = y - (size - 7);
      return lx === 0 || lx === 6 || ly === 0 || ly === 6 || (lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4);
    }
    const rects = [];
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        let on;
        if (finder(x, y)) on = finderOn(x, y);
        else if ((x === 7 || y === 7) && x < 9 && y < 9) on = false;
        else on = next() > 0.52;
        if (on) rects.push('<rect x="' + x + '" y="' + y + '" width="1" height="1"/>');
      }
    }
    return '<svg class="qr-svg" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="Decorative demo payment code">' + rects.join('') + '</svg>';
  }

  function cryptoAmountText(amount, coin) {
    const rate = state.meta.cryptoRates[coin] || 1;
    const value = amount / rate;
    const decimals = coin === 'USDC' ? 2 : 6;
    return value.toFixed(decimals).replace(/0+$/, '').replace(/\.$/, '') || '0';
  }

  function demoCardFieldsHtml() {
    return (
      '<div class="demo-card-fields">' +
        '<div class="label-row"><span class="field-label">Test card</span><span class="mini-tag">Prefilled for demo</span></div>' +
        '<div class="field">' +
          '<label class="field-label" for="demo-card-number">Card number</label>' +
          '<input class="input" id="demo-card-number" name="cardNumber" type="text" inputmode="numeric" maxlength="19" autocomplete="off" value="4242 4242 4242 4242">' +
        '</div>' +
        '<div class="field-pair">' +
          '<div class="field"><label class="field-label" for="demo-card-expiry">Expiry</label>' +
            '<input class="input" id="demo-card-expiry" name="cardExpiry" type="text" inputmode="numeric" maxlength="5" autocomplete="off" value="12/30"></div>' +
          '<div class="field"><label class="field-label" for="demo-card-cvc">CVC</label>' +
            '<input class="input" id="demo-card-cvc" name="cardCvc" type="text" inputmode="numeric" maxlength="4" autocomplete="off" value="123"></div>' +
        '</div>' +
      '</div>'
    );
  }

  function processingHtml(info) {
    const co = ui.checkout;
    return (
      '<div class="processing">' +
        '<span class="spinner spinner-large" aria-hidden="true"></span>' +
        '<h3>' + (co.order && co.order.method === 'crypto' ? 'Confirming your crypto payment\u2026' : 'Confirming your payment\u2026') + '</h3>' +
        '<p>' + escapeHtml(info.title) + ' \u00b7 ' + escapeHtml(formatUSD(co.order ? co.order.amount : info.amount)) + '</p>' +
        '<p class="sheet-fine">' + (state.meta.paymentsMode === 'demo' ? 'Demo payment in progress. No real money is moving.' : 'Waiting for Stripe to confirm.') + '</p>' +
      '</div>'
    );
  }

  function invoiceHtml(info) {
    const co = ui.checkout;
    const order = co.order;
    if (!order) return '';
    const coin = ['USDC', 'ETH', 'BTC'].includes(co.coin) ? co.coin : 'USDC';
    const cryptoAmount = cryptoAmountText(order.amount, coin);
    const address = 'vlv_demo_' + coin.toLowerCase() + '_' + order.ref.toLowerCase().replace(/[^a-z0-9]/g, '');
    return (
      '<div class="crypto-invoice">' +
        '<div class="invoice-head"><span class="coin-pill">' + icon('coin') + escapeHtml(coin) + '</span><span class="demo-tag">Demo invoice</span></div>' +
        '<h3 id="crypto-invoice-heading" tabindex="-1">Send <span>' + escapeHtml(cryptoAmount) + ' ' + escapeHtml(coin) + '</span></h3>' +
        '<p class="invoice-usd">' + escapeHtml(formatUSD(order.amount)) + ' \u00b7 ' + (coin === 'USDC' ? '1 USDC = $1.00' : 'Simulated rate') + '</p>' +
        '<div class="qr-wrap">' + qrSvg(order.id + coin) + '</div>' +
        '<div class="invoice-address"><span>Demo address</span><code>' + escapeHtml(address) + '</code></div>' +
        '<p class="invoice-note">This is a simulated invoice. No real crypto is requested. Add Stripe live keys to accept real USDC through Stripe Crypto.</p>' +
        '<p class="form-error" id="pay-error" role="alert"' + (co.error ? '' : ' hidden') + '>' + (co.error ? icon('alert') + '<span>' + escapeHtml(co.error) + '</span>' : '') + '</p>' +
        '<div class="detail-actions">' +
          '<button class="btn btn-primary btn-block" type="button" data-action="confirm-crypto-demo"' + (co.busy ? ' disabled' : '') + '>' +
            icon('check') + '<span>' + (co.busy ? 'Confirming\u2026' : 'I\u2019ve sent it \u00b7 simulate payment') + '</span>' +
          '</button>' +
          '<button class="btn btn-secondary btn-block" type="button" data-action="pay-with-card">Pay with card instead</button>' +
        '</div>' +
      '</div>'
    );
  }

  function receiptBody(order) {
    const tier = order.kind === 'membership' ? tierById(order.itemId) : null;
    const heading = order.kind === 'membership'
      ? 'Welcome to ' + escapeHtml(tier ? tier.name : 'the circle')
      : order.kind === 'tip'
        ? 'Tip sent with love'
        : 'Post unlocked';
    const sub = order.kind === 'membership'
      ? 'Your members-only posts are now open. Renews ' + escapeHtml(formatMonthDay(order.expiresAt)) + '.'
      : order.kind === 'tip'
        ? escapeHtml(firstName(state.creator.name)) + ' will see your support. Thank you for showing up.'
        : 'You can read the full post on the storefront now.';
    const footer = order.kind === 'membership'
      ? 'Your membership lasts 30 days from today.'
      : order.kind === 'tip'
        ? 'Tips are one-time payments. You can tip again anytime.'
        : 'This unlock is saved to your account.';
    const methodLabel = (order.method === 'crypto' ? 'Crypto' : 'Card') + ' \u00b7 ' + (order.demo ? 'Demo' : 'Stripe');

    return (
      '<div class="receipt-hero">' +
        '<span class="receipt-check" aria-hidden="true">' + icon('check') + '</span>' +
        '<p class="eyebrow">Payment complete</p>' +
        '<h3>' + heading + '</h3>' +
        '<p class="receipt-sub">' + sub + '</p>' +
        '<div class="receipt-amount">' + escapeHtml(formatUSD(order.amount)) + '</div>' +
      '</div>' +
      '<dl class="detail-rows">' +
        '<div class="detail-row"><dt>Item</dt><dd>' + escapeHtml(order.title) + '</dd></div>' +
        '<div class="detail-row"><dt>Method</dt><dd>' + escapeHtml(methodLabel) + '</dd></div>' +
        '<div class="detail-row"><dt>Fan</dt><dd>' + escapeHtml(order.fanName) + '</dd></div>' +
        '<div class="detail-row"><dt>Status</dt><dd class="status done">Paid</dd></div>' +
        '<div class="detail-row"><dt>Reference</dt><dd>' + escapeHtml(order.ref) + '</dd></div>' +
        '<div class="detail-row"><dt>Date</dt><dd>' + escapeHtml(fullDate(order.paidAt || order.createdAt)) + '</dd></div>' +
      '</dl>' +
      '<div class="detail-actions">' +
        '<button class="btn btn-primary btn-block" type="button" data-action="close-sheet">Done</button>' +
      '</div>' +
      '<p class="sheet-fine">' + footer + '</p>'
    );
  }

  function buildPaymentSheet() {
    const co = ui.checkout;
    if (!co) return '';
    const info = describeIntent(co.intent);
    if (!info) {
      return '<p class="confirm-copy">This item is no longer available.</p><button class="btn btn-secondary btn-block" type="button" data-action="close-sheet">Close</button>';
    }
    if (co.stage === 'processing') return processingHtml(info);
    if (co.stage === 'invoice') return invoiceHtml(info);
    if (co.stage === 'receipt' && co.order) return receiptBody(co.order);

    const isDemo = state.meta.paymentsMode === 'demo';
    const isCard = co.method === 'card';
    const amount = payAmount();
    const amountText = formatUSD(amount);
    const fan = state.creator;
    const methodCards =
      '<div class="pay-methods" role="group" aria-label="Payment method">' +
        '<button class="pay-method" type="button" data-pay-method="card" aria-pressed="' + String(isCard) + '">' +
          '<span class="pay-method-icon">' + icon('card') + '</span>' +
          '<span class="pay-method-copy"><strong>Card</strong><small>Visa \u00b7 MC \u00b7 Amex</small></span>' +
        '</button>' +
        '<button class="pay-method" type="button" data-pay-method="crypto" aria-pressed="' + String(!isCard) + '">' +
          '<span class="pay-method-icon gold">' + icon('coin') + '</span>' +
          '<span class="pay-method-copy"><strong>Crypto</strong><small>' + (isDemo ? 'USDC \u00b7 ETH \u00b7 BTC' : 'USDC stablecoin') + '</small></span>' +
        '</button>' +
      '</div>';

    const tipField = co.intent.kind === 'tip'
      ? '<div class="field">' +
          '<label class="field-label" for="tip-amount">Tip amount</label>' +
          '<div class="tip-row">' +
            '<div class="chips tip-chips" role="group" aria-label="Quick tip amounts">' +
              [3, 5, 10, 25].map(function (value) {
                return '<button class="chip" type="button" data-tip-amount="' + value + '" aria-pressed="' + String(parseMoney(co.tipAmount) === value) + '">$' + value + '</button>';
              }).join('') +
            '</div>' +
            '<div class="tip-custom"><span aria-hidden="true">$</span><input id="tip-amount" name="tipAmount" type="text" inputmode="decimal" maxlength="6" autocomplete="off" aria-label="Custom tip amount" value="' + escapeHtml(co.tipAmount) + '"></div>' +
          '</div>' +
        '</div>'
      : '';

    const fanFields =
      '<div class="field-pair">' +
        '<div class="field"><label class="field-label" for="fan-name">Your name</label>' +
          '<input class="input" id="fan-name" name="fanName" type="text" maxlength="60" placeholder="Alex Morgan" autocomplete="name" value="' + escapeHtml(co.fanName) + '"></div>' +
        '<div class="field"><label class="field-label" for="fan-email">Email for receipt</label>' +
          '<input class="input" id="fan-email" name="fanEmail" type="email" maxlength="120" placeholder="alex@example.com" autocomplete="email" value="' + escapeHtml(co.fanEmail) + '"></div>' +
      '</div>';

    const methodExtra = isCard
      ? (isDemo
        ? demoCardFieldsHtml()
        : '<p class="pay-note live">' + icon('lock') + '<span>You\u2019ll finish securely on Stripe\u2019s checkout page. Velvet never sees your card number.</span></p>')
      : (isDemo
        ? '<div class="field"><label class="field-label" for="coin-select">Coin for this demo invoice</label>' +
            '<select class="input select" id="coin-select" name="coin">' +
              ['USDC', 'ETH', 'BTC'].map(function (coin) {
                return '<option value="' + coin + '"' + (co.coin === coin ? ' selected' : '') + '>' + coin + (coin === 'USDC' ? ' \u00b7 stablecoin' : ' \u00b7 simulated rate') + '</option>';
              }).join('') +
            '</select></div>'
        : '<p class="pay-note live">' + icon('coin') + '<span>You\u2019ll finish on Stripe\u2019s crypto checkout page with USDC. Crypto must be enabled for the creator\u2019s Stripe account.</span></p>');

    const note = isDemo
      ? '<p class="pay-note demo">' + icon('shield') + '<span>Demo mode: no real charge is made. Add Stripe live keys on the server to accept real payments.</span></p>'
      : '<p class="pay-note live">' + icon('lock') + '<span>Secure checkout by Stripe. ' + (co.intent.kind === 'membership' ? 'One payment for 30 days of access.' : 'One-time payment.') + '</span></p>';

    return (
      '<form class="form pay-form" data-form="payment" novalidate>' +
        '<div class="pay-summary">' +
          '<div class="pay-summary-copy">' +
            '<span class="pay-kicker">' + escapeHtml(info.subtitle) + '</span>' +
            '<strong>' + escapeHtml(info.title) + '</strong>' +
            '<span class="pay-to">' + icon('heart') + 'Supporting ' + escapeHtml(fan.name) + '</span>' +
          '</div>' +
          '<div class="pay-price" id="pay-price">' + escapeHtml(amountText) + '</div>' +
        '</div>' +
        tipField +
        methodCards +
        fanFields +
        methodExtra +
        note +
        '<p class="form-error" id="pay-error" role="alert"' + (co.error ? '' : ' hidden') + '>' + (co.error ? icon('alert') + '<span>' + escapeHtml(co.error) + '</span>' : '') + '</p>' +
        '<button class="btn btn-primary btn-block" id="pay-submit" type="submit"' + (co.busy ? ' disabled' : '') + '>' +
          icon(isCard ? 'lock' : 'coin') + '<span id="pay-submit-label">' + escapeHtml(payButtonLabel()) + '</span>' +
        '</button>' +
        '<p class="sheet-fine">' + (isDemo ? 'Preview checkout \u00b7 No real money moves' : 'Velvet keeps ' + state.meta.feeRate + '% \u00b7 Creator receives ' + (100 - state.meta.feeRate) + '%') + '</p>' +
      '</form>'
    );
  }

  function setPayError(message) {
    const co = ui.checkout;
    if (co) co.error = message || '';
    const el = $('pay-error');
    if (!el) return;
    if (!message) {
      el.hidden = true;
      el.innerHTML = '';
      return;
    }
    el.hidden = false;
    el.innerHTML = icon('alert') + '<span>' + escapeHtml(message) + '</span>';
  }

  function validateDemoCard(form) {
    const number = String(form.elements.cardNumber.value || '').replace(/\D/g, '');
    const expiry = String(form.elements.cardExpiry.value || '').trim();
    const cvc = String(form.elements.cardCvc.value || '').replace(/\D/g, '');
    if (number.length < 15 || number.length > 16) return 'Enter a 16-digit test card number.';
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) return 'Enter the test expiry as MM/YY.';
    if (cvc.length < 3 || cvc.length > 4) return 'Enter a 3 or 4 digit CVC.';
    return '';
  }

  async function confirmDemoOrder() {
    const co = ui.checkout;
    if (!co || !co.orderId) return;
    try {
      const response = await api('/api/orders/' + encodeURIComponent(co.orderId) + '/confirm-demo', {
        method: 'POST',
        body: JSON.stringify({})
      });
      state = response.state;
      co.order = response.order;
      co.stage = 'receipt';
      co.busy = false;
      co.error = '';
      renderAll();
      updatePaymentSheet();
      const sheet = $('sheet');
      if (sheet) sheet.focus({ preventScroll: true });
    } catch (error) {
      co.busy = false;
      co.error = error.message;
      co.stage = co.order && co.order.method === 'crypto' ? 'invoice' : 'form';
      updatePaymentSheet();
      setPayError(error.message);
    }
  }

  async function handlePaymentSubmit(form) {
    syncPaymentFields();
    const co = ui.checkout;
    if (!co || co.busy) return;
    const info = describeIntent(co.intent);
    if (!info) return;
    const isDemo = state.meta.paymentsMode === 'demo';
    const isCard = co.method === 'card';
    const fanName = String(form.elements.fanName.value || '').trim();
    const fanEmail = String(form.elements.fanEmail.value || '').trim();
    let error = '';

    if (fanName.length < 2) error = 'Enter your name.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fanEmail)) error = 'Enter a valid email for your receipt.';
    else if (co.intent.kind === 'tip') {
      const tip = parseMoney(String(form.elements.tipAmount.value || ''));
      if (tip === null) error = 'Enter a tip greater than $0 with up to 2 decimals.';
      else if (tip > MAX_TIP) error = 'Tips can be up to ' + formatUSD(MAX_TIP) + '.';
    }
    if (!error && isCard && isDemo) error = validateDemoCard(form);

    if (error) {
      setPayError(error);
      return;
    }

    co.fanName = fanName;
    co.fanEmail = fanEmail;
    fanProfile = { name: fanName, email: fanEmail };
    saveFanProfile(fanProfile);

    const payload = {
      kind: co.intent.kind,
      itemId: co.intent.itemId || null,
      method: co.method,
      fanName: fanName,
      fanEmail: fanEmail
    };
    if (co.intent.kind === 'tip') payload.amount = String(form.elements.tipAmount.value || '').trim();

    co.busy = true;
    co.error = '';
    setPayError('');
    updatePaymentSheet('#pay-submit');

    try {
      const response = await api('/api/checkout', { method: 'POST', body: JSON.stringify(payload) });
      if (response.mode === 'redirect' && response.url) {
        /* The Android shell lets Stripe open inside the app. Remove our back
           listener first so the back button uses WebView history on Stripe. */
        releaseNativeBack().then(function () { window.location.assign(response.url); });
        return;
      }
      co.orderId = response.orderId;
      co.order = response.order;
      co.busy = false;
      if (co.method === 'crypto') {
        co.stage = 'invoice';
        updatePaymentSheet('#crypto-invoice-heading');
        return;
      }
      co.stage = 'processing';
      updatePaymentSheet();
      await new Promise(function (resolve) { window.setTimeout(resolve, 700); });
      await confirmDemoOrder();
    } catch (error) {
      co.busy = false;
      co.error = error.message;
      updatePaymentSheet();
      setPayError(error.message);
    }
  }

  async function confirmCryptoDemo() {
    const co = ui.checkout;
    if (!co || co.busy) return;
    co.busy = true;
    co.error = '';
    co.stage = 'processing';
    updatePaymentSheet();
    await new Promise(function (resolve) { window.setTimeout(resolve, 800); });
    await confirmDemoOrder();
  }

  /* ---------- Return from Stripe ---------- */

  function cleanQueryString() {
    try { window.history.replaceState({}, '', window.location.pathname); } catch (error) { /* ignore */ }
  }

  function handleReturnParams() {
    const params = new URLSearchParams(window.location.search);
    const paid = params.get('paid');
    const checkout = params.get('checkout');
    if (paid) {
      cleanQueryString();
      const order = state.orders.find(function (item) { return item.id === paid; });
      if (order && order.status === 'paid') openSheet('receipt', { orderId: order.id });
      else showToast('Payment received. Your access will update shortly.');
      return;
    }
    if (checkout === 'cancelled') {
      cleanQueryString();
      showToast('Checkout canceled. No charge was made.');
      return;
    }
    if (checkout) {
      const orderId = params.get('order');
      cleanQueryString();
      const order = state.orders.find(function (item) { return item.id === orderId; });
      if (order && order.status === 'paid') openSheet('receipt', { orderId: order.id });
      else showToast('Payment is still pending. This page updates when the payment clears.');
    }
  }

  /* ---------- Android shell (Capacitor WebView) ---------- */

  function nativeAppPlugin() {
    try {
      const app = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
      return app && typeof app.addListener === 'function' && typeof app.exitApp === 'function' ? app : null;
    } catch (error) {
      return null;
    }
  }

  let nativeBackHandle = null;

  function attachNativeBack() {
    const app = nativeAppPlugin();
    if (!app || nativeBackHandle) return;
    try {
      nativeBackHandle = app.addListener('backButton', handleNativeBack);
    } catch (error) {
      nativeBackHandle = null;
    }
  }

  function releaseNativeBack() {
    const handle = nativeBackHandle;
    nativeBackHandle = null;
    if (!handle) return Promise.resolve();
    try {
      return Promise.resolve(handle.remove()).catch(function () { /* ignore */ });
    } catch (error) {
      return Promise.resolve();
    }
  }

  function handleNativeBack() {
    if (ui.activeSheet) {
      closeSheet();
      return;
    }
    if (ui.screen !== 'home') {
      setScreen('home');
      return;
    }
    const app = nativeAppPlugin();
    if (!app) return;
    try {
      const result = app.exitApp();
      if (result && typeof result.catch === 'function') result.catch(function () { /* ignore */ });
    } catch (error) {
      /* ignore */
    }
  }

  /* ---------- App loading & navigation ---------- */

  function showLoadError(error) {
    $('storefront').innerHTML =
      '<div class="load-error">' +
        '<span class="empty-icon">' + icon('alert') + '</span>' +
        '<h1>Velvet could not open</h1>' +
        '<p>' + escapeHtml(error.message || 'Please check that the server is running and try again.') + '</p>' +
        '<button class="btn btn-primary" type="button" data-action="retry-load">Try again</button>' +
      '</div>';
  }

  async function loadState(initial) {
    try {
      const next = await api('/api/state');
      state = next;
      renderAll();
      if (initial) {
        setScreen('home');
        handleReturnParams();
      }
    } catch (error) {
      if (initial) showLoadError(error);
      else showToast(error.message);
    }
  }

  function renderAll() {
    if (!state) return;
    renderTabs();
    renderStorefront();
    renderStudio();
    renderCreate();
    renderAI();
    renderWallet();
    renderAccount();
  }

  function setScreen(name) {
    const names = ['home', 'studio', 'create', 'ai', 'wallet', 'account'];
    const creatorScreens = ['studio', 'create', 'ai', 'wallet'];
    let target = names.includes(name) ? name : 'home';
    if (creatorScreens.includes(target) && !isCreator()) target = currentUser() ? 'home' : 'account';
    ui.screen = target;
    document.querySelectorAll('.screen').forEach(function (screen) {
      const active = screen.dataset.screen === target;
      screen.hidden = !active;
      screen.classList.toggle('is-active', active);
    });
    document.querySelectorAll('.tab').forEach(function (tab) {
      const active = tab.dataset.go === target;
      tab.classList.toggle('is-active', active);
      if (active) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    $('screens').scrollTop = 0;
    const titles = { home: 'Storefront', studio: 'Studio', create: 'Create', ai: 'Velvet AI', wallet: 'Wallet', account: 'Account' };
    document.title = titles[target] + ' \u00b7 Velvet';
  }

  /* ---------- Event handlers ---------- */

  function handlePostClick(postId) {
    const post = postById(postId);
    if (!post || post.status !== 'published') return;
    const fan = fanStatus();
    if (isPostUnlocked(post, fan)) {
      openSheet('post', { postId: post.id });
    } else if (post.access === 'paid') {
      openPayment({ kind: 'post', itemId: post.id });
    } else {
      const popular = state.tiers.find(function (tier) { return tier.popular; }) || state.tiers[0];
      if (popular) openPayment({ kind: 'membership', itemId: popular.id });
    }
  }

  function copySuggestion(index) {
    const suggestion = ui.ai.suggestions && ui.ai.suggestions[index];
    if (!suggestion) return;
    copyText(suggestion).then(function (copied) {
      showToast(copied ? 'Draft copied to clipboard.' : 'Could not copy. Select the text and copy it manually.');
    });
  }

  document.addEventListener('click', function (event) {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (!button || button.disabled) return;
    const data = button.dataset;

    if (data.authMode) {
      ui.auth.mode = data.authMode === 'signup' ? 'signup' : 'signin';
      ui.auth.error = '';
      renderAccount();
      const firstField = $('auth-name') || $('auth-email');
      if (firstField) firstField.focus({ preventScroll: true });
      return;
    }
    if (data.authRole) {
      ui.auth.role = data.authRole === 'creator' ? 'creator' : 'fan';
      ui.auth.error = '';
      renderAccount();
      return;
    }
    if (data.receipt) {
      openSheet('receipt', { orderId: data.receipt });
      return;
    }
    if (data.go) {
      setScreen(data.go);
      return;
    }

    if (data.post) {
      handlePostClick(data.post);
      return;
    }
    if (data.joinTier) {
      openPayment({ kind: 'membership', itemId: data.joinTier });
      return;
    }
    if (data.payMethod) {
      if (!ui.checkout || ui.checkout.stage !== 'form') return;
      syncPaymentFields();
      ui.checkout.method = data.payMethod;
      ui.checkout.error = '';
      updatePaymentSheet('[data-pay-method="' + data.payMethod + '"]');
      return;
    }
    if (data.tipAmount) {
      if (!ui.checkout) return;
      syncPaymentFields();
      ui.checkout.tipAmount = data.tipAmount;
      ui.checkout.error = '';
      updatePaymentSheet('[data-tip-amount="' + data.tipAmount + '"]');
      return;
    }
    if (data.aiTool) {
      syncAiFields();
      ui.ai.tool = data.aiTool;
      resetAiOutput();
      renderAI();
      const pill = document.querySelector('[data-ai-tool="' + data.aiTool + '"]');
      if (pill) pill.focus({ preventScroll: true });
      return;
    }
    if (data.copySuggestion !== undefined) {
      copySuggestion(Number(data.copySuggestion));
      return;
    }
    if (data.useSuggestion !== undefined) {
      useSuggestionInComposer(Number(data.useSuggestion));
      return;
    }
    if (data.access) {
      syncComposer();
      ui.composer.access = data.access;
      updateAccessUI();
      return;
    }
    if (data.coverKind) {
      syncComposer();
      if (data.coverKind === 'image') {
        ui.composer.cover = data.coverValue;
        ui.composer.gradient = null;
      } else {
        ui.composer.cover = null;
        ui.composer.gradient = data.coverValue;
      }
      updateCoverUI();
      return;
    }

    switch (data.action) {
      case 'logout':
        handleLogout();
        break;
      case 'demo-login':
        demoLogin(button.dataset.demo);
        break;
      case 'share-page': {
        const url = window.location.origin + window.location.pathname;
        copyText(url).then(function (copied) {
          showToast(copied ? 'Storefront link copied.' : 'Could not copy the link. Copy it from your browser address bar.');
        });
        break;
      }
      case 'open-tip':
        openPayment({ kind: 'tip', amount: 5 });
        break;
      case 'close-sheet':
        closeSheet();
        break;
      case 'open-payout':
        openPayoutSheet();
        break;
      case 'confirm-payout':
        confirmPayout();
        break;
      case 'retry-load':
        $('storefront').innerHTML = '<div class="app-loading"><span class="loading-mark" aria-hidden="true">V</span><p>Opening Velvet\u2026</p></div>';
        loadState(true);
        break;
      case 'draft-with-ai': {
        syncComposer();
        ui.ai.tool = 'caption';
        ui.ai.topic = ui.composer.title.trim() || '';
        ui.ai.audience = '';
        resetAiOutput();
        setScreen('ai');
        renderAI();
        showToast('Tell Velvet AI a little more, then generate.');
        break;
      }
      case 'ai-example': {
        const example = AI_EXAMPLES[ui.ai.tool] || AI_EXAMPLES.caption;
        ui.ai.topic = example.topic;
        ui.ai.audience = example.audience;
        resetAiOutput();
        renderAI();
        const topic = $('ai-topic');
        if (topic) topic.focus({ preventScroll: true });
        break;
      }
      case 'save-draft':
        submitPost('draft');
        break;
      case 'confirm-crypto-demo':
        confirmCryptoDemo();
        break;
      case 'pay-with-card': {
        const co = ui.checkout;
        if (!co) break;
        co.method = 'card';
        co.stage = 'form';
        co.order = null;
        co.orderId = null;
        co.busy = false;
        co.error = '';
        updatePaymentSheet('[data-pay-method="card"]');
        break;
      }
      default:
        break;
    }
  });

  document.addEventListener('submit', function (event) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.dataset.form) return;
    event.preventDefault();
    if (form.dataset.form === 'payment') handlePaymentSubmit(form);
    else if (form.dataset.form === 'post') {
      syncComposer();
      submitPost('published');
    } else if (form.dataset.form === 'ai') {
      handleAiSubmit(form);
    } else if (form.dataset.form === 'auth') {
      handleAuthSubmit(form);
    }
  });

  document.addEventListener('input', function (event) {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    if (target.id === 'post-title') {
      ui.composer.title = target.value;
    } else if (target.id === 'post-caption') {
      ui.composer.caption = target.value;
      const count = $('caption-count');
      if (count) count.textContent = target.value.length.toLocaleString('en-US') + ' / 2,000';
    } else if (target.id === 'post-price') {
      ui.composer.price = target.value;
    } else if (target.id === 'ai-topic') {
      ui.ai.topic = target.value;
    } else if (target.id === 'ai-tone') {
      ui.ai.tone = target.value;
    } else if (target.id === 'ai-audience') {
      ui.ai.audience = target.value;
    } else if (target.id === 'auth-name') {
      ui.auth.name = target.value;
    } else if (target.id === 'auth-email') {
      ui.auth.email = target.value;
    } else if (target.id === 'auth-password') {
      ui.auth.password = target.value;
    } else if (target.id === 'auth-code') {
      ui.auth.creatorCode = target.value;
    } else if (target.id === 'fan-name' && ui.checkout) {
      ui.checkout.fanName = target.value;
    } else if (target.id === 'fan-email' && ui.checkout) {
      ui.checkout.fanEmail = target.value;
    } else if (target.id === 'tip-amount' && ui.checkout) {
      ui.checkout.tipAmount = target.value;
      const co = ui.checkout;
      const amountText = formatUSD(parseMoney(target.value) || 0);
      const price = $('pay-price');
      if (price) price.textContent = amountText;
      const label = $('pay-submit-label');
      if (label) label.textContent = payButtonLabel();
      document.querySelectorAll('[data-tip-amount]').forEach(function (chip) {
        chip.setAttribute('aria-pressed', String(Number(chip.dataset.tipAmount) === parseMoney(target.value)));
      });
    }
  });

  document.addEventListener('change', function (event) {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.id === 'ai-tone') ui.ai.tone = target.value;
    if (target.id === 'coin-select' && ui.checkout) ui.checkout.coin = target.value;
  });

  $('sheet-close').addEventListener('click', closeSheet);
  $('overlay').addEventListener('click', function (event) {
    if (event.target === $('overlay')) closeSheet();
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
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
    )).filter(function (el) { return el.offsetParent !== null; });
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

  attachNativeBack();
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) attachNativeBack();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') attachNativeBack();
  });
  setScreen('home');
  loadState(true);
})();
