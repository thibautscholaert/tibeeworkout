import type { WorkoutEquipment, WorkoutVariant } from './schemas';
import { WorkoutSet } from './types';

// Fonction pour obtenir les séries d'aujourd'hui
export function getTodaySession(history: WorkoutSet[]): WorkoutSet[] {
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const todayEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

  return history
    .filter((set) => {
      const setDate = new Date(set.timestamp);
      return setDate >= todayStart && setDate < todayEnd;
    })
    .sort((a, b) => {
      const timeDiff = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
      if (timeDiff !== 0) return timeDiff;
      return (a.comboOrder ?? 0) - (b.comboOrder ?? 0);
    });
}

export type ExerciseGroup = {
  type: 'exercise';
  exerciseName: string;
  variants: WorkoutVariant[];
  exoVariant?: string;
  equipment: WorkoutEquipment;
  sets: WorkoutSet[];
  totalSets: number;
};

export type ComboGroup = {
  type: 'combo';
  comboId: string;
  comboName?: string;
  timestamp: Date;
  sets: WorkoutSet[];
};

export type TodaySessionGroup = ExerciseGroup | ComboGroup;

export function groupTodaySession(todaySession: WorkoutSet[]): TodaySessionGroup[] {
  const list: TodaySessionGroup[] = [];

  todaySession.forEach((set) => {
    if (set.comboId) {
      const last = list[list.length - 1];
      if (last && last.type === 'combo' && last.comboId === set.comboId) {
        last.sets.push(set);
        last.sets.sort((a, b) => (a.comboOrder ?? 0) - (b.comboOrder ?? 0));
      } else {
        list.push({
          type: 'combo',
          comboId: set.comboId,
          comboName: set.comboName,
          timestamp: new Date(set.timestamp),
          sets: [set],
        });
      }
      return;
    }

    const variants = set.variants || [];
    const exoVariant = set.exoVariant;
    const equipment = set.equipment || 'floor';
    const last = list[list.length - 1];

    if (
      last &&
      last.type === 'exercise' &&
      last.exerciseName === set.exerciseName &&
      (last.variants || []).join(',') === variants.join(',') &&
      (last.exoVariant || '') === (exoVariant || '') &&
      last.equipment === equipment
    ) {
      last.sets.push(set);
      last.totalSets++;
    } else {
      list.push({
        type: 'exercise',
        exerciseName: set.exerciseName,
        variants,
        exoVariant,
        equipment,
        sets: [set],
        totalSets: 1,
      });
    }
  });

  return list;
}

export function groupTodaySessionByExercise(todaySession: WorkoutSet[]): {
  exerciseName: string;
  variants: WorkoutVariant[];
  exoVariant?: string;
  equipment: WorkoutEquipment;
  sets: WorkoutSet[];
  totalSets: number;
}[] {
  return groupTodaySession(todaySession).map((group) => {
    if (group.type === 'exercise') {
      return group;
    }
    const firstSet = group.sets[0];
    return {
      exerciseName: group.comboName ? `Combo: ${group.comboName}` : `Combo (${group.sets.length} exos)`,
      variants: firstSet?.variants || [],
      exoVariant: firstSet?.exoVariant,
      equipment: firstSet?.equipment || 'floor',
      sets: group.sets,
      totalSets: group.sets.length,
    };
  });
}
