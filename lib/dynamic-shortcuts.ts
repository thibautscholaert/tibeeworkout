import { EXERCISES } from '@/lib/exercises';
import type { WorkoutSet } from '@/lib/types';

export interface WeightShortcut {
  label: string;
  value: number;
  isBW?: boolean;
}

export interface RepShortcut {
  label: string;
  value: number;
}

export interface DynamicShortcuts {
  weightShortcuts: WeightShortcut[];
  repShortcuts: RepShortcut[];
}

/**
 * Extrait les raccourcis dynamiques de charge et de répétitions
 * basés sur l'historique réel de l'utilisateur pour cet exercice.
 */
export function getDynamicShortcuts(
  exerciseName: string,
  history: WorkoutSet[],
  currentWeight: number = 0
): DynamicShortcuts {
  if (!exerciseName) {
    return {
      weightShortcuts: [{ label: 'BW', value: 0 }, { label: '+5', value: 5 }, { label: '+10', value: 10 }, { label: '+20', value: 20 }],
      repShortcuts: [{ label: '3', value: 3 }, { label: '5', value: 5 }, { label: '8', value: 8 }, { label: '10', value: 10 }],
    };
  }

  const exerciseData = EXERCISES.find((ex) => ex.name.toLowerCase() === exerciseName.toLowerCase());
  const isBW = Boolean(exerciseData?.bodyweight);
  const isMinutes = exerciseData?.repTypeUnit === 'minute';
  const isTimeBased =
    exerciseData?.repType === 'time' ||
    exerciseData?.repTypeUnit === 'second' ||
    /hold|lever|planche|l-sit|v-sit|hang|plank|flag/i.test(exerciseName);

  const norm = exerciseName.toLowerCase();
  const exerciseSets = history
    .filter((s) => s.exerciseName.toLowerCase() === norm)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  // ========== 1. EXTRACTION DES POIDS DYNAMIQUES ==========
  let weightShortcuts: WeightShortcut[] = [];

  if (exerciseSets.length > 0) {
    // Fréquence et récence des poids utilisés
    const weightCounts = new Map<number, number>();
    const recentWeights: number[] = [];

    // Limiter aux 50 dernières séries pour capturer la force actuelle
    const relevantSets = exerciseSets.slice(0, 50);

    relevantSets.forEach((s) => {
      const w = s.weight ?? 0;
      weightCounts.set(w, (weightCounts.get(w) || 0) + 1);
      if (!recentWeights.includes(w)) {
        recentWeights.push(w);
      }
    });

    // Sélectionner les poids les plus pertinents (récents + fréquents)
    const sortedUniqueWeights = Array.from(weightCounts.keys()).sort((a, b) => {
      // Priorité à la récence d'abord, puis à la fréquence
      const indexA = recentWeights.indexOf(a);
      const indexB = recentWeights.indexOf(b);
      return indexA - indexB;
    });

    // Garder jusqu'à 4 poids distincts
    let selectedWeights = sortedUniqueWeights.slice(0, 4);

    // Si exercice PDC, toujours s'assurer que 0 (BW) est présent
    if (isBW && !selectedWeights.includes(0)) {
      if (selectedWeights.length >= 4) {
        selectedWeights.pop();
      }
      selectedWeights.push(0);
    }

    // Trier les poids par ordre croissant pour l'ergonomie
    selectedWeights.sort((a, b) => a - b);

    weightShortcuts = selectedWeights.map((w) => ({
      label: w === 0 && isBW ? 'BW' : `${w}`,
      value: w,
      isBW: w === 0 && isBW,
    }));
  }

  // Fallbacks si aucun historique ou trop peu de poids
  if (weightShortcuts.length === 0) {
    if (isBW) {
      weightShortcuts = [
        { label: 'BW', value: 0, isBW: true },
        { label: '+5', value: 5 },
        { label: '+10', value: 10 },
        { label: '+20', value: 20 },
      ];
    } else {
      weightShortcuts = [
        { label: '20', value: 20 },
        { label: '40', value: 40 },
        { label: '60', value: 60 },
        { label: '80', value: 80 },
      ];
    }
  }

  // ========== 2. EXTRACTION DES REPS / TEMPS DYNAMIQUES ==========
  let repShortcuts: RepShortcut[] = [];

  if (exerciseSets.length > 0) {
    // Filtrer d'abord par les séries proches du poids actuel sélectionné
    const setsAtCurrentWeight = exerciseSets.filter(
      (s) => Math.abs((s.weight ?? 0) - currentWeight) <= 2.5
    );

    const targetSets = setsAtCurrentWeight.length >= 2 ? setsAtCurrentWeight : exerciseSets;

    const repCounts = new Map<number, number>();
    targetSets.slice(0, 30).forEach((s) => {
      const r = s.reps ?? 0;
      if (r > 0) {
        repCounts.set(r, (repCounts.get(r) || 0) + 1);
      }
    });

    const uniqueReps = Array.from(repCounts.entries())
      .sort((a, b) => b[1] - a[1]) // Du plus fréquent au moins fréquent
      .map(([r]) => r)
      .slice(0, 4)
      .sort((a, b) => a - b); // Tri croissant

    if (uniqueReps.length > 0) {
      repShortcuts = uniqueReps.map((r) => ({
        label: isMinutes ? `${r} min` : isTimeBased ? `${r}s` : `${r}`,
        value: r,
      }));
    }
  }

  // Fallbacks si aucun historique ou trop peu de répétitions
  if (repShortcuts.length === 0) {
    if (isMinutes) {
      repShortcuts = [
        { label: '3 min', value: 3 },
        { label: '5 min', value: 5 },
        { label: '10 min', value: 10 },
        { label: '15 min', value: 15 },
      ];
    } else if (isTimeBased) {
      repShortcuts = [
        { label: '5s', value: 5 },
        { label: '8s', value: 8 },
        { label: '10s', value: 10 },
        { label: '15s', value: 15 },
      ];
    } else {
      repShortcuts = [
        { label: '3', value: 3 },
        { label: '4', value: 4 },
        { label: '5', value: 5 },
        { label: '8', value: 8 },
      ];
    }
  }

  return { weightShortcuts, repShortcuts };
}
