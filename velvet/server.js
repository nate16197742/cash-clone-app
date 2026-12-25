'use strict';

/*
 * Velvet - creator storefront, studio, payments, and AI writing tools.
 * Zero runtime dependencies. Node.js 20+ (uses built-in fetch).
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const ENV_FILE = path.join(ROOT, '.env');

function loadEnvFile() {
  try {
    const lines = fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = value;
    }
  } catch (error) {
    /* .env is optional. */
  }
}

loadEnvFile();

// DATA_DIR lets a host mount a persistent disk, for example DATA_DIR=/data.
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
// RENDER_EXTERNAL_URL is set by Render. It is used when PUBLIC_URL is empty.
const PUBLIC_URL = String(process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, '');
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || '';
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || '';
const STRIPE_API_VERSION = process.env.STRIPE_API_VERSION || '2026-12-16.endive';
const STRIPE_API_BASE = String(process.env.STRIPE_API_BASE || 'https://api.stripe.com').replace(/\/+$/, '');
const PAYMENTS_MODE = process.env.PAYMENTS_MODE === 'live' && STRIPE_SECRET_KEY ? 'live' : 'demo';
const BASETEN_API_KEY = process.env.BASETEN_API_KEY || '';
const BASETEN_API_URL = process.env.BASETEN_API_URL || 'https://inference.baseten.co/v1/chat/completions';
const BASETEN_MODEL_ID = process.env.BASETEN_MODEL_ID || 'zai-org/GLM-5.3';
const AI_MODE = BASETEN_API_KEY ? 'live' : 'demo';
const CREATOR_SETUP_CODE = process.env.CREATOR_SETUP_CODE || '';

const PLATFORM_FEE_RATE = 0.15;
const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const MAX_POST_PRICE = 500;
const MAX_TIP = 500;
const MAX_MEMBERSHIP_PRICE = 500;

const CRYPTO_RATES = { USDC: 1, ETH: 3400, BTC: 96500 }; // Demo invoice rates only.
const ALLOWED_COVERS = [
  'assets/cover.jpg',
  'assets/post-ritual.jpg',
  'assets/post-palm.jpg',
  'assets/post-studio.jpg'
];
const ALLOWED_GRADIENTS = ['plum', 'rose', 'gold', 'wine'];
const ALLOWED_TONES = ['warm', 'bold', 'playful', 'luxe'];
const ALLOWED_TOOLS = ['caption', 'idea', 'dm', 'pricing', 'bio'];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'"
};

/* ---------- Small helpers ---------- */

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function netFor(amount) {
  return roundMoney(amount * (1 - PLATFORM_FEE_RATE));
}

function usd(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value) || 0);
}

function userError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.expose = true;
  return error;
}

function cleanSingleLine(value, maxLength) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function cleanMultiline(value, maxLength) {
  return String(value == null ? '' : value)
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLength);
}

function parseMoney(value) {
  const text = String(value == null ? '' : value).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const amount = Number(text);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return roundMoney(amount);
}

function randomCode(length) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

function newOrderRef() {
  return 'VLV-' + randomCode(6);
}

function newPayoutRef() {
  return 'PO-' + randomCode(6);
}

/* ---------- Passwords & demo accounts ---------- */

function hashPassword(password, salt) {
  const useSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), useSalt, 64).toString('hex');
  return 'scrypt$' + useSalt + '$' + hash;
}

function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const expected = Buffer.from(parts[2], 'hex');
  const actual = crypto.scryptSync(String(password), parts[1], 64);
  return expected.length === actual.length && crypto.timingSafeEqual(actual, expected);
}

// Demo accounts exist only when PAYMENTS_MODE is demo. Live mode starts with no accounts.
const DEMO_ACCOUNTS = {
  creator: { id: 'usr_demo_creator', email: 'lena@velvet.app', password: 'velvet-demo', name: 'Lena Vale', role: 'creator' },
  fan: { id: 'usr_demo_fan', email: 'maya@example.com', password: 'velvet-fan', name: 'Maya R.', role: 'fan' }
};

function demoUserRecord(account, now) {
  return {
    id: account.id,
    email: account.email,
    name: account.name,
    role: account.role,
    passwordHash: hashPassword(account.password),
    createdAt: now
  };
}

function ensureDemoUsers(database) {
  if (PAYMENTS_MODE !== 'demo') return false;
  let changed = false;
  const now = Date.now();
  for (const key of ['creator', 'fan']) {
    const account = DEMO_ACCOUNTS[key];
    if (!database.users.some(function (user) { return user.email === account.email; })) {
      database.users.push(demoUserRecord(account, now));
      changed = true;
    }
  }
  const seedOrder = database.orders.find(function (order) { return order.id === 'ord_seed_1'; });
  if (seedOrder && seedOrder.fanId !== DEMO_ACCOUNTS.fan.id) {
    seedOrder.fanId = DEMO_ACCOUNTS.fan.id;
    seedOrder.fanName = DEMO_ACCOUNTS.fan.name;
    changed = true;
  }
  return changed;
}

function publicOrder(order) {
  return {
    id: order.id,
    ref: order.ref,
    kind: order.kind,
    itemId: order.itemId || null,
    title: order.title,
    amount: order.amount,
    creatorNet: order.creatorNet,
    method: order.method,
    status: order.status,
    fanId: order.fanId,
    fanName: order.fanName,
    createdAt: order.createdAt,
    paidAt: order.paidAt || null,
    expiresAt: order.expiresAt || null,
    demo: Boolean(order.demo)
  };
}

/* ---------- Seed data & persistence ---------- */

