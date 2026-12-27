import React from 'react';
import { Box, Button, Paper, Stack, Typography } from '@mui/material';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : 'Something unexpected went wrong.',
    };
  }

  componentDidCatch(error, info) {
    console.error('LibrisVault UI Error:', error?.message || error, info?.componentStack || '');
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetAndReload = () => {
    try {
      localStorage.removeItem('lv_theme');
    } catch {
      // ignore storage errors
    }
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <Box
          sx={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: '#f6f3ed',
            p: 3,
          }}
        >
          <Paper
            elevation={0}
            sx={{
              maxWidth: 460,
              width: '100%',
              p: 4,
              borderRadius: 4,
              border: '1px solid #e4ddd0',
              textAlign: 'center',
              boxShadow: '0 12px 32px rgba(27, 58, 48, 0.08)',
            }}
          >
            <Box
              sx={{
                width: 52,
                height: 52,
                borderRadius: 3,
                bgcolor: '#1b3a30',
                color: '#d9a75c',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 22,
                fontWeight: 700,
                mb: 2,
              }}
            >
              LV
            </Box>
            <Typography variant="h5" sx={{ fontFamily: "'Fraunces', Georgia, serif", fontWeight: 600, mb: 1 }}>
              We hit a temporary snag
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3, lineHeight: 1.6 }}>
              The interface encountered an unexpected error. Your loans, holds, and reading list remain safe.
            </Typography>
            <Stack direction="row" spacing={1.5} sx={{justifyContent: 'center', flexWrap: 'wrap'}}>
              <Button
                variant="contained"
                onClick={this.handleReload}
                sx={{ bgcolor: '#1e4d3b', '&:hover': { bgcolor: '#143629' }, borderRadius: 2.5, textTransform: 'none', fontWeight: 600 }}
              >
                Reload Page
              </Button>
              <Button
                variant="outlined"
                onClick={this.handleResetAndReload}
                sx={{ borderColor: '#d5ccc0', color: '#1b2621', borderRadius: 2.5, textTransform: 'none', fontWeight: 600 }}
              >
                Go Home
              </Button>
            </Stack>
          </Paper>
        </Box>
      );
    }
    return this.props.children;
  }
}
