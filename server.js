import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';
import admin from 'firebase-admin';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue as RealFieldValue, Timestamp as RealTimestamp, getFirestore } from 'firebase-admin/firestore';
import {
  firebaseConfig,
  getAdminEmail,
  DEFAULT_LIBRARY_ID,
  RENEW_DURATION_DAYS,
  MAX_RENEWALS,
  DEFAULT_SETTINGS,
  INITIAL_BOOKS,
  INITIAL_ROOMS,
  INITIAL_DIGITAL_RESOURCES,
  ROOM_SLOTS,
  BUNDLED_BOOKS,
  BUNDLED_BOOKS_MAP,
  CURATED_COVERS,
} from './server/config.js';
import {
  cleanString,
  isSafeUrl,
  serializeTs,
  makeReceiptCode,
  isAdminUser,
  computeOverdueFine,
  serializeBook,
  serializeLoan,
  serializePayment,
  makeWelcomeCouponDoc,
  normalizeCouponData,
  serializeCoupon,
  getRazorpayConfig,
  safeTimingEqualHex,
  hashPassword,
  verifyPassword,
} from './server/utils.js';
import { createAuthHelpers } from './server/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp(deps = {}) {
  const FieldValue = deps.FieldValue || RealFieldValue;
  const Timestamp = deps.Timestamp || RealTimestamp;
  let adminDb = deps.adminDb;
  let adminAuth = deps.adminAuth;

  if (!adminDb || !adminAuth) {
    const adminApp = admin.apps.length
      ? admin.apps[0]
      : admin.initializeApp({ projectId: firebaseConfig.projectId });
    adminDb = adminDb || getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);
    adminAuth = adminAuth || getAuth(adminApp);
  }

  const {
    signSessionToken,
    verifySessionToken,
    resolveUserRole,
    invalidateUserRoleCache,
    requireAuth,
    requireStaff,
    requireAdmin,
  } = createAuthHelpers({ adminDb, adminAuth, Timestamp });

  function emailKeyHash(email) {
    return crypto.createHash('sha256').update(String(email || '').trim().toLowerCase()).digest('hex');
  }

  function makeMembershipCode(uid) {
    return `LV-${crypto.createHash('sha1').update(String(uid || '')).digest('hex').slice(0, 6).toUpperCase()}`;
  }

  let catalogSeeded = false;
  async function ensureCatalogSeeded() {
    if (catalogSeeded) return;
    const [booksSnap, roomsSnap, digSnap] = await Promise.all([
      adminDb.collection('books').limit(1).get(),
      adminDb.collection('rooms').limit(1).get(),
      adminDb.collection('digital_resources').limit(1).get(),
    ]);
    const batch = adminDb.batch();
    const now = Timestamp.now();
    let hasWrites = false;
    if (booksSnap.empty) {
      for (const b of INITIAL_BOOKS) {
        batch.set(adminDb.collection('books').doc(b.id), {
          ...b,
          reviewCount: Number(b.reviewCount || 0),
          createdByUid: 'system-seed',
          createdAt: now,
          updatedAt: now,
        });
      }
      hasWrites = true;
    }
    if (roomsSnap.empty) {
      for (const room of INITIAL_ROOMS) {
        batch.set(adminDb.collection('rooms').doc(room.id), room);
      }
      hasWrites = true;
    }
    if (digSnap.empty) {
      for (const res of INITIAL_DIGITAL_RESOURCES) {
        batch.set(adminDb.collection('digital_resources').doc(res.id), {
          ...res,
          createdAt: now,
          updatedAt: now,
        });
      }
      hasWrites = true;
    }
    if (hasWrites) await batch.commit();
    catalogSeeded = true;
  }

const CATALOG_CACHE_TTL_MS = 5 * 60 * 1000;
let catalogCache = null;

function invalidateCatalogCache() {
  catalogCache = null;
}

function upgradeToHdCover(url) {
  const clean = String(url || '').trim();
  if (!clean) return '';
  if (clean.includes('covers.openlibrary.org/')) {
    const base = clean.split('?')[0].replace(/-[SM]\.jpg$/i, '-L.jpg');
    return base.endsWith('-L.jpg') ? `${base}?default=false` : base;
  }
  return clean;
}

async function getMergedCatalog() {
  if (catalogCache && Date.now() - catalogCache.builtAt < CATALOG_CACHE_TTL_MS) {
    return catalogCache;
  }
  await ensureCatalogSeeded();
  const snap = await adminDb.collection('books').get();
  const merged = new Map();

  for (const b of BUNDLED_BOOKS) {
    const hdCover = upgradeToHdCover(b.coverUrl);
    if (!hdCover || hdCover.startsWith('/images/cover-')) continue;
    merged.set(b.id, { ...b, coverUrl: hdCover });
  }
  for (const doc of snap.docs) {
    const d = doc.data();
    if (d && d.deleted === true) {
      merged.delete(doc.id);
      continue;
    }
    const serialized = serializeBook(doc);
    let cover = upgradeToHdCover(serialized.coverUrl);
    const bundled = BUNDLED_BOOKS_MAP.get(doc.id);
    // Prefer real HD Open Library cover from bundled catalog over generic /images/cover-*.jpg or blank
    if ((!cover || cover.startsWith('/images/cover-')) && bundled?.coverUrl) {
      cover = upgradeToHdCover(bundled.coverUrl);
    }
    // Skip books without any real cover image
    if (!cover || cover.startsWith('/images/cover-')) {
      merged.delete(doc.id);
      continue;
    }
    merged.set(doc.id, { ...serialized, coverUrl: cover });
  }

  const books = [...merged.values()].sort((a, b) =>
    String(a.title || '').localeCompare(String(b.title || ''))
  );
  const jsonBuffer = Buffer.from(JSON.stringify({ books }), 'utf8');
  const gzipBuffer = zlib.gzipSync(jsonBuffer);
  const etag = `"lv-${crypto.createHash('sha256').update(jsonBuffer).digest('hex').slice(0, 20)}"`;
  catalogCache = { books, jsonBuffer, gzipBuffer, etag, builtAt: Date.now() };
  return catalogCache;
}

async function ensureBookExistsInFirestore(bookId) {
  const id = cleanString(bookId, 128);
  if (!id) return false;
  const bookRef = adminDb.collection('books').doc(id);
  const snap = await bookRef.get();
  if (snap.exists) {
    return snap.data()?.deleted !== true;
  }
  const bundled = BUNDLED_BOOKS_MAP.get(id);
  if (!bundled) return false;
  const now = Timestamp.now();
  try {
    await bookRef.create({
      ...bundled,
      reviewCount: Number(bundled.reviewCount || 0),
      createdByUid: 'system-bundled',
      createdAt: now,
      updatedAt: now,
    });
    invalidateCatalogCache();
  } catch (err) {
    if (err.code !== 6 && !String(err.message || '').includes('ALREADY_EXISTS')) {
      throw err;
    }
  }
  return true;
}

const settingsCacheByLib = new Map();
const SETTINGS_CACHE_TTL_MS = 60 * 1000;
let defaultLibraryEnsured = false;

function getLibraryId(req) {
  const raw = cleanString(req?.headers?.['x-library-id'] || req?.query?.libraryId || DEFAULT_LIBRARY_ID, 64);
  return raw && /^[a-zA-Z0-9_-]{2,64}$/.test(raw) ? raw : DEFAULT_LIBRARY_ID;
}

function invalidateSettingsCache(libraryId = '') {
  if (libraryId) settingsCacheByLib.delete(libraryId);
  else settingsCacheByLib.clear();
}

async function ensureDefaultLibrary() {
  if (defaultLibraryEnsured) return;
  try {
    const ref = adminDb.collection('libraries').doc(DEFAULT_LIBRARY_ID);
    const snap = await ref.get();
    if (!snap.exists) {
      const base = await getLibrarySettings(DEFAULT_LIBRARY_ID);
      await ref.set({
        name: base.payeeName || 'LibrisVault Campus Library',
        code: 'LV-MAIN',
        institutionType: 'College',
        logoUrl: '/favicon.svg',
        upiId: base.upiId,
        payeeName: base.payeeName,
        upiConfigured: base.upiConfigured,
        finePerDay: base.finePerDay,
        loanDurationDays: base.loanDurationDays,
        maxActiveLoans: base.maxActiveLoans,
        supportEmail: base.supportEmail || '',
        supportPhone: base.supportPhone || '',
        libraryAddress: base.libraryAddress || '',
        gstin: base.gstin || '',
        active: true,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    }
    defaultLibraryEnsured = true;
  } catch (err) {
    console.warn('ensureDefaultLibrary warning:', err.message);
  }
}

async function getLibrarySettings(libraryId = DEFAULT_LIBRARY_ID) {
  const libId = libraryId || DEFAULT_LIBRARY_ID;
  const now = Date.now();
  const cached = settingsCacheByLib.get(libId);
  if (cached && now - cached.at < SETTINGS_CACHE_TTL_MS) {
    return cached.data;
  }
  const snap =
    libId === DEFAULT_LIBRARY_ID
      ? await adminDb.collection('settings').doc('library').get()
      : await adminDb.collection('libraries').doc(libId).get();
  if (!snap.exists) {
    const fallback = { ...DEFAULT_SETTINGS, libraryId: libId };
    settingsCacheByLib.set(libId, { data: fallback, at: now });
    return fallback;
  }
  const d = snap.data();
  const data = {
    libraryId: libId,
    upiId: d.upiId || DEFAULT_SETTINGS.upiId,
    payeeName: d.payeeName || d.name || DEFAULT_SETTINGS.payeeName,
    upiConfigured: Boolean(d.upiConfigured),
    finePerDay: Math.max(1, Number(d.finePerDay || DEFAULT_SETTINGS.finePerDay)),
    loanDurationDays: Math.max(1, Number(d.loanDurationDays || DEFAULT_SETTINGS.loanDurationDays)),
    maxActiveLoans: Math.max(1, Number(d.maxActiveLoans || DEFAULT_SETTINGS.maxActiveLoans)),
    supportEmail: cleanString(d.supportEmail || '', 160),
    supportPhone: cleanString(d.supportPhone || '', 30),
    libraryAddress: cleanString(d.libraryAddress || '', 240),
    gstin: cleanString(d.gstin || '', 20),
    updatedAt: serializeTs(d.updatedAt),
  };
  settingsCacheByLib.set(libId, { data, at: now });
  return data;
}

async function logActivity({ actorUid, actorName, action, entityType, entityId, summary }) {
  try {
    await adminDb.collection('activity_logs').add({
      actorUid: cleanString(actorUid, 128),
      actorName: cleanString(actorName, 120),
      action: cleanString(action, 80),
      entityType: cleanString(entityType, 40),
      entityId: cleanString(entityId, 128),
      summary: cleanString(summary, 400),
      createdAt: Timestamp.now(),
    });
  } catch (err) {
    console.error('Activity log write failed:', err.message);
  }
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const FIREBASE_AUTH_ORIGIN = `https://${firebaseConfig.authDomain}`;
app.use(['/__/auth', '/__/firebase'], async (req, res) => {
  try {
    const targetUrl = `${FIREBASE_AUTH_ORIGIN}${req.originalUrl}`;
    const fwdHeaders = {};
    for (const key of ['accept', 'accept-language', 'content-type', 'cookie', 'user-agent']) {
      if (req.headers[key]) fwdHeaders[key] = req.headers[key];
    }
    let body;
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      if (chunks.length) body = Buffer.concat(chunks);
    }
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers: fwdHeaders,
      body,
      redirect: 'manual',
    });
    res.status(upstream.status);
    upstream.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (
        lower === 'content-encoding' ||
        lower === 'content-length' ||
        lower === 'transfer-encoding' ||
        lower === 'connection' ||
        lower === 'set-cookie'
      ) {
        return;
      }
      res.setHeader(key, value);
    });
    const setCookies = typeof upstream.headers.getSetCookie === 'function' ? upstream.headers.getSetCookie() : [];
    if (setCookies.length) {
      res.setHeader(
        'set-cookie',
        setCookies.map((c) => c.replace(/;\s*domain=[^;]+/gi, ''))
      );
    }
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch (err) {
    console.error('Firebase auth proxy error:', err);
    res.status(502).json({ error: 'Authentication proxy temporarily unavailable.' });
  }
});

app.use(
  express.json({
    limit: '512kb',
    verify: (req, _res, buf) => {
      if (req.originalUrl && req.originalUrl.startsWith('/api/payments/razorpay/webhook')) {
        req.rawBody = buf;
      }
    },
  })
);

// Hardened production HTTP headers & correlation request ID
app.use((req, res, next) => {
  const reqId = cleanString(req.headers['x-request-id'] || '', 64) || crypto.randomUUID().slice(0, 12);
  req.requestId = reqId;
  res.setHeader('X-Request-Id', reqId);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), payment=(self "https://checkout.razorpay.com"), camera=(self)');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com https://apis.google.com https://www.gstatic.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://covers.openlibrary.org https://openlibrary.org https://api.razorpay.com https://lumberjack.razorpay.com https://*.razorpay.com wss://*.firebaseio.com",
      "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://*.firebaseapp.com https://accounts.google.com",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'self'",
    ].join('; ')
  );
  next();
});

// Defense-in-depth CSRF protection: reject cross-origin state-changing API calls
app.use((req, res, next) => {
  if (!req.path.startsWith('/api/')) return next();
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  if (req.path === '/api/payments/razorpay/webhook') return next();
  const origin = req.headers.origin;
  if (!origin) return next();
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const requestHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
    if (requestHost && originHost !== requestHost) {
      return res.status(403).json({ error: 'Cross-origin request blocked for security.' });
    }
  } catch {
    return res.status(403).json({ error: 'Invalid Origin header.' });
  }
  return next();
});

// Bounded in-memory error ring buffer + optional webhook alerting for 5xx errors
const recentServerErrors = [];
const MAX_RECENT_ERRORS = 50;
function recordServerError({ requestId, method, path: reqPath, status, message }) {
  const entry = {
    at: new Date().toISOString(),
    requestId: requestId || 'sys',
    method: method || 'GET',
    path: String(reqPath || '').slice(0, 160),
    status: Number(status || 500),
    message: String(message || 'Unexpected error').slice(0, 240),
  };
  recentServerErrors.unshift(entry);
  if (recentServerErrors.length > MAX_RECENT_ERRORS) recentServerErrors.length = MAX_RECENT_ERRORS;
  const hookUrl = String(process.env.ERROR_WEBHOOK_URL || '').trim();
  if (hookUrl && /^https:\/\//i.test(hookUrl) && entry.status >= 500) {
    fetch(hookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ service: 'librisvault', ...entry }),
    }).catch(() => {});
  }
}

// Lightweight per-IP sliding-window rate limiter (memory-bounded)
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_READ = 180;
const RATE_LIMIT_WRITE = 60;
const rateBuckets = new Map();

function checkRateLimit(req, res, next) {
  if (!req.path.startsWith('/api/') || req.path === '/api/health') return next();
  const isAuth = req.path.startsWith('/api/auth/');
  const isInquiry = req.path === '/api/saas/inquiries';
  const isWrite = req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS';
  const limit = isInquiry ? 5 : isAuth ? 15 : isWrite ? RATE_LIMIT_WRITE : RATE_LIMIT_READ;
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const key = `${isInquiry ? 'q' : isAuth ? 'a' : isWrite ? 'w' : 'r'}:${ip}`;
  const now = Date.now();

  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets) {
      if (now > v.resetAt) rateBuckets.delete(k);
    }
  }

  let bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    bucket = { count: 0, resetAt: now + RATE_WINDOW_MS };
    rateBuckets.set(key, bucket);
  }
  bucket.count += 1;

  res.setHeader('X-RateLimit-Limit', String(limit));
  res.setHeader('X-RateLimit-Remaining', String(Math.max(0, limit - bucket.count)));
  if (bucket.count > limit) {
    const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retryAfter));
    return res.status(429).json({
      error: 'Too many requests. Please wait a moment and try again.',
    });
  }
  return next();
}
app.use(checkRateLimit);

const SERVER_STARTED_AT = Date.now();
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'librisvault',
    version: '1.0.0',
    uptimeSec: Math.floor((Date.now() - SERVER_STARTED_AT) / 1000),
    memoryMb: Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10,
    catalogTitles: catalogCache ? catalogCache.books.length : BUNDLED_BOOKS.length,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/admin/errors', requireAuth, requireAdmin, (req, res) => {
  res.json({ errors: recentServerErrors, count: recentServerErrors.length });
});

app.get('/api/catalog', async (req, res) => {
  try {
    const { jsonBuffer, gzipBuffer, etag } = await getMergedCatalog();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('ETag', etag);
    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    if (acceptEnc.includes('gzip')) {
      res.setHeader('Content-Encoding', 'gzip');
      res.send(gzipBuffer);
    } else {
      res.send(jsonBuffer);
    }
  } catch (err) {
    console.error('GET /api/catalog failed:', err.message);
    res.status(500).json({ error: 'Unable to load catalog right now' });
  }
});

// Lazy-materialize bundled catalog books into Firestore before client-side reading_list writes
app.post('/api/books/:id/ensure', requireAuth, async (req, res) => {
  try {
    const bookId = cleanString(req.params.id, 128);
    const exists = await ensureBookExistsInFirestore(bookId);
    if (!exists) return res.status(404).json({ error: 'Book not found' });
    res.json({ ok: true, id: bookId });
  } catch (err) {
    console.error('POST /api/books/:id/ensure failed:', err.message);
    res.status(500).json({ error: 'Unable to prepare book record' });
  }
});

const WELCOME_COUPON_CODE = 'WELCOME10';
const WELCOME_COUPON_AMOUNT = 10;
const DURATION_FEES = { 7: 10, 14: 20, 21: 30, 30: 40 };

function normalizeCouponData(data, uid) {
  if (!data) return null;
  const usedAmount = Math.max(0, Number(data.usedAmount || 0));
  const rawBalance = Math.max(0, Number(data.balance || 0));
  const cappedBalance = Math.max(0, Math.min(rawBalance, WELCOME_COUPON_AMOUNT - usedAmount));
  return {
    ...data,
    uid: data.uid || uid,
    code: WELCOME_COUPON_CODE,
    label: data.label || 'Welcome Member Fee Discount',
    initialAmount: WELCOME_COUPON_AMOUNT,
    balance: cappedBalance,
    usedAmount,
    status: cappedBalance > 0 ? 'active' : 'exhausted',
  };
}

function serializeCoupon(data, uid) {
  const norm = normalizeCouponData(data, uid);
  if (!norm) return null;
  return {
    uid: norm.uid,
    code: norm.code,
    label: norm.label,
    initialAmount: norm.initialAmount,
    balance: norm.balance,
    usedAmount: norm.usedAmount,
    status: norm.status,
    createdAt: serializeTs(norm.createdAt),
    updatedAt: serializeTs(norm.updatedAt),
  };
}