function seedDb() {
  const now = Date.now();
  const creator = {
    name: 'Lena Vale',
    handle: 'lenavale',
    tagline: 'Soft life, sharp eye.',
    bio: 'I make quiet mornings, slow travel diaries, and little notes about building a life that feels like velvet. Welcome to my corner of the internet.',
    location: 'Los Angeles, CA',
    avatar: 'assets/avatar.jpg',
    cover: 'assets/cover.jpg',
    followers: 12800
  };

  const tiers = [
    {
      id: 'muse',
      name: 'The Muse',
      price: 6,
      blurb: 'A soft seat in my world.',
      perks: ['Members-only letters', 'Early access to drops', 'Member badge on your name']
    },
    {
      id: 'velvet',
      name: 'The Velvet',
      price: 14,
      blurb: 'Closer to the curtain.',
      popular: true,
      perks: ['Everything in The Muse', 'Full members-only posts', 'Monthly Q&A with Lena', '10% off paid posts']
    },
    {
      id: 'backstage',
      name: 'Backstage',
      price: 32,
      blurb: 'For the inner circle.',
      perks: ['Everything in The Velvet', 'Backstage vlogs', 'First access to 1:1 calls', 'Your name in the credits']
    }
  ];

  const posts = [
    {
      id: 'p-ritual',
      title: 'The art of slowing down',
      caption: "Some mornings are not for hustling. They are for warm cups, open windows, and letting the day find you.\n\nHere is the ritual I keep coming back to: no phone before coffee, ten slow minutes of journaling, and one small thing done just because it feels good. It is not productive. That is the point.\n\nWhat would your morning look like if nobody was watching?",
      access: 'public',
      price: 0,
      cover: 'assets/post-ritual.jpg',
      gradient: null,
      status: 'published',
      createdAt: now - 2 * DAY,
      likes: 412,
      views: 5240
    },
    {
      id: 'p-curtain',
      title: 'Behind the velvet curtain: my morning ritual',
      caption: "The unedited version. I talk about the three things I do before opening my laptop, the playlist that sets the tone, and why I stopped checking messages until after breakfast.\n\nThere is also a small confession in here about the trip I almost cancelled. Members get the full letter below.\n\nThank you for being here. It genuinely changes the way I make things.",
      access: 'members',
      price: 0,
      cover: 'assets/cover.jpg',
      gradient: null,
      status: 'published',
      createdAt: now - 3 * DAY,
      likes: 188,
      views: 1240
    },
    {
      id: 'p-palm',
      title: 'Palm Springs photo diary',
      caption: "Three days of pink walls, poolside breakfasts, and absolutely no schedule. This is the full photo diary: 28 frames, the tiny hotel I want to move into, and the playlist that played on repeat.\n\nI have included the outfit notes and the exact time of day the light hits the pool. Golden hour there is unreal.",
      access: 'paid',
      price: 8,
      cover: 'assets/post-palm.jpg',
      gradient: null,
      status: 'published',
      createdAt: now - 4 * DAY,
      likes: 96,
      views: 980
    },
    {
      id: 'p-playlist',
      title: 'A playlist for late nights',
      caption: "For the hours when the house goes quiet and you finally get to be alone with your thoughts.\n\nA little jazz, a little dream pop, one song that will absolutely make you text someone you should not. Put it on, dim the lights, and tell me which track gets you.",
      access: 'public',
      price: 0,
      cover: null,
      gradient: 'plum',
      status: 'published',
      createdAt: now - 5 * DAY,
      likes: 264,
      views: 3100
    },
    {
      id: 'p-ama',
      title: 'Ask me anything: unfiltered',
      caption: "You sent in 84 questions. I picked the ones that made me pause: how I handle comparison, what my first year on Velvet actually looked like, and the advice I would give my younger self about charging for her work.\n\nNo polished answers here. Just the honest ones.",
      access: 'members',
      price: 0,
      cover: null,
      gradient: 'rose',
      status: 'published',
      createdAt: now - 6 * DAY,
      likes: 143,
      views: 1120
    },
    {
      id: 'p-studio',
      title: 'Studio day: the full vlog',
      caption: "Come behind the scenes while I record this month's voice notes. We set up the mic, rearrange the shelves twice, spill tea on the rug, and somehow end up with the best recording yet.\n\nFull 12-minute vlog plus the setup list is inside.",
      access: 'paid',
      price: 12,
      cover: 'assets/post-studio.jpg',
      gradient: null,
      status: 'published',
      createdAt: now - 7 * DAY,
      likes: 77,
      views: 830
    }
  ];

  const orders = [];
  function addSeedOrder(seed) {
    const createdAt = now - seed.ago;
    orders.push({
      id: 'ord_seed_' + seed.key,
      ref: seed.ref,
      kind: seed.kind,
      itemId: seed.itemId || null,
      title: seed.title,
      amount: seed.amount,
      creatorNet: netFor(seed.amount),
      method: seed.method,
      status: 'paid',
      fanId: seed.fanId || 'seed_fan_' + seed.key,
      fanName: seed.fanName,
      fanEmail: seed.fanEmail,
      createdAt,
      paidAt: createdAt,
      expiresAt: seed.kind === 'membership' ? createdAt + 30 * DAY : null,
      demo: true
    });
  }

  addSeedOrder({ key: '1', ref: 'VLV-7K2M1A', kind: 'membership', itemId: 'velvet', title: 'The Velvet membership', amount: 14, method: 'card', fanName: 'Maya R.', fanEmail: 'maya@example.com', fanId: PAYMENTS_MODE === 'demo' ? DEMO_ACCOUNTS.fan.id : undefined, ago: 3 * HOUR });
  addSeedOrder({ key: '2', ref: 'VLV-9Q4T2B', kind: 'tip', title: 'Tip for Lena Vale', amount: 5, method: 'crypto', fanName: 'Jordan K.', fanEmail: 'jordan@example.com', ago: 6 * HOUR });
  addSeedOrder({ key: '3', ref: 'VLV-3H8N5C', kind: 'post', itemId: 'p-palm', title: 'Palm Springs photo diary', amount: 8, method: 'card', fanName: 'Sofia L.', fanEmail: 'sofia@example.com', ago: DAY });
  addSeedOrder({ key: '4', ref: 'VLV-6P1W7D', kind: 'membership', itemId: 'muse', title: 'The Muse membership', amount: 6, method: 'crypto', fanName: 'Noah P.', fanEmail: 'noah@example.com', ago: DAY + 6 * HOUR });
  addSeedOrder({ key: '5', ref: 'VLV-2R5X8E', kind: 'post', itemId: 'p-studio', title: 'Studio day: the full vlog', amount: 12, method: 'card', fanName: 'Priya S.', fanEmail: 'priya@example.com', ago: 2 * DAY });
  addSeedOrder({ key: '6', ref: 'VLV-8T3J6F', kind: 'tip', title: 'Tip for Lena Vale', amount: 10, method: 'card', fanName: 'Alex M.', fanEmail: 'alex@example.com', ago: 3 * DAY });
  addSeedOrder({ key: '7', ref: 'VLV-4M7C9G', kind: 'membership', itemId: 'backstage', title: 'Backstage membership', amount: 32, method: 'crypto', fanName: 'Sam T.', fanEmail: 'sam@example.com', ago: 3 * DAY + 5 * HOUR });
  addSeedOrder({ key: '8', ref: 'VLV-5V2B3H', kind: 'tip', title: 'Tip for Lena Vale', amount: 3, method: 'crypto', fanName: 'Mia C.', fanEmail: 'mia@example.com', ago: 4 * DAY });
  addSeedOrder({ key: '9', ref: 'VLV-1D6F4J', kind: 'membership', itemId: 'velvet', title: 'The Velvet membership', amount: 14, method: 'card', fanName: 'Zoe W.', fanEmail: 'zoe@example.com', ago: 5 * DAY });
  addSeedOrder({ key: '10', ref: 'VLV-0S9G7K', kind: 'post', itemId: 'p-palm', title: 'Palm Springs photo diary', amount: 8, method: 'crypto', fanName: 'Eli B.', fanEmail: 'eli@example.com', ago: 6 * DAY });

  const payouts = [
    {
      id: 'po_seed_1',
      ref: 'PO-4F8A2C',
      amount: 40,
      status: 'paid',
      createdAt: now - 5 * DAY,
      note: 'Standard payout'
    }
  ];

  const users = PAYMENTS_MODE === 'demo' ? ['creator', 'fan'].map(function (key) { return demoUserRecord(DEMO_ACCOUNTS[key], now); }) : [];
  return { version: 2, creator, tiers, posts, orders, payouts, users, sessions: [] };
}

