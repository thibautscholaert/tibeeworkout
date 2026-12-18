import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { EXERCISES } from './exercises';
import type { WorkoutSet } from './types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function isBW(exerciseName: string) {
  const exercise = EXERCISES.find((ex) => ex.name === exerciseName);
  return exercise ? exercise.bodyweight : false;
}

export function calculateEstimated1RM(weight: number, reps: number, exerciseName?: string): number | undefined {
  let exercise = null;
  if (exerciseName) {
    exercise = EXERCISES.find((ex) => ex.name === exerciseName);
    if (!exercise) {
      return undefined;
    }
  }

  if (reps === 1) return weight;
  if (reps > 12) return Math.round(weight * (1 + reps / 30));
  // Brzycki formula: weight × (36 / (37 - reps))
  return Math.round(weight * (36 / (37 - reps)));
}

export function formatWeight(weight: number, exerciseName?: string): string {
  if (exerciseName) {
    const exercise = EXERCISES.find((ex) => ex.name.toLocaleLowerCase() === exerciseName.toLocaleLowerCase());
    if (exercise?.bodyweight) {
      if (weight === 0) {
        return 'BW';
      } else {
        return `+${weight}kg`;
      }
    }
  }
  return `${weight} kg`;
}

export function formatReps(reps: number, exerciseName?: string): string {
  if (exerciseName) {
    const exercise = EXERCISES.find((ex) => ex.name.toLocaleLowerCase() === exerciseName.toLocaleLowerCase());
    if (exercise?.repType === 'time') {
      if (exercise.repTypeUnit === 'minute') {
        return `${reps} min`;
      }
      return `${reps}''`;
    }
  }
  return `${reps} reps`;
}

export function formatDate(date: Date): string {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (date.toDateString() === today.toDateString()) {
    return 'Today';
  }
  if (date.toDateString() === yesterday.toDateString()) {
    return 'Yesterday';
  }

  return date.toLocaleDateString('fr-FR', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function groupSetsByDate(sets: WorkoutSet[]): Map<string, WorkoutSet[]> {
  const grouped = new Map<string, WorkoutSet[]>();
  sets.forEach((set) => {
    const dateKey = new Date(set.timestamp).toDateString();
    const existing = grouped.get(dateKey) || [];
    grouped.set(dateKey, [...existing, set]);
  });
  return grouped;
}

export function groupSetsByExercise(sets: WorkoutSet[]): Map<string, WorkoutSet[]> {
  const grouped = new Map<string, WorkoutSet[]>();
  sets.forEach((set) => {
    const existing = grouped.get(set.exerciseName) || [];
    grouped.set(set.exerciseName, [...existing, set]);
  });
  return grouped;
}

export function roundToNearest5(weight: number): number {
  return Math.round(weight / 5) * 5;
}

/** Returns the Monday of the week containing the given date (ISO week) */
export function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay(); // 0 = Sunday
  const diff = day === 0 ? -6 : 1 - day; // shift to Monday
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Groups sets by ISO week, returning a map of weekStart ISO string → sets */
export function groupSetsByWeek(sets: WorkoutSet[]): Map<string, WorkoutSet[]> {
  const grouped = new Map<string, WorkoutSet[]>();
  sets.forEach((set) => {
    const weekStart = getWeekStart(new Date(set.timestamp));
    const key = weekStart.toISOString().split('T')[0];
    const existing = grouped.get(key) || [];
    grouped.set(key, [...existing, set]);
  });
  return grouped;
}

const FR_DAYS = ['DIMANCHE', 'LUNDI', 'MARDI', 'MERCREDI', 'JEUDI', 'VENDREDI', 'SAMEDI'];

export function getDayLabel(date: Date): string {
  return FR_DAYS[date.getDay()];
}

export function areSameVariants(a: string[], b: string[]) {
  return a.length === b.length && [...a].sort().every((value, index) => value === [...b].sort()[index]);
}
