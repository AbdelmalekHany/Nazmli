import type { AlarmTone, PrayerSound, PreferencesState, VoiceCueKind } from '../types/nazmli';

export type SoundCueStyle = 'crystal-emerald' | 'soft-marimba' | 'glass-bell';

export const SOUND_STYLE_OPTIONS: Array<{
  id: SoundCueStyle;
  labelEn: string;
  labelAr: string;
}> = [
  { id: 'crystal-emerald', labelEn: 'Crystal Emerald', labelAr: 'زمرد بلوري' },
  { id: 'soft-marimba', labelEn: 'Soft Marimba', labelAr: 'ماريمبا دافئة' },
  { id: 'glass-bell', labelEn: 'Glass Bell', labelAr: 'جرس زجاجي' },
];

let sharedCtx: AudioContext | null = null;
let customAudioUrl: string | null = null;
let activeAudioEl: HTMLAudioElement | null = null;
let activePrayerToneSources: OscillatorNode[] = [];
let prayerPreviewOnEnd: (() => void) | null = null;

function getCtx(): AudioContext | null {
  try {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    if (!sharedCtx) sharedCtx = new AudioCtor();
    if (sharedCtx.state === 'suspended') {
      sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

export function normalizeSoundStyle(raw?: string): SoundCueStyle {
  if (raw === 'soft-marimba' || raw === 'glass-bell' || raw === 'crystal-emerald') {
    return raw;
  }
  return 'crystal-emerald';
}

export function setCustomPrayerAudioFile(file: File | null) {
  stopPrayerPreview();
  if (customAudioUrl) {
    URL.revokeObjectURL(customAudioUrl);
    customAudioUrl = null;
  }
  if (file) {
    customAudioUrl = URL.createObjectURL(file);
  }
}

export function stopPrayerPreview() {
  const onEnd = prayerPreviewOnEnd;
  prayerPreviewOnEnd = null;
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl.currentTime = 0;
    activeAudioEl = null;
  }
  activePrayerToneSources.forEach((source) => source.stop());
  activePrayerToneSources = [];
  onEnd?.();
}

export function playAlarmTone(tone: AlarmTone, durationSec = 4) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const maxDur = Math.min(durationSec, 5);

  const freqs: Record<AlarmTone, number[]> = {
    'soft-bell': [523.25, 659.25, 783.99],
    'warm-chime': [440, 554.37, 659.25, 880],
    'fajr-flute': [392.0, 440.0, 523.25, 440.0],
  };

  const notes = freqs[tone];
  const step = Math.max(0.35, maxDur / (notes.length + 1));

  notes.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = tone === 'fajr-flute' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(f, now + idx * step);

    gain.gain.setValueAtTime(0.0001, now + idx * step);
    gain.gain.exponentialRampToValueAtTime(0.11, now + idx * step + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * step + step * 1.9);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * step);
    osc.stop(now + idx * step + step * 2.1);
  });
}

export function playPrayerPreview(sound: PrayerSound, onEnd?: () => void) {
  stopPrayerPreview();
  if (sound === 'silent') return;
  prayerPreviewOnEnd = onEnd ?? null;
  const finishPreview = () => {
    const callback = prayerPreviewOnEnd;
    prayerPreviewOnEnd = null;
    callback?.();
  };

  if (customAudioUrl) {
    try {
      activeAudioEl = new Audio(customAudioUrl);
      activeAudioEl.onended = finishPreview;
      activeAudioEl.onerror = finishPreview;
      activeAudioEl.play().catch(finishPreview);
      return;
    } catch {
      // fall through
    }
  }

  if (sound === 'makkah-adhan') {
    try {
      const adhanUrl = `${import.meta.env.BASE_URL}assets/default-adhan.mp3`;
      activeAudioEl = new Audio(adhanUrl);
      activeAudioEl.onended = finishPreview;
      activeAudioEl.onerror = finishPreview;
      activeAudioEl.play().catch(finishPreview);
      return;
    } catch {
      // fall through to the short synthesized preview
    }
  }

  const ctx = getCtx();
  if (!ctx) {
    finishPreview();
    return;
  }

  const now = ctx.currentTime;
  const sequence =
    sound === 'makkah-adhan'
      ? [293.66, 329.63, 392.0, 349.23, 329.63, 293.66]
      : sound === 'soft-chime'
        ? [523.25, 659.25, 783.99]
        : [261.63, 329.63, 392.0];

  sequence.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = sound === 'makkah-adhan' ? 'triangle' : 'sine';
    const start = now + i * 0.42;
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.1, start + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.72);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.75);
    activePrayerToneSources.push(osc);
    osc.onended = () => {
      activePrayerToneSources = activePrayerToneSources.filter((source) => source !== osc);
      if (i === sequence.length - 1) finishPreview();
    };
  });
}

export function playSubtleTick() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(640, now);
  gain.gain.setValueAtTime(0.03, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.05);
}

