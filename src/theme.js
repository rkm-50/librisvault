import { createTheme } from '@mui/material/styles';

export function createLibrisTheme(mode = 'light') {
  const isDark = mode === 'dark';

  return createTheme({
    palette: {
      mode,
      primary: {
        main: isDark ? '#4a9a78' : '#1e4d3b',
        light: isDark ? '#6cb595' : '#2c6b53',
        dark: isDark ? '#327558' : '#143629',
        contrastText: '#ffffff',
      },
      secondary: {
        main: isDark ? '#d9a75c' : '#b47b2b',
        light: isDark ? '#e6c289' : '#d29e53',
        dark: isDark ? '#b47b2b' : '#8a5d1f',
        contrastText: '#ffffff',
      },
      background: {
        default: isDark ? '#101613' : '#f6f3ed',
        paper: isDark ? '#18211c' : '#ffffff',
      },
      text: {
        primary: isDark ? '#ece9e1' : '#1b2621',
        secondary: isDark ? '#adb8b2' : '#53625b',
      },
      divider: isDark ? '#27332d' : '#e4ddd0',
      error: {
        main: isDark ? '#e57373' : '#9b2c2c',
      },
      success: {
        main: isDark ? '#5ab38a' : '#1e6047',
      },
      warning: {
        main: isDark ? '#d9a75c' : '#b47b2b',
      },
    },
    shape: {
      borderRadius: 12,
    },
    typography: {
      fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      h1: {
        fontFamily: "'Fraunces', Georgia, serif",
        fontWeight: 600,
        letterSpacing: '-0.02em',
      },
      h2: {
        fontFamily: "'Fraunces', Georgia, serif",
        fontWeight: 600,
        letterSpacing: '-0.015em',
      },
      h3: {
        fontFamily: "'Fraunces', Georgia, serif",
        fontWeight: 600,
        letterSpacing: '-0.01em',
      },
      h4: {
        fontFamily: "'Fraunces', Georgia, serif",
        fontWeight: 600,
      },
      button: {
        textTransform: 'none',
        fontWeight: 600,
        letterSpacing: '0.005em',
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: isDark ? '#101613' : '#f6f3ed',
            color: isDark ? '#ece9e1' : '#1b2621',
          },
        },
      },
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          root: {
            borderRadius: 10,
            paddingLeft: 16,
            paddingRight: 16,
          },
          sizeSmall: {
            borderRadius: 8,
            paddingLeft: 12,
            paddingRight: 12,
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          outlined: {
            borderColor: isDark ? '#27332d' : '#e4ddd0',
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: 14,
            border: `1px solid ${isDark ? '#27332d' : '#e4ddd0'}`,
            boxShadow: isDark
              ? '0 2px 10px rgba(0, 0, 0, 0.25)'
              : '0 2px 10px rgba(27, 58, 48, 0.04)',
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 600,
            borderRadius: 8,
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 16,
            border: `1px solid ${isDark ? '#27332d' : '#e4ddd0'}`,
          },
        },
      },
      MuiAppBar: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            backgroundColor: isDark ? '#131b17' : '#ffffff',
            color: isDark ? '#ece9e1' : '#1b2621',
            borderBottom: `1px solid ${isDark ? '#27332d' : '#e4ddd0'}`,
          },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          head: {
            fontWeight: 700,
            fontSize: '0.74rem',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            color: isDark ? '#adb8b2' : '#53625b',
            backgroundColor: isDark ? '#141d19' : '#f8f5ef',
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 10,
          },
        },
      },
    },
  });
}
