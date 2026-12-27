import React, { useState } from 'react';
import {
  IconButton,
  Badge,
  Menu,
  MenuItem,
  Box,
  Typography,
  Divider,
  ListItemIcon,
  ListItemText,
} from '@mui/material';
import NotificationsOutlinedIcon from '@mui/icons-material/NotificationsOutlined';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import SmartphoneIcon from '@mui/icons-material/Smartphone';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';

export default function NotificationsBell({ notifications = [], onSelect }) {
  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);

  const iconFor = (kind) => {
    if (kind === 'danger') return <WarningAmberIcon fontSize="small" color="error" />;
    if (kind === 'upi') return <SmartphoneIcon fontSize="small" color="secondary" />;
    if (kind === 'ready') return <CheckCircleOutlineIcon fontSize="small" color="success" />;
    return <AccessTimeIcon fontSize="small" color="primary" />;
  };

  return (
    <>
      <IconButton
        aria-label="Library notifications"
        onClick={(e) => setAnchorEl(e.currentTarget)}
        size="small"
        sx={{ border: 1, borderColor: 'divider', borderRadius: 2.5, p: 0.85 }}
      >
        <Badge badgeContent={notifications.length} max={9} color="error">
          <NotificationsOutlinedIcon fontSize="small" />
        </Badge>
      </IconButton>

      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={() => setAnchorEl(null)}
        slotProps={{
          paper: {
            sx: { width: 320, maxWidth: '92vw', borderRadius: 3, mt: 1 },
          },
        }}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      >
        <Box sx={{ px: 2, py: 1.25, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Library Alerts
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {notifications.length}
          </Typography>
        </Box>
        <Divider />
        {notifications.length === 0 ? (
          <Box sx={{ py: 3, px: 2, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              All caught up — no urgent alerts.
            </Typography>
          </Box>
        ) : (
          notifications.map((n) => (
            <MenuItem
              key={n.id}
              onClick={() => {
                setAnchorEl(null);
                onSelect?.(n.targetTab);
              }}
              sx={{ py: 1.25, alignItems: 'flex-start', whiteSpace: 'normal' }}
            >
              <ListItemIcon sx={{ minWidth: 32, mt: 0.35 }}>{iconFor(n.kind)}</ListItemIcon>
              <ListItemText
                primary={n.title}
                secondary={n.detail}
                primaryTypographyProps={{ variant: 'body2', fontWeight: 600 }}
                secondaryTypographyProps={{ variant: 'caption' }}
              />
            </MenuItem>
          ))
        )}
      </Menu>
    </>
  );
}
