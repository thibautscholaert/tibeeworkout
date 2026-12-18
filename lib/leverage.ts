import { EXERCISES } from './exercises';
import type { WorkoutVariant } from './schemas';
import type { WorkoutSet } from './types';

export type LeverageTierId = 'tuck' | 'adv tuck' | 'one leg' | 'straddle' | 'half lay' | 'full';

export interface LeverageLevel {
  level: number; // 1 to 6
  id: LeverageTierId;
  label: string; // 'Tuck', 'Adv. Tuck', etc.
  fullName: string;
  shortName: string;
  multiplier: number; // Biomechanical difficulty multiplier
  basePoints: number; // Baseline points for normalized effort score
  color: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  description: string;
  minMasterySeconds: number; // Hold seconds needed to consolidate tier
  aliases: string[];
}

/**
 * Hiérarchisation des 6 paliers de levier mécanique en callisthénie
 * Tuck (1) ➔ Adv. Tuck (2) ➔ One Leg (3) ➔ Straddle (4) ➔ Half Lay (5) ➔ Full (6)
 */
export const LEVERAGE_LEVELS: LeverageLevel[] = [
  {
    level: 1,
    id: 'tuck',
    label: 'Tuck',
    fullName: 'Tuck Hold (Groupé)',
    shortName: 'Tuck',
    multiplier: 1.0,
    basePoints: 10,
    color: 'emerald',
    badgeBg: 'bg-emerald-500/15',
    badgeText: 'text-emerald-600 dark:text-emerald-400',
    badgeBorder: 'border-emerald-500/30',
    description: 'Genoux ramenés contre la poitrine. Bras de levier minimal.',
    minMasterySeconds: 10,
    aliases: ['tuck', 'tucked', 'groupe', 'groupé'],
  },
  {
    level: 2,
    id: 'adv tuck',
    label: 'Adv. Tuck',
    fullName: 'Advanced Tuck',
    shortName: 'Adv Tuck',
    multiplier: 1.65,
    basePoints: 30,
    color: 'sky',
    badgeBg: 'bg-sky-500/15',
    badgeText: 'text-sky-600 dark:text-sky-400',
    badgeBorder: 'border-sky-500/30',
    description: 'Bassin ouvert à 90°, dos plat. Éloignement du centre de gravité.',
    minMasterySeconds: 8,
    aliases: ['adv tuck', 'adv. tuck', 'advanced tuck', 'adv_tuck', 'advtuck'],
  },
  {
    level: 3,
    id: 'one leg',
    label: 'One Leg',
    fullName: 'One Leg Hold',
    shortName: 'One Leg',
    multiplier: 2.35,
    basePoints: 55,
    color: 'blue',
    badgeBg: 'bg-blue-500/15',
    badgeText: 'text-blue-600 dark:text-blue-400',
    badgeBorder: 'border-blue-500/30',
    description: 'Une jambe tendue dans l’alignement, une jambe repliée.',
    minMasterySeconds: 6,
    aliases: ['one leg', 'one-leg', '1 leg', 'single leg', 'une jambe'],
  },
  {
    level: 4,
    id: 'straddle',
    label: 'Straddle',
    fullName: 'Straddle Hold (Écarté)',
    shortName: 'Straddle',
    multiplier: 3.1,
    basePoints: 85,
    color: 'purple',
    badgeBg: 'bg-purple-500/15',
    badgeText: 'text-purple-600 dark:text-purple-400',
    badgeBorder: 'border-purple-500/30',
    description: 'Jambes tendues et écartées. Réduction modérée du levier.',
    minMasterySeconds: 5,
    aliases: ['straddle', 'ecarte', 'écarté'],
  },
  {
    level: 5,
    id: 'half lay',
    label: 'Half Lay',
    fullName: 'Half Lay Hold',
    shortName: 'Half Lay',
    multiplier: 4.0,
    basePoints: 120,
    color: 'amber',
    badgeBg: 'bg-amber-500/15',
    badgeText: 'text-amber-600 dark:text-amber-400',
    badgeBorder: 'border-amber-500/30',
    description: 'Corps droit aligné avec les genoux fléchis à 90°.',
    minMasterySeconds: 5,
    aliases: ['half lay', 'half-lay', 'halflay', 'demi lay', 'demi-lay'],
  },
  {
    level: 6,
    id: 'full',
    label: 'Full',
    fullName: 'Full Hold (Strict / Complet)',
    shortName: 'Full',
    multiplier: 5.0,
    basePoints: 160,
    color: 'rose',
    badgeBg: 'bg-rose-500/15',
    badgeText: 'text-rose-600 dark:text-rose-400',
    badgeBorder: 'border-rose-500/30',
    description: 'Bras de levier maximal, corps rigide tendu de la tête aux pointes de pieds.',
    minMasterySeconds: 5,
    aliases: ['full', 'complet', 'strict'],
  },
];

