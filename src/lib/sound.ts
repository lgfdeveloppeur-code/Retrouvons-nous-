let audioCtx: AudioContext | null = null;
const HAPTICS_KEY = 'rn_haptics_enabled_v1';

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  return audioCtx;
}

export function loadHapticsEnabled(): boolean {
  try {
    const raw = localStorage.getItem(HAPTICS_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function saveHapticsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(HAPTICS_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

export function triggerHaptic(
  kind: 'tap' | 'flip' | 'seal' | 'dice' | 'success',
  enabled: boolean = loadHapticsEnabled(),
): void {
  if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    const pattern =
      kind === 'tap'
        ? 10
        : kind === 'flip'
          ? 16
          : kind === 'seal'
            ? [18, 28, 12]
            : kind === 'dice'
              ? [15, 22, 15, 22, 24]
              : [20, 35, 35];
    navigator.vibrate(pattern);
  } catch {
    // Vibration is optional and may be blocked in some browsers.
  }
}

export function playSoftChime(kind: 'send' | 'reveal' | 'turn' | 'dice' | 'match' | 'calm'): void {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const notes =
      kind === 'reveal'
        ? [392.0, 493.88, 587.33]
        : kind === 'match'
          ? [440.0, 554.37, 659.25]
          : kind === 'calm'
            ? [261.63, 329.63, 392.0]
            : kind === 'dice'
              ? [310.0, 385.0, 440.0]
              : kind === 'send'
                ? [329.63, 392.0]
                : [293.66];

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'dice' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + i * (kind === 'dice' ? 0.055 : 0.085));

      gain.gain.setValueAtTime(0.0001, now + i * 0.085);
      gain.gain.exponentialRampToValueAtTime(kind === 'calm' ? 0.032 : 0.045, now + i * 0.085 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.085 + (kind === 'dice' ? 0.18 : 0.6));

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.085);
      osc.stop(now + i * 0.085 + (kind === 'dice' ? 0.22 : 0.65));
    });
  } catch {
    // Audio feedback is strictly optional.
  }
}
