import React, { useState } from 'react';
import { X, Mail, Lock, User, Eye, EyeOff, AlertCircle, ShieldCheck } from 'lucide-react';

export default function AuthModal({ initialMode = 'login', onClose, onEmailAuth, onGoogleAuth }) {
  const [mode, setMode] = useState(initialMode); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setError('Please enter your email and password.');
      return;
    }
    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters.');
        return;
      }
    }
    setBusy(true);
    try {
      await onEmailAuth({ mode, name: name.trim(), email: cleanEmail, password });
      onClose();
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setError('');
    setGoogleBusy(true);
    try {
      const ok = await onGoogleAuth();
      if (ok) onClose();
    } catch (err) {
      setError(err.message || 'Google sign-in could not be completed.');
    } finally {
      setGoogleBusy(false);
    }
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 id="auth-modal-title" style={{ marginBottom: 2 }}>
              {mode === 'login' ? 'Sign In to LibrisVault' : 'Create Member Account'}
            </h2>
            <p className="table-secondary" style={{ margin: 0 }}>
              Direct sign-in — stay right here without leaving the page.
            </p>
          </div>
          <button type="button" className="close-icon-btn" onClick={onClose} aria-label="Close sign-in dialog">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div
            role="tablist"
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              background: 'var(--bg-subtle)',
              padding: 4,
              borderRadius: 10,
              marginBottom: 18,
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`btn btn-sm ${mode === 'login' ? 'btn-primary' : ''}`}
              style={mode === 'login' ? { boxShadow: 'none' } : { background: 'transparent', border: 'none', color: 'var(--ink-secondary)' }}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`btn btn-sm ${mode === 'register' ? 'btn-primary' : ''}`}
              style={mode === 'register' ? { boxShadow: 'none' } : { background: 'transparent', border: 'none', color: 'var(--ink-secondary)' }}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div
              className="inline-banner"
              role="alert"
              style={{
                background: '#fbeaea',
                color: '#9b2c2c',
                borderColor: 'rgba(155,44,44,0.25)',
                marginBottom: 14,
              }}
            >
              <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <AlertCircle size={15} /> {error}
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 13 }}>
            {mode === 'register' && (
              <div className="form-field">
                <label htmlFor="auth-name">Full Name</label>
                <div style={{ position: 'relative' }}>
                  <User size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' }} />
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Aarav Sharma"
                    style={{ width: '100%', paddingLeft: 36 }}
                    required
                  />
                </div>
              </div>
            )}

            <div className="form-field">
              <label htmlFor="auth-email">Email Address</label>
              <div style={{ position: 'relative' }}>
                <Mail size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' }} />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  maxLength={160}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  style={{ width: '100%', paddingLeft: 36 }}
                  required
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="auth-password">Password</label>
              <div style={{ position: 'relative' }}>
                <Lock size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' }} />
                <input
                  id="auth-password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  minLength={mode === 'register' ? 8 : 1}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                  style={{ width: '100%', paddingLeft: 36, paddingRight: 38 }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: 8,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--ink-muted)',
                    cursor: 'pointer',
                    padding: 4,
                  }}
                >
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', height: 42, marginTop: 4 }} disabled={busy || googleBusy}>
              <ShieldCheck size={16} />
              {busy ? (mode === 'login' ? 'Signing in…' : 'Creating account…') : mode === 'login' ? 'Sign In' : 'Create Free Account'}
            </button>
          </form>

          <p className="table-secondary" style={{ textAlign: 'center', marginTop: 12, marginBottom: 0, fontSize: '0.8rem' }}>
            {mode === 'login' ? (
              <>
                New member?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                  }}
                  style={{ background: 'none', border: 'none', color: 'var(--forest)', fontWeight: 600, cursor: 'pointer', padding: 0 }}
                >
                  Create a free account
                </button>{' '}
                &amp; get ₹10 off (<span className="mono">WELCOME10</span>).
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  style={{ background: 'none', border: 'none', color: 'var(--forest)', fontWeight: 600, cursor: 'pointer', padding: 0 }}
                >
                  Sign in here
                </button>
                .
              </>
            )}
          </p>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '18px 0 14px' }}>
            <div style={{ flex: 1, height: 1, background: 'var(--border-light)' }} />
            <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              or continue with Google
            </span>
            <div style={{ flex: 1, height: 1, background: 'var(--border-light)' }} />
          </div>

          <button
            type="button"
            className="btn btn-google"
            style={{ width: '100%', height: 42, justifyContent: 'center' }}
            onClick={handleGoogle}
            disabled={busy || googleBusy}
          >
            {googleBusy ? 'Opening Google…' : 'Continue with Google'}
          </button>
          <p className="table-secondary" style={{ textAlign: 'center', marginTop: 8, marginBottom: 0, fontSize: '0.76rem' }}>
            Both Google Sign-In &amp; Email login verify directly via <strong>librisvault.cloud.run</strong>.
          </p>
        </div>
      </div>
    </div>
  );
}
