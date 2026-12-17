/**
 * Utilitaires pour le retour haptique (vibrations) sur mobile
 */

export const HAPTIC_PATTERNS = {
  /** Clic ou interaction légère (ex: bouton +30s, toggle) */
  light: 30,
  /** Validation ou succès (ex: série enregistrée) */
  success: [60, 50, 60],
  /** Fin du repos minimum (double impulsion nette) */
  restMin: [200, 100, 200],
  /** Fin du repos maximum / dépassement (triple vibration plus insistante) */
  restMax: [300, 120, 300, 120, 450],
  /** Célébration Level Up sur levier mécanique (progression majeure) */
  levelUp: [80, 50, 100, 60, 150, 80, 250],
} as const;

export function vibrate(pattern: number | readonly number[] | number[] = HAPTIC_PATTERNS.light): boolean {
  if (typeof window === 'undefined' || !('vibrate' in navigator)) {
    return false;
  }

  try {
    return navigator.vibrate(pattern as number | number[]);
  } catch (error) {
    console.warn('Vibration haptique non supportée ou bloquée :', error);
    return false;
  }
}
