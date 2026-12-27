import React, { useState, useEffect } from 'react';
import { Calendar, Users, MapPin, CheckCircle2, XCircle, Wifi, Clock, Sun, Monitor, PenTool, Zap, VolumeX, Armchair } from 'lucide-react';
import { api } from '../lib/api';

function getAmenityIcon(label) {
  const s = String(label || '').toLowerCase();
  if (s.includes('daylight') || s.includes('light') || s.includes('window')) return <Sun size={11} />;
  if (s.includes('chair') || s.includes('ergonomic') || s.includes('desk')) return <Armchair size={11} />;
  if (s.includes('projector') || s.includes('screen') || s.includes('display') || s.includes('monitor')) return <Monitor size={11} />;
  if (s.includes('board') || s.includes('whiteboard') || s.includes('marker')) return <PenTool size={11} />;
  if (s.includes('power') || s.includes('plug') || s.includes('outlet') || s.includes('charging')) return <Zap size={11} />;
  if (s.includes('quiet') || s.includes('sound') || s.includes('acoustic')) return <VolumeX size={11} />;
  return <Wifi size={11} />;
}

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
  const [bookingTarget, setBookingTarget] = useState(null);
  const [purpose, setPurpose] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadRooms(targetDate = date) {
    setLoading(true);
    try {
      const data = await api.getRooms(targetDate);
      setRooms(data.rooms || []);
    } catch (err) {
      onNotify?.(err.message || 'Could not load study rooms', 'error');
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

  async function handleCancel(bookingId, label) {
    if (!window.confirm(`Cancel reservation for ${label}?`)) return;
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
    <div>
      <div className="page-header">
        <div>
          <h1>Study Rooms &amp; Quiet Pods</h1>
          <p className="page-subtitle">
            Reserve solo focus desks, collaboration rooms, or media booths (up to 2 slots per day).
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Calendar size={17} color="#1e4d3b" />
          <input
            type="date"
            aria-label="Booking date"
            value={date}
            min={todayIso()}
            onChange={(e) => setDate(e.target.value)}
            className="select-input"
            style={{ height: 38, padding: '0 12px' }}
          />
        </div>
      </div>

      {loading ? (
        <div className="skeleton-grid">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton-card" style={{ height: 220 }} />
          ))}
        </div>
      ) : (
        <div className="rooms-grid">
          {rooms.map((room) => (
            <article key={room.id} className="panel room-card" style={{ marginBottom: 0 }}>
              <div className="room-card-head">
                <div>
                  <span className="badge badge-info" style={{ marginBottom: 6 }}>{room.type}</span>
                  <h3>{room.name}</h3>
                  <div className="table-secondary" style={{ display: 'flex', gap: 12, marginTop: 4, flexWrap: 'wrap' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <MapPin size={13} /> {room.floor}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Users size={13} /> Up to {room.capacity}
                    </span>
                  </div>
                </div>
              </div>

              <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', margin: '10px 0 12px', lineHeight: 1.5 }}>
                {room.description}
              </p>

              <div className="amenity-row">
                {(room.amenities || []).map((a) => (
                  <span key={a} className="amenity-tag">
                    {getAmenityIcon(a)} {a}
                  </span>
                ))}
              </div>

              <div className="slot-section-label">
                <Clock size={13} /> Time Slots for {date}
              </div>
              <div className="slots-grid">
                {(room.slots || []).map((s) => {
                  if (s.status === 'available') {
                    return (
                      <button
                        key={s.slot}
                        type="button"
                        className="slot-btn available"
                        disabled={busy}
                        onClick={() => {
                          if (!user) {
                            onSignIn();
                            return;
                          }
                          setBookingTarget({ room, slot: s.slot });
                        }}
                      >
                        <strong>{s.slot}</strong>
                        <span>Available</span>
                      </button>
                    );
                  }
                  if (s.status === 'mine') {
                    return (
                      <button
                        key={s.slot}
                        type="button"
                        className="slot-btn mine"
                        disabled={busy}
                        title="Click to cancel your reservation"
                        onClick={() => handleCancel(s.bookingId, `${room.name} (${s.slot})`)}
                      >
                        <strong>{s.slot}</strong>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <CheckCircle2 size={11} /> Booked · Cancel
                        </span>
                      </button>
                    );
                  }
                  return (
                    <div key={s.slot} className="slot-btn booked">
                      <strong>{s.slot}</strong>
                      <span>
                        {isAdmin && s.bookingId ? (
                          <button
                            type="button"
                            style={{ border: 'none', background: 'transparent', color: '#9b2c2c', padding: 0, fontSize: '0.7rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                            onClick={() => handleCancel(s.bookingId, `${room.name} (${s.slot}) — ${s.bookedByLabel}`)}
                          >
                            <XCircle size={11} /> {s.bookedByLabel}
                          </button>
                        ) : (
                          'Reserved'
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </article>
          ))}
        </div>
      )}

      {bookingTarget && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="Confirm room booking">
          <div className="modal" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h2>Reserve Study Space</h2>
              <button type="button" className="close-icon-btn" onClick={() => setBookingTarget(null)}>
                <XCircle size={18} />
              </button>
            </div>
            <form onSubmit={handleConfirmBook}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="meta-list" style={{ margin: 0 }}>
                  <div>
                    <div className="meta-item-label">Room</div>
                    <div className="meta-item-value">{bookingTarget.room.name}</div>
                  </div>
                  <div>
                    <div className="meta-item-label">Date &amp; Slot</div>
                    <div className="meta-item-value">{date} · {bookingTarget.slot}</div>
                  </div>
                </div>
                <div className="form-field">
                  <label htmlFor="rm-purpose">Study Purpose (Optional)</label>
                  <input
                    id="rm-purpose"
                    maxLength={200}
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    placeholder="e.g., Group project prep, exam revision…"
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setBookingTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Booking…' : 'Confirm Reservation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