function makeWelcomeCouponDoc(uid, now) {
  return {
    uid,
    code: WELCOME_COUPON_CODE,
    label: 'Welcome Member Fee Discount',
    initialAmount: WELCOME_COUPON_AMOUNT,
    balance: WELCOME_COUPON_AMOUNT,
    usedAmount: 0,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };
}

// ==================== DIRECT IN-APP EMAIL / PASSWORD AUTH ====================
app.post('/api/auth/register', async (req, res) => {
  try {
    const name = cleanString(req.body?.name, 100);
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const password = String(req.body?.password || '');

    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
    }
    if (getAdminEmail() && email === getAdminEmail()) {
      return res.status(403).json({
        error: 'The administrator account must sign in using Continue with Google.',
      });
    }

    const hashKey = emailKeyHash(email);
    const credRef = adminDb.collection('auth_credentials').doc(hashKey);
    const uid = `em_${hashKey.slice(0, 22)}`;
    const { salt, hash } = hashPassword(password);
    const now = Timestamp.now();
    const membershipCode = makeMembershipCode(uid);
    const welcomeCoupon = makeWelcomeCouponDoc(uid, now);

    await adminDb.runTransaction(async (tx) => {
      const existingCred = await tx.get(credRef);
      if (existingCred.exists) {
        const err = new Error('An account with this email already exists. Please sign in.');
        err.status = 409;
        throw err;
      }
      tx.set(credRef, { uid, email, name, salt, hash, tokenVersion: 1, createdAt: now, updatedAt: now });
      tx.set(adminDb.collection('users').doc(uid), {
        displayName: name,
        photoURL: '',
        role: 'student',
        activeLoansCount: 0,
        totalBorrowed: 0,
        memberSince: now,
        updatedAt: now,
      });
      tx.set(adminDb.collection('users_private').doc(uid), {
        email,
        phone: '',
        address: '',
        membershipCode,
        updatedAt: now,
      });
      tx.set(adminDb.collection('coupons').doc(uid), welcomeCoupon);
    });

    const token = await signSessionToken({ uid, email, name, tokenVersion: 1 });
    res.status(201).json({
      token,
      user: { uid, email, displayName: name, photoURL: '', emailVerified: false, isAdmin: false, authMode: 'password' },
      coupon: serializeCoupon(welcomeCoupon, uid),
    });
  } catch (err) {
    console.error('POST /api/auth/register failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to create your account right now.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Please enter both email and password.' });
    }
    if (getAdminEmail() && email === getAdminEmail()) {
      return res.status(403).json({
        error: 'The administrator account uses Continue with Google for security.',
      });
    }

    const credRef = adminDb.collection('auth_credentials').doc(emailKeyHash(email));
    const snap = await credRef.get();
    if (!snap.exists) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const cred = snap.data();
    if (!verifyPassword(password, cred.salt, cred.hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const profileSnap = await adminDb.collection('users').doc(cred.uid).get();
    const displayName = profileSnap.data()?.displayName || cred.name || 'Reader';
    const token = await signSessionToken({ uid: cred.uid, email: cred.email, name: displayName, tokenVersion: Number(cred.tokenVersion || 1) });

    res.json({
      token,
      user: {
        uid: cred.uid,
        email: cred.email,
        displayName,
        photoURL: profileSnap.data()?.photoURL || '',
        emailVerified: false,
        isAdmin: false,
        authMode: 'password',
      },
    });
  } catch (err) {
    console.error('POST /api/auth/login failed:', err.message);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

app.post('/api/auth/change-password', requireAuth, async (req, res) => {
  try {
    if (req.user.authMode !== 'password') {
      return res.status(400).json({ error: 'Google Sign-In accounts manage passwords through Google.' });
    }
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    if (!currentPassword || newPassword.length < 8 || newPassword.length > 128) {
      return res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
    }
    const credRef = adminDb.collection('auth_credentials').doc(emailKeyHash(req.user.email));
    const snap = await credRef.get();
    if (!snap.exists) return res.status(404).json({ error: 'Account credentials not found.' });
    const cred = snap.data();
    if (!verifyPassword(currentPassword, cred.salt, cred.hash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    const { salt, hash } = hashPassword(newPassword);
    const nextTokenVersion = Number(cred.tokenVersion || 1) + 1;
    await credRef.update({ salt, hash, tokenVersion: nextTokenVersion, updatedAt: Timestamp.now() });
    const token = await signSessionToken({ uid: req.user.uid, email: req.user.email, name: req.user.name, tokenVersion: nextTokenVersion });
    res.json({ ok: true, token });
  } catch (err) {
    console.error('POST /api/auth/change-password failed:', err.message);
    res.status(500).json({ error: 'Unable to update password right now.' });
  }
});

app.get('/api/auth/me', requireAuth, async (req, res) => {
  res.json({
    user: {
      uid: req.user.uid,
      email: req.user.email,
      displayName: req.user.name,
      photoURL: req.user.picture || '',
      emailVerified: req.user.emailVerified,
      role: req.user.role || 'student',
      isAdmin: req.user.isAdmin,
      isStaff: Boolean(req.user.isStaff),
      authMode: req.user.authMode || 'google',
    },
  });
});

app.get('/api/me/state', requireAuth, async (req, res) => {
  try {
    const libraryId = getLibraryId(req);
    const settings = await getLibrarySettings(libraryId);
    const rzp = getRazorpayConfig();
    const isStaffOrAdmin = Boolean(req.user.isStaff || req.user.isAdmin);
    const loansQuery = isStaffOrAdmin
      ? adminDb.collection('loans').get()
      : adminDb.collection('loans').where('borrowerUid', '==', req.user.uid).get();
    const resQuery = isStaffOrAdmin
      ? adminDb.collection('reservations').get()
      : adminDb.collection('reservations').where('userUid', '==', req.user.uid).get();
    const rlQuery = adminDb.collection('reading_list').where('ownerId', '==', req.user.uid).get();

    const [loansSnap, resSnap, rlSnap, couponSnap] = await Promise.all([
      loansQuery,
      resQuery,
      rlQuery,
      adminDb.collection('coupons').doc(req.user.uid).get(),
    ]);
    res.json({
      loans: loansSnap.docs.map((d) => serializeLoan(d, settings.finePerDay)),
      reservations: resSnap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        createdAt: serializeTs(d.data().createdAt),
        updatedAt: serializeTs(d.data().updatedAt),
      })),
      readingList: rlSnap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        createdAt: serializeTs(d.data().createdAt),
        updatedAt: serializeTs(d.data().updatedAt),
      })),
      coupon: couponSnap.exists ? serializeCoupon(couponSnap.data(), req.user.uid) : null,
      settings: {
        ...settings,
        razorpayEnabled: rzp.enabled,
        razorpayWebhookEnabled: rzp.webhookEnabled,
      },
    });
  } catch (err) {
    console.error('GET /api/me/state failed:', err.message);
    res.status(500).json({ error: 'Unable to load your library account state.' });
  }
});

app.post('/api/me/reading-list', requireAuth, async (req, res) => {
  try {
    const bookId = cleanString(req.body?.bookId, 128);
    if (!bookId) return res.status(400).json({ error: 'Book ID is required.' });
    const ok = await ensureBookExistsInFirestore(bookId);
    if (!ok) return res.status(404).json({ error: 'Book not found.' });

    const existing = await adminDb
      .collection('reading_list')
      .where('ownerId', '==', req.user.uid)
      .where('bookId', '==', bookId)
      .limit(1)
      .get();
    if (!existing.empty) {
      const d = existing.docs[0];
      return res.json({ item: { id: d.id, ...d.data(), createdAt: serializeTs(d.data().createdAt), updatedAt: serializeTs(d.data().updatedAt) } });
    }

    const bookSnap = await adminDb.collection('books').doc(bookId).get();
    const book = bookSnap.data();
    const rawCover = cleanString(book?.coverUrl || '', 2048);
    const safeCover = isSafeUrl(rawCover) ? rawCover : '/images/cover-fiction.jpg';
    const now = Timestamp.now();
    const payload = {
      ownerId: req.user.uid,
      bookId,
      bookTitle: cleanString(book?.title || 'Book', 200),
      bookAuthor: cleanString(book?.author || '', 150),
      bookCategory: cleanString(book?.category || 'Fiction', 80),
      bookCoverUrl: safeCover,
      bookAccentColor: cleanString(book?.accentColor || '#1E4D3B', 20),
      note: '',
      createdAt: now,
      updatedAt: now,
    };
    const ref = await adminDb.collection('reading_list').add(payload);
    res.status(201).json({
      item: { id: ref.id, ...payload, createdAt: serializeTs(now), updatedAt: serializeTs(now) },
    });
  } catch (err) {
    console.error('POST /api/me/reading-list failed:', err.message);
    res.status(500).json({ error: 'Unable to save bookmark.' });
  }
});

app.patch('/api/me/reading-list/:id', requireAuth, async (req, res) => {
  try {
    const id = cleanString(req.params.id, 128);
    const note = cleanString(req.body?.note, 500);
    const ref = adminDb.collection('reading_list').doc(id);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: 'Bookmark not found.' });
    if (snap.data()?.ownerId !== req.user.uid) return res.status(403).json({ error: 'Not authorized.' });
    await ref.update({ note, updatedAt: Timestamp.now() });
    res.json({ ok: true, id, note });
  } catch (err) {
    console.error('PATCH /api/me/reading-list/:id failed:', err.message);
    res.status(500).json({ error: 'Unable to save note.' });
  }
});

app.delete('/api/me/reading-list/:id', requireAuth, async (req, res) => {
  try {
    const id = cleanString(req.params.id, 128);
    const ref = adminDb.collection('reading_list').doc(id);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: 'Bookmark not found.' });
    if (snap.data()?.ownerId !== req.user.uid) return res.status(403).json({ error: 'Not authorized.' });
    await ref.delete();
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/me/reading-list/:id failed:', err.message);
    res.status(500).json({ error: 'Unable to remove bookmark.' });
  }
});

// DPDP Act 2023 / GDPR: Self-service personal data export (never includes password hashes)
app.get('/api/me/export', requireAuth, async (req, res) => {
  try {
    const uid = req.user.uid;
    const [pubSnap, privSnap, loansSnap, resSnap, paySnap, rlSnap, reqSnap, couponSnap] = await Promise.all([
      adminDb.collection('users').doc(uid).get(),
      adminDb.collection('users_private').doc(uid).get(),
      adminDb.collection('loans').where('borrowerUid', '==', uid).get(),
      adminDb.collection('reservations').where('userUid', '==', uid).get(),
      adminDb.collection('payments').where('userUid', '==', uid).get(),
      adminDb.collection('reading_list').where('ownerId', '==', uid).get(),
      adminDb.collection('requests').where('requestedByUid', '==', uid).get(),
      adminDb.collection('coupons').doc(uid).get(),
    ]);

    const exportBundle = {
      exportedAt: new Date().toISOString(),
      service: 'LibrisVault',
      notice: 'Personal data export provided under the DPDP Act 2023. Password hashes and internal tokens are excluded.',
      account: {
        uid,
        email: req.user.email || '',
        authMode: req.user.authMode || 'google',
        profile: pubSnap.exists ? pubSnap.data() : null,
        privateContact: privSnap.exists ? privSnap.data() : null,
      },
      coupon: couponSnap.exists ? serializeCoupon(couponSnap.data(), uid) : null,
      loans: loansSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      reservations: resSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      payments: paySnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      readingList: rlSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      bookRequests: reqSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    };

    const filename = `librisvault-my-data-${new Date().toISOString().slice(0, 10)}.json`;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(JSON.stringify(exportBundle, null, 2));
  } catch (err) {
    console.error('GET /api/me/export failed:', err.message);
    res.status(500).json({ error: 'Unable to export your personal data right now.' });
  }
});

// DPDP Act 2023 / GDPR: Self-service account deletion (blocked if active loans or unpaid fines exist)
app.post('/api/me/delete', requireAuth, async (req, res) => {
  try {
    if (String(req.body?.confirm || '').trim().toUpperCase() !== 'DELETE') {
      return res.status(400).json({ error: 'Please type DELETE to confirm permanent account removal.' });
    }
    if (req.user.isAdmin) {
      return res.status(403).json({ error: 'Primary administrator accounts cannot be self-deleted. Transfer admin ownership first.' });
    }
    const uid = req.user.uid;
    const loansSnap = await adminDb.collection('loans').where('borrowerUid', '==', uid).get();
    const activeLoans = loansSnap.docs.filter((d) => {
      const st = d.data()?.status;
      return st === 'issued' || st === 'overdue';
    });
    const unpaidFineLoans = loansSnap.docs.filter((d) => Number(d.data()?.fineAmount || 0) > 0 && d.data()?.finePaid !== true);
    if (activeLoans.length > 0) {
      return res.status(409).json({
        error: `Please return your ${activeLoans.length} active borrowed book(s) before deleting your account.`,
      });
    }
    if (unpaidFineLoans.length > 0) {
      return res.status(409).json({
        error: 'Please settle your unpaid library fines before deleting your account.',
      });
    }

    const batch = adminDb.batch();
    batch.delete(adminDb.collection('users_private').doc(uid));
    batch.delete(adminDb.collection('coupons').doc(uid));
    batch.set(
      adminDb.collection('users').doc(uid),
      {
        displayName: 'Deleted Member',
        photoURL: '',
        role: 'student',
        status: 'deleted',
        deletedAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      },
      { merge: true }
    );

    if (req.user.authMode === 'password' && req.user.email) {
      batch.delete(adminDb.collection('auth_credentials').doc(emailKeyHash(req.user.email)));
    }

    const rlSnap = await adminDb.collection('reading_list').where('ownerId', '==', uid).get();
    for (const d of rlSnap.docs) batch.delete(d.ref);

    const resSnap = await adminDb.collection('reservations').where('userUid', '==', uid).get();
    for (const d of resSnap.docs) {
      if (d.data()?.status === 'waiting' || d.data()?.status === 'ready') {
        batch.update(d.ref, { status: 'cancelled', updatedAt: Timestamp.now() });
      }
    }

    await batch.commit();
    invalidateUserRoleCache(uid);

    if (req.user.authMode !== 'password' && adminAuth && typeof adminAuth.revokeRefreshTokens === 'function') {
      try {
        await adminAuth.revokeRefreshTokens(uid);
      } catch {
        // non-fatal
      }
    }

    await logActivity({
      actorUid: uid,
      actorName: 'Deleted Member',
      action: 'account.deleted',
      entityType: 'user',
      entityId: uid,
      summary: 'Member exercised DPDP right to erasure and deleted their account.',
    });

    res.json({ ok: true, message: 'Your personal account and credentials have been permanently removed.' });
  } catch (err) {
    console.error('POST /api/me/delete failed:', err.message);
    res.status(500).json({ error: 'Unable to delete account right now.' });
  }
});

function getRazorpayConfig() {
  const keyId = String(process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  return {
    keyId,
    keySecret,
    webhookSecret,
    enabled: Boolean(keyId && keySecret),
    webhookEnabled: Boolean(webhookSecret),
  };
}

// Library settings (authenticated — exposes UPI VPA, payee name & fine policy for checkout/payment UI)
app.get('/api/settings', requireAuth, async (req, res) => {
  try {
    await ensureCatalogSeeded();
    const settings = await getLibrarySettings(getLibraryId(req));
    const rzp = getRazorpayConfig();
    res.json({
      settings: {
        ...settings,
        razorpayEnabled: rzp.enabled,
        razorpayWebhookEnabled: rzp.webhookEnabled,
      },
    });
  } catch (err) {
    console.error('GET /api/settings failed:', err.message);
    res.status(500).json({ error: 'Unable to load library settings' });
  }
});

// Admin: update library circulation & UPI settings
app.put('/api/admin/settings', requireAuth, requireAdmin, async (req, res) => {
  try {
    const upiId = cleanString(req.body?.upiId, 100);
    const payeeName = cleanString(req.body?.payeeName, 120);
    const finePerDay = Math.floor(Number(req.body?.finePerDay));
    const loanDurationDays = Math.floor(Number(req.body?.loanDurationDays));
    const maxActiveLoans = Math.floor(Number(req.body?.maxActiveLoans));
    const supportEmail = cleanString(req.body?.supportEmail || '', 160).toLowerCase();
    const supportPhone = cleanString(req.body?.supportPhone || '', 30);
    const libraryAddress = cleanString(req.body?.libraryAddress || '', 240);
    const gstin = cleanString(req.body?.gstin || '', 20).toUpperCase();

    if (!/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(upiId)) {
      return res.status(400).json({ error: 'Enter a valid UPI ID (e.g., libraryname@okicici or 9876543210@ybl)' });
    }
    if (!payeeName) {
      return res.status(400).json({ error: 'Payee display name is required' });
    }
    if (!Number.isFinite(finePerDay) || finePerDay < 1 || finePerDay > 500) {
      return res.status(400).json({ error: 'Daily fine must be between ₹1 and ₹500' });
    }
    if (!Number.isFinite(loanDurationDays) || loanDurationDays < 1 || loanDurationDays > 90) {
      return res.status(400).json({ error: 'Standard loan period must be between 1 and 90 days' });
    }
    if (!Number.isFinite(maxActiveLoans) || maxActiveLoans < 1 || maxActiveLoans > 20) {
      return res.status(400).json({ error: 'Max active loans must be between 1 and 20' });
    }
    if (supportEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) {
      return res.status(400).json({ error: 'Enter a valid support email address.' });
    }
    if (gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin)) {
      return res.status(400).json({ error: 'Enter a valid 15-character GSTIN (or leave blank).' });
    }

    const now = Timestamp.now();
    const payload = {
      upiId,
      payeeName,
      upiConfigured: upiId.toLowerCase() !== 'librisvault@upi',
      finePerDay,
      loanDurationDays,
      maxActiveLoans,
      supportEmail,
      supportPhone,
      libraryAddress,
      gstin,
      updatedAt: now,
    };
    await adminDb.collection('settings').doc('library').set(payload);
    invalidateSettingsCache();

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'SETTINGS_UPDATED',
      entityType: 'settings',
      entityId: 'library',
      summary: `Updated UPI (${upiId}) and policy (₹${finePerDay}/day, ${loanDurationDays}d term, max ${maxActiveLoans})`,
    });

    res.json({ settings: { ...payload, updatedAt: serializeTs(now) } });
  } catch (err) {
    console.error('PUT /api/admin/settings failed:', err.message);
    res.status(500).json({ error: 'Failed to save settings' });
  }
});