function loadDb() {
  let parsed = null;
  try {
    parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (error) {
    parsed = null;
  }
  const valid = parsed &&
    (parsed.version === 1 || parsed.version === 2) &&
    parsed.creator &&
    Array.isArray(parsed.tiers) &&
    Array.isArray(parsed.posts) &&
    Array.isArray(parsed.orders) &&
    Array.isArray(parsed.payouts);
  if (!valid) {
    const fresh = seedDb();
    saveDb(fresh);
    return fresh;
  }
  let changed = false;
  if (parsed.version !== 2) {
    parsed.version = 2;
    changed = true;
  }
  if (!Array.isArray(parsed.users)) {
    parsed.users = [];
    changed = true;
  }
  if (!Array.isArray(parsed.sessions)) {
    parsed.sessions = [];
    changed = true;
  }
  if (ensureDemoUsers(parsed)) changed = true;
  if (changed) saveDb(parsed);
  return parsed;
}

function saveDb(database) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const temp = DB_FILE + '.' + process.pid + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(database, null, 2));
  fs.renameSync(temp, DB_FILE);
}

let db = loadDb();

/* ---------- Accounts & sessions ---------- */

const SESSION_COOKIE = 'velvet_session';
const SESSION_DAYS = 30;
const MIN_PASSWORD_LENGTH = 8;
const DUMMY_PASSWORD_HASH = hashPassword('velvet-dummy-password');
const loginFailures = new Map();

function publicUser(user) {
  if (!user) return null;
  return { id: user.id, email: user.email, name: user.name, role: user.role, createdAt: user.createdAt };
}

function tokenHash(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function parseCookies(req) {
  const out = {};
  const header = String(req.headers.cookie || '');
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (!key) continue;
    try { out[key] = decodeURIComponent(value); } catch (error) { out[key] = value; }
  }
  return out;
}

function safeEqualText(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function getAuthUser(req) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token || token.length < 20 || token.length > 200) return null;
  const hash = tokenHash(token);
  const session = db.sessions.find(function (item) { return item.tokenHash === hash; });
  if (!session || !(session.expiresAt > Date.now())) return null;
  return db.users.find(function (user) { return user.id === session.userId; }) || null;
}

function requireUser(user) {
  if (!user) throw userError(401, 'Sign in to continue.');
  return user;
}

function requireCreator(user) {
  requireUser(user);
  if (user.role !== 'creator') throw userError(403, 'Only the creator can do this.');
  return user;
}

function setSessionCookie(req, token) {
  const parts = [
    SESSION_COOKIE + '=' + token,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=' + (SESSION_DAYS * 24 * 60 * 60)
  ];
  if (originFor(req).startsWith('https:')) parts.push('Secure');
  return parts.join('; ');
}

function startSession(req, res, user, statusCode) {
  const now = Date.now();
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions = db.sessions.filter(function (session) { return session.expiresAt > now; });
  db.sessions.push({
    id: 'ses_' + crypto.randomUUID(),
    tokenHash: tokenHash(token),
    userId: user.id,
    createdAt: now,
    expiresAt: now + SESSION_DAYS * DAY
  });
  saveDb(db);
  sendJson(res, statusCode, { user: publicUser(user), state: buildState(user) }, { 'Set-Cookie': setSessionCookie(req, token) });
}

async function handleRegister(req, res) {
  const body = await readJson(req);
  const name = cleanSingleLine(body.name, 60);
  const email = cleanEmail(body.email);
  const password = String(body.password == null ? '' : body.password);
  const role = body.role === 'creator' ? 'creator' : 'fan';
  if (name.length < 2) throw userError(400, 'Enter your name.');
  if (!email) throw userError(400, 'Enter a valid email address.');
  if (password.length < MIN_PASSWORD_LENGTH) throw userError(400, 'Use a password with at least 8 characters.');
  if (password.length > 200) throw userError(400, 'That password is too long.');
  if (db.users.some(function (user) { return user.email === email; })) {
    throw userError(409, 'An account with this email already exists. Sign in instead.');
  }
  if (role === 'creator') {
    if (db.users.some(function (user) { return user.role === 'creator'; })) {
      throw userError(403, 'This storefront already has a creator. Create a fan account instead.');
    }
    if (CREATOR_SETUP_CODE && !safeEqualText(String(body.creatorCode || ''), CREATOR_SETUP_CODE)) {
      throw userError(403, 'The creator setup code is not correct.');
    }
  }
  const now = Date.now();
  const user = {
    id: 'usr_' + crypto.randomUUID(),
    email,
    name,
    role,
    passwordHash: hashPassword(password),
    createdAt: now
  };
  db.users.push(user);
  if (role === 'creator') {
    db.creator.name = name;
    db.creator.handle = (email.split('@')[0].replace(/[^a-z0-9]/g, '') || 'creator').slice(0, 30);
  }
  return startSession(req, res, user, 201);
}

