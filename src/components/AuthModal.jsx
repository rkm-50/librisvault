import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  Tabs,
  Tab,
  TextField,
  Button,
  IconButton,
  Alert,
  Stack,
  Divider,
  Typography,
  InputAdornment,
  Box,
  Link,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import MailOutlineIcon from '@mui/icons-material/MailOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import PersonOutlineIcon from '@mui/icons-material/PersonOutlined';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import GoogleIcon from '@mui/icons-material/Google';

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
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth aria-labelledby="auth-modal-title">
      <DialogTitle sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', pb: 1 }}>
        <Box>
          <Typography id="auth-modal-title" variant="h5" sx={{ fontFamily: "'Fraunces', Georgia, serif", fontWeight: 600 }}>
            {mode === 'login' ? 'Sign In to LibrisVault' : 'Create Member Account'}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Direct sign-in — stay right here without leaving the page.
          </Typography>
        </Box>
        <IconButton onClick={onClose} aria-label="Close sign-in dialog" size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ pt: 1 }}>
        <Tabs
          value={mode}
          onChange={(_e, val) => {
            setMode(val);
            setError('');
          }}
          variant="fullWidth"
          sx={{
            mb: 2.5,
            bgcolor: 'action.hover',
            borderRadius: 2.5,
            p: 0.5,
            minHeight: 40,
            '& .MuiTabs-indicator': { display: 'none' },
            '& .MuiTab-root': {
              minHeight: 34,
              borderRadius: 2,
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '0.86rem',
            },
            '& .Mui-selected': {
              bgcolor: 'primary.main',
              color: '#ffffff !important',
            },
          }}
        >
          <Tab value="login" label="Sign In" />
          <Tab value="register" label="Create Account" />
        </Tabs>

        {error && (
          <Alert severity="error" sx={{ mb: 2, borderRadius: 2.5 }}>
            {error}
          </Alert>
        )}

        <Stack component="form" spacing={2} onSubmit={handleSubmit}>
          {mode === 'register' && (
            <TextField
              id="auth-name"
              label="Full Name"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Aarav Sharma"
              required
              fullWidth
              slotProps={{
                htmlInput: { maxLength: 100 },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <PersonOutlineIcon fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                },
              }}
            />
          )}

          <TextField
            id="auth-email"
            label="Email Address"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
            fullWidth
            slotProps={{
              htmlInput: { maxLength: 160 },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <MailOutlineIcon fontSize="small" color="action" />
                  </InputAdornment>
                ),
              },
            }}
          />

          <TextField
            id="auth-password"
            label="Password"
            type={showPass ? 'text' : 'password'}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
            required
            fullWidth
            slotProps={{
              htmlInput: { minLength: mode === 'register' ? 8 : 1, maxLength: 128 },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <LockOutlinedIcon fontSize="small" color="action" />
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowPass((v) => !v)}
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      edge="end"
                      size="small"
                    >
                      {showPass ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
          />

          <Button
            type="submit"
            variant="contained"
            size="large"
            fullWidth
            disabled={busy || googleBusy}
            startIcon={<VerifiedUserOutlinedIcon />}
            sx={{ py: 1.25 }}
          >
            {busy ? (mode === 'login' ? 'Signing in…' : 'Creating account…') : mode === 'login' ? 'Sign In' : 'Create Free Account'}
          </Button>
        </Stack>

        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center', mt: 1.5 }}>
          {mode === 'login' ? (
            <>
              New member?{' '}
              <Link
                component="button"
                type="button"
                underline="hover"
                sx={{ fontWeight: 700 }}
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
              >
                Create a free account
              </Link>{' '}
              &amp; get ₹10 off (<strong>WELCOME10</strong>).
            </>
          ) : (
            <>
              Already have an account?{' '}
              <Link
                component="button"
                type="button"
                underline="hover"
                sx={{ fontWeight: 700 }}
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
              >
                Sign in here
              </Link>
              .
            </>
          )}
        </Typography>

        <Divider sx={{ my: 2.25 }}>
          <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            or continue with Google
          </Typography>
        </Divider>

        <Button
          variant="outlined"
          color="inherit"
          fullWidth
          size="large"
          startIcon={<GoogleIcon />}
          onClick={handleGoogle}
          disabled={busy || googleBusy}
          sx={{ borderColor: 'divider', py: 1.15 }}
        >
          {googleBusy ? 'Opening Google…' : 'Continue with Google'}
        </Button>

        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center', mt: 1.25 }}>
          Both Google Sign-In &amp; Email login verify directly via <strong>librisvault.cloud.run</strong>.
        </Typography>
      </DialogContent>
    </Dialog>
  );
}