/**
 * Pure musical harmonic signature sound cue — NO spoken voice lines, NO ambient loops.
 * Plays crisp, memorable multi-partial tones only on specific toggles and milestones.
 */
export function playNazmliMotif(
  cue: VoiceCueKind,
  volume = 0.8,
  style: SoundCueStyle = 'crystal-emerald'
) {
  const ctx = getCtx();
  if (!ctx) return;
  const masterVol = Math.max(0.05, Math.min(1, volume)) * 0.12;
  const now = ctx.currentTime;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(
    style === 'soft-marimba' ? 1400 : style === 'glass-bell' ? 4200 : 2800,
    now
  );
  filter.Q.setValueAtTime(style === 'glass-bell' ? 1.8 : 0.7, now);
  filter.connect(ctx.destination);

  const motifs: Record<VoiceCueKind, { freqs: number[]; gap: number; decay: number }> = {
    'pomodoro-start': { freqs: [392.0, 587.33, 783.99, 1174.66], gap: 0.075, decay: 0.42 }, // uplifting G -> D -> G -> D sparkle
    'pomodoro-pause': { freqs: [587.33, 440.0], gap: 0.085, decay: 0.34 }, // gentle settling fifth
    'break-start': { freqs: [523.25, 659.25, 783.99], gap: 0.09, decay: 0.46 }, // warm open C major breath
    'focus-complete': { freqs: [523.25, 659.25, 783.99, 1046.5, 1318.5], gap: 0.08, decay: 0.68 }, // rewarding chord bloom
    'task-done': { freqs: [587.33, 880.0], gap: 0.06, decay: 0.28 }, // crisp tactile checkmark pluck
    'tasbih-complete': { freqs: [440.0, 554.37, 659.25, 880.0], gap: 0.11, decay: 0.64 }, // calm serene A major resonance
  };

  const { freqs, gap, decay } = motifs[cue];
  const baseType: OscillatorType =
    style === 'soft-marimba' ? 'triangle' : style === 'glass-bell' ? 'sine' : 'sine';
  const shimmerRatio = style === 'soft-marimba' ? 2.0 : style === 'glass-bell' ? 3.0 : 2.0;
  const shimmerGainFactor = style === 'soft-marimba' ? 0.22 : style === 'glass-bell' ? 0.3 : 0.18;

  freqs.forEach((freq, i) => {
    const start = now + i * gap;
    const isFinal = i === freqs.length - 1;
    const noteDecay = isFinal ? decay * 1.45 : decay;

    // Fundamental tone
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = baseType;
    osc.frequency.setValueAtTime(freq, start);
    if (style === 'soft-marimba') {
      osc.frequency.exponentialRampToValueAtTime(freq * 0.996, start + noteDecay);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(
      isFinal ? masterVol * 1.05 : masterVol * 0.85,
      start + (style === 'soft-marimba' ? 0.008 : 0.016)
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, start + noteDecay);

    osc.connect(gain);
    gain.connect(filter);
    osc.start(start);
    osc.stop(start + noteDecay + 0.06);

    // Harmonic shimmer partial for richness
    const over = ctx.createOscillator();
    const overGain = ctx.createGain();
    over.type = 'sine';
    over.frequency.setValueAtTime(freq * shimmerRatio, start);

    overGain.gain.setValueAtTime(0.0001, start);
    overGain.gain.exponentialRampToValueAtTime(
      masterVol * shimmerGainFactor,
      start + 0.012
    );
    overGain.gain.exponentialRampToValueAtTime(0.0001, start + noteDecay * 0.65);

    over.connect(overGain);
    overGain.connect(filter);
    over.start(start);
    over.stop(start + noteDecay * 0.72 + 0.04);
  });
}

export function playVoiceCue(
  cue: VoiceCueKind,
  prefs: Pick<
    PreferencesState,
    | 'voiceCuesEnabled'
    | 'voiceCuesVolume'
    | 'voiceCuesName'
    | 'voiceCueOnPomodoro'
    | 'voiceCueOnTaskDone'
    | 'voiceCueOnTasbihComplete'
  >,
  forcePreview = false
) {
  if (!forcePreview) {
    if (!prefs.voiceCuesEnabled) return;
    if (
      (cue === 'pomodoro-start' ||
        cue === 'pomodoro-pause' ||
        cue === 'break-start' ||
        cue === 'focus-complete') &&
      !prefs.voiceCueOnPomodoro
    ) {
      return;
    }
    if (cue === 'task-done' && !prefs.voiceCueOnTaskDone) return;
    if (cue === 'tasbih-complete' && !prefs.voiceCueOnTasbihComplete) return;
  }

  const vol = Math.max(0.05, Math.min(1, prefs.voiceCuesVolume ?? 0.8));
  const style = normalizeSoundStyle(prefs.voiceCuesName);
  playNazmliMotif(cue, vol, style);
}

export const playSoundCue = playVoiceCue;
