import { EXERCISES, getDefaultEquipment } from '@/lib/exercises';
import { type WorkoutEquipment, type WorkoutVariant } from '@/lib/schemas';
import { groupSetsBySession } from '@/lib/stats-utils';
import type { WorkoutSet } from '@/lib/types';

export interface SmartExerciseDefaults {
  weight: number;
  reps: number;
  variants: WorkoutVariant[];
  exoVariant?: string;
  equipment: WorkoutEquipment;
  source: 'today' | 'last_session' | 'fallback';
}

/**
 * Détermine intelligemment la charge, les répétitions/secondes, les variantes et l'équipement
 * les plus logiques lors de la sélection d'un exercice, en fonction :
 * 1. De la séance en cours (si déjà pratiqué aujourd'hui -> répète ou poursuit la dernière série)
 * 2. De l'historique des séances passées (première série / point de départ de la dernière séance)
 * 3. Des caractéristiques intrinsèques de l'exercice (PDC, isométrique, barre olympique)
 */
export function getSmartExerciseDefaults(
  exerciseName: string,
  todaySession: WorkoutSet[],
  history: WorkoutSet[]
): SmartExerciseDefaults {
  const norm = exerciseName.trim().toLowerCase();
  const defaultEquipment = getDefaultEquipment(exerciseName);

  const exerciseData = EXERCISES.find((ex) => ex.name.toLowerCase() === norm);
  const isBW = Boolean(exerciseData?.bodyweight);
  const isTimeBased =
    exerciseData?.repType === 'time' ||
    exerciseData?.repTypeUnit === 'second' ||
    exerciseData?.repTypeUnit === 'minute' ||
    /hold|lever|planche|l-sit|v-sit|hang|plank|flag/i.test(exerciseName);

  // 1. SCÉNARIO 1 : L'exercice a déjà été réalisé dans la séance en cours (aujourd'hui)
  const todaySets = todaySession.filter((s) => s.exerciseName.trim().toLowerCase() === norm);
  if (todaySets.length > 0) {
    const lastSet = todaySets[todaySets.length - 1];
    const safeExoVariant =
      lastSet.exoVariant && exerciseData?.exoVariants?.includes(lastSet.exoVariant)
        ? lastSet.exoVariant
        : undefined;

    return {
      weight: lastSet.weight ?? 0,
      reps: lastSet.reps ?? (isTimeBased ? 10 : 8),
      variants: (lastSet.variants as WorkoutVariant[]) || [],
      exoVariant: safeExoVariant,
      equipment: (lastSet.equipment as WorkoutEquipment) || defaultEquipment,
      source: 'today',
    };
  }

  // 2. SCÉNARIO 2 : Regarder dans l'historique des séances passées (hors aujourd'hui)
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const pastExerciseSets = history.filter((s) => {
    if (s.exerciseName.trim().toLowerCase() !== norm) return false;
    const setDate = new Date(s.timestamp);
    return setDate < todayStart;
  });

  if (pastExerciseSets.length > 0) {
    const sessions = groupSetsBySession(pastExerciseSets);
    if (sessions.size > 0) {
      // Trier les séances passées de la plus récente à la plus ancienne
      const sortedSessions = Array.from(sessions.entries()).sort(
        ([keyA, setsA], [keyB, setsB]) => {
          const timeA = setsA[0] ? new Date(setsA[0].timestamp).getTime() : new Date(keyA).getTime();
          const timeB = setsB[0] ? new Date(setsB[0].timestamp).getTime() : new Date(keyB).getTime();
          return timeB - timeA;
        }
      );

      const [, lastSessionSets] = sortedSessions[0];

      if (lastSessionSets && lastSessionSets.length > 0) {
        // En début d'exercice, le point de départ habituel est la 1ère série de la séance précédente
        const startingSet = lastSessionSets[0];
        const safeExoVariant =
          startingSet.exoVariant && exerciseData?.exoVariants?.includes(startingSet.exoVariant)
            ? startingSet.exoVariant
            : undefined;

        return {
          weight: startingSet.weight ?? 0,
          reps: startingSet.reps ?? (isTimeBased ? 10 : 8),
          variants: (startingSet.variants as WorkoutVariant[]) || [],
          exoVariant: safeExoVariant,
          equipment: (startingSet.equipment as WorkoutEquipment) || defaultEquipment,
          source: 'last_session',
        };
      }
    }
  }

  // 3. SCÉNARIO 3 : Aucune séance passée (Tout premier essai pour cet exercice)
  let fallbackWeight = 0;
  let fallbackReps = exerciseData?.repTypeUnit === 'minute' ? 10 : isTimeBased ? 10 : 8;

  if (exerciseData?.warmupProtocol && exerciseData.warmupProtocol.length > 0) {
    const w = parseFloat(exerciseData.warmupProtocol[0].weight);
    if (!isNaN(w) && w > 0) {
      fallbackWeight = w;
    }
    if (exerciseData.warmupProtocol[0].reps > 0) {
      fallbackReps = exerciseData.warmupProtocol[0].reps;
    }
  } else if (!isBW) {
    // Si exercice barre olympique sans historique, poids barre vide (20kg)
    if (exerciseData?.equipment === 'barbell') {
      fallbackWeight = 20;
    }
  }

  return {
    weight: fallbackWeight,
    reps: fallbackReps,
    variants: [],
    exoVariant: undefined,
    equipment: defaultEquipment,
    source: 'fallback',
  };
}