app.post('/api/session/bootstrap', requireAuth, async (req, res) => {
  try {
    await ensureCatalogSeeded();
    const { uid, email, name, picture, isAdmin } = req.user;
    const userRef = adminDb.collection('users').doc(uid);
    const privRef = adminDb.collection('users_private').doc(uid);
    const couponRef = adminDb.collection('coupons').doc(uid);
    const now = Timestamp.now();

    const result = await adminDb.runTransaction(async (tx) => {
      const [userSnap, privSnap, couponSnap] = await Promise.all([
        tx.get(userRef),
        tx.get(privRef),
        tx.get(couponRef),
      ]);

      let profile;
      if (!userSnap.exists) {
        const initialRole = isAdmin ? 'admin' : 'student';
        profile = {
          uid,
          displayName: name,
          photoURL: isSafeUrl(picture) ? picture : '',
          role: initialRole,
          activeLoansCount: 0,
          totalBorrowed: 0,
          memberSince: now,
          updatedAt: now,
        };
        tx.set(userRef, profile);
      } else {
        const existing = userSnap.data();
        const preservedRole = isAdmin
          ? 'admin'
          : existing.role === 'librarian'
            ? 'librarian'
            : 'student';
        const updates = { role: preservedRole, updatedAt: now };
        if (!existing.photoURL && picture && isSafeUrl(picture)) updates.photoURL = picture;
        tx.update(userRef, updates);
        profile = { ...existing, ...updates };
      }

      let privateData;
      if (!privSnap.exists) {
        privateData = {
          uid,
          email: cleanString(email, 320),
          phone: '',
          address: '',
          membershipCode: makeMembershipCode(uid),
          updatedAt: now,
        };
        tx.set(privRef, privateData);
      } else {
        const existingPriv = privSnap.data();
        const updates = {
          email: cleanString(email || existingPriv.email || '', 320),
          updatedAt: now,
        };
        tx.update(privRef, updates);
        privateData = { ...existingPriv, ...updates };
      }

      let couponData;
      if (!couponSnap.exists) {
        couponData = makeWelcomeCouponDoc(uid, now);
        tx.set(couponRef, couponData);
      } else {
        couponData = couponSnap.data();
      }

      return { profile, privateData, couponData };
    });

    const settings = await getLibrarySettings(getLibraryId(req));
    const rzp = getRazorpayConfig();

    res.json({
      profile: {
        ...result.profile,
        memberSince: serializeTs(result.profile.memberSince),
        updatedAt: serializeTs(result.profile.updatedAt),
      },
      privateProfile: {
        ...result.privateData,
        updatedAt: serializeTs(result.privateData.updatedAt),
      },
      coupon: serializeCoupon(result.couponData, uid),
      settings: {
        ...settings,
        razorpayEnabled: rzp.enabled,
        razorpayWebhookEnabled: rzp.webhookEnabled,
      },
      role: req.user.role || (isAdmin ? 'admin' : 'student'),
      isStaff: Boolean(req.user.isStaff || isAdmin),
      isAdmin,
    });
  } catch (err) {
    console.error('POST /api/session/bootstrap failed:', err.message);
    res.status(500).json({ error: 'Unable to initialize member session' });
  }
});

app.put('/api/profile', requireAuth, async (req, res) => {
  try {
    const displayName = cleanString(req.body?.displayName, 120);
    const rawPhone = cleanString(req.body?.phone, 30);
    const address = cleanString(req.body?.address, 300);
    if (!displayName) {
      return res.status(400).json({ error: 'Display name is required' });
    }
    let phone = '';
    if (rawPhone) {
      if (!/^[+\d\s().-]+$/.test(rawPhone)) {
        return res.status(400).json({
          error: 'Please enter a valid 10–15 digit contact number (digits, +, spaces, or dashes only).',
        });
      }
      const digits = rawPhone.replace(/\D/g, '');
      if (digits.length === 10) {
        phone = `+91 ${digits}`;
      } else if (digits.length === 11 && digits.startsWith('0')) {
        phone = `+91 ${digits.slice(1)}`;
      } else if (digits.length >= 11 && digits.length <= 15) {
        phone = rawPhone.startsWith('+') ? `+${digits}` : `+${digits}`;
      } else {
        return res.status(400).json({
          error: 'Please enter a valid 10–15 digit contact number (e.g., +91 98765 43210).',
        });
      }
    }
    const now = Timestamp.now();
    const batch = adminDb.batch();
    batch.set(
      adminDb.collection('users').doc(req.user.uid),
      { displayName, updatedAt: now },
      { merge: true }
    );
    batch.set(
      adminDb.collection('users_private').doc(req.user.uid),
      { phone, address, updatedAt: now },
      { merge: true }
    );
    await batch.commit();
    res.json({ ok: true, displayName, phone, address });
  } catch (err) {
    console.error('PUT /api/profile failed:', err.message);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Admin: Create book
app.post('/api/books', requireAuth, requireStaff, async (req, res) => {
  try {
    const title = cleanString(req.body?.title, 200);
    const author = cleanString(req.body?.author, 150);
    const isbn = cleanString(req.body?.isbn, 32);
    const category = cleanString(req.body?.category, 80);
    const publisher = cleanString(req.body?.publisher, 120);
    const publishYear = Number(req.body?.publishYear) || new Date().getFullYear();
    const language = cleanString(req.body?.language, 60) || 'English';
    const shelfLocation = cleanString(req.body?.shelfLocation, 40);
    const description = cleanString(req.body?.description, 2000);
    const totalCopies = Math.floor(Number(req.body?.totalCopies));
    const ratingRaw = Number(req.body?.rating);
    const rating = Number.isFinite(ratingRaw) ? Math.min(5, Math.max(1, ratingRaw)) : 4.5;

    const categoryDefaults = {
      Fiction: { cover: '/images/cover-fiction.jpg', accent: '#1E4D3B' },
      Science: { cover: '/images/cover-science.jpg', accent: '#1E3246' },
      History: { cover: '/images/cover-history.jpg', accent: '#8B4A2B' },
      Technology: { cover: '/images/cover-tech.jpg', accent: '#2D4F5C' },
      Philosophy: { cover: '/images/cover-philosophy.jpg', accent: '#5B2A3A' },
      Economics: { cover: '/images/cover-business.jpg', accent: '#2E4C3E' },
    };
    const fallbackStyle = categoryDefaults[category] || categoryDefaults.Fiction;
    const rawCover = cleanString(req.body?.coverUrl, 2048);
    const coverUrl = rawCover && isSafeUrl(rawCover) ? rawCover : fallbackStyle.cover;
    const rawAccent = cleanString(req.body?.accentColor, 20);
    const accentColor = /^#[0-9a-fA-F]{6}$/.test(rawAccent) ? rawAccent : fallbackStyle.accent;

    if (!title || !author || !isbn || !category || !shelfLocation) {
      return res.status(400).json({ error: 'Title, author, ISBN, category, and shelf location are required' });
    }
    if (!Number.isFinite(totalCopies) || totalCopies < 1 || totalCopies > 500) {
      return res.status(400).json({ error: 'Total copies must be between 1 and 500' });
    }

    const now = Timestamp.now();
    const docRef = adminDb.collection('books').doc();
    const payload = {
      title,
      author,
      isbn,
      category,
      publisher,
      publishYear,
      language,
      shelfLocation,
      description,
      coverUrl,
      accentColor,
      totalCopies,
      availableCopies: totalCopies,
      borrowedCount: 0,
      rating,
      createdByUid: req.user.uid,
      createdAt: now,
      updatedAt: now,
    };
    await docRef.set(payload);
    invalidateCatalogCache();

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'BOOK_ADDED',
      entityType: 'book',
      entityId: docRef.id,
      summary: `Added "${title}" by ${author} (${totalCopies} copies, shelf ${shelfLocation})`,
    });

    res.status(201).json({
      book: { id: docRef.id, ...payload, createdAt: serializeTs(now), updatedAt: serializeTs(now) },
    });
  } catch (err) {
    console.error('POST /api/books failed:', err.message);
    res.status(500).json({ error: 'Failed to add book' });
  }
});

// Admin: Update book
app.put('/api/books/:id', requireAuth, requireStaff, async (req, res) => {
  try {
    const bookId = cleanString(req.params.id, 128);
    await ensureBookExistsInFirestore(bookId);
    const bookRef = adminDb.collection('books').doc(bookId);

    const updated = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(bookRef);
      if (!snap.exists) {
        const error = new Error('Book not found');
        error.status = 404;
        throw error;
      }
      const existing = snap.data();
      const title = cleanString(req.body?.title ?? existing.title, 200);
      const author = cleanString(req.body?.author ?? existing.author, 150);
      const isbn = cleanString(req.body?.isbn ?? existing.isbn, 32);
      const category = cleanString(req.body?.category ?? existing.category, 80);
      const publisher = cleanString(req.body?.publisher ?? existing.publisher ?? '', 120);
      const publishYear = Number(req.body?.publishYear ?? existing.publishYear) || new Date().getFullYear();
      const language = cleanString(req.body?.language ?? existing.language ?? 'English', 60);
      const shelfLocation = cleanString(req.body?.shelfLocation ?? existing.shelfLocation, 40);
      const description = cleanString(req.body?.description ?? existing.description ?? '', 2000);
      const newTotal = Math.floor(Number(req.body?.totalCopies ?? existing.totalCopies));
      const ratingRaw = Number(req.body?.rating ?? existing.rating ?? 4.5);
      const rating = Number.isFinite(ratingRaw) ? Math.min(5, Math.max(1, ratingRaw)) : 4.5;

      const rawCover = cleanString(req.body?.coverUrl ?? existing.coverUrl ?? '', 2048);
      if (rawCover && !isSafeUrl(rawCover)) {
        const error = new Error('Invalid cover image URL');
        error.status = 400;
        throw error;
      }

      if (!title || !author || !isbn || !category || !shelfLocation) {
        const error = new Error('Required fields cannot be empty');
        error.status = 400;
        throw error;
      }
      const currentlyLoaned = Number(existing.totalCopies || 0) - Number(existing.availableCopies || 0);
      if (!Number.isFinite(newTotal) || newTotal < Math.max(1, currentlyLoaned) || newTotal > 500) {
        const error = new Error(`Total copies must be between ${Math.max(1, currentlyLoaned)} (currently loaned) and 500`);
        error.status = 400;
        throw error;
      }

      const newAvailable = newTotal - currentlyLoaned;
      const now = Timestamp.now();
      const updates = {
        title,
        author,
        isbn,
        category,
        publisher,
        publishYear,
        language,
        shelfLocation,
        description,
        coverUrl: rawCover || existing.coverUrl || '/images/cover-fiction.jpg',
        totalCopies: newTotal,
        availableCopies: newAvailable,
        rating,
        updatedAt: now,
      };
      tx.update(bookRef, updates);
      return { id: bookId, ...existing, ...updates };
    });
    invalidateCatalogCache();

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'BOOK_UPDATED',
      entityType: 'book',
      entityId: bookId,
      summary: `Updated "${updated.title}" (${updated.availableCopies}/${updated.totalCopies} available)`,
    });

    res.json({
      book: { ...updated, createdAt: serializeTs(updated.createdAt), updatedAt: serializeTs(updated.updatedAt) },
    });
  } catch (err) {
    console.error('PUT /api/books/:id failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Failed to update book' });
  }
});

// Admin: Delete book
app.delete('/api/books/:id', requireAuth, requireStaff, async (req, res) => {
  try {
    const bookId = cleanString(req.params.id, 128);
    const activeLoans = await adminDb
      .collection('loans')
      .where('bookId', '==', bookId)
      .where('status', 'in', ['issued', 'overdue'])
      .limit(1)
      .get();

    if (!activeLoans.empty) {
      return res.status(409).json({
        error: 'Cannot delete a book with active borrowed copies. Return all loans first.',
      });
    }

    const bookRef = adminDb.collection('books').doc(bookId);
    const snap = await bookRef.get();
    const bundled = BUNDLED_BOOKS_MAP.get(bookId);
    if (!snap.exists && !bundled) return res.status(404).json({ error: 'Book not found' });
    const title = snap.exists ? snap.data().title : bundled.title;
    if (bundled) {
      await bookRef.set({ deleted: true, title, deletedAt: Timestamp.now() }, { merge: true });
    } else {
      await bookRef.delete();
    }
    invalidateCatalogCache();

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'BOOK_DELETED',
      entityType: 'book',
      entityId: bookId,
      summary: `Removed "${title}" from catalog`,
    });

    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/books/:id failed:', err.message);
    res.status(500).json({ error: 'Failed to delete book' });
  }
});

// Modern transactional batch check-out (1–5 books in one circulation receipt!)
async function performCheckoutTransaction({ bookIds, targetUid, issuedByUid, durationDays, notes, maxLoans }) {
  const uniqueBookIds = [...new Set(bookIds.map((id) => cleanString(id, 128)).filter(Boolean))];
  if (uniqueBookIds.length === 0 || uniqueBookIds.length > maxLoans) {
    const err = new Error(`Select between 1 and ${maxLoans} books to check out.`);
    err.status = 400;
    throw err;
  }

  await Promise.all(uniqueBookIds.map((id) => ensureBookExistsInFirestore(id)));

  const userRef = adminDb.collection('users').doc(targetUid);
  const privRef = adminDb.collection('users_private').doc(targetUid);
  const receiptCode = makeReceiptCode('OUT');

  const txResult = await adminDb.runTransaction(async (tx) => {
    const [userSnap, privSnap] = await Promise.all([tx.get(userRef), tx.get(privRef)]);
    if (!userSnap.exists) {
      const err = new Error('Member profile not found. Member must sign in once first.');
      err.status = 404;
      throw err;
    }
    const member = userSnap.data();
    const priv = privSnap.exists ? privSnap.data() : {};
    const currentActive = Number(member.activeLoansCount || 0);

    if (currentActive + uniqueBookIds.length > maxLoans) {
      const err = new Error(
        `Borrowing limit exceeded: ${member.displayName} has ${currentActive}/${maxLoans} active loans and can borrow at most ${Math.max(0, maxLoans - currentActive)} more.`
      );
      err.status = 409;
      throw err;
    }

    const bookRefs = uniqueBookIds.map((id) => adminDb.collection('books').doc(id));
    const bookSnaps = await Promise.all(bookRefs.map((ref) => tx.get(ref)));

    const activeLoanQuery = adminDb
      .collection('loans')
      .where('borrowerUid', '==', targetUid)
      .where('status', 'in', ['issued', 'overdue']);
    const activeLoanSnap = await tx.get(activeLoanQuery);
    const alreadyBorrowedIds = new Set(activeLoanSnap.docs.map((d) => d.data().bookId));

    const readyResQuery = adminDb
      .collection('reservations')
      .where('status', '==', 'ready');
    const readyResSnap = await tx.get(readyResQuery);
    const readyByBook = new Map();
    for (const rDoc of readyResSnap.docs) {
      const r = rDoc.data();
      if (!readyByBook.has(r.bookId)) readyByBook.set(r.bookId, []);
      readyByBook.get(r.bookId).push({ id: rDoc.id, ref: rDoc.ref, userUid: r.userUid });
    }

    const now = Timestamp.now();
    const dueDate = Timestamp.fromMillis(now.toMillis() + durationDays * 24 * 60 * 60 * 1000);
    const createdLoans = [];

    for (let i = 0; i < bookSnaps.length; i += 1) {
      const bSnap = bookSnaps[i];
      if (!bSnap.exists) {
        const err = new Error(`Book not found (${uniqueBookIds[i]}).`);
        err.status = 404;
        throw err;
      }
      const book = bSnap.data();
      const avail = Number(book.availableCopies || 0);
      if (avail <= 0) {
        const err = new Error(`"${book.title}" has no copies left on shelf. Place a hold instead.`);
        err.status = 409;
        throw err;
      }
      if (alreadyBorrowedIds.has(bSnap.id)) {
        const err = new Error(`"${book.title}" is already checked out to this member.`);
        err.status = 409;
        throw err;
      }
      const readyHolds = readyByBook.get(bSnap.id) || [];
      const borrowerHold = readyHolds.find((h) => h.userUid === targetUid);
      if (readyHolds.length >= avail && !borrowerHold) {
        const err = new Error(`"${book.title}" is currently held on reservation for another student.`);
        err.status = 409;
        throw err;
      }
      if (borrowerHold) {
        tx.update(borrowerHold.ref, { status: 'fulfilled', updatedAt: now });
      }

      const loanRef = adminDb.collection('loans').doc();
      const loanData = {
        bookId: bSnap.id,
        bookTitle: book.title,
        bookAuthor: book.author,
        bookIsbn: book.isbn || '',
        bookShelf: book.shelfLocation || '',
        bookCoverUrl: book.coverUrl || '/images/cover-fiction.jpg',
        bookAccentColor: book.accentColor || '#1E4D3B',
        borrowerUid: targetUid,
        borrowerName: member.displayName || 'Reader',
        issuedByUid,
        receiptCode,
        issuedAt: now,
        dueDate,
        renewCount: 0,
        status: 'issued',
        fineAmount: 0,
        finePaid: false,
        paymentStatus: 'none',
        paymentRef: '',
        paymentId: '',
        paymentMethod: '',
        notes,
        updatedAt: now,
      };
      tx.set(loanRef, loanData);
      tx.update(bookRefs[i], {
        availableCopies: FieldValue.increment(-1),
        borrowedCount: FieldValue.increment(1),
        updatedAt: now,
      });
      createdLoans.push({
        id: loanRef.id,
        ...loanData,
        issuedAt: serializeTs(now),
        dueDate: serializeTs(dueDate),
        updatedAt: serializeTs(now),
      });
    }

    tx.update(userRef, {
      activeLoansCount: FieldValue.increment(createdLoans.length),
      totalBorrowed: FieldValue.increment(createdLoans.length),
      updatedAt: now,
    });

    return {
      receipt: {
        type: 'CHECK_OUT',
        receiptCode,
        timestamp: serializeTs(now),
        dueDate: serializeTs(dueDate),
        durationDays,
        borrowerName: member.displayName || 'Reader',
        membershipCode: priv.membershipCode || makeMembershipCode(targetUid),
        items: createdLoans.map((l) => ({
          loanId: l.id,
          bookId: l.bookId,
          title: l.bookTitle,
          author: l.bookAuthor,
          isbn: l.bookIsbn,
          shelfLocation: l.bookShelf,
        })),
      },
      loans: createdLoans,
    };
  });
  invalidateCatalogCache();
  return txResult;
}

// Single checkout (backwards-compatible)
app.post('/api/loans/checkout', requireAuth, async (req, res) => {
  try {
    const settings = await getLibrarySettings(getLibraryId(req));
    const bookId = cleanString(req.body?.bookId, 128);
    if (!bookId) return res.status(400).json({ error: 'Book ID is required' });
    const notes = cleanString(req.body?.notes, 500);
    const customDaysRaw = Number(req.body?.durationDays);
    const durationDays =
      req.user.isStaff && Number.isFinite(customDaysRaw) && customDaysRaw >= 1 && customDaysRaw <= 90
        ? Math.floor(customDaysRaw)
        : settings.loanDurationDays;
    const targetUid =
      req.user.isStaff && req.body?.borrowerUid
        ? cleanString(req.body.borrowerUid, 128)
        : req.user.uid;

    const result = await performCheckoutTransaction({
      bookIds: [bookId],
      targetUid,
      issuedByUid: req.user.uid,
      durationDays,
      notes,
      maxLoans: settings.maxActiveLoans,
    });

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'BOOK_ISSUED',
      entityType: 'loan',
      entityId: result.loans[0].id,
      summary: `Checked out "${result.loans[0].bookTitle}" to ${result.receipt.borrowerName} (${result.receipt.receiptCode})`,
    });

    res.status(201).json({ loan: result.loans[0], receipt: result.receipt });
  } catch (err) {
    console.error('POST /api/loans/checkout failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to check out book' });
  }
});