/**
 * Figures statiques et mouvements de callisthénie régis par l'échelle de levier
 */
export const LEVERAGE_EXERCISE_KEYWORDS = [
  'front lever',
  'back lever',
  'planche',
  'dragon flag',
  'human flag',
  'victorian',
  'iron cross',
  'manna',
  'v-sit',
  'l-sit',
];

/**
 * Mouvements verticaux ou dynamiques strictement exclus de l'échelle statique standard (Tuck ➔ Full)
 */
export const EXCLUDED_FROM_STATIC_LADDER = ['handstand push up', 'pull up', 'chin up', 'dips', 'muscle up'];

/**
 * Détermine si un exercice correspond à la famille Handstand Push Up
 */
export function isHspuExercise(exerciseName: string): boolean {
  const norm = (exerciseName || '').toLowerCase();
  return norm.includes('handstand push up') || norm.includes('hspu');
}

/**
 * Normalise le nom d'exercice pour regrouper les variantes historiques
 * (Ex: "Tuck planche hold" ➔ "Planche", "Straddle front lever" ➔ "Front lever")
 */
export function getBaseSkillName(exerciseName: string): string {
  const norm = (exerciseName || '').trim().toLowerCase();
  if (norm.includes('front lever')) return 'Front lever';
  if (norm.includes('back lever')) return 'Back lever';
  if (norm.includes('planche') && !norm.includes('push up')) return 'Planche';
  if (norm.includes('dragon flag')) return 'Dragon flag';
  if (norm.includes('human flag')) return 'Human flag';
  if (norm.includes('l-sit')) return 'L-sit hold';
  if (norm.includes('v-sit')) return 'V-sit hold';
  if (norm.includes('manna')) return 'Manna';
  return exerciseName;
}

/**
 * Vérifie si un exercice relève de l'échelle des leviers de callisthénie
 */
export function isLeverageExercise(exerciseName: string, sets?: WorkoutSet[]): boolean {
  if (!exerciseName) return false;
  const norm = exerciseName.toLowerCase();

  // Exclusion formelle des exercices verticaux ou dynamiques (ex: HSPU, Tractions, Dips)
  if (EXCLUDED_FROM_STATIC_LADDER.some((kw) => norm.includes(kw))) {
    return false;
  }

  // Handstand et exercices en minutes ne relèvent pas de l'échelle des leviers biomécaniques
  const meta = EXERCISES.find((e) => e.name.toLowerCase() === norm);
  if (meta?.repTypeUnit === 'minute' || norm === 'handstand' || norm === 'handstand hold') {
    return false;
  }

  // 1. Détection par mot-clé de figure statique
  if (LEVERAGE_EXERCISE_KEYWORDS.some((kw) => norm.includes(kw))) {
    return true;
  }

  // 2. Détection par tag / catégorie dans les métadonnées de l'exercice
  if (meta?.category?.includes('skill') && meta.tags?.includes('Isometric') && LEVERAGE_EXERCISE_KEYWORDS.some((kw) => norm.includes(kw))) {
    return true;
  }

  // 3. Détection par la présence de variantes spécifiques à l'échelle statique (Tuck / Adv. Tuck)
  if (sets && sets.length > 0) {
    const hasLeverageSets = sets.some((s) => {
      if (s.exerciseName.toLowerCase() !== norm) return false;
      const lvl = getSetLeverageLevel(s);
      return lvl !== null && (lvl.id === 'tuck' || lvl.id === 'adv tuck');
    });
    if (hasLeverageSets) return true;
  }

  return false;
}