async function handleLogin(req, res) {
  const body = await readJson(req);
  const email = cleanEmail(body.email);
  const password = String(body.password == null ? '' : body.password);
  if (!email || !password) throw userError(400, 'Enter your email and password.');
  const key = String((req.socket && req.socket.remoteAddress) || '') + '|' + email;
  const now = Date.now();
  const record = loginFailures.get(key);
  if (record && record.resetAt > now && record.count >= 10) {
    throw userError(429, 'Too many sign-in attempts. Wait a few minutes and try again.');
  }
  const user = db.users.find(function (item) { return item.email === email; });
  const ok = verifyPassword(password, user ? user.passwordHash : DUMMY_PASSWORD_HASH) && Boolean(user);
  if (!ok) {
    const next = record && record.resetAt > now ? record : { count: 0, resetAt: now + 10 * 60 * 1000 };
    next.count += 1;
    loginFailures.set(key, next);
    throw userError(401, 'Email or password is not correct.');
  }
  loginFailures.delete(key);
  return startSession(req, res, user, 200);
}

function handleLogout(req, res) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (token) {
    const hash = tokenHash(token);
    const before = db.sessions.length;
    db.sessions = db.sessions.filter(function (session) { return session.tokenHash !== hash; });
    if (db.sessions.length !== before) saveDb(db);
  }
  sendJson(res, 200, { user: null, state: buildState(null) }, {
    'Set-Cookie': SESSION_COOKIE + '=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0'
  });
}

/* ---------- Analytics & API state ---------- */

function computeStats(database) {
  const now = Date.now();
  const paid = database.orders.filter(function (order) {
    return order.status === 'paid';
  });

  const activeByFan = new Map();
  for (const order of paid) {
    if (order.kind !== 'membership' || !(order.expiresAt > now)) continue;
    const current = activeByFan.get(order.fanId);
    if (!current || current.expiresAt < order.expiresAt) activeByFan.set(order.fanId, order);
  }

  const netEarned = roundMoney(paid.reduce(function (sum, order) { return sum + order.creatorNet; }, 0));
  const payoutsTotal = roundMoney(database.payouts.reduce(function (sum, payout) {
    return payout.status === 'paid' ? sum + payout.amount : sum;
  }, 0));
  const available = Math.max(0, roundMoney(netEarned - payoutsTotal));

  const monthStart = new Date(now);
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const thisMonth = roundMoney(paid.reduce(function (sum, order) {
    return (order.paidAt || order.createdAt) >= monthStart.getTime() ? sum + order.creatorNet : sum;
  }, 0));

  const last7Days = [];
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  for (let offset = 6; offset >= 0; offset -= 1) {
    const startDate = new Date(todayStart.getTime());
    startDate.setDate(startDate.getDate() - offset);
    const start = startDate.getTime();
    const end = start + DAY;
    const total = roundMoney(paid.reduce(function (sum, order) {
      const at = order.paidAt || order.createdAt;
      return at >= start && at < end ? sum + order.creatorNet : sum;
    }, 0));
    last7Days.push({
      date: startDate.toISOString().slice(0, 10),
      label: weekday.format(startDate),
      total,
      isToday: offset === 0
    });
  }

  return {
    available,
    lifetime: netEarned,
    payoutsTotal,
    thisMonth,
    members: activeByFan.size,
    paidOrders: paid.length,
    payouts: database.payouts.length,
    last7Days
  };
}

function postIsOpen(post, viewer, creatorView) {
  if (creatorView) return true;
  if (post.status !== 'published') return false;
  if (post.access === 'public') return true;
  if (!viewer) return false;
  const now = Date.now();
  if (post.access === 'members') {
    return db.orders.some(function (order) {
      return order.status === 'paid' && order.kind === 'membership' && order.fanId === viewer.id && order.expiresAt > now;
    });
  }
  if (post.access === 'paid') {
    return db.orders.some(function (order) {
      return order.status === 'paid' && order.kind === 'post' && order.itemId === post.id && order.fanId === viewer.id;
    });
  }
  return false;
}

function publicStats(database) {
  return {
    available: 0,
    lifetime: 0,
    payoutsTotal: 0,
    thisMonth: 0,
    members: computeStats(database).members,
    paidOrders: 0,
    payouts: 0,
    last7Days: []
  };
}

function buildState(viewer) {
  const viewerUser = viewer || null;
  const creatorView = Boolean(viewerUser && viewerUser.role === 'creator');
  const publishedPosts = db.posts.filter(function (post) { return post.status === 'published'; }).length;
  const posts = [];
  for (const post of db.posts) {
    if (!creatorView && post.status !== 'published') continue;
    const open = postIsOpen(post, viewerUser, creatorView);
    posts.push(open ? post : Object.assign({}, post, { caption: '', locked: true }));
  }
  let orders = [];
  if (creatorView) orders = db.orders;
  else if (viewerUser) orders = db.orders.filter(function (order) { return order.fanId === viewerUser.id; });
  const meta = {
    appName: 'Velvet',
    paymentsMode: PAYMENTS_MODE,
    aiMode: AI_MODE,
    aiModel: AI_MODE === 'live' ? BASETEN_MODEL_ID : 'Velvet demo writer',
    feeRate: Math.round(PLATFORM_FEE_RATE * 100),
    cryptoRates: CRYPTO_RATES,
    publishedPosts,
    authMode: PAYMENTS_MODE,
    creatorSetupOpen: !db.users.some(function (user) { return user.role === 'creator'; }),
    creatorSetupCodeRequired: Boolean(CREATOR_SETUP_CODE),
    demoAccounts: PAYMENTS_MODE === 'demo' ? {
      creator: { email: DEMO_ACCOUNTS.creator.email, password: DEMO_ACCOUNTS.creator.password },
      fan: { email: DEMO_ACCOUNTS.fan.email, password: DEMO_ACCOUNTS.fan.password }
    } : null
  };
  return {
    user: publicUser(viewerUser),
    creator: db.creator,
    tiers: db.tiers,
    posts: posts.sort(function (a, b) { return b.createdAt - a.createdAt; }),
    orders: orders.slice().sort(function (a, b) { return b.createdAt - a.createdAt; }).map(publicOrder),
    payouts: creatorView ? db.payouts.slice().sort(function (a, b) { return b.createdAt - a.createdAt; }) : [],
    stats: creatorView ? computeStats(db) : publicStats(db),
    meta
  };
}

/* ---------- HTTP helpers ---------- */

function sendJson(res, statusCode, payload, extraHeaders) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
    'X-Content-Type-Options': 'nosniff'
  }, extraHeaders || {}));
  res.end(body);
}