// Batch checkout (modern circulation kiosk)
app.post('/api/loans/batch-checkout', requireAuth, async (req, res) => {
  try {
    const settings = await getLibrarySettings(getLibraryId(req));
    const bookIds = Array.isArray(req.body?.bookIds) ? req.body.bookIds : [];
    const notes = cleanString(req.body?.notes, 500);
    const customDaysRaw = Number(req.body?.durationDays);
    const durationDays =
      req.user.isStaff && Number.isFinite(customDaysRaw) && customDaysRaw >= 1 && customDaysRaw <= 90
        ? Math.floor(customDaysRaw)
        : settings.loanDurationDays;
    const targetUid =
      req.user.isStaff && req.body?.borrowerUid
        ? cleanString(req.body.borrowerUid, 128)
        : req.user.uid;

    const result = await performCheckoutTransaction({
      bookIds,
      targetUid,
      issuedByUid: req.user.uid,
      durationDays,
      notes,
      maxLoans: settings.maxActiveLoans,
    });

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'BATCH_CHECKOUT',
      entityType: 'loan',
      entityId: result.receipt.receiptCode,
      summary: `Checked out ${result.loans.length} book(s) to ${result.receipt.borrowerName} (${result.receipt.receiptCode})`,
    });

    res.status(201).json(result);
  } catch (err) {
    console.error('POST /api/loans/batch-checkout failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to complete batch check-out' });
  }
});

// ==================== WELCOME COUPON & E-COMMERCE CART CHECKOUT ====================
app.get('/api/coupons/me', requireAuth, async (req, res) => {
  try {
    const couponRef = adminDb.collection('coupons').doc(req.user.uid);
    let snap = await couponRef.get();
    if (!snap.exists) {
      const now = Timestamp.now();
      const doc = makeWelcomeCouponDoc(req.user.uid, now);
      try {
        await couponRef.create(doc);
        return res.json({ coupon: serializeCoupon(doc, req.user.uid) });
      } catch {
        snap = await couponRef.get();
      }
    }
    res.json({ coupon: snap.exists ? serializeCoupon(snap.data(), req.user.uid) : null });
  } catch (err) {
    console.error('GET /api/coupons/me failed:', err.message);
    res.status(500).json({ error: 'Unable to load coupon wallet' });
  }
});

app.post('/api/cart/checkout', requireAuth, async (req, res) => {
  try {
    const settings = await getLibrarySettings(getLibraryId(req));
    const rawIds = Array.isArray(req.body?.bookIds) ? req.body.bookIds : [];
    const uniqueBookIds = [...new Set(rawIds.map((id) => cleanString(id, 128)).filter(Boolean))];
    if (uniqueBookIds.length === 0 || uniqueBookIds.length > settings.maxActiveLoans) {
      return res.status(400).json({ error: `Your cart can contain between 1 and ${settings.maxActiveLoans} books.` });
    }

    const reqDays = Math.floor(Number(req.body?.durationDays) || 14);
    const allowedDays = Object.keys(DURATION_FEES).map(Number);
    const durationDays = allowedDays.includes(reqDays) ? reqDays : 14;
    const unitFee = DURATION_FEES[durationDays];
    const subtotal = uniqueBookIds.length * unitFee;
    const applyCoupon = req.body?.applyCoupon !== false;
    const couponCode = cleanString(req.body?.couponCode || WELCOME_COUPON_CODE, 32).toUpperCase();

    if (applyCoupon && couponCode && couponCode !== WELCOME_COUPON_CODE) {
      return res.status(400).json({ error: `Unknown coupon code "${couponCode}". Use ${WELCOME_COUPON_CODE}.` });
    }

    await Promise.all(uniqueBookIds.map((id) => ensureBookExistsInFirestore(id)));

    const userRef = adminDb.collection('users').doc(req.user.uid);
    const privRef = adminDb.collection('users_private').doc(req.user.uid);
    const couponRef = adminDb.collection('coupons').doc(req.user.uid);
    const receiptCode = makeReceiptCode('ORD');

    const txResult = await adminDb.runTransaction(async (tx) => {
      const [userSnap, privSnap, couponSnap] = await Promise.all([
        tx.get(userRef),
        tx.get(privRef),
        tx.get(couponRef),
      ]);
      if (!userSnap.exists) {
        const err = new Error('Member profile not found. Please sign in again.');
        err.status = 404;
        throw err;
      }
      const member = userSnap.data();
      const priv = privSnap.exists ? privSnap.data() : {};
      const currentActive = Number(member.activeLoansCount || 0);
      if (currentActive + uniqueBookIds.length > settings.maxActiveLoans) {
        const err = new Error(
          `Borrowing limit exceeded: you have ${currentActive}/${settings.maxActiveLoans} active books and can borrow ${Math.max(0, settings.maxActiveLoans - currentActive)} more.`
        );
        err.status = 409;
        throw err;
      }

      const bookRefs = uniqueBookIds.map((id) => adminDb.collection('books').doc(id));
      const bookSnaps = await Promise.all(bookRefs.map((ref) => tx.get(ref)));
      const activeLoanSnap = await tx.get(
        adminDb
          .collection('loans')
          .where('borrowerUid', '==', req.user.uid)
          .where('status', 'in', ['issued', 'overdue'])
      );
      const alreadyBorrowedIds = new Set(activeLoanSnap.docs.map((d) => d.data().bookId));

      const readyResSnap = await tx.get(
        adminDb.collection('reservations').where('status', '==', 'ready')
      );
      const readyByBook = new Map();
      for (const rDoc of readyResSnap.docs) {
        const r = rDoc.data();
        if (!readyByBook.has(r.bookId)) readyByBook.set(r.bookId, []);
        readyByBook.get(r.bookId).push({ id: rDoc.id, ref: rDoc.ref, userUid: r.userUid });
      }

      const now = Timestamp.now();
      const dueDate = Timestamp.fromMillis(now.toMillis() + durationDays * 24 * 60 * 60 * 1000);

      let couponData = couponSnap.exists
        ? normalizeCouponData(couponSnap.data(), req.user.uid)
        : makeWelcomeCouponDoc(req.user.uid, now);
      let discountApplied = 0;
      if (applyCoupon && Number(couponData.balance || 0) > 0) {
        discountApplied = Math.min(subtotal, Number(couponData.balance));
        couponData = {
          ...couponData,
          balance: Number(couponData.balance) - discountApplied,
          usedAmount: Number(couponData.usedAmount || 0) + discountApplied,
          status: Number(couponData.balance) - discountApplied > 0 ? 'active' : 'exhausted',
          updatedAt: now,
        };
        tx.set(couponRef, couponData);
      } else if (!couponSnap.exists || couponSnap.data()?.initialAmount !== WELCOME_COUPON_AMOUNT) {
        tx.set(couponRef, { ...couponData, updatedAt: now });
      }

      const netPayable = Math.max(0, subtotal - discountApplied);
      const createdLoans = [];

      for (let i = 0; i < bookSnaps.length; i += 1) {
        const bSnap = bookSnaps[i];
        if (!bSnap.exists || bSnap.data()?.deleted === true) {
          const err = new Error(`Book not found (${uniqueBookIds[i]}).`);
          err.status = 404;
          throw err;
        }
        const book = bSnap.data();
        const avail = Number(book.availableCopies || 0);
        if (avail <= 0) {
          const err = new Error(`"${book.title}" is out of stock. Remove it from cart or place a hold.`);
          err.status = 409;
          throw err;
        }
        if (alreadyBorrowedIds.has(bSnap.id)) {
          const err = new Error(`"${book.title}" is already checked out to your account.`);
          err.status = 409;
          throw err;
        }
        const readyHolds = readyByBook.get(bSnap.id) || [];
        const borrowerHold = readyHolds.find((h) => h.userUid === req.user.uid);
        if (readyHolds.length >= avail && !borrowerHold) {
          const err = new Error(`"${book.title}" is currently held on reservation for another student.`);
          err.status = 409;
          throw err;
        }
        if (borrowerHold) {
          tx.update(borrowerHold.ref, { status: 'fulfilled', updatedAt: now });
        }

        const loanRef = adminDb.collection('loans').doc();
        const isPrimaryFeeLoan = i === 0 && netPayable > 0;
        const loanData = {
          bookId: bSnap.id,
          bookTitle: book.title,
          bookAuthor: book.author,
          bookIsbn: book.isbn || '',
          bookShelf: book.shelfLocation || '',
          bookCoverUrl: book.coverUrl || '/images/cover-fiction.jpg',
          bookAccentColor: book.accentColor || '#1E4D3B',
          borrowerUid: req.user.uid,
          borrowerName: member.displayName || req.user.name || 'Reader',
          issuedByUid: req.user.uid,
          receiptCode,
          issuedAt: now,
          dueDate,
          renewCount: 0,
          status: 'issued',
          orderUnitFee: unitFee,
          checkoutFeeDue: isPrimaryFeeLoan ? netPayable : 0,
          overdueFine: 0,
          fineAmount: isPrimaryFeeLoan ? netPayable : 0,
          finePaid: !isPrimaryFeeLoan,
          paymentStatus: isPrimaryFeeLoan ? 'due' : discountApplied > 0 ? 'paid' : 'none',
          paymentRef: !isPrimaryFeeLoan && discountApplied > 0 ? WELCOME_COUPON_CODE : '',
          paymentId: '',
          paymentMethod: !isPrimaryFeeLoan && discountApplied > 0 ? 'coupon' : '',
          notes: `Cart order (${durationDays} days · ₹${unitFee}/book${discountApplied > 0 ? ` · ${WELCOME_COUPON_CODE} applied` : ''})`,
          updatedAt: now,
        };
        tx.set(loanRef, loanData);
        tx.update(bookRefs[i], {
          availableCopies: FieldValue.increment(-1),
          borrowedCount: FieldValue.increment(1),
          updatedAt: now,
        });
        createdLoans.push({
          id: loanRef.id,
          ...loanData,
          issuedAt: serializeTs(now),
          dueDate: serializeTs(dueDate),
          updatedAt: serializeTs(now),
        });
      }

      tx.update(userRef, {
        activeLoansCount: FieldValue.increment(createdLoans.length),
        totalBorrowed: FieldValue.increment(createdLoans.length),
        updatedAt: now,
      });

      if (discountApplied > 0) {
        const payRef = adminDb.collection('payments').doc();
        tx.set(payRef, {
          loanId: createdLoans[0].id,
          bookId: createdLoans[0].bookId,
          bookTitle:
            createdLoans.length > 1
              ? `${createdLoans[0].bookTitle} (+${createdLoans.length - 1} more)`
              : createdLoans[0].bookTitle,
          payerUid: req.user.uid,
          payerName: member.displayName || req.user.name || 'Reader',
          amount: discountApplied,
          method: 'coupon',
          upiId: '',
          utrRef: WELCOME_COUPON_CODE,
          status: 'verified',
          rejectionReason: '',
          verifiedByUid: 'system-coupon',
          verifiedAt: now,
          createdAt: now,
          updatedAt: now,
        });
      }

      return {
        receipt: {
          type: 'CHECK_OUT',
          receiptCode,
          timestamp: serializeTs(now),
          dueDate: serializeTs(dueDate),
          durationDays,
          borrowerName: member.displayName || req.user.name || 'Reader',
          membershipCode: priv.membershipCode || makeMembershipCode(req.user.uid),
          subtotal,
          discountApplied,
          couponCode: discountApplied > 0 ? WELCOME_COUPON_CODE : '',
          netPayable,
          fineAmount: netPayable,
          items: createdLoans.map((l) => ({
            loanId: l.id,
            bookId: l.bookId,
            title: l.bookTitle,
            author: l.bookAuthor,
            isbn: l.bookIsbn,
            shelfLocation: l.bookShelf,
            unitFee,
          })),
        },
        loans: createdLoans,
        coupon: serializeCoupon(couponData, req.user.uid),
        payableNow: netPayable,
        primaryLoanId: netPayable > 0 ? createdLoans[0].id : null,
      };
    });

    invalidateCatalogCache();
    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'CART_CHECKOUT',
      entityType: 'loan',
      entityId: txResult.receipt.receiptCode,
      summary: `Cart order ${txResult.receipt.receiptCode}: ${txResult.loans.length} book(s), ₹${subtotal} subtotal, -₹${txResult.receipt.discountApplied} ${WELCOME_COUPON_CODE}, net ₹${txResult.payableNow}`,
    });

    res.status(201).json(txResult);
  } catch (err) {
    console.error('POST /api/cart/checkout failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to complete cart checkout' });
  }
});

// Apply WELCOME10 coupon balance toward any overdue fine / pending checkout fee
app.post('/api/coupons/apply-fine', requireAuth, async (req, res) => {
  try {
    const settings = await getLibrarySettings(getLibraryId(req));
    const loanId = cleanString(req.body?.loanId, 128);
    if (!loanId) return res.status(400).json({ error: 'Loan ID is required.' });

    const loanRef = adminDb.collection('loans').doc(loanId);
    const couponRef = adminDb.collection('coupons').doc(req.user.uid);
    const paymentRef = adminDb.collection('payments').doc();

    const outcome = await adminDb.runTransaction(async (tx) => {
      const [loanSnap, couponSnap] = await Promise.all([tx.get(loanRef), tx.get(couponRef)]);
      if (!loanSnap.exists) {
        const err = new Error('Loan record not found.');
        err.status = 404;
        throw err;
      }
      const loan = loanSnap.data();
      if (!req.user.isStaff && loan.borrowerUid !== req.user.uid) {
        const err = new Error('Not authorized for this loan.');
        err.status = 403;
        throw err;
      }
      if (loan.finePaid === true) {
        const err = new Error('This due is already paid.');
        err.status = 409;
        throw err;
      }
      const effective = serializeLoan(loanSnap, settings.finePerDay);
      const dueAmount = Math.max(0, Math.round(Number(effective.fineAmount || 0)));
      if (dueAmount <= 0) {
        const err = new Error('No payable fee or fine is due on this loan.');
        err.status = 400;
        throw err;
      }
      const now = Timestamp.now();
      const coupon = couponSnap.exists
        ? normalizeCouponData(couponSnap.data(), req.user.uid)
        : makeWelcomeCouponDoc(req.user.uid, now);
      const avail = Math.max(0, Number(coupon.balance || 0));
      if (avail <= 0) {
        const err = new Error('Your WELCOME10 coupon balance is already used up.');
        err.status = 409;
        throw err;
      }

      const applied = Math.min(dueAmount, avail);
      const remainingDue = Math.max(0, dueAmount - applied);
      const updatedCoupon = {
        ...coupon,
        balance: avail - applied,
        usedAmount: Number(coupon.usedAmount || 0) + applied,
        status: avail - applied > 0 ? 'active' : 'exhausted',
        updatedAt: now,
      };
      tx.set(couponRef, updatedCoupon);

      const prevCheckoutFee = Math.max(0, Number(loan.checkoutFeeDue || 0));
      const newCheckoutFee = remainingDue === 0 ? 0 : Math.max(0, prevCheckoutFee - applied);
      tx.update(loanRef, {
        checkoutFeeDue: newCheckoutFee,
        fineAmount: remainingDue === 0 ? dueAmount : remainingDue,
        finePaid: remainingDue === 0,
        paymentStatus: remainingDue === 0 ? 'paid' : 'due',
        paymentMethod: remainingDue === 0 ? 'coupon' : loan.paymentMethod || '',
        paymentRef: remainingDue === 0 ? WELCOME_COUPON_CODE : loan.paymentRef || '',
        updatedAt: now,
      });

      tx.set(paymentRef, {
        loanId,
        bookId: loan.bookId || '',
        bookTitle: loan.bookTitle || '',
        payerUid: req.user.uid,
        payerName: req.user.name,
        amount: applied,
        method: 'coupon',
        upiId: '',
        utrRef: WELCOME_COUPON_CODE,
        status: 'verified',
        rejectionReason: '',
        verifiedByUid: 'system-coupon',
        verifiedAt: now,
        createdAt: now,
        updatedAt: now,
      });

      return {
        applied,
        remainingDue,
        paidInFull: remainingDue === 0,
        coupon: serializeCoupon(updatedCoupon, req.user.uid),
        bookTitle: loan.bookTitle || '',
      };
    });

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'COUPON_APPLIED',
      entityType: 'payment',
      entityId: paymentRef.id,
      summary: `Applied ₹${outcome.applied} ${WELCOME_COUPON_CODE} to "${outcome.bookTitle}" (remaining due ₹${outcome.remainingDue})`,
    });

    res.json({ ok: true, ...outcome });
  } catch (err) {
    console.error('POST /api/coupons/apply-fine failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to apply coupon' });
  }
});