/**
 * Identifie le palier de levier (1 à 6) d'une série donnée
 */
export function getSetLeverageLevel(set: {
  exerciseName: string;
  variants?: (WorkoutVariant | string)[];
  exoVariant?: string;
  weight?: number;
}): LeverageLevel | null {
  const normExo = (set.exerciseName || '').trim().toLowerCase();
  const exoVar = (set.exoVariant || '').trim().toLowerCase();
  const variants = (set.variants || []).map((v) => v.trim().toLowerCase());

  // Exclusion si assistance élastique ou négative (ne correspond pas à un hold libre strict)
  if (variants.includes('band assisted') || variants.includes('negative')) {
    return null;
  }

  // Tester chaque niveau de levier (du plus spécifique/élevé au plus bas)
  // On teste d'abord les variantes explicites
  for (let i = LEVERAGE_LEVELS.length - 1; i >= 0; i--) {
    const lvl = LEVERAGE_LEVELS[i];

    // 1. Vérification dans les variants
    const matchVariant = variants.some((v) => lvl.aliases.some((alias) => v === alias || v.includes(alias)));
    if (matchVariant) return lvl;

    // 2. Vérification dans exoVariant
    if (exoVar && lvl.aliases.some((alias) => exoVar === alias)) {
      return lvl;
    }

    // 3. Vérification dans le nom de l'exercice lui-même (ex: "Tuck planche hold", "Adv tuck front lever")
    if (lvl.aliases.some((alias) => normExo.includes(alias))) {
      return lvl;
    }
  }

  // Si aucune variante explicite de levier n'est précisée :
  // Sur les figures statiques strictes (Front lever, Back lever, Planche, Human flag),
  // l'absence de mention de Tuck/Adv/Straddle au poids du corps correspond par convention au Full (Niveau 6).
  const isPureLeverFigure =
    normExo === 'front lever' || normExo === 'back lever' || normExo === 'planche' || normExo === 'human flag' || normExo === 'dragon flag';

  if (isPureLeverFigure) {
    return LEVERAGE_LEVELS[5]; // Full
  }

  return null;
}

/**
 * Normalisation de l'effort : Calcul de l'indice de difficulté pondéré (Score de Levier)
 *
 * Résout le paradoxe du graphe :
 * Passer de Tuck (10s) à Adv. Tuck (4s) :
 * - Score Tuck 10s = 10 + (10 * 1.0 * 2) = 30 pts
 * - Score Adv Tuck 4s = 30 + (4 * 1.65 * 2) = 43.2 pts (+44% de score !)
 * La courbe reflète ainsi fidèlement la véritable progression athlétique.
 */
export function calculateLeverageScore(level: number, holdSeconds: number, weight: number = 0): number {
  const lvlMeta = LEVERAGE_LEVELS.find((l) => l.level === level) || LEVERAGE_LEVELS[0];
  const safeSeconds = Math.max(0, holdSeconds);

  // Score de base du palier + points proportionnels au temps sous tension × coefficient biomécanique
  let score = lvlMeta.basePoints + safeSeconds * lvlMeta.multiplier * 2;

  // Bonus si la figure est lestée (ex: +5kg de lest sur un levier)
  if (weight > 0) {
    score *= 1 + weight / 50;
  }

  return Math.round(score * 10) / 10;
}

