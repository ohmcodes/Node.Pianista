// Keep the screen on while Pianista is open (phones/tablets sleep mid-lesson otherwise).
// Uses the Screen Wake Lock API (Chrome/Edge/Android WebView/Safari 16.4+); it is released by the browser whenever the
// tab is hidden, so we re-acquire when the page becomes visible again. Needs a user gesture on some browsers -> retried on first tap.
let lock = null; let wanted = false;

async function acquire() {
  if (!wanted || lock || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
  try {
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => { lock = null; });
  } catch { lock = null; /* denied (battery saver / no gesture yet): retried on the next tap or visibility change */ }
}

export function keepAwake(on = true) {
  wanted = on;
  if (on) acquire(); else { lock?.release().catch(() => {}); lock = null; }
}

export function initWakeLock() {
  keepAwake(true);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') acquire(); });
  ['pointerdown', 'keydown'].forEach((ev) => document.addEventListener(ev, acquire, { passive: true }));
}