function readRawBody(req, limit) {
  return new Promise(function (resolve, reject) {
    const chunks = [];
    let total = 0;
    req.on('data', function (chunk) {
      total += chunk.length;
      if (total > limit) {
        reject(userError(413, 'Request is too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', function () { resolve(Buffer.concat(chunks)); });
    req.on('error', reject);
  });
}

async function readJson(req, limit) {
  const raw = await readRawBody(req, limit || 200000);
  if (!raw.length) return {};
  try {
    const parsed = JSON.parse(raw.toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not an object');
    }
    return parsed;
  } catch (error) {
    throw userError(400, 'Invalid JSON body.');
  }
}

function originFor(req) {
  if (PUBLIC_URL) return PUBLIC_URL;
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  const proto = forwardedProto || 'http';
  const host = forwardedHost || req.headers.host || ('localhost:' + PORT);
  return proto + '://' + host;
}

/* ---------- Stripe (card + crypto stablecoin checkout) ---------- */

function stripeErrorText(data, status) {
  if (data && data.error && data.error.message) return String(data.error.message).slice(0, 300);
  return 'Stripe request failed with status ' + status + '.';
}

async function createStripeSession(order, method, origin) {
  const params = new URLSearchParams();
  params.set('mode', 'payment');
  params.set('allowed_payment_method_types[0]', method === 'crypto' ? 'crypto' : 'card');
  params.set('line_items[0][price_data][currency]', 'usd');
  params.set('line_items[0][price_data][product_data][name]', order.title.slice(0, 120));
  params.set('line_items[0][price_data][unit_amount]', String(Math.round(order.amount * 100)));
  params.set('line_items[0][quantity]', '1');
  params.set('client_reference_id', order.id);
  params.set('metadata[order_id]', order.id);
  params.set('metadata[order_kind]', order.kind);
  params.set('success_url', origin + '/api/checkout/complete?session_id={CHECKOUT_SESSION_ID}&order=' + encodeURIComponent(order.id));
  params.set('cancel_url', origin + '/?checkout=cancelled');
  if (order.fanEmail) params.set('customer_email', order.fanEmail);

  let response;
  try {
    response = await fetch(STRIPE_API_BASE + '/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + STRIPE_SECRET_KEY,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Stripe-Version': STRIPE_API_VERSION
      },
      body: params.toString(),
      signal: AbortSignal.timeout(30000)
    });
  } catch (error) {
    throw userError(502, 'Could not reach Stripe. Check the server connection and try again.');
  }

  let data = {};
  try { data = await response.json(); } catch (error) { data = {}; }
  if (!response.ok) {
    let message = stripeErrorText(data, response.status);
    if (method === 'crypto') {
      message += ' Crypto checkout also requires the Crypto payment method to be enabled for your Stripe account.';
    }
    throw userError(502, message);
  }
  if (!data.url || !data.id) throw userError(502, 'Stripe did not return a checkout page.');
  return data;
}

async function retrieveStripeSession(sessionId) {
  const response = await fetch(STRIPE_API_BASE + '/v1/checkout/sessions/' + encodeURIComponent(sessionId), {
    headers: {
      Authorization: 'Bearer ' + STRIPE_SECRET_KEY,
      'Stripe-Version': STRIPE_API_VERSION
    },
    signal: AbortSignal.timeout(30000)
  });
  let data = {};
  try { data = await response.json(); } catch (error) { data = {}; }
  if (!response.ok) throw new Error(stripeErrorText(data, response.status));
  return data;
}

function verifyStripeSignature(rawBody, signatureHeader, secret) {
  const header = String(signatureHeader || '');
  const parts = header.split(',').map(function (part) { return part.trim().split('='); });
  let timestamp = '';
  const signatures = [];
  for (const pair of parts) {
    if (pair[0] === 't') timestamp = pair[1] || '';
    if (pair[0] === 'v1') signatures.push(pair[1] || '');
  }
  if (!timestamp || !signatures.length) return false;
  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) return false;
  const expected = crypto.createHmac('sha256', secret)
    .update(timestamp + '.' + rawBody.toString('utf8'))
    .digest('hex');
  const expectedBuffer = Buffer.from(expected, 'utf8');
  return signatures.some(function (signature) {
    const actualBuffer = Buffer.from(signature, 'utf8');
    return actualBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(actualBuffer, expectedBuffer);
  });
}

async function handleStripeWebhook(req, res) {
  if (!STRIPE_WEBHOOK_SECRET) {
    return sendJson(res, 400, { error: 'STRIPE_WEBHOOK_SECRET is not configured.' });
  }
  const raw = await readRawBody(req, 1000000);
  if (!verifyStripeSignature(raw, req.headers['stripe-signature'], STRIPE_WEBHOOK_SECRET)) {
    return sendJson(res, 400, { error: 'Invalid Stripe signature.' });
  }
  let event;
  try {
    event = JSON.parse(raw.toString('utf8'));
  } catch (error) {
    return sendJson(res, 400, { error: 'Invalid Stripe event.' });
  }
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const session = (event.data && event.data.object) || {};
    const orderId = (session.metadata && session.metadata.order_id) || session.client_reference_id;
    const order = db.orders.find(function (item) { return item.id === orderId; });
    if (order && session.payment_status === 'paid') {
      markOrderPaid(order);
      saveDb(db);
    }
  }
  return sendJson(res, 200, { received: true });
}

/* ---------- Orders & payouts ---------- */

function markOrderPaid(order) {
  if (order.status === 'paid') return;
  const now = Date.now();
  order.status = 'paid';
  order.paidAt = now;
  order.checkoutUrl = null;
  if (order.kind === 'membership') {
    const existing = db.orders
      .filter(function (other) {
        return other.id !== order.id &&
          other.status === 'paid' &&
          other.kind === 'membership' &&
          other.fanId === order.fanId &&
          other.itemId === order.itemId &&
          other.expiresAt > now;
      })
      .sort(function (a, b) { return b.expiresAt - a.expiresAt; })[0];
    order.expiresAt = (existing ? existing.expiresAt : now) + 30 * DAY;
  }
}

function cleanEmail(value) {
  const text = String(value == null ? '' : value).trim().toLowerCase();
  if (!text) return '';
  if (text.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
    throw userError(400, 'Enter a valid email address.');
  }
  return text;
}

