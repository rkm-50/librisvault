import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Card,
  CardContent,
  Typography,
  Button,
  Chip,
  Stack,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Skeleton,
  Alert,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import { api } from '../lib/api';

function todayIso() {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export default function StudyRoomsView({ user, isAdmin, onSignIn, onNotify }) {
  const [date, setDate] = useState(todayIso());
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [bookingTarget, setBookingTarget] = useState(null);
  const [purpose, setPurpose] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadRooms(targetDate = date) {
    setLoading(true);
    setLoadError('');
    try {
      const data = await api.getRooms(targetDate);
      setRooms(data.rooms || []);
    } catch (err) {
      const msg = err.message || 'Could not load study rooms';
      setLoadError(msg);
      onNotify?.(msg, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRooms(date);
  }, [date, user?.uid]);

  async function handleConfirmBook(e) {
    e.preventDefault();
    if (!bookingTarget) return;
    setBusy(true);
    try {
      await api.bookRoom(bookingTarget.room.id, {
        date,
        slot: bookingTarget.slot,
        purpose: purpose.trim(),
      });
      onNotify?.(`Reserved ${bookingTarget.room.name} (${bookingTarget.slot})!`);
      setBookingTarget(null);
      setPurpose('');
      await loadRooms(date);
    } catch (err) {
      onNotify?.(err.message || 'Could not book slot', 'error');
    } finally {
      setBusy(false);
    }
  }

  const [cancelTarget, setCancelTarget] = useState(null);

  function handleCancel(bookingId, label) {
    setCancelTarget({ bookingId, label });
  }

  async function confirmCancelBooking() {
    if (!cancelTarget) return;
    const { bookingId } = cancelTarget;
    setCancelTarget(null);
    setBusy(true);
    try {
      await api.cancelRoomBooking(bookingId);
      onNotify?.('Room reservation cancelled.');
      await loadRooms(date);
    } catch (err) {
      onNotify?.(err.message || 'Unable to cancel booking', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', sm: 'row' }}   spacing={2} sx={{justifyContent: 'space-between', alignItems: { sm: 'center' }}}>
        <Box>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', md: '1.85rem' } }}>
            Study Rooms &amp; Quiet Pods
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Reserve solo focus desks, collaboration rooms, or media booths (up to 2 slots per day).
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
          <CalendarMonthIcon color="primary" />
          <TextField
            type="date"
            size="small"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            slotProps={{ htmlInput: { min: todayIso(), 'aria-label': 'Booking date' } }}
          />
        </Stack>
      </Stack>

      {loading ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' }, gap: 2 }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} variant="rounded" height={230} />
          ))}
        </Box>
      ) : loadError ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => loadRooms(date)}>
              Retry
            </Button>
          }
        >
          {loadError}
        </Alert>
      ) : rooms.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 5, textAlign: 'center', borderRadius: 4 }}>
          <Typography variant="h6" sx={{ mb: 0.75 }}>No study rooms available</Typography>
          <Typography variant="body2" color="text.secondary">
            Check back soon or ask the library desk to configure study pods.
          </Typography>
        </Paper>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' }, gap: 2.5 }}>
          {rooms.map((room) => (
            <Card key={room.id} variant="outlined">
              <CardContent sx={{ p: 2.5 }}>
                <Chip label={room.type} size="small" color="info" sx={{ mb: 1 }} />
                <Typography variant="h6" sx={{ fontFamily: "'Fraunces', Georgia, serif", fontWeight: 600 }}>
                  {room.name}
                </Typography>
                <Stack direction="row" spacing={2} sx={{flexWrap: 'wrap', mt: 0.5, mb: 1.5}} >
                  <Stack direction="row" spacing={0.5} sx={{alignItems: 'center'}}>
                    <LocationOnOutlinedIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
                    <Typography variant="caption" color="text.secondary">{room.floor}</Typography>
                  </Stack>
                  <Stack direction="row" spacing={0.5} sx={{alignItems: 'center'}}>
                    <GroupOutlinedIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
                    <Typography variant="caption" color="text.secondary">Up to {room.capacity}</Typography>
                  </Stack>
                </Stack>

                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, lineHeight: 1.55 }}>
                  {room.description}
                </Typography>

                <Stack direction="row" spacing={0.75}  useFlexGap sx={{flexWrap: 'wrap', mb: 2}}>
                  {(room.amenities || []).map((a) => (
                    <Chip key={a} label={a} size="small" variant="outlined" sx={{ height: 24, fontSize: '0.72rem' }} />
                  ))}
                </Stack>

                <Stack direction="row" spacing={0.75} sx={{alignItems: 'center', mb: 1}}>
                  <AccessTimeIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Time Slots for {date}
                  </Typography>
                </Stack>

                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 1 }}>
                  {(room.slots || []).map((s) => {
                    if (s.status === 'available') {
                      return (
                        <Button
                          key={s.slot}
                          variant="outlined"
                          color="primary"
                          size="small"
                          disabled={busy}
                          onClick={() => {
                            if (!user) return onSignIn();
                            setBookingTarget({ room, slot: s.slot });
                          }}
                          sx={{ flexDirection: 'column', py: 0.75, lineHeight: 1.25 }}
                        >
                          <strong>{s.slot}</strong>
                          <span style={{ fontSize: '0.68rem' }}>Available</span>
                        </Button>
                      );
                    }
                    if (s.status === 'mine') {
                      return (
                        <Button
                          key={s.slot}
                          variant="contained"
                          color="success"
                          size="small"
                          disabled={busy}
                          onClick={() => handleCancel(s.bookingId, `${room.name} (${s.slot})`)}
                          sx={{ flexDirection: 'column', py: 0.75, lineHeight: 1.25 }}
                        >
                          <strong>{s.slot}</strong>
                          <span style={{ fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                            <CheckCircleOutlineIcon sx={{ fontSize: 11 }} /> Cancel
                          </span>
                        </Button>
                      );
                    }
                    return (
                      <Paper
                        key={s.slot}
                        variant="outlined"
                        sx={{ p: 0.75, textAlign: 'center', bgcolor: 'action.hover', opacity: 0.75 }}
                      >
                        <Typography variant="caption" sx={{ fontWeight: 700, display: 'block' }}>{s.slot}</Typography>
                        {isAdmin && s.bookingId ? (
                          <Button
                            size="small"
                            color="error"
                            startIcon={<CancelOutlinedIcon sx={{ fontSize: '12px !important' }} />}
                            sx={{ p: 0, fontSize: '0.65rem', minWidth: 0 }}
                            onClick={() => handleCancel(s.bookingId, `${room.name} (${s.slot}) — ${s.bookedByLabel}`)}
                          >
                            {s.bookedByLabel}
                          </Button>
                        ) : (
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>Reserved</Typography>
                        )}
                      </Paper>
                    );
                  })}
                </Box>
              </CardContent>
            </Card>
          ))}
        </Box>
      )}

      <Dialog open={Boolean(bookingTarget)} onClose={() => setBookingTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: "'Fraunces', Georgia, serif" }}>
          Reserve Study Space
          <IconButton onClick={() => setBookingTarget(null)} size="small"><CloseIcon /></IconButton>
        </DialogTitle>
        <form onSubmit={handleConfirmBook}>
          <DialogContent dividers>
            <Stack spacing={2}>
              <Paper variant="outlined" sx={{ p: 1.5, bgcolor: 'action.hover' }}>
                <Typography variant="caption" color="text.secondary">Room</Typography>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{bookingTarget?.room?.name}</Typography>
                <Typography variant="caption" color="primary" sx={{ fontWeight: 600 }}>
                  {date} · {bookingTarget?.slot}
                </Typography>
              </Paper>
              <TextField
                label="Study Purpose (Optional)"
                fullWidth
                size="small"
                placeholder="e.g., Group project prep, exam revision…"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                slotProps={{ htmlInput: { maxLength: 200 } }}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setBookingTarget(null)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={busy}>
              {busy ? 'Booking…' : 'Confirm Reservation'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog open={Boolean(cancelTarget)} onClose={() => setCancelTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Cancel Reservation?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Cancel this study room booking for {cancelTarget?.roomName || 'this room'}?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setCancelTarget(null)}>Keep Booking</Button>
          <Button onClick={confirmCancelBooking} color="error" variant="contained" disabled={busy}>
            {busy ? 'Cancelling…' : 'Cancel Booking'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
