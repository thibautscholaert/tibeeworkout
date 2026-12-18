import { EXERCISES, type Exercise } from './exercises';
import { isLeverageExercise } from './leverage';
import type { WorkoutSet } from './types';

export type TutZoneStatus = 'under' | 'optimal' | 'high' | 'excessive';
export type StaticPattern = 'push' | 'pull' | 'core' | 'hang' | 'other';

export interface OptimalTutTarget {
  minEffective: number; // Seuil minimum pour déclencher l'adaptation (ex: 10s en force max)
  optimalMin: number; // Début du sweet spot (ex: 15s = 2-3 séries de 6-8s)
  optimalMax: number; // Fin de la zone optimale avant fatigue de déchet (ex: 35s)
  highVolumeMax: number; // Limite de haut volume (ex: 45s)
  categoryLabel: string;
}

export interface TutStatusEvaluation {
  status: TutZoneStatus;
  label: string;
  shortLabel: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  color: string;
  progressPercent: number; // 0 à 100% par rapport à optimalMax
  recommendation: string;
}

export interface SessionTutSummary {
  exerciseName: string;
  totalTut: number; // Total des secondes de maintien
  setsCount: number;
  averageHold: number;
  maxHold: number;
  target: OptimalTutTarget;
  evaluation: TutStatusEvaluation;
  sets: WorkoutSet[];
  pattern: StaticPattern;
  patternTotalTut: number;
  patternLabel: string;
}

/**
 * Détermine si un exercice correspond à un maintien isométrique mesuré en secondes
 */
export function isIsometricExercise(exerciseName: string, exerciseData?: Exercise): boolean {
  if (!exerciseName) return false;

  const norm = exerciseName.trim().toLowerCase();
  const data = exerciseData || EXERCISES.find((ex) => ex.name.toLowerCase() === norm);

  // Les exercices avec unité explicite en minutes (ex: Handstand pratique globale, Bike) ne sont jamais du TUT en secondes
  if (data?.repTypeUnit === 'minute') return false;

  // L'exercice "Handstand" seul est un raccourci de session en minutes ; seul "Handstand hold" est un maintien isométrique en secondes
  if (norm === 'handstand') return false;

  if (data) {
    if (data.tags?.includes('Isometric')) return true;
    if (data.repTypeUnit === 'second') return true;
    if (data.repType === 'time' && norm.includes('hold')) return true;
  }

  // Détection complémentaire par figure statique de levier ou mot-clé
  if (isLeverageExercise(exerciseName)) return true;

  return /hold|lever|planche|l-sit|v-sit|hang|plank|flag|manna/i.test(norm);
}

/**
 * Associe un exercice à son pattern de force statique (Push, Pull, Core, Suspension)
 */
export function getExerciseStaticPattern(exerciseName: string): { pattern: StaticPattern; label: string } {
  const norm = (exerciseName || '').toLowerCase();
  if (/planche|lean hold|pseudo planche|handstand/i.test(norm)) {
    return { pattern: 'push', label: 'Push Statique' };
  }
  if (/front lever|back lever|victorian|flag/i.test(norm)) {
    return { pattern: 'pull', label: 'Pull Statique' };
  }
  if (/l-sit|v-sit|manna|dragon flag/i.test(norm)) {
    return { pattern: 'core', label: 'Core / Maintien' };
  }
  if (/hang|plank|support hold/i.test(norm)) {
    return { pattern: 'hang', label: 'Suspension & Gainage' };
  }
  return { pattern: 'other', label: 'Statique' };
}

/**
 * Cibles de volume optimal (Cumulative TUT) par séance selon la typologie de figure
 *
 * Calibré pour la force pure et la protection articulaire (coudes/épaules) :
 * - Leviers purs (Front lever, Planche, etc.) : 10s min efficace (2x5-7s), 15s-35s zone optimale
 * - Assistance & Lean holds (Planche lean hold) : 15s min efficace, 20s-40s zone optimale
 * - Maintiens posturaux & suspension (Dead hang, Plank, Support) : 30s min, 45s-90s zone optimale
 * - Équilibre & Maintien Vertical (Handstand hold) : 10s min efficace, 20s-45s zone optimale
 */
export function getOptimalTutTarget(exerciseName: string): OptimalTutTarget {
  const norm = (exerciseName || '').toLowerCase();

  // 1. Suspension et gainage passif (Dead hang, Plank, Support hold)
  if (/hang|plank|support hold/i.test(norm)) {
    return {
      minEffective: 30,
      optimalMin: 45,
      optimalMax: 90,
      highVolumeMax: 120,
      categoryLabel: 'Suspension & Gainage',
    };
  }

  // 2. Exercices d'assistance, lean holds et gainage actif (Planche lean hold, L-sit hold)
  if (/lean hold|l-sit/i.test(norm)) {
    return {
      minEffective: 15,
      optimalMin: 20,
      optimalMax: 40,
      highVolumeMax: 50,
      categoryLabel: 'Assistance & Lean Hold',
    };
  }

  // 3. Maintiens verticaux & équilibre (Handstand hold)
  if (/handstand/i.test(norm)) {
    return {
      minEffective: 10,
      optimalMin: 20,
      optimalMax: 45,
      highVolumeMax: 60,
      categoryLabel: 'Équilibre & Maintien Vertical',
    };
  }

  // 4. Leviers purs & skills de force maximale (Front lever, Planche, Flag, etc.)
  // Adapté aux programmations de force pure (2 à 3 séries intenses de 5-8s)
  return {
    minEffective: 10,
    optimalMin: 15,
    optimalMax: 35,
    highVolumeMax: 45,
    categoryLabel: 'Force & Levier Pur',
  };
}