function buildOrderFromCheckout(body, user) {
  const kind = String(body.kind || '');
  const method = String(body.method || '');
  if (!['membership', 'post', 'tip'].includes(kind)) throw userError(400, 'Choose what you are buying.');
  if (!['card', 'crypto'].includes(method)) throw userError(400, 'Choose card or crypto.');

  const fanName = cleanSingleLine(body.fanName, 60) || user.name;
  const fanEmail = cleanEmail(body.fanEmail) || user.email;
  if (!fanName) throw userError(400, 'Enter your name.');
  if (!fanEmail) throw userError(400, 'Enter your email for the receipt.');
  const fanId = user.id;

  let title = '';
  let itemId = null;
  let amount = 0;

  if (kind === 'membership') {
    const tier = db.tiers.find(function (item) { return item.id === body.itemId; });
    if (!tier) throw userError(404, 'That membership is not available.');
    if (!(tier.price > 0 && tier.price <= MAX_MEMBERSHIP_PRICE)) throw userError(400, 'That membership price is not valid.');
    title = tier.name + ' membership';
    itemId = tier.id;
    amount = roundMoney(tier.price);
  } else if (kind === 'post') {
    const post = db.posts.find(function (item) { return item.id === body.itemId; });
    if (!post || post.status !== 'published') throw userError(404, 'That post is not available.');
    if (post.access !== 'paid' || !(post.price > 0)) throw userError(400, 'That post does not need a purchase.');
    const alreadyOwned = db.orders.some(function (order) {
      return order.status === 'paid' && order.kind === 'post' && order.itemId === post.id && order.fanId === fanId;
    });
    if (alreadyOwned) throw userError(409, 'You already unlocked this post on this device.');
    title = post.title;
    itemId = post.id;
    amount = roundMoney(post.price);
  } else {
    const tip = parseMoney(body.amount);
    if (tip === null) throw userError(400, 'Enter a tip amount greater than $0 with up to 2 decimals.');
    if (tip > MAX_TIP) throw userError(400, 'Tips can be up to ' + usd(MAX_TIP) + '.');
    title = 'Tip for ' + db.creator.name;
    amount = tip;
  }

  return {
    id: 'ord_' + crypto.randomUUID(),
    ref: newOrderRef(),
    kind,
    itemId,
    title,
    amount,
    creatorNet: netFor(amount),
    method,
    status: 'pending',
    fanId,
    fanName,
    fanEmail,
    createdAt: Date.now(),
    paidAt: null,
    expiresAt: null,
    demo: PAYMENTS_MODE === 'demo',
    stripeSessionId: null,
    checkoutUrl: null
  };
}

async function handleCheckout(req, res, user) {
  const body = await readJson(req);
  const order = buildOrderFromCheckout(body, user);

  if (PAYMENTS_MODE === 'demo') {
    db.orders.push(order);
    saveDb(db);
    return sendJson(res, 201, { mode: 'demo', orderId: order.id, order: publicOrder(order) });
  }

  const origin = originFor(req);
  let session;
  try {
    session = await createStripeSession(order, order.method, origin);
  } catch (error) {
    order.status = 'failed';
    db.orders.push(order);
    saveDb(db);
    throw error;
  }
  order.stripeSessionId = session.id;
  order.checkoutUrl = session.url;
  db.orders.push(order);
  saveDb(db);
  return sendJson(res, 201, { mode: 'redirect', orderId: order.id, url: session.url });
}

async function handleConfirmDemoOrder(req, res, orderId, user) {
  if (PAYMENTS_MODE !== 'demo') throw userError(403, 'Demo confirmation is disabled in live payments mode.');
  const order = db.orders.find(function (item) { return item.id === orderId; });
  if (!order) throw userError(404, 'Order not found.');
  await readJson(req);
  if (order.fanId !== user.id) throw userError(403, 'This order belongs to another account.');
  if (order.status === 'failed') throw userError(409, 'This order failed. Please start a new checkout.');
  markOrderPaid(order);
  saveDb(db);
  return sendJson(res, 200, { order: publicOrder(order), state: buildState(user) });
}

async function handleCheckoutComplete(url, res) {
  const orderId = url.searchParams.get('order') || '';
  const sessionId = url.searchParams.get('session_id') || '';
  const order = db.orders.find(function (item) { return item.id === orderId; });
  if (!order) return redirect(res, '/?checkout=error');

  if (order.status !== 'paid' && PAYMENTS_MODE === 'live' && sessionId) {
    try {
      const session = await retrieveStripeSession(sessionId);
      const metaOrder = (session.metadata && session.metadata.order_id) || session.client_reference_id;
      if (metaOrder === order.id && session.payment_status === 'paid') {
        markOrderPaid(order);
        saveDb(db);
      }
    } catch (error) {
      console.error('Stripe completion check failed:', error.message);
      return redirect(res, '/?checkout=pending&order=' + encodeURIComponent(order.id));
    }
  }

  if (order.status === 'paid') {
    return redirect(res, '/?paid=' + encodeURIComponent(order.id));
  }
  return redirect(res, '/?checkout=pending&order=' + encodeURIComponent(order.id));
}

function redirect(res, location) {
  res.writeHead(303, { Location: location, 'Cache-Control': 'no-store' });
  res.end();
}

function handlePayout(req, res, user) {
  requireCreator(user);
  const stats = computeStats(db);
  if (!(stats.available > 0)) throw userError(400, 'There is no available balance to pay out.');
  const now = Date.now();
  db.payouts.push({
    id: 'po_' + crypto.randomUUID(),
    ref: newPayoutRef(),
    amount: stats.available,
    status: 'paid',
    createdAt: now,
    note: 'Manual payout'
  });
  saveDb(db);
  return sendJson(res, 201, { state: buildState(user) });
}

/* ---------- Posts ---------- */

function handleCreatePost(req, res, body) {
  const title = cleanSingleLine(body.title, 90);
  const caption = cleanMultiline(body.caption, 2000);
  const access = String(body.access || 'public');
  const status = body.status === 'draft' ? 'draft' : 'published';
  let price = 0;
  let cover = null;
  let gradient = null;

  if (title.length < 3) throw userError(400, 'Add a title with at least 3 characters.');
  if (status === 'published' && caption.length < 10) throw userError(400, 'Write a caption with at least 10 characters before publishing.');
  if (!['public', 'members', 'paid'].includes(access)) throw userError(400, 'Choose who can see this post.');

  if (body.cover) {
    if (!ALLOWED_COVERS.includes(body.cover)) throw userError(400, 'Choose one of the available covers.');
    cover = body.cover;
  } else {
    gradient = ALLOWED_GRADIENTS.includes(body.gradient) ? body.gradient : 'rose';
  }

  if (access === 'paid') {
    price = parseMoney(body.price);
    if (price === null) throw userError(400, 'Enter a price greater than $0 with up to 2 decimals.');
    if (price > MAX_POST_PRICE) throw userError(400, 'Paid posts can cost up to ' + usd(MAX_POST_PRICE) + '.');
  }

  const post = {
    id: 'p_' + crypto.randomUUID(),
    title,
    caption,
    access,
    price,
    cover,
    gradient,
    status,
    createdAt: Date.now(),
    likes: 0,
    views: 0
  };
  db.posts.push(post);
  saveDb(db);
  return sendJson(res, 201, { post, state: buildState(body.viewer || null) });
}

