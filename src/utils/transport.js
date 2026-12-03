/**
 * THE HIGHEST — Auto-Detected Dual-Mode Transport
 * - Localhost: Server-Sent Events (/api/realtime/stream) every 30s + 15s heartbeats
 * - Cloud (Vercel): Automatic 30s live snapshot polling (/api/realtime/snapshot)
 */

export function isLocalhostRuntime() {
  if (typeof window === 'undefined') return false;
  const h = window.location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || h === '[::1]';
}

export function subscribeTelemetry({ onSnapshot, onStatus, onHeartbeat }) {
  let closed = false;
  let es = null;
  let pollTimer = null;

  const fetchSnapshot = async () => {
    try {
      const res = await fetch('/api/realtime/snapshot', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!closed) {
        onStatus?.(isLocalhostRuntime() ? 'POLL_FALLBACK' : 'VERCEL_30S_POLL');
        onSnapshot?.(data);
      }
    } catch (err) {
      if (!closed) onStatus?.('RECONNECTING');
    }
  };

  if (isLocalhostRuntime() && typeof EventSource !== 'undefined') {
    onStatus?.('CONNECTING_SSE');
    es = new EventSource('/api/realtime/stream');

    es.addEventListener('snapshot', (ev) => {
      try {
        const data = JSON.parse(ev.data);
        onStatus?.('SSE_LIVE');
        onSnapshot?.(data);
      } catch {
        // ignore parse error
      }
    });

    es.addEventListener('heartbeat', (ev) => {
      try {
        const data = JSON.parse(ev.data);
        onHeartbeat?.(data.ts || Date.now());
      } catch {
        onHeartbeat?.(Date.now());
      }
    });

    es.onerror = () => {
      onStatus?.('SSE_RETRYING');
      // Also run snapshot fallback so UI never stays empty
      fetchSnapshot();
    };
  } else {
    onStatus?.('VERCEL_30S_POLL');
    fetchSnapshot();
    pollTimer = setInterval(fetchSnapshot, 30000);
  }

  return () => {
    closed = true;
    if (es) es.close();
    if (pollTimer) clearInterval(pollTimer);
  };
}
