import React, { useState, useRef, useEffect } from 'react';
import { Bell, AlertTriangle, Clock, Smartphone, CheckCircle2 } from 'lucide-react';

export default function NotificationsBell({ notifications = [], onSelect }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const iconFor = (kind) => {
    if (kind === 'danger') return <AlertTriangle size={15} color="#9b2c2c" />;
    if (kind === 'upi') return <Smartphone size={15} color="#b47b2b" />;
    if (kind === 'ready') return <CheckCircle2 size={15} color="#1e6047" />;
    return <Clock size={15} color="#284b70" />;
  };

  return (
    <div className="notif-wrap" ref={ref}>
      <button
        type="button"
        className="icon-btn-light"
        aria-label="Library notifications"
        onClick={() => setOpen((o) => !o)}
      >
        <Bell size={18} />
        {notifications.length > 0 && (
          <span className="notif-count">{notifications.length > 9 ? '9+' : notifications.length}</span>
        )}
      </button>

      {open && (
        <div className="notif-dropdown" role="menu">
          <div className="notif-header">
            <strong>Library Alerts</strong>
            <span className="table-secondary">{notifications.length}</span>
          </div>
          {notifications.length === 0 ? (
            <div style={{ padding: '24px 16px', textAlign: 'center', fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              All caught up — no urgent alerts.
            </div>
          ) : (
            <div className="notif-list">
              {notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  className="notif-item"
                  onClick={() => {
                    setOpen(false);
                    onSelect?.(n.targetTab);
                  }}
                >
                  <span style={{ marginTop: 2, flexShrink: 0 }}>{iconFor(n.kind)}</span>
                  <div style={{ textAlign: 'left' }}>
                    <div className="notif-title">{n.title}</div>
                    <div className="table-secondary">{n.detail}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