export interface LevelUpCheckResult {
  isLevelUp: boolean;
  previousLevel: LeverageLevel | null;
  newLevel: LeverageLevel;
  isFirstTimeUnlocked: boolean;
  previousBestHoldAtNewLevel?: number;
  newScore: number;
}

/**
 * Reconnaissance du changement de variante :
 * Détecte si la série enregistrée constitue un "Level Up" (nouveau palier supérieur)
 * par rapport à l'historique antérieur de l'exercice.
 */
export function checkIfSetIsLevelUp(
  newSet: {
    exerciseName: string;
    variants?: (WorkoutVariant | string)[];
    exoVariant?: string;
    reps: number;
    weight?: number;
    timestamp?: Date;
  },
  previousHistory: WorkoutSet[]
): LevelUpCheckResult | null {
  const newLevel = getSetLeverageLevel(newSet);
  if (!newLevel) return null;

  // Il faut un maintien d'au moins 1 seconde pour valider un palier
  if (newSet.reps < 1) return null;

  const baseSkill = getBaseSkillName(newSet.exerciseName).toLowerCase();
  const newSetTime = newSet.timestamp ? new Date(newSet.timestamp).getTime() : Date.now();

  // Filtrer l'historique antérieur pour ce skill de levier
  const pastSets = previousHistory.filter((s) => {
    const sTime = new Date(s.timestamp).getTime();
    if (sTime >= newSetTime) return false;
    const pastBase = getBaseSkillName(s.exerciseName).toLowerCase();
    return pastBase === baseSkill || s.exerciseName.toLowerCase() === newSet.exerciseName.toLowerCase();
  });

  // Trouver le plus haut niveau déjà validé dans le passé (avec au moins 1s de hold)
  let highestPastLevel: LeverageLevel | null = null;
  let bestHoldAtNewLevel = 0;

  for (const s of pastSets) {
    if (s.reps < 1) continue;
    const lvl = getSetLeverageLevel(s);
    if (!lvl) continue;

    if (!highestPastLevel || lvl.level > highestPastLevel.level) {
      highestPastLevel = lvl;
    }

    if (lvl.level === newLevel.level && s.reps > bestHoldAtNewLevel) {
      bestHoldAtNewLevel = s.reps;
    }
  }

  // Si on a déjà validé ce niveau ou un niveau supérieur dans le passé : PAS de Level Up
  // (Exemple : faire du adv tuck, puis du tuck en décharge, puis refaire du adv tuck n'est pas un Level Up)
  if (highestPastLevel && newLevel.level <= highestPastLevel.level) {
    return null;
  }

  // Détection de Level Up :
  // Uniquement si c'est un palier STRICTEMENT supérieur au record absolu de palier de l'athlète
  // ou si c'est la toute première série enregistrée et qu'elle atteint déjà un niveau >= 2
  const isHigherTier = highestPastLevel ? newLevel.level > highestPastLevel.level : newLevel.level >= 2;

  if (isHigherTier) {
    const newScore = calculateLeverageScore(newLevel.level, newSet.reps, newSet.weight || 0);
    return {
      isLevelUp: true,
      previousLevel: highestPastLevel,
      newLevel,
      isFirstTimeUnlocked: bestHoldAtNewLevel === 0,
      previousBestHoldAtNewLevel: bestHoldAtNewLevel,
      newScore,
    };
  }

  return null;
}

export interface LadderTierStatus {
  level: LeverageLevel;
  unlocked: boolean;
  bestHoldSeconds: number;
  bestScore: number;
  bestSetDate: Date | null;
  totalSets: number;
  isCurrentTier: boolean;
}

export interface ExerciseLeverageProgress {
  exerciseName: string;
  isLeverage: boolean;
  currentMaxLevel: LeverageLevel | null;
  unlockedCount: number;
  tiers: LadderTierStatus[];
  levelUpEvents: {
    level: LeverageLevel;
    date: Date;
    holdSeconds: number;
    score: number;
  }[];
}