/* ---------- AI writing studio ---------- */

const TOOL_INSTRUCTIONS = {
  caption: 'Write 3 short, scroll-stopping social captions. Each should feel personal, sound like the creator, and end with a soft call to action. No hard selling. Keep each under 90 words.',
  idea: 'Give 3 fresh post ideas. Each idea must include a hook and a one-line angle in under 60 words.',
  dm: 'Write 3 warm, personal replies to a fan message. Keep boundaries kind and clear. If the fan asks for free extras, gently point them to a membership or paid post. Never write explicit or adult content. Keep each under 70 words.',
  pricing: 'Give 3 specific pricing or packaging recommendations for the creator: for example a membership tier, a paid post, or a tip goal. Include concrete dollar amounts and a short reason. Keep each under 60 words.',
  bio: 'Write 3 short creator bio lines. Each must be under 28 words, sound human, and fit a premium creator storefront.'
};

function toneLabel(tone) {
  return { warm: 'warm and sincere', bold: 'bold and direct', playful: 'playful and cheeky', luxe: 'polished and cinematic' }[tone] || 'warm and sincere';
}

function buildAiPrompt(tool, topic, tone, audience) {
  const cleanTopic = cleanSingleLine(topic, 300);
  const cleanAudience = cleanSingleLine(audience, 120);
  const system = [
    'You are Velvet AI, a sharp, warm creative director for independent creator ' + db.creator.name + ' (handle @' + db.creator.handle + ').',
    'Her brand: ' + db.creator.tagline + ' Lifestyle, slow living, travel, style, and creative business.',
    'Tone: ' + toneLabel(tone) + '.',
    'Never write explicit or adult content. Never promise earnings. Do not invent facts about real people.',
    'Return ONLY valid JSON with this exact shape: {"suggestions": ["...", "...", "..."]}. No markdown, no commentary outside the JSON.'
  ].join(' ');
  const user = [
    'Tool: ' + tool,
    TOOL_INSTRUCTIONS[tool],
    'Topic or context: ' + cleanTopic,
    cleanAudience ? 'Audience or additional context: ' + cleanAudience : '',
    'Write 3 distinct options.'
  ].filter(Boolean).join('\n');
  return { system, user, cleanTopic, cleanAudience };
}

function cleanSuggestion(value) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, 900);
}

function parseAiSuggestions(text) {
  const clean = String(text || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    const data = JSON.parse(clean);
    const list = Array.isArray(data) ? data : (data && data.suggestions);
    if (Array.isArray(list)) {
      const out = list.map(cleanSuggestion).filter(function (item) { return item.length > 0; }).slice(0, 3);
      if (out.length) return out;
    }
  } catch (error) {
    /* Fall back to line parsing. */
  }
  const numbered = clean.split(/\n+/)
    .filter(function (line) { return /^\s*\d+[.)]\s+/.test(line); })
    .map(function (line) { return cleanSuggestion(line.replace(/^\s*\d+[.)]\s+/, '')); })
    .filter(Boolean)
    .slice(0, 3);
  if (numbered.length) return numbered;
  const lines = clean.split(/\n+/)
    .map(function (line) { return cleanSuggestion(line.replace(/^\s*[-*\u2022]\s+/, '')); })
    .filter(function (line) { return line.length > 2; })
    .slice(0, 3);
  return lines.length ? lines : [cleanSuggestion(clean)].filter(Boolean);
}

function localSuggestions(tool, topic, tone, audience) {
  const t = cleanSingleLine(topic, 120) || 'a slow Sunday';
  const lower = t.charAt(0).toLowerCase() + t.slice(1);
  const voice = {
    warm: {
      open: 'A soft little note from my corner of the world:',
      close: 'Take your time with this one. \ud83e\udd0d',
      line: 'gentle and honest',
      idea: 'Keep it tender and personal'
    },
    bold: {
      open: 'Let us be clear about this:',
      close: 'No apologies. Just intention.',
      line: 'direct and unapologetic',
      idea: 'Lead with a strong point of view'
    },
    playful: {
      open: 'Okay, can we talk about this for a second?',
      close: 'Consider this your sign. Details soon. \ud83d\ude09',
      line: 'light and a little cheeky',
      idea: 'Open with a playful confession'
    },
    luxe: {
      open: 'An ode to the finer, quieter things:',
      close: 'More behind the velvet curtain.',
      line: 'polished and cinematic',
      idea: 'Treat it like a tiny editorial film'
    }
  }[tone] || { open: 'A little note:', close: 'More soon.', line: 'warm and honest', idea: 'Keep it personal' };

  if (tool === 'caption') {
    return [
      voice.open + ' ' + t + ' is not a trend for me, it is a rhythm. The kind you choose on purpose, even on the messy days.\n\nSave this as permission to do the thing that makes you feel like you. ' + voice.close,
      'Things I am keeping close this week: ' + lower + '.\n\nNo big announcement. Just a quiet shift in the way I want to feel. Tell me one small thing you are making space for lately.',
      'If you have been waiting for a sign to lean into ' + lower + ', this is it.\n\nHere is what changed for me: I stopped asking whether it was practical and started asking whether it felt true. More in the members\u2019 letter this week. ' + voice.close
    ];
  }

  if (tool === 'idea') {
    return [
      'The 3 small rituals I do every week to feel like myself. Hook: "None of these take more than ten minutes." Tie each one back to ' + lower + ', and close with a question for your members.',
      'A before-and-after story. Hook: "What changed when I finally made room for ' + lower + '?" Share three before-and-after moments as a carousel or a short voiceover video. ' + voice.idea + '.',
      'Ask the audience. Hook: "What does ' + lower + ' look like for you this week?" Collect replies in your story, then share your favourite answers in a members-only follow-up.'
    ];
  }

  if (tool === 'dm') {
    const fanBit = audience ? ' I love what you said about ' + cleanSingleLine(audience, 60).charAt(0).toLowerCase() + cleanSingleLine(audience, 60).slice(1) + '.' : '';
    return [
      'Hi! Thank you so much for this message, it honestly made my day.' + fanBit + ' I keep the longer, more personal stories for members, but I would love to hear what you would like to see next. ' + voice.close,
      'This is so kind, thank you. I am so glad ' + lower + ' resonated with you. I am keeping my replies short this week so I can be present, but you are always welcome in the members\u2019 circle if you want more of the behind-the-scenes stuff.',
      'Hey! I really appreciate you being here.' + fanBit + ' I do not send full collections in DMs, but I think you would love this month\u2019s members-only post. No pressure at all, just wanted to point you there. ' + voice.close
    ];
  }

  if (tool === 'pricing') {
    return [
      'Entry membership at $6 per month. Unlock members-only posts and early access. It is an easy yes for new fans and builds a reliable base before you raise the price.',
      'Core membership at $14 per month. Add one monthly Q&A and full members-only posts. This is the tier most fans will choose, and $14 still feels like a small gift.',
      'One-time paid post at $8 for ' + lower + '. Keep it separate from the membership so casual fans can buy without committing. Bundle two related paid posts for $14 when you have a series.'
    ];
  }

  // bio
  return [
    'Soft life, sharp eye. Notes on slow mornings, warm places, and making things on your own terms.',
    'I make quiet mornings, slow travel diaries, and little reminders that you are allowed to take up space.',
    'Creator of ' + (t.length > 42 ? lower.slice(0, 42) + '\u2026' : lower) + ', and collector of small, beautiful moments. This is the members\u2019 side of my world.'
  ];
}

