/**
 * Synthétiseur audio Web Audio API pour les bips du Hold Timer et du chronomètre
 */

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;

    if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
      sharedAudioContext = new AudioContextClass();
    }

    if (sharedAudioContext.state === 'suspended') {
      sharedAudioContext.resume().catch(() => {});
    }

    return sharedAudioContext;
  } catch (error) {
    console.warn('AudioContext indisponible :', error);
    return null;
  }
}

/**
 * Joue une tonalité simple avec attaque et extinction douces
 */
export function playTone(freq: number, duration = 0.2, volume = 0.25): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    // Enveloppe d'amplitude (fade in de 5ms pour éviter les clics, fade out exponentiel)
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration);
  } catch (error) {
    console.warn('Erreur playTone :', error);
  }
}

/**
 * Bip court pour chaque seconde du compte à rebours 3... 2... 1...
 */
export function playCountdownBeep(): void {
  playTone(650, 0.12, 0.25);
}

/**
 * Tonalité aiguë claire pour le départ (GO !)
 */
export function playGoBeep(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    // Bip ascendant rapide (800Hz ➔ 1200Hz)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(800, now);
    osc.frequency.exponentialRampToValueAtTime(1300, now + 0.25);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.35, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.3);
  } catch (error) {
    playTone(1200, 0.25, 0.3);
  }
}

/**
 * Bip de validation d'un palier clé de maintien (3s, 5s, 10s...)
 */
export function playMilestoneBeep(): void {
  playTone(950, 0.15, 0.28);
}

/**
 * Bip grave marquant l'arrêt / fin de posture
 */
export function playStopBeep(): void {
  playTone(480, 0.2, 0.22);
}