/**
 * Calcule l'état complet de l'échelle de levier pour un exercice donné
 */
export function getExerciseLeverageProgress(exerciseName: string, history: WorkoutSet[]): ExerciseLeverageProgress {
  const baseSkill = getBaseSkillName(exerciseName).toLowerCase();
  const relevantSets = history.filter((s) => {
    const pastBase = getBaseSkillName(s.exerciseName).toLowerCase();
    return pastBase === baseSkill || s.exerciseName.toLowerCase() === exerciseName.toLowerCase();
  });

  const isLev = isLeverageExercise(exerciseName, relevantSets);

  // Trier chronologiquement
  const sortedSets = [...relevantSets].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  // Statistiques par palier (1 à 6)
  const tierStats = new Map<
    number,
    {
      bestHold: number;
      bestScore: number;
      bestDate: Date | null;
      count: number;
    }
  >();

  LEVERAGE_LEVELS.forEach((l) => {
    tierStats.set(l.level, { bestHold: 0, bestScore: 0, bestDate: null, count: 0 });
  });

  let currentMaxLevelNum = 0;
  const levelUpEvents: {
    level: LeverageLevel;
    date: Date;
    holdSeconds: number;
    score: number;
  }[] = [];

  for (const s of sortedSets) {
    if (s.reps < 1) continue;
    const lvl = getSetLeverageLevel(s);
    if (!lvl) continue;

    const stats = tierStats.get(lvl.level)!;
    stats.count += 1;

    const score = calculateLeverageScore(lvl.level, s.reps, s.weight);
    if (s.reps > stats.bestHold) {
      stats.bestHold = s.reps;
      stats.bestScore = score;
      stats.bestDate = new Date(s.timestamp);
    }

    if (lvl.level > currentMaxLevelNum) {
      currentMaxLevelNum = lvl.level;
      levelUpEvents.push({
        level: lvl,
        date: new Date(s.timestamp),
        holdSeconds: s.reps,
        score,
      });
    }
  }

  const currentMaxLevel = LEVERAGE_LEVELS.find((l) => l.level === currentMaxLevelNum) || null;

  const tiers: LadderTierStatus[] = LEVERAGE_LEVELS.map((lvl) => {
    const stats = tierStats.get(lvl.level)!;
    const unlocked = stats.bestHold > 0;
    return {
      level: lvl,
      unlocked,
      bestHoldSeconds: stats.bestHold,
      bestScore: stats.bestScore,
      bestSetDate: stats.bestDate,
      totalSets: stats.count,
      isCurrentTier: currentMaxLevel?.level === lvl.level,
    };
  });

  const unlockedCount = tiers.filter((t) => t.unlocked).length;

  return {
    exerciseName,
    isLeverage: isLev,
    currentMaxLevel,
    unlockedCount,
    tiers,
    levelUpEvents,
  };
}

export interface HspuTier {
  id: 'standard' | '90_straddle' | '90_full';
  label: string;
  shortName: string;
  description: string;
  bestReps: number;
  bestDate: Date | null;
  totalSets: number;
  unlocked: boolean;
  isCurrentTier: boolean;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
}

export interface HspuProgressionSummary {
  isHspu: boolean;
  has90DegreesSets: boolean;
  tiers: HspuTier[];
  currentMasteryTier: string;
}

/**
 * Progression spécifique à la filière HSPU & 90° Push Up
 * Distingue le HSPU Strict vertical du 90° HSPU (Bent Arm Planche) avec réduction de levier (Straddle vs Full).
 */