/**
 * Évalue le statut du TUT cumulé par rapport à la zone optimale recommandée
 */
export function evaluateTutStatus(tutSeconds: number, target: OptimalTutTarget): TutStatusEvaluation {
  const safeTut = Math.max(0, tutSeconds);
  const progressPercent = Math.min(100, Math.round((safeTut / target.optimalMax) * 100));

  // Moins de 10s (ex: 1 seule série brève de 4-6s)
  if (safeTut < target.minEffective) {
    const remaining = target.minEffective - safeTut;
    return {
      status: 'under',
      label: `Amorce (<${target.minEffective}s)`,
      shortLabel: 'Amorce',
      badgeBg: 'bg-amber-500/10',
      badgeText: 'text-amber-600 dark:text-amber-400',
      badgeBorder: 'border-amber-500/25',
      color: 'amber',
      progressPercent,
      recommendation: `Volume d’amorce. Encore ${remaining}s pour valider le stimulus de rappel (${target.minEffective}s).`,
    };
  }

  // Entre minEffective et optimalMin (ex: 10-14s = 2 séries de 6-7s de levier lourd)
  if (safeTut < target.optimalMin) {
    return {
      status: 'optimal',
      label: `Stimulus Efficace (${target.minEffective}-${target.optimalMin}s)`,
      shortLabel: 'Efficace (Force)',
      badgeBg: 'bg-emerald-500/10',
      badgeText: 'text-emerald-600 dark:text-emerald-400',
      badgeBorder: 'border-emerald-500/20',
      color: 'emerald',
      progressPercent,
      recommendation: 'Stimulus nerveux et tendineux suffisant pour la force max en 2 séries de qualité.',
    };
  }

  // Zone optimale (15s à 35s)
  if (safeTut <= target.optimalMax) {
    return {
      status: 'optimal',
      label: `Zone Optimale (${target.optimalMin}-${target.optimalMax}s)`,
      shortLabel: 'Optimal',
      badgeBg: 'bg-emerald-500/15',
      badgeText: 'text-emerald-600 dark:text-emerald-400',
      badgeBorder: 'border-emerald-500/30',
      color: 'emerald',
      progressPercent,
      recommendation: 'Volume idéal en force et skills sans fatigue de déchet ni surmenage tendineux.',
    };
  }

  // Haut volume (35s à 45s)
  if (safeTut <= target.highVolumeMax) {
    return {
      status: 'high',
      label: `Haut Volume (${target.optimalMax}-${target.highVolumeMax}s)`,
      shortLabel: 'Haut Volume',
      badgeBg: 'bg-blue-500/15',
      badgeText: 'text-blue-600 dark:text-blue-400',
      badgeBorder: 'border-blue-500/30',
      color: 'blue',
      progressPercent,
      recommendation: 'Volume conséquent pour consolider le levier. Veillez à la fraîcheur des coudes/épaules.',
    };
  }

  // Volume élevé / Surcharge (> 45s)
  return {
    status: 'excessive',
    label: `Volume Élevé (>${target.highVolumeMax}s)`,
    shortLabel: 'Soutenu',
    badgeBg: 'bg-purple-500/15',
    badgeText: 'text-purple-600 dark:text-purple-400',
    badgeBorder: 'border-purple-500/30',
    color: 'purple',
    progressPercent: 100,
    recommendation: 'Volume élevé sur une seule séance de levier. Espacez la récupération nerveuse.',
  };
}

/**
 * Calcule le résumé du volume isométrique (TUT) pour une liste de séries d'un exercice,
 * en incluant le cumul du pattern global (Push vs Pull statique).
 */
export function calculateExerciseTut(exerciseName: string, allSessionSets: WorkoutSet[]): SessionTutSummary {
  const norm = exerciseName.toLowerCase();
  const relevantSets = allSessionSets.filter((s) => s.exerciseName.toLowerCase() === norm);
  const target = getOptimalTutTarget(exerciseName);

  const totalTut = relevantSets.reduce((sum, s) => sum + (s.reps || 0), 0);
  const setsCount = relevantSets.length;
  const maxHold = relevantSets.reduce((max, s) => Math.max(max, s.reps || 0), 0);
  const averageHold = setsCount > 0 ? Math.round((totalTut / setsCount) * 10) / 10 : 0;
  const evaluation = evaluateTutStatus(totalTut, target);

  // Calcul du pattern global sur la séance (ex: Push Statique = Planche + Planche lean hold)
  const { pattern, label: patternLabel } = getExerciseStaticPattern(exerciseName);
  const patternSets = allSessionSets.filter((s) => {
    if (!isIsometricExercise(s.exerciseName)) return false;
    const pat = getExerciseStaticPattern(s.exerciseName);
    return pat.pattern === pattern;
  });
  const patternTotalTut = patternSets.reduce((sum, s) => sum + (s.reps || 0), 0);

  return {
    exerciseName,
    totalTut,
    setsCount,
    averageHold,
    maxHold,
    target,
    evaluation,
    sets: relevantSets,
    pattern,
    patternTotalTut,
    patternLabel,
  };
}

/**
 * Calcule le TUT cumulé de la séance d'aujourd'hui pour un exercice donné
 */
export function getTodayExerciseTut(todaySets: WorkoutSet[], exerciseName: string): SessionTutSummary {
  return calculateExerciseTut(exerciseName, todaySets);
}
