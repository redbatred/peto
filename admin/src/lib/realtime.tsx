import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { tokenStore } from './api';

export type AdminEventType = 'user' | 'business' | 'booking' | 'report' | 'waitlist';
export type Section = 'users' | 'businesses' | 'bookings' | 'reports' | 'waitlist';

export interface AdminEvent {
  type: AdminEventType;
  title: string;
  body: string;
  url?: string;
}

const SECTION_OF: Record<AdminEventType, Section> = {
  user: 'users',
  business: 'businesses',
  booking: 'bookings',
  report: 'reports',
  waitlist: 'waitlist',
};

const ZERO: Record<Section, number> = { users: 0, businesses: 0, bookings: 0, reports: 0, waitlist: 0 };
const SEEN_KEY = 'peto-admin-unseen';

// On petoo the panel is same-origin with the API; on Vercel set VITE_SOCKET_URL.
const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL as string | undefined) || window.location.origin;

function loadUnseen(): Record<Section, number> {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    if (raw) return { ...ZERO, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { ...ZERO };
}

interface RealtimeCtx {
  connected: boolean;
  unseen: Record<Section, number>;
  total: number;
  markSeen: (s: Section) => void;
  subscribe: (fn: (e: AdminEvent) => void) => () => void;
}

const Ctx = createContext<RealtimeCtx | null>(null);

export const RealtimeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [connected, setConnected] = useState(false);
  const [unseen, setUnseen] = useState<Record<Section, number>>(loadUnseen);
  const [toast, setToast] = useState<AdminEvent | null>(null);
  const handlers = useRef(new Set<(e: AdminEvent) => void>());
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const markSeen = useCallback((s: Section) => {
    setUnseen((prev) => {
      if (prev[s] === 0) return prev;
      const next = { ...prev, [s]: 0 };
      try { localStorage.setItem(SEEN_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }, []);

  const subscribe = useCallback((fn: (e: AdminEvent) => void) => {
    handlers.current.add(fn);
    return () => { handlers.current.delete(fn); };
  }, []);

  useEffect(() => {
    const token = tokenStore.get();
    if (!token) return;

    const socket: Socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionDelayMax: 10_000,
    });

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => setConnected(false));

    socket.on('admin:event', (e: AdminEvent) => {
      if (!e?.type) return;
      const section = SECTION_OF[e.type];
      if (section) {
        setUnseen((prev) => {
          const next = { ...prev, [section]: prev[section] + 1 };
          try { localStorage.setItem(SEEN_KEY, JSON.stringify(next)); } catch { /* ignore */ }
          return next;
        });
      }
      handlers.current.forEach((fn) => fn(e));
      setToast(e);
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(null), 4500);
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const total = unseen.users + unseen.businesses + unseen.bookings + unseen.reports + unseen.waitlist;
  const value = useMemo<RealtimeCtx>(
    () => ({ connected, unseen, total, markSeen, subscribe }),
    [connected, unseen, total, markSeen, subscribe],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {toast && (
        <div className="toast" key={`${toast.title}-${total}`} onClick={() => setToast(null)}>
          <span className={`toast-dot ${SECTION_OF[toast.type] ?? ''}`} />
          <span className="toast-body">
            <strong>{toast.title}</strong>
            <span>{toast.body}</span>
          </span>
        </div>
      )}
    </Ctx.Provider>
  );
};

export function useRealtime(): RealtimeCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useRealtime must be used inside RealtimeProvider');
  return ctx;
}

/** Refetch a page's data the moment a matching live event arrives. */
export function useLiveRefetch(refetch: () => void, types?: AdminEventType[]) {
  const { subscribe } = useRealtime();
  const refetchRef = useRef(refetch);
  refetchRef.current = refetch;
  const key = types ? types.join(',') : 'all';
  useEffect(
    () =>
      subscribe((e) => {
        if (!types || types.includes(e.type)) refetchRef.current();
      }),
    [subscribe, key], // eslint-disable-line react-hooks/exhaustive-deps
  );
}
