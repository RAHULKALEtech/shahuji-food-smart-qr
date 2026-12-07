type SyncEvent =
  | { type: 'ORDER_CREATED'; orderId: string }
  | { type: 'ORDER_UPDATED'; orderId: string }
  | { type: 'ASSISTANCE_CREATED'; requestId: string }
  | { type: 'ASSISTANCE_UPDATED'; requestId: string }
  | { type: 'MENU_UPDATED' }
  | { type: 'TABLES_UPDATED' };

const CHANNEL_NAME = 'shahuji_food_realtime_sync';
let channel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null;
  }
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL_NAME);
  }
  return channel;
}

export function broadcastSyncEvent(event: SyncEvent): void {
  try {
    getChannel()?.postMessage(event);
  } catch {
    // Ignore broadcast failures on unsupported environments
  }
}

export function subscribeSyncEvents(handler: (event: SyncEvent) => void): () => void {
  const ch = getChannel();
  if (!ch) return () => {};
  const listener = (e: MessageEvent<SyncEvent>) => {
    if (e.data) handler(e.data);
  };
  ch.addEventListener('message', listener);
  return () => ch.removeEventListener('message', listener);
}

export function playAlertChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [587.33, 880]; // D5 -> A5 pleasant chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.32);
    });
  } catch {
    // Audio playback may require prior user gesture
  }
}