// Enhanced Check-In / Return with condition inspection, dynamic fine rate, receipt, & hold promotion
app.post('/api/loans/:id/return', requireAuth, async (req, res) => {
  try {
    const settings = await getLibrarySettings(getLibraryId(req));
    const loanId = cleanString(req.params.id, 128);
    const allowedConditions = new Set(['good', 'minor_wear', 'damaged', 'lost']);
    const rawCondition = cleanString(req.body?.condition, 20) || 'good';
    const condition = allowedConditions.has(rawCondition) ? rawCondition : 'good';
    const returnNote = cleanString(req.body?.notes, 500);
    const loanRef = adminDb.collection('loans').doc(loanId);
    const receiptCode = makeReceiptCode('RET');

    const outcome = await adminDb.runTransaction(async (tx) => {
      const loanSnap = await tx.get(loanRef);
      if (!loanSnap.exists) {
        const error = new Error('Loan record not found');
        error.status = 404;
        throw error;
      }
      const loan = loanSnap.data();
      if (!req.user.isStaff && loan.borrowerUid !== req.user.uid) {
        const error = new Error('Not authorized to check in this loan');
        error.status = 403;
        throw error;
      }
      if (loan.status === 'returned') {
        const error = new Error('This book has already been checked in');
        error.status = 409;
        throw error;
      }

      const bookRef = adminDb.collection('books').doc(loan.bookId);
      const userRef = adminDb.collection('users').doc(loan.borrowerUid);
      const waitingResQuery = adminDb
        .collection('reservations')
        .where('bookId', '==', loan.bookId)
        .where('status', '==', 'waiting')
        .limit(25);

      const [bookSnap, userSnap, waitingSnap] = await Promise.all([
        tx.get(bookRef),
        tx.get(userRef),
        tx.get(waitingResQuery),
      ]);

      const now = Timestamp.now();
      const { overdueDays, fineAmount: overdueFine } = computeOverdueFine(loan.dueDate, settings.finePerDay, now);
      const unpaidCheckoutFee = !loan.finePaid ? Math.max(0, Number(loan.checkoutFeeDue || 0)) : 0;
      const fineAmount = unpaidCheckoutFee + overdueFine;

      tx.update(loanRef, {
        status: 'returned',
        returnedAt: now,
        conditionOnReturn: condition,
        receiptCode,
        overdueFine,
        checkoutFeeDue: unpaidCheckoutFee,
        fineAmount,
        finePaid: fineAmount === 0,
        paymentStatus: fineAmount === 0 ? (loan.paymentStatus === 'paid' ? 'paid' : 'none') : 'due',
        notes: returnNote || loan.notes || '',
        updatedAt: now,
      });

      if (bookSnap.exists && condition !== 'lost') {
        const b = bookSnap.data();
        const nextAvailable = Math.min(
          Number(b.totalCopies || 1),
          Number(b.availableCopies || 0) + 1
        );
        tx.update(bookRef, {
          availableCopies: nextAvailable,
          updatedAt: now,
        });
      }

      if (userSnap.exists) {
        const u = userSnap.data();
        tx.update(userRef, {
          activeLoansCount: Math.max(0, Number(u.activeLoansCount || 0) - 1),
          updatedAt: now,
        });
      }

      let promotedHold = null;
      if (!waitingSnap.empty && condition !== 'lost') {
        const sortedDocs = [...waitingSnap.docs].sort((a, b) => {
          const aMs = a.data().createdAt?.toMillis?.() ?? 0;
          const bMs = b.data().createdAt?.toMillis?.() ?? 0;
          return aMs - bMs;
        });
        const nextRes = sortedDocs[0];
        const nextData = nextRes.data();
        tx.update(nextRes.ref, { status: 'ready', updatedAt: now });
        promotedHold = {
          id: nextRes.id,
          userName: nextData.userName,
          bookTitle: nextData.bookTitle,
        };
      }

      return {
        loanId,
        bookId: loan.bookId,
        bookTitle: loan.bookTitle,
        bookAuthor: loan.bookAuthor,
        bookIsbn: loan.bookIsbn || '',
        bookShelf: loan.bookShelf || '',
        borrowerName: loan.borrowerName,
        borrowerUid: loan.borrowerUid,
        condition,
        overdueDays,
        fineAmount,
        promotedHold,
        receipt: {
          type: 'CHECK_IN',
          receiptCode,
          timestamp: serializeTs(now),
          borrowerName: loan.borrowerName,
          condition,
          overdueDays,
          fineAmount,
          items: [
            {
              loanId,
              bookId: loan.bookId,
              title: loan.bookTitle,
              author: loan.bookAuthor,
              isbn: loan.bookIsbn || '',
              shelfLocation: loan.bookShelf || '',
            },
          ],
        },
      };
    });
    invalidateCatalogCache();

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'BOOK_RETURNED',
      entityType: 'loan',
      entityId: outcome.loanId,
      summary: `Checked in "${outcome.bookTitle}" from ${outcome.borrowerName} [${condition}]${outcome.fineAmount > 0 ? ` (fine ₹${outcome.fineAmount})` : ''}`,
    });

    res.json({ ok: true, ...outcome });
  } catch (err) {
    console.error('POST /api/loans/:id/return failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to check in book' });
  }
});

// Renew loan
app.post('/api/loans/:id/renew', requireAuth, async (req, res) => {
  try {
    const loanId = cleanString(req.params.id, 128);
    if (!loanId) return res.status(400).json({ error: 'Invalid loan ID' });
    const loanRef = adminDb.collection('loans').doc(loanId);

    const outcome = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(loanRef);
      if (!snap.exists) {
        const error = new Error('Loan record not found');
        error.status = 404;
        throw error;
      }
      const loan = snap.data();
      if (!req.user.isAdmin && !req.user.isStaff && loan.borrowerUid !== req.user.uid) {
        const error = new Error('Not authorized to renew this loan');
        error.status = 403;
        throw error;
      }
      if (loan.status === 'returned') {
        const error = new Error('Returned books cannot be renewed');
        error.status = 409;
        throw error;
      }
      if (loan.status !== 'issued') {
        const error = new Error('Only active issued books can be renewed');
        error.status = 409;
        throw error;
      }

      const rawDue = loan.dueDate;
      const dueMs =
        typeof rawDue?.toMillis === 'function'
          ? rawDue.toMillis()
          : rawDue
            ? new Date(rawDue).getTime()
            : NaN;
      if (!Number.isFinite(dueMs)) {
        const error = new Error('Invalid loan due date; please ask the library desk to check this loan.');
        error.status = 409;
        throw error;
      }

      const nowMs = Date.now();
      if (dueMs < nowMs) {
        const error = new Error('Overdue books must be returned before borrowing again');
        error.status = 409;
        throw error;
      }

      const hasUnpaidBalance =
        (Number(loan.fineAmount || 0) > 0 || Number(loan.checkoutFeeDue || 0) > 0) &&
        loan.finePaid !== true;
      if (hasUnpaidBalance) {
        const error = new Error('Please settle unpaid reading fees or fines before renewing this loan.');
        error.status = 409;
        throw error;
      }

      const currentRenewCount = Math.max(0, Number(loan.renewCount || 0));
      if (currentRenewCount >= MAX_RENEWALS) {
        const error = new Error(`Maximum renewal limit (${MAX_RENEWALS}) reached`);
        error.status = 409;
        throw error;
      }

      const activeHoldsSnap = await tx.get(
        adminDb
          .collection('reservations')
          .where('bookId', '==', loan.bookId)
          .where('status', 'in', ['waiting', 'ready'])
          .limit(5)
      );
      const otherMemberHolding = activeHoldsSnap.docs.some((d) => {
        const r = d.data();
        return r && r.userUid !== loan.borrowerUid;
      });
      if (otherMemberHolding) {
        const error = new Error('Cannot renew: another student is waiting in the reservation queue for this title.');
        error.status = 409;
        throw error;
      }

      const now = Timestamp.now();
      const newDue = Timestamp.fromMillis(
        dueMs + RENEW_DURATION_DAYS * 24 * 60 * 60 * 1000
      );
      const nextRenewCount = currentRenewCount + 1;
      tx.update(loanRef, {
        dueDate: newDue,
        renewCount: nextRenewCount,
        status: 'issued',
        updatedAt: now,
      });

      return {
        loanId,
        bookTitle: loan.bookTitle,
        newDueDate: serializeTs(newDue),
        renewCount: nextRenewCount,
        renewDurationDays: RENEW_DURATION_DAYS,
      };
    });

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'LOAN_RENEWED',
      entityType: 'loan',
      entityId: outcome.loanId,
      summary: `Renewed "${outcome.bookTitle}" (renewal #${outcome.renewCount}/${MAX_RENEWALS})`,
    });

    res.json({ ok: true, ...outcome });
  } catch (err) {
    console.error('POST /api/loans/:id/renew failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to renew loan' });
  }
});

// Member / Admin: Submit UPI UTR transaction reference for a fine (awaits librarian verification)
app.post('/api/payments/upi-submit', requireAuth, async (req, res) => {
  try {
    const settings = await getLibrarySettings(getLibraryId(req));
    const loanId = cleanString(req.body?.loanId, 128);
    const utrRef = cleanString(req.body?.utrRef, 64).replace(/\s+/g, '').toUpperCase();

    if (!loanId) return res.status(400).json({ error: 'Loan ID is required' });
    if (!/^[A-Z0-9]{8,35}$/.test(utrRef)) {
      return res.status(400).json({
        error: 'Enter a valid 8–35 character UPI Transaction / UTR Reference ID (e.g., 435612345678).',
      });
    }

    const loanRef = adminDb.collection('loans').doc(loanId);
    const paymentRef = adminDb.collection('payments').doc();

    const payment = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(loanRef);
      if (!snap.exists) {
        const err = new Error('Loan record not found');
        err.status = 404;
        throw err;
      }
      const loan = snap.data();
      if (!req.user.isStaff && loan.borrowerUid !== req.user.uid) {
        const err = new Error('Not authorized to submit payment for this loan');
        err.status = 403;
        throw err;
      }
      if (loan.finePaid) {
        const err = new Error('This fine is already marked paid.');
        err.status = 409;
        throw err;
      }
      const serialized = serializeLoan(snap, settings.finePerDay);
      const amount = Number(serialized.fineAmount || 0);
      if (amount <= 0) {
        const err = new Error('No pending fine on this loan.');
        err.status = 400;
        throw err;
      }
      if (loan.paymentStatus === 'pending_verification') {
        const err = new Error('A UPI reference is already pending librarian verification for this loan.');
        err.status = 409;
        throw err;
      }

      const now = Timestamp.now();
      const payData = {
        loanId,
        bookId: loan.bookId,
        bookTitle: loan.bookTitle,
        payerUid: loan.borrowerUid,
        payerName: loan.borrowerName,
        amount,
        method: 'upi',
        upiId: settings.upiId,
        utrRef,
        status: 'pending_verification',
        rejectionReason: '',
        verifiedByUid: '',
        createdAt: now,
        updatedAt: now,
      };
      tx.set(paymentRef, payData);
      tx.update(loanRef, {
        fineAmount: amount,
        paymentStatus: 'pending_verification',
        paymentRef: utrRef,
        paymentId: paymentRef.id,
        paymentMethod: 'upi',
        updatedAt: now,
      });

      return { id: paymentRef.id, ...payData, createdAt: serializeTs(now), updatedAt: serializeTs(now) };
    });

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'UPI_SUBMITTED',
      entityType: 'payment',
      entityId: payment.id,
      summary: `UPI Ref ${utrRef} (₹${payment.amount}) submitted for "${payment.bookTitle}"`,
    });

    res.status(201).json({ payment });
  } catch (err) {
    console.error('POST /api/payments/upi-submit failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to submit UPI payment reference' });
  }
});

// Admin: Verify or reject a submitted UPI payment
app.post(
  '/api/payments/:id/verify',
  (req, _res, next) => (req.params.id === 'razorpay' ? next('route') : next()),
  requireAuth,
  requireStaff,
  async (req, res) => {
  try {
    const paymentId = cleanString(req.params.id, 128);
    const decision = cleanString(req.body?.decision, 16);
    const reason = cleanString(req.body?.reason, 300);
    if (decision !== 'verify' && decision !== 'reject') {
      return res.status(400).json({ error: 'Decision must be verify or reject' });
    }

    const paymentRef = adminDb.collection('payments').doc(paymentId);

    const outcome = await adminDb.runTransaction(async (tx) => {
      const pSnap = await tx.get(paymentRef);
      if (!pSnap.exists) {
        const err = new Error('Payment record not found');
        err.status = 404;
        throw err;
      }
      const p = pSnap.data();
      if (p.status !== 'pending_verification') {
        const err = new Error(`Payment already ${p.status}`);
        err.status = 409;
        throw err;
      }
      const loanRef = adminDb.collection('loans').doc(p.loanId);
      const lSnap = await tx.get(loanRef);
      const now = Timestamp.now();

      if (decision === 'verify') {
        tx.update(paymentRef, {
          status: 'verified',
          verifiedByUid: req.user.uid,
          verifiedAt: now,
          updatedAt: now,
        });
        if (lSnap.exists) {
          tx.update(loanRef, {
            checkoutFeeDue: 0,
            finePaid: true,
            paymentStatus: 'paid',
            updatedAt: now,
          });
        }
      } else {
        tx.update(paymentRef, {
          status: 'rejected',
          rejectionReason: reason || 'Transaction ID could not be matched in bank statement',
          verifiedByUid: req.user.uid,
          verifiedAt: now,
          updatedAt: now,
        });
        if (lSnap.exists) {
          tx.update(loanRef, {
            finePaid: false,
            paymentStatus: 'rejected',
            updatedAt: now,
          });
        }
      }
      return { paymentId, decision, amount: p.amount, bookTitle: p.bookTitle, payerName: p.payerName, utrRef: p.utrRef };
    });

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: outcome.decision === 'verify' ? 'UPI_VERIFIED' : 'UPI_REJECTED',
      entityType: 'payment',
      entityId: outcome.paymentId,
      summary: `${outcome.decision === 'verify' ? 'Verified' : 'Rejected'} UPI ${outcome.utrRef} (₹${outcome.amount}) from ${outcome.payerName}`,
    });

    res.json({ ok: true, ...outcome });
  } catch (err) {
    console.error('POST /api/payments/:id/verify failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to process payment verification' });
  }
});

// ==================== RAZORPAY GATEWAY (OPTIONAL, AUTO-ENABLES WITH ENV KEYS) ====================

async function settleRazorpayPayment({ orderId, paymentId, loanIdHint = '', source = 'verify', actorUid = 'system', actorName = 'Razorpay' }) {
  const payDocId = `rzp_${orderId}`;
  const payRef = adminDb.collection('payments').doc(payDocId);

  const outcome = await adminDb.runTransaction(async (tx) => {
    const pSnap = await tx.get(payRef);
    const pData = pSnap.exists ? pSnap.data() : null;
    const loanId = pData?.loanId || loanIdHint;
    if (!loanId) {
      const err = new Error('Associated loan not found for Razorpay order.');
      err.status = 404;
      throw err;
    }
    const loanRef = adminDb.collection('loans').doc(loanId);
    const lSnap = await tx.get(loanRef);
    if (!lSnap.exists) {
      const err = new Error('Loan record not found.');
      err.status = 404;
      throw err;
    }
    const loan = lSnap.data();
    const now = Timestamp.now();

    if (pData?.status === 'verified' || loan.finePaid === true) {
      return {
        alreadySettled: true,
        paymentId: payDocId,
        loanId,
        amount: pData?.amount || Number(loan.fineAmount || 0),
        bookTitle: loan.bookTitle || '',
        payerName: pData?.payerName || loan.borrowerName || 'Member',
      };
    }

    const amount = pData?.amount || Number(loan.fineAmount || 0);
    if (pSnap.exists) {
      tx.update(payRef, {
        status: 'verified',
        utrRef: paymentId,
        razorpayPaymentId: paymentId,
        verifiedByUid: actorUid,
        verifiedAt: now,
        settlementSource: source,
        updatedAt: now,
      });
    } else {
      tx.set(payRef, {
        loanId,
        bookId: loan.bookId || '',
        bookTitle: loan.bookTitle || '',
        payerUid: loan.borrowerUid || '',
        payerName: loan.borrowerName || 'Member',
        amount,
        method: 'razorpay',
        upiId: '',
        utrRef: paymentId,
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        status: 'verified',
        rejectionReason: '',
        verifiedByUid: actorUid,
        verifiedAt: now,
        settlementSource: source,
        createdAt: now,
        updatedAt: now,
      });
    }

    tx.update(loanRef, {
      checkoutFeeDue: 0,
      fineAmount: amount,
      finePaid: true,
      paymentStatus: 'paid',
      paymentMethod: 'razorpay',
      paymentRef: paymentId,
      paymentId: payDocId,
      updatedAt: now,
    });

    const receiptCode = makeReceiptCode('INV');
    const receipt = {
      type: 'PAYMENT_RECEIPT',
      receiptCode,
      timestamp: now.toDate().toISOString(),
      borrowerName: pData?.payerName || loan.borrowerName || 'Member',
      paymentMethod: 'Razorpay UPI / Gateway',
      paymentRef: paymentId,
      amountPaid: amount,
      items: [
        {
          loanId,
          title: loan.bookTitle || 'Library Fine',
          author: loan.bookAuthor || '',
          isbn: loan.bookIsbn || '',
        },
      ],
    };

    return {
      alreadySettled: false,
      paymentId: payDocId,
      loanId,
      amount,
      bookTitle: loan.bookTitle || '',
      payerName: pData?.payerName || loan.borrowerName || 'Member',
      receipt,
    };
  });

  if (!outcome.alreadySettled) {
    await logActivity({
      actorUid,
      actorName,
      action: 'RAZORPAY_VERIFIED',
      entityType: 'payment',
      entityId: outcome.paymentId,
      summary: `Razorpay payment ${paymentId} (₹${outcome.amount}) settled via ${source} for "${outcome.bookTitle}"`,
    });
  }
  return outcome;
}