export function getHspuProgression(exerciseName: string, history: WorkoutSet[]): HspuProgressionSummary {
  const isHspu = isHspuExercise(exerciseName);
  if (!isHspu) {
    return {
      isHspu: false,
      has90DegreesSets: false,
      tiers: [],
      currentMasteryTier: '',
    };
  }

  const hspuSets = history.filter((s) => isHspuExercise(s.exerciseName));

  let standardBestReps = 0;
  let standardBestDate: Date | null = null;
  let standardSetsCount = 0;

  let straddle90BestReps = 0;
  let straddle90BestDate: Date | null = null;
  let straddle90SetsCount = 0;

  let full90BestReps = 0;
  let full90BestDate: Date | null = null;
  let full90SetsCount = 0;

  for (const s of hspuSets) {
    const is90 = (s.exoVariant || '').toLowerCase().includes('90') || (s.variants || []).some((v) => v.toLowerCase().includes('90'));

    const isStraddle =
      (s.variants || []).some((v) => v.toLowerCase().includes('straddle')) || (s.exoVariant || '').toLowerCase().includes('straddle');

    if (is90) {
      if (isStraddle) {
        straddle90SetsCount += 1;
        if (s.reps > straddle90BestReps) {
          straddle90BestReps = s.reps;
          straddle90BestDate = new Date(s.timestamp);
        }
      } else {
        full90SetsCount += 1;
        if (s.reps > full90BestReps) {
          full90BestReps = s.reps;
          full90BestDate = new Date(s.timestamp);
        }
      }
    } else {
      standardSetsCount += 1;
      if (s.reps > standardBestReps) {
        standardBestReps = s.reps;
        standardBestDate = new Date(s.timestamp);
      }
    }
  }

  const has90DegreesSets = straddle90SetsCount > 0 || full90SetsCount > 0;

  let currentMasteryTier = 'HSPU Strict';
  if (full90BestReps > 0) {
    currentMasteryTier = '90° HSPU (Full)';
  } else if (straddle90BestReps > 0) {
    currentMasteryTier = '90° HSPU (Straddle)';
  }

  const tiers: HspuTier[] = [
    {
      id: 'standard',
      label: 'HSPU Strict (Vertical)',
      shortName: 'Strict',
      description: 'Développé vertical en équilibre strict (parallettes ou sol).',
      bestReps: standardBestReps,
      bestDate: standardBestDate,
      totalSets: standardSetsCount,
      unlocked: standardBestReps > 0,
      isCurrentTier: currentMasteryTier === 'HSPU Strict' && standardBestReps > 0,
      badgeBg: 'bg-emerald-500/15',
      badgeText: 'text-emerald-600 dark:text-emerald-400',
      badgeBorder: 'border-emerald-500/30',
    },
    {
      id: '90_straddle',
      label: '90° HSPU (Straddle)',
      shortName: '90° Straddle',
      description: 'Descente en bent arm planche jambes écartées et remontée. Bras de levier réduit.',
      bestReps: straddle90BestReps,
      bestDate: straddle90BestDate,
      totalSets: straddle90SetsCount,
      unlocked: straddle90BestReps > 0,
      isCurrentTier: currentMasteryTier === '90° HSPU (Straddle)',
      badgeBg: 'bg-purple-500/15',
      badgeText: 'text-purple-600 dark:text-purple-400',
      badgeBorder: 'border-purple-500/30',
    },
    {
      id: '90_full',
      label: '90° HSPU (Full)',
      shortName: '90° Full',
      description: 'Descente en bent arm planche corps droit aligné et remontée stricte. Levier maximal !',
      bestReps: full90BestReps,
      bestDate: full90BestDate,
      totalSets: full90SetsCount,
      unlocked: full90BestReps > 0,
      isCurrentTier: currentMasteryTier === '90° HSPU (Full)',
      badgeBg: 'bg-rose-500/15',
      badgeText: 'text-rose-600 dark:text-rose-400',
      badgeBorder: 'border-rose-500/30',
    },
  ];

  return {
    isHspu,
    has90DegreesSets,
    tiers,
    currentMasteryTier,
  };
}
