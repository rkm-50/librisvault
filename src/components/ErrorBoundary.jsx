import React from 'react';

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
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#f6f3ed',
            padding: 24,
            fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
            color: '#1b2621',
          }}
        >
          <div
            style={{
              maxWidth: 460,
              width: '100%',
              background: '#ffffff',
              border: '1px solid #e4ddd0',
              borderRadius: 16,
              padding: '36px 32px',
              textAlign: 'center',
              boxShadow: '0 12px 32px rgba(27, 58, 48, 0.08)',
            }}
          >
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 14,
                background: '#1b3a30',
                color: '#d9a75c',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 24,
                fontWeight: 700,
                marginBottom: 16,
              }}
            >
              LV
            </div>
            <h1 style={{ fontFamily: "'Fraunces', Georgia, serif", fontSize: '1.5rem', margin: '0 0 8px' }}>
              We hit a temporary snag
            </h1>
            <p style={{ fontSize: '0.92rem', color: '#5c6b63', margin: '0 0 22px', lineHeight: 1.55 }}>
              The interface encountered an unexpected error. Your loans, holds, and reading list remain safe.
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={this.handleReload}
                style={{
                  padding: '10px 18px',
                  borderRadius: 10,
                  border: 'none',
                  background: '#1b3a30',
                  color: '#ffffff',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Reload Page
              </button>
              <button
                type="button"
                onClick={this.handleResetAndReload}
                style={{
                  padding: '10px 18px',
                  borderRadius: 10,
                  border: '1px solid #d5ccc0',
                  background: 'transparent',
                  color: '#1b2621',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Go Home
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
