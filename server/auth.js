import crypto from 'node:crypto';
import { cleanString, isAdminUser } from './utils.js';

export function createAuthHelpers({ adminDb, adminAuth, Timestamp }) {
  let cachedSessionSecret = process.env.SESSION_SECRET || '';
  const userRoleCache = new Map();
  const ROLE_CACHE_TTL_MS = 30 * 1000;

  async function getSessionSecret() {
    if (cachedSessionSecret) return cachedSessionSecret;
    const ref = adminDb.collection('settings').doc('auth_internal');
    const snap = await ref.get();
    const existing = snap.exists ? (snap.data()?.sessionSecret || snap.data()?.hmacSecret) : '';
    if (existing) {
      cachedSessionSecret = String(existing);
      return cachedSessionSecret;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    await ref.set({ sessionSecret: generated, createdAt: Timestamp.now() }, { merge: true });
    cachedSessionSecret = generated;
    return generated;
  }

  async function signSessionToken({ uid, email, name, tokenVersion = 1 }) {
    const secret = await getSessionSecret();
    const payload = {
      uid,
      email,
      name,
      tv: tokenVersion,
      exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
    };
    const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
    return `lv_${body}.${sig}`;
  }

  async function verifySessionToken(token) {
    if (!String(token || '').startsWith('lv_')) return null;
    const raw = String(token).slice(3);
    const dot = raw.indexOf('.');
    if (dot <= 0) return null;
    const body = raw.slice(0, dot);
    const sig = raw.slice(dot + 1);
    const secret = await getSessionSecret();
    const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length === 0 || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload?.uid || !payload?.exp || Date.now() > Number(payload.exp)) return null;

    // Verify tokenVersion against stored credential so password changes invalidate old sessions
    if (payload.email) {
      const credId = crypto.createHash('sha256').update(String(payload.email).toLowerCase()).digest('hex');
      const credSnap = await adminDb.collection('auth_credentials').doc(credId).get();
      if (credSnap.exists) {
        const storedTv = Number(credSnap.data()?.tokenVersion || 1);
        if (Number(payload.tv || 1) !== storedTv) return null;
      }
    }
    return payload;
  }

  function invalidateUserRoleCache(uid) {
    if (uid) userRoleCache.delete(uid);
  }

  async function resolveUserRole(uid, isSuperAdmin) {
    if (isSuperAdmin) return 'admin';
    const now = Date.now();
    const cached = userRoleCache.get(uid);
    if (cached && now - cached.at < ROLE_CACHE_TTL_MS) return cached.role;
    try {
      const snap = await adminDb.collection('users').doc(uid).get();
      const rawRole = snap.exists ? String(snap.data()?.role || '').toLowerCase() : '';
      const role = rawRole === 'librarian' ? 'librarian' : 'student';
      if (userRoleCache.size > 5000) userRoleCache.clear();
      userRoleCache.set(uid, { role, at: now });
      return role;
    } catch {
      return 'student';
    }
  }

  async function requireAuth(req, res, next) {
    try {
      const authHeader = req.headers.authorization || '';
      if (!authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const token = authHeader.slice(7).trim();
      if (!token) {
        return res.status(401).json({ error: 'Missing authentication token' });
      }
      if (token.startsWith('lv_')) {
        const sess = await verifySessionToken(token);
        if (!sess) {
          return res.status(401).json({ error: 'Your session expired. Please sign in again.' });
        }
        const role = await resolveUserRole(sess.uid, false);
        req.user = {
          uid: sess.uid,
          email: sess.email || '',
          emailVerified: false,
          name: cleanString(sess.name || sess.email?.split('@')[0] || 'Reader', 120),
          picture: '',
          role,
          isAdmin: false, // Super-admin privileges strictly require verified Google Sign-In
          isStaff: role === 'librarian',
          authMode: 'password',
        };
        return next();
      }
      const decoded = await adminAuth.verifyIdToken(token);
      const superAdmin = isAdminUser(decoded);
      const role = await resolveUserRole(decoded.uid, superAdmin);
      req.user = {
        uid: decoded.uid,
        email: decoded.email || '',
        emailVerified: Boolean(decoded.email_verified),
        name: cleanString(decoded.name || decoded.email?.split('@')[0] || 'Reader', 120),
        picture: cleanString(decoded.picture || '', 2048),
        role,
        isAdmin: superAdmin,
        isStaff: superAdmin || role === 'librarian',
        authMode: 'google',
      };
      return next();
    } catch (err) {
      console.error('Auth verification failed:', err.message);
      return res.status(401).json({ error: 'Invalid or expired authentication token' });
    }
  }

  function requireStaff(req, res, next) {
    if (!req.user?.isStaff && !req.user?.isAdmin) {
      return res.status(403).json({ error: 'Librarian or admin privileges required' });
    }
    return next();
  }

  function requireAdmin(req, res, next) {
    if (!req.user?.isAdmin) {
      return res.status(403).json({ error: 'Library admin privileges required' });
    }
    return next();
  }

  return {
    signSessionToken,
    verifySessionToken,
    resolveUserRole,
    invalidateUserRoleCache,
    requireAuth,
    requireStaff,
    requireAdmin,
  };
}