async function handleAiGenerate(req, res, body) {
  const tool = String(body.tool || '');
  if (!ALLOWED_TOOLS.includes(tool)) throw userError(400, 'Choose an AI tool first.');
  const topic = cleanSingleLine(body.topic, 300);
  if (topic.length < 2) throw userError(400, 'Tell Velvet AI what you want to write about.');
  const tone = ALLOWED_TONES.includes(body.tone) ? body.tone : 'warm';
  const audience = cleanSingleLine(body.audience, 120);

  if (AI_MODE === 'demo') {
    return sendJson(res, 200, {
      source: 'demo',
      model: 'Velvet demo writer',
      suggestions: localSuggestions(tool, topic, tone, audience).map(cleanSuggestion)
    });
  }

  const prompt = buildAiPrompt(tool, topic, tone, audience);
  let response;
  try {
    response = await fetch(BASETEN_API_URL, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + BASETEN_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: BASETEN_MODEL_ID,
        messages: [
          { role: 'system', content: prompt.system },
          { role: 'user', content: prompt.user }
        ],
        temperature: 0.8,
        max_tokens: 900
      }),
      signal: AbortSignal.timeout(45000)
    });
  } catch (error) {
    throw userError(502, 'Could not reach the AI service. Check the server connection and try again.');
  }
  let data = {};
  try { data = await response.json(); } catch (error) { data = {}; }
  if (!response.ok) {
    const detail = data && data.error && (data.error.message || data.error);
    throw userError(502, 'The AI service returned an error' + (detail ? ': ' + String(detail).slice(0, 200) : '.'));
  }
  const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!text) throw userError(502, 'The AI service returned an empty reply. Try again.');
  const suggestions = parseAiSuggestions(text);
  if (!suggestions.length) throw userError(502, 'The AI service reply could not be read. Try again.');
  return sendJson(res, 200, { source: 'live', model: BASETEN_MODEL_ID, suggestions });
}

/* ---------- API router ---------- */

async function handleApi(req, res, url) {
  const pathname = url.pathname;
  const method = req.method || 'GET';

  if (pathname === '/api/auth/register' && method === 'POST') {
    return handleRegister(req, res);
  }
  if (pathname === '/api/auth/login' && method === 'POST') {
    return handleLogin(req, res);
  }
  if (pathname === '/api/auth/logout' && method === 'POST') {
    return handleLogout(req, res);
  }

  const user = getAuthUser(req);

  if (pathname === '/api/state' && method === 'GET') {
    return sendJson(res, 200, buildState(user));
  }
  if (pathname === '/api/health' && method === 'GET') {
    return sendJson(res, 200, { ok: true, paymentsMode: PAYMENTS_MODE, aiMode: AI_MODE, auth: 'accounts' });
  }
  if (pathname === '/api/checkout' && method === 'POST') {
    requireUser(user);
    return handleCheckout(req, res, user);
  }
  if (pathname === '/api/payouts' && method === 'POST') {
    return handlePayout(req, res, user);
  }

  const confirmMatch = pathname.match(/^\/api\/orders\/([^/]+)\/confirm-demo$/);
  if (confirmMatch && method === 'POST') {
    requireUser(user);
    return handleConfirmDemoOrder(req, res, decodeURIComponent(confirmMatch[1]), user);
  }

  if (pathname === '/api/posts' && method === 'POST') {
    requireCreator(user);
    const body = await readJson(req);
    return handleCreatePost(req, res, Object.assign({}, body, { viewer: user }));
  }
  if (pathname === '/api/ai/generate' && method === 'POST') {
    requireCreator(user);
    const body = await readJson(req);
    return handleAiGenerate(req, res, body);
  }

  return sendJson(res, 404, { error: 'API route not found.' });
}

/* ---------- Static files ---------- */

function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    return res.end('Method not allowed');
  }
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch (error) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Bad request');
  }
  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const filePath = path.resolve(PUBLIC_DIR, relative);
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Forbidden');
  }

  fs.stat(filePath, function (error, stat) {
    if (error || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    const ext = path.extname(filePath).toLowerCase();
    const headers = {
      ...SECURITY_HEADERS,
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'
    };
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    const stream = fs.createReadStream(filePath);
    stream.on('error', function () {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
    stream.pipe(res);
  });
}

/* ---------- Server ---------- */

const server = http.createServer(async function (req, res) {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    if (req.method === 'POST' && url.pathname === '/api/webhooks/stripe') {
      return await handleStripeWebhook(req, res);
    }
    if (req.method === 'GET' && url.pathname === '/api/checkout/complete') {
      return await handleCheckoutComplete(url, res);
    }
    if (url.pathname.startsWith('/api/')) {
      return await handleApi(req, res, url);
    }
    return serveStatic(req, res, url.pathname);
  } catch (error) {
    if (res.headersSent) {
      res.end();
      return;
    }
    if (error && error.expose) {
      return sendJson(res, error.statusCode || 400, { error: error.message });
    }
    console.error('Unhandled request error:', error);
    return sendJson(res, 500, { error: 'Something went wrong on the server. Please try again.' });
  }
});

server.listen(PORT, HOST, function () {
  console.log('Velvet is running at http://localhost:' + PORT + ' (payments: ' + PAYMENTS_MODE + ', AI: ' + AI_MODE + ')');
});