app.post('/api/payments/razorpay/order', requireAuth, async (req, res) => {
  try {
    const rzp = getRazorpayConfig();
    if (!rzp.enabled) {
      return res.status(503).json({
        error: 'Razorpay keys are not configured yet. Please use the UPI QR option or set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
      });
    }
    const settings = await getLibrarySettings(getLibraryId(req));
    const loanId = cleanString(req.body?.loanId, 128);
    if (!loanId) return res.status(400).json({ error: 'Loan ID is required.' });

    const loanRef = adminDb.collection('loans').doc(loanId);
    const loanSnap = await loanRef.get();
    if (!loanSnap.exists) return res.status(404).json({ error: 'Loan not found.' });
    const loan = loanSnap.data();

    if (!req.user.isStaff && loan.borrowerUid !== req.user.uid) {
      return res.status(403).json({ error: 'Not authorized to pay fine for this loan.' });
    }
    if (loan.finePaid === true) {
      return res.status(409).json({ error: 'This fine has already been paid.' });
    }

    const effective = serializeLoan(loanSnap, settings.finePerDay);
    const amountInr = Math.max(0, Math.round(Number(effective.fineAmount || 0)));
    if (amountInr <= 0) {
      return res.status(400).json({ error: 'No payable fine is due on this loan.' });
    }
    const amountPaise = amountInr * 100;
    const receipt = `LV-${loanId.slice(0, 12)}-${Date.now().toString().slice(-6)}`;

    const basicAuth = Buffer.from(`${rzp.keyId}:${rzp.keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt,
        notes: {
          loanId,
          borrowerUid: loan.borrowerUid || req.user.uid,
          bookTitle: String(loan.bookTitle || '').slice(0, 80),
        },
      }),
      signal: AbortSignal.timeout(12000),
    });
    const order = await rzpRes.json().catch(() => null);
    if (!rzpRes.ok || !order?.id) {
      console.error('Razorpay order error:', order?.error?.description || rzpRes.status);
      return res.status(502).json({ error: 'Unable to create Razorpay order right now. Please try UPI QR.' });
    }

    const now = Timestamp.now();
    await adminDb.collection('payments').doc(`rzp_${order.id}`).set({
      loanId,
      bookId: loan.bookId || '',
      bookTitle: loan.bookTitle || '',
      payerUid: req.user.uid,
      payerName: req.user.name,
      amount: amountInr,
      method: 'razorpay',
      upiId: '',
      utrRef: order.id,
      razorpayOrderId: order.id,
      status: 'pending_gateway',
      rejectionReason: '',
      verifiedByUid: '',
      verifiedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    res.status(201).json({
      keyId: rzp.keyId,
      orderId: order.id,
      amountPaise,
      amountInr,
      currency: 'INR',
      receipt,
      payeeName: settings.payeeName || 'LibrisVault Library',
      bookTitle: loan.bookTitle || 'Library Fine',
    });
  } catch (err) {
    console.error('POST /api/payments/razorpay/order failed:', err.message);
    res.status(500).json({ error: 'Unable to initialize Razorpay checkout' });
  }
});

app.post('/api/payments/razorpay/verify', requireAuth, async (req, res) => {
  try {
    const rzp = getRazorpayConfig();
    if (!rzp.enabled) {
      return res.status(503).json({ error: 'Razorpay is not configured on the server.' });
    }
    const loanId = cleanString(req.body?.loanId, 128);
    const orderId = cleanString(req.body?.razorpay_order_id, 128);
    const paymentId = cleanString(req.body?.razorpay_payment_id, 128);
    const signature = cleanString(req.body?.razorpay_signature, 256);

    if (!loanId || !orderId || !paymentId || !signature) {
      return res.status(400).json({ error: 'Missing Razorpay verification fields.' });
    }

    const expected = crypto
      .createHmac('sha256', rzp.keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (!safeTimingEqualHex(expected, signature)) {
      return res.status(400).json({ error: 'Invalid payment signature. Please contact the desk if debited.' });
    }

    const outcome = await settleRazorpayPayment({
      orderId,
      paymentId,
      loanIdHint: loanId,
      source: 'checkout_verify',
      actorUid: req.user.uid,
      actorName: req.user.name,
    });
    res.json({ ok: true, ...outcome });
  } catch (err) {
    console.error('POST /api/payments/razorpay/verify failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to verify Razorpay payment' });
  }
});

app.post('/api/payments/razorpay/webhook', async (req, res) => {
  try {
    const rzp = getRazorpayConfig();
    if (!rzp.webhookEnabled) {
      return res.status(503).json({ error: 'Razorpay webhook secret not configured.' });
    }
    const signature = cleanString(req.headers['x-razorpay-signature'] || '', 256);
    if (!signature || !req.rawBody) {
      return res.status(400).json({ error: 'Missing webhook signature or payload.' });
    }

    const expected = crypto
      .createHmac('sha256', rzp.webhookSecret)
      .update(req.rawBody)
      .digest('hex');

    if (!safeTimingEqualHex(expected, signature)) {
      return res.status(401).json({ error: 'Invalid webhook signature.' });
    }

    const event = String(req.body?.event || '');
    const paymentEntity = req.body?.payload?.payment?.entity || {};
    const orderEntity = req.body?.payload?.order?.entity || {};
    const orderId = cleanString(paymentEntity.order_id || orderEntity.id || '', 128);
    const paymentId = cleanString(paymentEntity.id || '', 128);
    const loanIdHint = cleanString(paymentEntity.notes?.loanId || orderEntity.notes?.loanId || '', 128);

    if ((event === 'payment.captured' || event === 'order.paid') && orderId && paymentId) {
      await settleRazorpayPayment({
        orderId,
        paymentId,
        loanIdHint,
        source: `webhook:${event}`,
        actorUid: 'razorpay-webhook',
        actorName: 'Razorpay Webhook',
      });
    } else if (event === 'payment.failed' && orderId) {
      const payRef = adminDb.collection('payments').doc(`rzp_${orderId}`);
      const pSnap = await payRef.get();
      if (pSnap.exists && pSnap.data()?.status === 'pending_gateway') {
        await payRef.update({
          status: 'rejected',
          rejectionReason: cleanString(paymentEntity.error_description || 'Payment failed at gateway', 200),
          updatedAt: Timestamp.now(),
        });
      }
    }

    res.json({ ok: true, event });
  } catch (err) {
    console.error('POST /api/payments/razorpay/webhook failed:', err.message);
    res.status(500).json({ error: 'Webhook processing error' });
  }
});

// Admin: Instant desk fine collection (Cash / Card / Verified UPI)
app.post('/api/loans/:id/pay-fine', requireAuth, requireStaff, async (req, res) => {
  try {
    const settings = await getLibrarySettings(getLibraryId(req));
    const loanId = cleanString(req.params.id, 128);
    const methodRaw = cleanString(req.body?.method, 16) || 'cash';
    const method = ['cash', 'card', 'upi'].includes(methodRaw) ? methodRaw : 'cash';
    const utrRef = cleanString(req.body?.utrRef, 64).toUpperCase();
    const loanRef = adminDb.collection('loans').doc(loanId);
    const paymentRef = adminDb.collection('payments').doc();

    const outcome = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(loanRef);
      if (!snap.exists) {
        const err = new Error('Loan record not found');
        err.status = 404;
        throw err;
      }
      const loan = snap.data();
      const serialized = serializeLoan(snap, settings.finePerDay);
      const amount = Number(serialized.fineAmount || 0);
      const now = Timestamp.now();

      tx.update(loanRef, {
        checkoutFeeDue: 0,
        fineAmount: amount,
        finePaid: true,
        paymentStatus: 'paid',
        paymentMethod: method,
        paymentRef: utrRef || `DESK-${makeReceiptCode('PAY')}`,
        paymentId: paymentRef.id,
        updatedAt: now,
      });

      tx.set(paymentRef, {
        loanId,
        bookId: loan.bookId,
        bookTitle: loan.bookTitle,
        payerUid: loan.borrowerUid,
        payerName: loan.borrowerName,
        amount,
        method,
        upiId: method === 'upi' ? settings.upiId : '',
        utrRef: utrRef || `DESK-${method.toUpperCase()}`,
        status: 'verified',
        rejectionReason: '',
        verifiedByUid: req.user.uid,
        verifiedAt: now,
        createdAt: now,
        updatedAt: now,
      });

      return { amount, method, borrowerName: loan.borrowerName, bookTitle: loan.bookTitle };
    });

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'FINE_COLLECTED',
      entityType: 'loan',
      entityId: loanId,
      summary: `Collected ₹${outcome.amount} (${outcome.method.toUpperCase()}) from ${outcome.borrowerName} for "${outcome.bookTitle}"`,
    });

    res.json({ ok: true, ...outcome });
  } catch (err) {
    console.error('POST /api/loans/:id/pay-fine failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to mark fine as paid' });
  }
});

// Reservations
app.post('/api/reservations', requireAuth, async (req, res) => {
  try {
    const bookId = cleanString(req.body?.bookId, 128);
    if (!bookId) return res.status(400).json({ error: 'Book ID is required' });

    await ensureBookExistsInFirestore(bookId);
    const bookRef = adminDb.collection('books').doc(bookId);
    const resRef = adminDb.collection('reservations').doc();

    const created = await adminDb.runTransaction(async (tx) => {
      const bookSnap = await tx.get(bookRef);
      if (!bookSnap.exists) {
        const error = new Error('Book not found');
        error.status = 404;
        throw error;
      }
      const book = bookSnap.data();
      if (Number(book.availableCopies || 0) > 0) {
        const error = new Error('Copies are currently available — borrow directly instead of holding.');
        error.status = 409;
        throw error;
      }

      const dupSnap = await tx.get(
        adminDb
          .collection('reservations')
          .where('bookId', '==', bookId)
          .where('userUid', '==', req.user.uid)
          .where('status', 'in', ['waiting', 'ready'])
          .limit(1)
      );
      if (!dupSnap.empty) {
        const error = new Error('You already have an active hold on this book.');
        error.status = 409;
        throw error;
      }

      const now = Timestamp.now();
      const payload = {
        bookId,
        bookTitle: book.title,
        bookAuthor: book.author,
        userUid: req.user.uid,
        userName: req.user.name,
        status: 'waiting',
        createdAt: now,
        updatedAt: now,
      };
      tx.set(resRef, payload);
      return { id: resRef.id, ...payload };
    });

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'HOLD_PLACED',
      entityType: 'reservation',
      entityId: created.id,
      summary: `${req.user.name} placed a hold on "${created.bookTitle}"`,
    });

    res.status(201).json({
      reservation: { ...created, createdAt: serializeTs(created.createdAt), updatedAt: serializeTs(created.updatedAt) },
    });
  } catch (err) {
    console.error('POST /api/reservations failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to place hold' });
  }
});

app.post('/api/reservations/:id/cancel', requireAuth, async (req, res) => {
  try {
    const resId = cleanString(req.params.id, 128);
    const ref = adminDb.collection('reservations').doc(resId);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: 'Hold request not found' });
    const data = snap.data();
    if (!req.user.isStaff && data.userUid !== req.user.uid) {
      return res.status(403).json({ error: 'Not authorized to cancel this hold' });
    }
    if (data.status === 'fulfilled' || data.status === 'cancelled') {
      return res.status(409).json({ error: 'Hold is already closed' });
    }
    await ref.update({ status: 'cancelled', updatedAt: Timestamp.now() });
    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'HOLD_CANCELLED',
      entityType: 'reservation',
      entityId: resId,
      summary: `Cancelled hold on "${data.bookTitle}"`,
    });
    res.json({ ok: true });
  } catch (err) {
    console.error('POST /api/reservations/:id/cancel failed:', err.message);
    res.status(500).json({ error: 'Unable to cancel hold' });
  }
});

app.post('/api/reservations/:id/fulfill', requireAuth, async (req, res) => {
  try {
    const settings = await getLibrarySettings(getLibraryId(req));
    const resId = cleanString(req.params.id, 128);
    const resRef = adminDb.collection('reservations').doc(resId);
    const receiptCode = makeReceiptCode('OUT');

    const outcome = await adminDb.runTransaction(async (tx) => {
      const resSnap = await tx.get(resRef);
      if (!resSnap.exists) {
        const error = new Error('Hold request not found');
        error.status = 404;
        throw error;
      }
      const hold = resSnap.data();
      if (!req.user.isStaff && hold.userUid !== req.user.uid) {
        const error = new Error('Not authorized to claim this hold');
        error.status = 403;
        throw error;
      }
      if (hold.status !== 'ready') {
        const error = new Error('This hold is not ready for pickup yet');
        error.status = 409;
        throw error;
      }

      const bookRef = adminDb.collection('books').doc(hold.bookId);
      const userRef = adminDb.collection('users').doc(hold.userUid);
      const activeLoanSnap = await tx.get(
        adminDb
          .collection('loans')
          .where('borrowerUid', '==', hold.userUid)
          .where('status', 'in', ['issued', 'overdue'])
      );
      const [bookSnap, userSnap] = await Promise.all([tx.get(bookRef), tx.get(userRef)]);
      if (!bookSnap.exists) {
        const error = new Error('Book no longer exists');
        error.status = 404;
        throw error;
      }
      const book = bookSnap.data();
      if (Number(book.availableCopies || 0) <= 0) {
        const error = new Error('No copies are currently available');
        error.status = 409;
        throw error;
      }
      if (userSnap.exists && Number(userSnap.data().activeLoansCount || 0) >= settings.maxActiveLoans) {
        const error = new Error(`Borrowing limit (${settings.maxActiveLoans} books) reached.`);
        error.status = 409;
        throw error;
      }
      if (activeLoanSnap.docs.some((d) => d.data().bookId === hold.bookId)) {
        const error = new Error(`"${book.title}" is already checked out to this member.`);
        error.status = 409;
        throw error;
      }

      const now = Timestamp.now();
      const dueDate = Timestamp.fromMillis(now.toMillis() + settings.loanDurationDays * 24 * 60 * 60 * 1000);
      const loanRef = adminDb.collection('loans').doc();

      tx.set(loanRef, {
        bookId: hold.bookId,
        bookTitle: book.title,
        bookAuthor: book.author,
        bookIsbn: book.isbn || '',
        bookShelf: book.shelfLocation || '',
        bookCoverUrl: book.coverUrl || '/images/cover-fiction.jpg',
        bookAccentColor: book.accentColor || '#1E4D3B',
        borrowerUid: hold.userUid,
        borrowerName: hold.userName,
        issuedByUid: req.user.uid,
        receiptCode,
        issuedAt: now,
        dueDate,
        renewCount: 0,
        status: 'issued',
        fineAmount: 0,
        finePaid: false,
        paymentStatus: 'none',
        paymentRef: '',
        paymentId: '',
        paymentMethod: '',
        notes: 'Fulfilled from hold queue',
        updatedAt: now,
      });

      tx.update(bookRef, {
        availableCopies: FieldValue.increment(-1),
        borrowedCount: FieldValue.increment(1),
        updatedAt: now,
      });

      if (userSnap.exists) {
        tx.update(userRef, {
          activeLoansCount: FieldValue.increment(1),
          totalBorrowed: FieldValue.increment(1),
          updatedAt: now,
        });
      }

      tx.update(resRef, { status: 'fulfilled', updatedAt: now });
      return { loanId: loanRef.id, bookTitle: book.title, userName: hold.userName, receiptCode };
    });
    invalidateCatalogCache();

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'HOLD_FULFILLED',
      entityType: 'reservation',
      entityId: resId,
      summary: `Claimed hold for "${outcome.bookTitle}" (${outcome.userName})`,
    });

    res.json({ ok: true, ...outcome });
  } catch (err) {
    console.error('POST /api/reservations/:id/fulfill failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to claim hold' });
  }
});

// Admin overview endpoint (metrics, members, payments, settings, activity logs)
app.get('/api/admin/overview', requireAuth, requireStaff, async (req, res) => {
  try {
    const libraryId = getLibraryId(req);
    const settings = await getLibrarySettings(libraryId);
    const [mergedCatalog, loansSnap, usersSnap, privSnap, resSnap, paySnap, logsSnap, couponsSnap] = await Promise.all([
      getMergedCatalog(),
      adminDb.collection('loans').get(),
      adminDb.collection('users').get(),
      adminDb.collection('users_private').get(),
      adminDb.collection('reservations').where('status', 'in', ['waiting', 'ready']).get(),
      adminDb.collection('payments').orderBy('createdAt', 'desc').limit(50).get(),
      adminDb.collection('activity_logs').orderBy('createdAt', 'desc').limit(30).get(),
      adminDb.collection('coupons').get(),
    ]);

    let couponsActive = 0;
    let couponDiscountUsed = 0;
    for (const d of couponsSnap.docs) {
      const c = normalizeCouponData(d.data(), d.id);
      if (c && c.balance > 0) couponsActive += 1;
      if (c) couponDiscountUsed += c.usedAmount;
    }

    const allBooks = mergedCatalog.books;
    const privMap = new Map();
    for (const d of privSnap.docs) privMap.set(d.id, d.data());

    const totalTitles = allBooks.length;
    let totalCopies = 0;
    let availableCopies = 0;
    for (const b of allBooks) {
      totalCopies += Number(b.totalCopies || 0);
      availableCopies += Number(b.availableCopies || 0);
    }

    let activeLoans = 0;
    let overdueLoans = 0;
    let unpaidFines = 0;
    let collectedFines = 0;
    const enrichedLoans = [];
    for (const d of loansSnap.docs) {
      const l = serializeLoan(d, settings.finePerDay);
      if (l.status === 'issued') activeLoans += 1;
      if (l.status === 'overdue') {
        activeLoans += 1;
        overdueLoans += 1;
      }
      if (l.fineAmount > 0) {
        if (l.finePaid) collectedFines += l.fineAmount;
        else unpaidFines += l.fineAmount;
      }
      const p = privMap.get(l.borrowerUid) || {};
      enrichedLoans.push({
        ...l,
        borrowerEmail: p.email || '',
        borrowerPhone: p.phone || '',
      });
    }

    const payments = paySnap.docs.map(serializePayment);
    const pendingPaymentsCount = payments.filter((p) => p.status === 'pending_verification').length;

    const members = usersSnap.docs.map((d) => {
      const u = d.data();
      const p = privMap.get(d.id) || {};
      return {
        uid: d.id,
        displayName: u.displayName,
        photoURL: u.photoURL || '',
        role: u.role || 'member',
        activeLoansCount: Number(u.activeLoansCount || 0),
        totalBorrowed: Number(u.totalBorrowed || 0),
        memberSince: serializeTs(u.memberSince),
        email: p.email || '',
        phone: p.phone || '',
        address: p.address || '',
        membershipCode: p.membershipCode || '',
      };
    });

    const recentLogs = logsSnap.docs.map((d) => {
      const g = d.data();
      return {
        id: d.id,
        actorName: g.actorName,
        action: g.action,
        entityType: g.entityType,
        summary: g.summary,
        createdAt: serializeTs(g.createdAt),
      };
    });

    const categoryMap = new Map();
    const topBooks = [...allBooks]
      .sort((a, b) => Number(b.borrowedCount || 0) - Number(a.borrowedCount || 0))
      .slice(0, 6)
      .map((b) => ({
        id: b.id,
        title: b.title,
        author: b.author,
        isbn: b.isbn,
        category: b.category || 'Other',
        shelfLocation: b.shelfLocation,
        totalCopies: Number(b.totalCopies || 0),
        availableCopies: Number(b.availableCopies || 0),
        borrowedCount: Number(b.borrowedCount || 0),
        rating: Number(b.rating || 4.5),
      }));
    for (const b of allBooks) {
      const cat = b.category || 'Other';
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + Number(b.totalCopies || 0));
    }
    const categoryBreakdown = [...categoryMap.entries()]
      .map(([category, copies]) => ({ category, copies }))
      .sort((a, b) => b.copies - a.copies);

    const returnedLoans = Math.max(0, loansSnap.size - activeLoans);
    const loanBreakdown = {
      issued: Math.max(0, activeLoans - overdueLoans),
      overdue: overdueLoans,
      returned: returnedLoans,
    };

    const rzp = getRazorpayConfig();
    const threeDaysFromNow = Date.now() + 3 * 24 * 60 * 60 * 1000;
    const reminderLoans = enrichedLoans
      .filter((l) => {
        if (l.status === 'overdue') return true;
        if (!l.finePaid && Number(l.fineAmount || 0) > 0) return true;
        if (l.status === 'issued' && l.dueDate) {
          const dueMs = new Date(l.dueDate).getTime();
          return !Number.isNaN(dueMs) && dueMs <= threeDaysFromNow;
        }
        return false;
      })
      .sort((a, b) => {
        const score = (x) => (x.status === 'overdue' ? 0 : !x.finePaid && x.fineAmount > 0 ? 1 : 2);
        return score(a) - score(b) || new Date(a.dueDate || 0) - new Date(b.dueDate || 0);
      });

    res.json({
      metrics: {
        totalTitles,
        totalCopies,
        availableCopies,
        activeLoans,
        overdueLoans,
        activeHolds: resSnap.size,
        totalMembers: members.length,
        unpaidFines,
        collectedFines,
        pendingPaymentsCount,
        couponsIssued: couponsSnap.size,
        couponsActive,
        couponDiscountUsed,
      },
      analytics: {
        categoryBreakdown,
        topBooks,
        loanBreakdown,
      },
      members,
      payments,
      settings: {
        ...settings,
        razorpayEnabled: rzp.enabled,
        razorpayWebhookEnabled: rzp.webhookEnabled,
      },
      recentLogs,
      reminderLoans,
      exportBooks: allBooks.map((b) => ({
        id: b.id,
        title: b.title,
        author: b.author,
        isbn: b.isbn,
        category: b.category || 'Other',
        shelfLocation: b.shelfLocation,
        totalCopies: Number(b.totalCopies || 0),
        availableCopies: Number(b.availableCopies || 0),
        borrowedCount: Number(b.borrowedCount || 0),
        rating: Number(b.rating || 4.5),
      })),
      exportLoans: enrichedLoans,
    });
  } catch (err) {
    console.error('GET /api/admin/overview failed:', err.message);
    res.status(500).json({ error: 'Unable to load overview metrics' });
  }
});

// Multi-Library Tenancy APIs (College & School Branches)
app.get('/api/libraries', async (_req, res) => {
  try {
    await ensureDefaultLibrary();
    const snap = await adminDb.collection('libraries').get();
    const libraries = snap.docs
      .map((d) => {
        const l = d.data();
        return {
          id: d.id,
          name: l.name || 'LibrisVault Campus Library',
          code: l.code || 'LV-MAIN',
          institutionType: l.institutionType || 'College',
          logoUrl: l.logoUrl || '/favicon.svg',
          upiId: l.upiId || DEFAULT_SETTINGS.upiId,
          payeeName: l.payeeName || l.name || DEFAULT_SETTINGS.payeeName,
          upiConfigured: Boolean(l.upiConfigured),
          finePerDay: Number(l.finePerDay || DEFAULT_SETTINGS.finePerDay),
          loanDurationDays: Number(l.loanDurationDays || DEFAULT_SETTINGS.loanDurationDays),
          maxActiveLoans: Number(l.maxActiveLoans || DEFAULT_SETTINGS.maxActiveLoans),
          supportEmail: l.supportEmail || '',
          supportPhone: l.supportPhone || '',
          libraryAddress: l.libraryAddress || '',
          gstin: l.gstin || '',
          active: l.active !== false,
        };
      })
      .filter((l) => l.active)
      .sort((a, b) => (a.id === DEFAULT_LIBRARY_ID ? -1 : b.id === DEFAULT_LIBRARY_ID ? 1 : a.name.localeCompare(b.name)));
    res.json({ libraries });
  } catch (err) {
    console.error('GET /api/libraries failed:', err.message);
    res.status(500).json({ error: 'Unable to load libraries' });
  }
});

app.post('/api/libraries', requireAuth, requireAdmin, async (req, res) => {
  try {
    await ensureDefaultLibrary();
    const name = cleanString(req.body?.name, 120);
    const code = cleanString(req.body?.code, 24).toUpperCase().replace(/[^A-Z0-9-]/g, '');
    const institutionType = ['College', 'School', 'University'].includes(req.body?.institutionType)
      ? req.body.institutionType
      : 'College';
    const rawLogo = cleanString(req.body?.logoUrl || '', 2048);
    const logoUrl = rawLogo && isSafeUrl(rawLogo) ? rawLogo : '/favicon.svg';
    const upiId = cleanString(req.body?.upiId || DEFAULT_SETTINGS.upiId, 100);
    const finePerDay = Math.max(1, Math.min(500, Math.floor(Number(req.body?.finePerDay || 10))));
    const loanDurationDays = Math.max(1, Math.min(90, Math.floor(Number(req.body?.loanDurationDays || 14))));
    const maxActiveLoans = Math.max(1, Math.min(20, Math.floor(Number(req.body?.maxActiveLoans || 5))));
    const libraryAddress = cleanString(req.body?.libraryAddress || '', 240);
    const supportEmail = cleanString(req.body?.supportEmail || '', 160).toLowerCase();
    const supportPhone = cleanString(req.body?.supportPhone || '', 30);

    if (!name || !code) {
      return res.status(400).json({ error: 'Library name and short code (e.g. ENG-01) are required.' });
    }
    if (!/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(upiId)) {
      return res.status(400).json({ error: 'Enter a valid UPI ID.' });
    }

    const libId = `lib-${code.toLowerCase()}-${Date.now().toString(36).slice(-4)}`;
    const now = Timestamp.now();
    const docData = {
      name,
      code,
      institutionType,
      logoUrl,
      upiId,
      payeeName: name,
      upiConfigured: upiId.toLowerCase() !== 'librisvault@upi',
      finePerDay,
      loanDurationDays,
      maxActiveLoans,
      supportEmail,
      supportPhone,
      libraryAddress,
      gstin: '',
      active: true,
      createdByUid: req.user.uid,
      createdAt: now,
      updatedAt: now,
    };
    await adminDb.collection('libraries').doc(libId).set(docData);
    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'LIBRARY_CREATED',
      entityType: 'library',
      entityId: libId,
      summary: `Created ${institutionType} library "${name}" (${code})`,
    });
    res.status(201).json({ library: { id: libId, ...docData, createdAt: serializeTs(now), updatedAt: serializeTs(now) } });
  } catch (err) {
    console.error('POST /api/libraries failed:', err.message);
    res.status(500).json({ error: 'Unable to create library branch' });
  }
});

// Admin: Assign student or librarian role (checked on server)
app.post('/api/admin/users/:uid/role', requireAuth, requireAdmin, async (req, res) => {
  try {
    const targetUid = cleanString(req.params.uid, 128);
    const nextRole = String(req.body?.role || '').toLowerCase();
    if (!['student', 'librarian'].includes(nextRole)) {
      return res.status(400).json({ error: 'Role must be "student" or "librarian".' });
    }
    if (targetUid === req.user.uid) {
      return res.status(400).json({ error: 'Cannot change your own super-admin role.' });
    }
    const userRef = adminDb.collection('users').doc(targetUid);
    const snap = await userRef.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Member not found.' });
    }
    const targetName = snap.data()?.displayName || 'Member';
    await userRef.update({ role: nextRole, updatedAt: Timestamp.now() });
    invalidateUserRoleCache(targetUid);

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'ROLE_UPDATED',
      entityType: 'user',
      entityId: targetUid,
      summary: `Updated role for ${targetName} to ${nextRole}`,
    });
    res.json({ ok: true, uid: targetUid, role: nextRole });
  } catch (err) {
    console.error('POST /api/admin/users/:uid/role failed:', err.message);
    res.status(500).json({ error: 'Unable to update user role' });
  }
});

// Staff/Admin: Audit logs & backup runs
app.get('/api/admin/audit-logs', requireAuth, requireStaff, async (req, res) => {
  try {
    const limit = Math.min(200, Math.max(10, Number(req.query?.limit || 80)));
    const snap = await adminDb.collection('activity_logs').orderBy('createdAt', 'desc').limit(limit).get();
    const logs = snap.docs.map((d) => {
      const g = d.data();
      return {
        id: d.id,
        actorUid: g.actorUid || '',
        actorName: g.actorName || 'System',
        action: g.action || '',
        entityType: g.entityType || '',
        entityId: g.entityId || '',
        summary: g.summary || '',
        createdAt: serializeTs(g.createdAt),
      };
    });
    res.json({ logs });
  } catch (err) {
    console.error('GET /api/admin/audit-logs failed:', err.message);
    res.status(500).json({ error: 'Unable to load audit logs' });
  }
});

app.get('/api/admin/backups', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const snap = await adminDb.collection('backup_runs').orderBy('createdAt', 'desc').limit(20).get();
    const backups = snap.docs.map((d) => {
      const b = d.data();
      return {
        id: d.id,
        triggeredByName: b.triggeredByName || 'Admin',
        totalDocs: Number(b.totalDocs || 0),
        collections: b.collections || {},
        createdAt: serializeTs(b.createdAt),
      };
    });
    res.json({ backups });
  } catch (err) {
    console.error('GET /api/admin/backups failed:', err.message);
    res.status(500).json({ error: 'Unable to load backup history' });
  }
});

app.post('/api/admin/backups/run', requireAuth, requireAdmin, async (req, res) => {
  try {
    const cols = ['books', 'loans', 'users', 'reservations', 'payments', 'libraries', 'coupons', 'activity_logs'];
    const counts = {};
    let totalDocs = 0;
    await Promise.all(
      cols.map(async (name) => {
        const snap = await adminDb.collection(name).count().get();
        const c = snap.data().count || 0;
        counts[name] = c;
        totalDocs += c;
      })
    );
    const now = Timestamp.now();
    const runRef = await adminDb.collection('backup_runs').add({
      triggeredByUid: req.user.uid,
      triggeredByName: req.user.name,
      totalDocs,
      collections: counts,
      createdAt: now,
    });
    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'BACKUP_RECORDED',
      entityType: 'backup',
      entityId: runRef.id,
      summary: `Verified database snapshot (${totalDocs} documents across ${cols.length} collections)`,
    });
    res.status(201).json({
      backup: { id: runRef.id, triggeredByName: req.user.name, totalDocs, collections: counts, createdAt: serializeTs(now) },
    });
  } catch (err) {
    console.error('POST /api/admin/backups/run failed:', err.message);
    res.status(500).json({ error: 'Unable to record backup run' });
  }
});

// Public: Commercial SaaS Pilot & Demo Inquiry form
app.post('/api/saas/inquiries', async (req, res) => {
  try {
    const institutionName = cleanString(req.body?.institutionName, 160);
    const contactName = cleanString(req.body?.contactName, 120);
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const phone = cleanString(req.body?.phone, 30);
    const institutionType = ['College', 'School', 'University', 'Public'].includes(req.body?.institutionType)
      ? req.body.institutionType
      : 'College';
    const memberCount = cleanString(req.body?.memberCount || '100-500', 40);
    const plan = cleanString(req.body?.planInterest || req.body?.plan || 'Free Trial', 80);
    const notes = cleanString(req.body?.notes || '', 600);

    if (!institutionName || !contactName || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please provide institution name, contact name, and a valid email.' });
    }
    const now = Timestamp.now();
    const docData = {
      institutionName,
      contactName,
      email,
      phone,
      institutionType,
      memberCount,
      plan,
      planInterest: plan,
      notes,
      status: 'new',
      createdAt: now,
    };
    const ref = await adminDb.collection('saas_inquiries').add(docData);
    await logActivity({
      actorUid: 'public-lead',
      actorName: contactName,
      action: 'SAAS_INQUIRY',
      entityType: 'inquiry',
      entityId: ref.id,
      summary: `Pilot request from ${institutionName} (${institutionType}, ${plan})`,
    });
    res.status(201).json({
      ok: true,
      id: ref.id,
      inquiry: { id: ref.id, ...docData, createdAt: serializeTs(now) },
    });
  } catch (err) {
    console.error('POST /api/saas/inquiries failed:', err.message);
    res.status(500).json({ error: 'Unable to submit inquiry right now.' });
  }
});

app.get('/api/admin/inquiries', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const snap = await adminDb.collection('saas_inquiries').orderBy('createdAt', 'desc').limit(50).get();
    const inquiries = snap.docs.map((d) => {
      const q = d.data();
      const planVal = q.planInterest || q.plan || 'Free Trial';
      return {
        id: d.id,
        institutionName: q.institutionName || '',
        contactName: q.contactName || '',
        email: q.email || '',
        phone: q.phone || '',
        institutionType: q.institutionType || 'College',
        memberCount: q.memberCount || '',
        plan: planVal,
        planInterest: planVal,
        notes: q.notes || '',
        status: q.status || 'new',
        createdAt: serializeTs(q.createdAt),
      };
    });
    res.json({ inquiries });
  } catch (err) {
    console.error('GET /api/admin/inquiries failed:', err.message);
    res.status(500).json({ error: 'Unable to load SaaS inquiries' });
  }
});

// Admin: Full JSON snapshot backup of all live database collections
app.get('/api/admin/backup', requireAuth, requireAdmin, async (req, res) => {
  try {
    const collections = [
      'books',
      'loans',
      'users',
      'users_private',
      'reservations',
      'payments',
      'rooms',
      'room_bookings',
      'digital_resources',
      'requests',
      'reviews',
      'reading_list',
      'coupons',
      'libraries',
      'backup_runs',
      'saas_inquiries',
      'settings',
      'activity_logs',
    ];
    const data = {};
    await Promise.all(
      collections.map(async (name) => {
        const snap = await adminDb.collection(name).get();
        const docs =
          name === 'settings'
            ? snap.docs.filter((d) => d.id !== 'auth_internal')
            : snap.docs;
        data[name] = docs.map((d) => ({ id: d.id, ...d.data() }));
      })
    );
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const payload = JSON.stringify(
      {
        service: 'librisvault',
        exportedAt: new Date().toISOString(),
        exportedBy: req.user.email || req.user.uid,
        counts: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length])),
        collections: data,
      },
      (_k, v) => (v && typeof v.toDate === 'function' ? v.toDate().toISOString() : v),
      2
    );
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="librisvault-backup-${stamp}.json"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(payload);
  } catch (err) {
    console.error('GET /api/admin/backup failed:', err.message);
    res.status(500).json({ error: 'Unable to generate backup snapshot' });
  }
});

// ==================== BULK CSV BOOK IMPORT (ADMIN) ====================
app.post('/api/books/bulk-import', requireAuth, requireStaff, async (req, res) => {
  try {
    const rows = Array.isArray(req.body?.books) ? req.body.books.slice(0, 100) : [];
    if (rows.length === 0) {
      return res.status(400).json({ error: 'Provide at least 1 valid book row.' });
    }
    const { books: existingBooks } = await getMergedCatalog();
    const existingIsbns = new Set(
      existingBooks.map((b) => String(b.isbn || '').replace(/[-\s]/g, '').toLowerCase())
    );

    const categoryDefaults = {
      Fiction: { cover: '/images/cover-fiction.jpg', accent: '#1E4D3B' },
      Science: { cover: '/images/cover-science.jpg', accent: '#1E3246' },
      History: { cover: '/images/cover-history.jpg', accent: '#8B4A2B' },
      Technology: { cover: '/images/cover-tech.jpg', accent: '#2D4F5C' },
      Philosophy: { cover: '/images/cover-philosophy.jpg', accent: '#5B2A3A' },
      Economics: { cover: '/images/cover-business.jpg', accent: '#2E4C3E' },
    };

    const batch = adminDb.batch();
    const now = Timestamp.now();
    let imported = 0;
    let skipped = 0;
    const errors = [];

    rows.forEach((row, idx) => {
      const title = cleanString(row?.title, 200);
      const author = cleanString(row?.author, 150);
      const isbn = cleanString(row?.isbn, 32);
      const category = cleanString(row?.category, 80) || 'Fiction';
      const shelfLocation = cleanString(row?.shelfLocation, 40).toUpperCase() || 'G-101';
      const totalCopies = Math.min(500, Math.max(1, Math.floor(Number(row?.totalCopies) || 1)));
      const publisher = cleanString(row?.publisher, 120);
      const publishYear = Number(row?.publishYear) || new Date().getFullYear();
      const description = cleanString(row?.description, 2000);

      if (!title || !author || !isbn) {
        errors.push(`Row ${idx + 1}: missing title, author, or ISBN`);
        return;
      }
      const normIsbn = isbn.replace(/[-\s]/g, '').toLowerCase();
      if (existingIsbns.has(normIsbn)) {
        skipped += 1;
        return;
      }
      existingIsbns.add(normIsbn);
      const style = categoryDefaults[category] || categoryDefaults.Fiction;
      const docRef = adminDb.collection('books').doc();
      batch.set(docRef, {
        title,
        author,
        isbn,
        category,
        publisher,
        publishYear,
        language: cleanString(row?.language, 60) || 'English',
        shelfLocation,
        description,
        coverUrl: style.cover,
        accentColor: style.accent,
        totalCopies,
        availableCopies: totalCopies,
        borrowedCount: 0,
        rating: 4.5,
        reviewCount: 0,
        createdByUid: req.user.uid,
        createdAt: now,
        updatedAt: now,
      });
      imported += 1;
    });

    if (imported > 0) {
      await batch.commit();
      invalidateCatalogCache();
      await logActivity({
        actorUid: req.user.uid,
        actorName: req.user.name,
        action: 'BULK_IMPORT',
        entityType: 'book',
        entityId: 'csv-import',
        summary: `Imported ${imported} book(s) via CSV (${skipped} duplicate skipped)`,
      });
    }

    res.json({ imported, skipped, errors });
  } catch (err) {
    console.error('POST /api/books/bulk-import failed:', err.message);
    res.status(500).json({ error: 'Bulk CSV import failed' });
  }
});

// ==================== BULK CSV MEMBER IMPORT (STAFF/ADMIN) ====================
app.post('/api/members/bulk-import', requireAuth, requireStaff, async (req, res) => {
  try {
    const rows = Array.isArray(req.body?.members) ? req.body.members.slice(0, 100) : [];
    if (rows.length === 0) {
      return res.status(400).json({ error: 'Provide at least 1 valid member row.' });
    }
    const privSnap = await adminDb.collection('users_private').get();
    const existingEmails = new Set(
      privSnap.docs.map((d) => String(d.data()?.email || '').trim().toLowerCase()).filter(Boolean)
    );

    const batch = adminDb.batch();
    const now = Timestamp.now();
    let imported = 0;
    let skipped = 0;
    const errors = [];

    rows.forEach((row, idx) => {
      const name = cleanString(row?.name, 120);
      const email = cleanString(row?.email, 160).toLowerCase();
      const rawPhone = cleanString(row?.phone, 30);
      const address = cleanString(row?.address || row?.memberGroup || '', 300);
      const role = String(row?.role || '').toLowerCase() === 'librarian' ? 'librarian' : 'student';

      if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.push(`Row ${idx + 1}: missing valid name or email`);
        return;
      }
      if ((getAdminEmail() && email === getAdminEmail()) || existingEmails.has(email)) {
        skipped += 1;
        return;
      }
      existingEmails.add(email);

      let phone = '';
      if (rawPhone) {
        const digits = rawPhone.replace(/\D/g, '');
        if (digits.length === 10) phone = `+91 ${digits}`;
        else if (digits.length === 11 && digits.startsWith('0')) phone = `+91 ${digits.slice(1)}`;
        else if (digits.length >= 11 && digits.length <= 15) phone = `+${digits}`;
      }

      const uid = `stu_${crypto.createHash('sha256').update(email).digest('hex').slice(0, 16)}`;
      const membershipCode = `LV-${crypto.createHash('sha1').update(uid).digest('hex').slice(0, 6).toUpperCase()}`;

      batch.set(adminDb.collection('users').doc(uid), {
        displayName: name,
        photoURL: '',
        role,
        activeLoansCount: 0,
        totalBorrowed: 0,
        memberSince: now,
        updatedAt: now,
      }, { merge: true });

      batch.set(adminDb.collection('users_private').doc(uid), {
        email,
        phone,
        address,
        membershipCode,
        updatedAt: now,
      }, { merge: true });

      batch.set(adminDb.collection('coupons').doc(uid), makeWelcomeCouponDoc(uid, now), { merge: true });
      imported += 1;
    });

    if (imported > 0) {
      await batch.commit();
      await logActivity({
        actorUid: req.user.uid,
        actorName: req.user.name,
        action: 'BULK_MEMBER_IMPORT',
        entityType: 'user',
        entityId: 'csv-member-import',
        summary: `Imported ${imported} member(s) via CSV (${skipped} duplicate skipped)`,
      });
    }

    res.json({ imported, skipped, errors });
  } catch (err) {
    console.error('POST /api/members/bulk-import failed:', err.message);
    res.status(500).json({ error: 'Bulk member CSV import failed' });
  }
});

// ==================== BOOK REVIEWS & RATINGS ====================
app.get('/api/books/:id/reviews', async (req, res) => {
  try {
    const bookId = cleanString(req.params.id, 128);
    const snap = await adminDb.collection('reviews').where('bookId', '==', bookId).limit(100).get();
    const reviews = snap.docs
      .map((d) => {
        const r = d.data();
        return {
          id: d.id,
          bookId: r.bookId,
          userUid: r.userUid,
          userName: r.userName,
          rating: Number(r.rating || 5),
          comment: r.comment || '',
          createdAt: serializeTs(r.createdAt),
          updatedAt: serializeTs(r.updatedAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    res.json({ reviews });
  } catch (err) {
    console.error('GET /api/books/:id/reviews failed:', err.message);
    res.status(500).json({ error: 'Unable to load reviews' });
  }
});

app.post('/api/books/:id/reviews', requireAuth, async (req, res) => {
  try {
    const bookId = cleanString(req.params.id, 128);
    const rating = Math.min(5, Math.max(1, Math.round(Number(req.body?.rating) || 5)));
    const comment = cleanString(req.body?.comment, 1000);
    if (!comment) {
      return res.status(400).json({ error: 'Please write a short review before submitting.' });
    }
    const reviewId = `${bookId}_${req.user.uid}`;
    await ensureBookExistsInFirestore(bookId);
    const bookRef = adminDb.collection('books').doc(bookId);
    const revRef = adminDb.collection('reviews').doc(reviewId);

    const saved = await adminDb.runTransaction(async (tx) => {
      const bookSnap = await tx.get(bookRef);
      if (!bookSnap.exists) {
        const err = new Error('Book not found');
        err.status = 404;
        throw err;
      }
      const existingSnap = await tx.get(adminDb.collection('reviews').where('bookId', '==', bookId));
      const now = Timestamp.now();
      const reviewPayload = {
        bookId,
        userUid: req.user.uid,
        userName: req.user.name,
        rating,
        comment,
        createdAt: existingSnap.docs.find((d) => d.id === reviewId)?.data().createdAt || now,
        updatedAt: now,
      };
      tx.set(revRef, reviewPayload);

      const others = existingSnap.docs.filter((d) => d.id !== reviewId).map((d) => Number(d.data().rating || 5));
      const allRatings = [...others, rating];
      const avg = Number((allRatings.reduce((a, b) => a + b, 0) / allRatings.length).toFixed(1));
      tx.update(bookRef, { rating: avg, reviewCount: allRatings.length, updatedAt: now });

      return { id: reviewId, ...reviewPayload, createdAt: serializeTs(reviewPayload.createdAt), updatedAt: serializeTs(now), avgRating: avg, reviewCount: allRatings.length };
    });
    invalidateCatalogCache();

    res.status(201).json({ review: saved });
  } catch (err) {
    console.error('POST /api/books/:id/reviews failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to save review' });
  }
});

app.delete('/api/reviews/:id', requireAuth, async (req, res) => {
  try {
    const revId = cleanString(req.params.id, 256);
    const revRef = adminDb.collection('reviews').doc(revId);
    await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(revRef);
      if (!snap.exists) {
        const err = new Error('Review not found');
        err.status = 404;
        throw err;
      }
      const data = snap.data();
      if (!req.user.isStaff && data.userUid !== req.user.uid) {
        const err = new Error('Not authorized to delete this review');
        err.status = 403;
        throw err;
      }
      const bookRef = adminDb.collection('books').doc(data.bookId);
      const allSnap = await tx.get(adminDb.collection('reviews').where('bookId', '==', data.bookId));
      tx.delete(revRef);
      const remaining = allSnap.docs.filter((d) => d.id !== revId).map((d) => Number(d.data().rating || 5));
      if (remaining.length > 0) {
        const avg = Number((remaining.reduce((a, b) => a + b, 0) / remaining.length).toFixed(1));
        tx.update(bookRef, { rating: avg, reviewCount: remaining.length, updatedAt: Timestamp.now() });
      } else {
        tx.update(bookRef, { reviewCount: 0, updatedAt: Timestamp.now() });
      }
    });
    invalidateCatalogCache();
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/reviews/:id failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to delete review' });
  }
});

// ==================== STUDY ROOMS & SEAT BOOKING ====================
app.get('/api/rooms', async (req, res) => {
  try {
    await ensureCatalogSeeded();
    const dateParam = cleanString(req.query?.date, 16);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
      ? dateParam
      : new Date().toISOString().slice(0, 10);

    // Optional token check purely to mark caller's own slots
    let callerUid = null;
    let callerAdmin = false;
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      try {
        const decoded = await adminAuth.verifyIdToken(authHeader.slice(7).trim());
        callerUid = decoded.uid;
        callerAdmin = isAdminUser(decoded);
      } catch {
        // treat as guest view
      }
    }

    const [roomsSnap, bookingsSnap] = await Promise.all([
      adminDb.collection('rooms').get(),
      adminDb.collection('room_bookings').where('date', '==', date).get(),
    ]);

    const activeMap = new Map();
    for (const d of bookingsSnap.docs) {
      const b = d.data();
      if (b.status !== 'confirmed') continue;
      activeMap.set(`${b.roomId}__${b.slot}`, { id: d.id, ...b });
    }

    const rooms = roomsSnap.docs.map((d) => {
      const r = d.data();
      const slots = ROOM_SLOTS.map((slot) => {
        const found = activeMap.get(`${d.id}__${slot}`);
        if (!found) return { slot, status: 'available' };
        const isMine = callerUid && found.userUid === callerUid;
        return {
          slot,
          status: isMine ? 'mine' : 'booked',
          bookingId: isMine || callerAdmin ? found.id : null,
          bookedByLabel: callerAdmin ? found.userName : isMine ? 'You' : 'Reserved',
          purpose: isMine || callerAdmin ? found.purpose || '' : '',
        };
      });
      return { id: d.id, ...r, slots };
    });

    res.json({ date, slots: ROOM_SLOTS, rooms });
  } catch (err) {
    console.error('GET /api/rooms failed:', err.message);
    res.status(500).json({ error: 'Unable to load study rooms' });
  }
});

app.post('/api/rooms/:id/book', requireAuth, async (req, res) => {
  try {
    const roomId = cleanString(req.params.id, 128);
    const date = cleanString(req.body?.date, 16);
    const slot = cleanString(req.body?.slot, 24);
    const purpose = cleanString(req.body?.purpose, 200);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Valid date (YYYY-MM-DD) is required.' });
    }
    if (!ROOM_SLOTS.includes(slot)) {
      return res.status(400).json({ error: 'Please pick a valid time slot.' });
    }

    const slotKey = slot.replace(/[^0-9]/g, '');
    const bookingId = `${roomId}_${date}_${slotKey}`;
    const roomRef = adminDb.collection('rooms').doc(roomId);
    const bookingRef = adminDb.collection('room_bookings').doc(bookingId);

    const created = await adminDb.runTransaction(async (tx) => {
      const [roomSnap, existingSnap, myDaySnap] = await Promise.all([
        tx.get(roomRef),
        tx.get(bookingRef),
        tx.get(
          adminDb
            .collection('room_bookings')
            .where('userUid', '==', req.user.uid)
            .where('date', '==', date)
        ),
      ]);
      if (!roomSnap.exists) {
        const err = new Error('Study room not found');
        err.status = 404;
        throw err;
      }
      if (existingSnap.exists && existingSnap.data().status === 'confirmed') {
        const err = new Error('That slot was just reserved. Please pick another time.');
        err.status = 409;
        throw err;
      }
      const myActiveCount = myDaySnap.docs.filter((d) => d.data().status === 'confirmed').length;
      if (!req.user.isStaff && myActiveCount >= 2) {
        const err = new Error('Daily limit reached: max 2 room reservations per day.');
        err.status = 409;
        throw err;
      }

      const now = Timestamp.now();
      const payload = {
        roomId,
        roomName: roomSnap.data().name,
        date,
        slot,
        purpose,
        userUid: req.user.uid,
        userName: req.user.name,
        status: 'confirmed',
        createdAt: now,
        updatedAt: now,
      };
      tx.set(bookingRef, payload);
      return { id: bookingId, ...payload, createdAt: serializeTs(now), updatedAt: serializeTs(now) };
    });

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'ROOM_BOOKED',
      entityType: 'room_booking',
      entityId: created.id,
      summary: `Booked ${created.roomName} on ${date} (${slot})`,
    });

    res.status(201).json({ booking: created });
  } catch (err) {
    console.error('POST /api/rooms/:id/book failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to reserve study room' });
  }
});

app.post('/api/room-bookings/:id/cancel', requireAuth, async (req, res) => {
  try {
    const id = cleanString(req.params.id, 200);
    const ref = adminDb.collection('room_bookings').doc(id);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: 'Booking not found' });
    const data = snap.data();
    if (!req.user.isStaff && data.userUid !== req.user.uid) {
      return res.status(403).json({ error: 'Not authorized to cancel this booking' });
    }
    await ref.update({ status: 'cancelled', updatedAt: Timestamp.now() });
    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'ROOM_CANCELLED',
      entityType: 'room_booking',
      entityId: id,
      summary: `Cancelled ${data.roomName} on ${data.date} (${data.slot})`,
    });
    res.json({ ok: true });
  } catch (err) {
    console.error('POST /api/room-bookings/:id/cancel failed:', err.message);
    res.status(500).json({ error: 'Unable to cancel booking' });
  }
});

// ==================== DIGITAL RESOURCES VAULT ====================
app.get('/api/digital-resources', async (req, res) => {
  try {
    await ensureCatalogSeeded();
    const snap = await adminDb.collection('digital_resources').get();
    const resources = snap.docs
      .map((d) => {
        const r = d.data();
        return {
          id: d.id,
          title: r.title,
          author: r.author,
          type: r.type,
          category: r.category,
          format: r.format || 'Web',
          url: r.url,
          description: r.description || '',
          accessCount: Number(r.accessCount || 0),
          createdAt: serializeTs(r.createdAt),
        };
      })
      .sort((a, b) => b.accessCount - a.accessCount);
    res.json({ resources });
  } catch (err) {
    console.error('GET /api/digital-resources failed:', err.message);
    res.status(500).json({ error: 'Unable to load digital vault' });
  }
});

app.post('/api/digital-resources', requireAuth, requireStaff, async (req, res) => {
  try {
    const title = cleanString(req.body?.title, 200);
    const author = cleanString(req.body?.author, 150);
    const allowedTypes = new Set(['E-Book', 'Journal', 'Audiobook', 'Reference']);
    const type = allowedTypes.has(req.body?.type) ? req.body.type : 'E-Book';
    const category = cleanString(req.body?.category, 80) || 'Reference';
    const format = cleanString(req.body?.format, 40) || 'Web / PDF';
    const url = cleanString(req.body?.url, 2048);
    const description = cleanString(req.body?.description, 800);

    if (!title || !author || !url.startsWith('https://')) {
      return res.status(400).json({ error: 'Title, author, and a valid https:// URL are required.' });
    }
    const now = Timestamp.now();
    const ref = adminDb.collection('digital_resources').doc();
    const payload = { title, author, type, category, format, url, description, accessCount: 0, createdAt: now, updatedAt: now };
    await ref.set(payload);

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'DIGITAL_ADDED',
      entityType: 'digital_resource',
      entityId: ref.id,
      summary: `Added digital ${type}: "${title}"`,
    });

    res.status(201).json({ resource: { id: ref.id, ...payload, createdAt: serializeTs(now) } });
  } catch (err) {
    console.error('POST /api/digital-resources failed:', err.message);
    res.status(500).json({ error: 'Failed to add digital resource' });
  }
});

app.post('/api/digital-resources/:id/open', async (req, res) => {
  try {
    const id = cleanString(req.params.id, 128);
    await adminDb.collection('digital_resources').doc(id).update({
      accessCount: FieldValue.increment(1),
      updatedAt: Timestamp.now(),
    });
    res.json({ ok: true });
  } catch {
    res.json({ ok: false });
  }
});

app.delete('/api/digital-resources/:id', requireAuth, requireStaff, async (req, res) => {
  try {
    const id = cleanString(req.params.id, 128);
    await adminDb.collection('digital_resources').doc(id).delete();
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/digital-resources/:id failed:', err.message);
    res.status(500).json({ error: 'Unable to remove resource' });
  }
});

// ==================== BOOK ACQUISITION REQUESTS & UPVOTES ====================
app.get('/api/requests', async (req, res) => {
  try {
    const snap = await adminDb.collection('requests').limit(100).get();
    const requests = snap.docs
      .map((d) => {
        const r = d.data();
        return {
          id: d.id,
          title: r.title,
          author: r.author,
          isbn: r.isbn || '',
          category: r.category,
          reason: r.reason || '',
          requestedByUid: r.requestedByUid,
          requestedByName: r.requestedByName,
          upvoterUids: Array.isArray(r.upvoterUids) ? r.upvoterUids : [],
          upvoteCount: Number(r.upvoteCount || 0),
          status: r.status || 'pending',
          adminNote: r.adminNote || '',
          createdAt: serializeTs(r.createdAt),
        };
      })
      .sort((a, b) => b.upvoteCount - a.upvoteCount);
    res.json({ requests });
  } catch (err) {
    console.error('GET /api/requests failed:', err.message);
    res.status(500).json({ error: 'Unable to load book requests' });
  }
});

app.post('/api/requests', requireAuth, async (req, res) => {
  try {
    const title = cleanString(req.body?.title, 200);
    const author = cleanString(req.body?.author, 150);
    const isbn = cleanString(req.body?.isbn, 32);
    const category = cleanString(req.body?.category, 80) || 'Fiction';
    const reason = cleanString(req.body?.reason, 500);
    if (!title || !author) {
      return res.status(400).json({ error: 'Book title and author are required.' });
    }
    const now = Timestamp.now();
    const ref = adminDb.collection('requests').doc();
    const payload = {
      title,
      author,
      isbn,
      category,
      reason,
      requestedByUid: req.user.uid,
      requestedByName: req.user.name,
      upvoterUids: [req.user.uid],
      upvoteCount: 1,
      status: 'pending',
      adminNote: '',
      createdAt: now,
      updatedAt: now,
    };
    await ref.set(payload);
    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'BOOK_REQUESTED',
      entityType: 'request',
      entityId: ref.id,
      summary: `Requested "${title}" by ${author}`,
    });
    res.status(201).json({ request: { id: ref.id, ...payload, createdAt: serializeTs(now) } });
  } catch (err) {
    console.error('POST /api/requests failed:', err.message);
    res.status(500).json({ error: 'Unable to submit book request' });
  }
});

app.post('/api/requests/:id/upvote', requireAuth, async (req, res) => {
  try {
    const id = cleanString(req.params.id, 128);
    const ref = adminDb.collection('requests').doc(id);
    const outcome = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        const err = new Error('Request not found');
        err.status = 404;
        throw err;
      }
      const list = Array.isArray(snap.data().upvoterUids) ? [...snap.data().upvoterUids] : [];
      const existsIdx = list.indexOf(req.user.uid);
      let voted = false;
      if (existsIdx >= 0) {
        list.splice(existsIdx, 1);
      } else {
        list.push(req.user.uid);
        voted = true;
      }
      tx.update(ref, { upvoterUids: list, upvoteCount: list.length, updatedAt: Timestamp.now() });
      return { voted, upvoteCount: list.length };
    });
    res.json(outcome);
  } catch (err) {
    console.error('POST /api/requests/:id/upvote failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to vote' });
  }
});

app.patch('/api/requests/:id', requireAuth, requireStaff, async (req, res) => {
  try {
    const id = cleanString(req.params.id, 128);
    const allowed = new Set(['pending', 'approved', 'ordered', 'available', 'declined']);
    const status = allowed.has(req.body?.status) ? req.body.status : 'pending';
    const adminNote = cleanString(req.body?.adminNote, 300);
    await adminDb.collection('requests').doc(id).update({ status, adminNote, updatedAt: Timestamp.now() });
    res.json({ ok: true, status, adminNote });
  } catch (err) {
    console.error('PATCH /api/requests/:id failed:', err.message);
    res.status(500).json({ error: 'Unable to update request status' });
  }
});

app.delete('/api/requests/:id', requireAuth, async (req, res) => {
  try {
    const id = cleanString(req.params.id, 128);
    const ref = adminDb.collection('requests').doc(id);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: 'Request not found' });
    const data = snap.data();
    if (!req.user.isStaff && data.requestedByUid !== req.user.uid) {
      return res.status(403).json({ error: 'Not authorized to remove this request' });
    }
    await ref.delete();
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/requests/:id failed:', err.message);
    res.status(500).json({ error: 'Unable to delete request' });
  }
});

// Serve static Vite build with optimal commercial cache headers & SPA fallback
const distDir = path.join(__dirname, 'dist');
app.use(
  '/assets',
  express.static(path.join(distDir, 'assets'), { maxAge: '365d', immutable: true })
);
const imagesDir = fs.existsSync(path.join(distDir, 'images'))
  ? path.join(distDir, 'images')
  : path.join(__dirname, 'public', 'images');
app.use('/images', express.static(imagesDir, { maxAge: '7d' }));
app.use(
  express.static(distDir, {
    maxAge: '1h',
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      } else if (
        filePath.endsWith('manifest.json') ||
        filePath.endsWith('robots.txt') ||
        filePath.endsWith('sitemap.xml') ||
        filePath.endsWith('favicon.svg')
      ) {
        res.setHeader('Cache-Control', 'public, max-age=86400');
      }
    },
  })
);

app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found' });
  }
  const indexHtml = path.join(distDir, 'index.html');
  if (fs.existsSync(indexHtml)) {
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(indexHtml);
  }
  return res.status(503).send('Application build not found. Run npm run build first.');
});

// Centralized error handler (handles malformed JSON without leaking stack traces)
app.use((err, req, res, _next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request payload is too large (max 512 KB)' });
  }
  const status = err?.status || 500;
  recordServerError({
    requestId: req.requestId,
    method: req.method,
    path: req.originalUrl || req.path,
    status,
    message: err?.message || String(err),
  });
  console.error(`[${req.requestId || 'sys'}] Unhandled error:`, err?.message || err);
  return res.status(status).json({ error: 'Unexpected server error' });
});


  return app;
}

const isMainModule =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainModule) {
  const app = createApp();
  const port = Number(process.env.PORT || 8080);
  const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

  const server = app.listen(port, host, () => {
    console.log(`LibrisVault listening at http://localhost:${port}`);
  });

  function gracefulShutdown(signal) {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(() => {
      console.log('HTTP server closed.');
      process.exit(0);
    });
    setTimeout(() => {
      console.error('Forced exit after shutdown timeout.');
      process.exit(1);
    }, 10000).unref();
  }

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('unhandledRejection', (reason) => {
    console.error('Unhandled Promise Rejection:', reason instanceof Error ? reason.message : reason);
  });
}
