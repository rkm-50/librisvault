import React, { useState, useEffect } from 'react';
import { Paper, Typography, Button, Stack, Box, Link } from '@mui/material';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';

const STORAGE_KEY = 'lv_cookie_consent';

export default function CookieBanner({ onOpenPrivacy }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) setVisible(true);
    } catch {
      setVisible(false);
    }
  }, []);

  function saveChoice(choice) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ choice, at: new Date().toISOString() }));
    } catch {
      // ignore storage errors
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <Box
      role="dialog"
      aria-label="Cookie and storage preferences"
      className="no-print"
      sx={{
        position: 'fixed',
        bottom: { xs: 12, sm: 20 },
        left: { xs: 12, md: 276 },
        right: { xs: 12, sm: 'auto' },
        maxWidth: { sm: 420 },
        zIndex: 1350,
      }}
    >
      <Paper
        elevation={8}
        sx={{
          p: 2.25,
          borderRadius: 3,
          border: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <ShieldOutlinedIcon fontSize="small" color="secondary" />
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Privacy &amp; Storage Notice
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.55 }}>
            LibrisVault uses essential cookies and local storage to keep you signed in, remember your book bag, theme, and active campus library. See our{' '}
            <Link component="button" type="button" variant="caption" underline="hover" onClick={onOpenPrivacy}>
              Privacy &amp; DPDP Policy
            </Link>.
          </Typography>
          <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <Button size="small" variant="outlined" onClick={() => saveChoice('essential')}>
              Essential Only
            </Button>
            <Button size="small" variant="contained" onClick={() => saveChoice('accepted')}>
              Accept All
            </Button>
          </Stack>
        </Stack>
      </Paper>
    </Box>
  );
}
