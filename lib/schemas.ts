import { z } from 'zod';

export const WORKOUT_VARIANTS = [
  'slow',
  'explosive',
  'tempo',
  'negative',
  'tuck',
  'adv tuck',
  'one leg',
  'straddle',
  'half lay',
  'full',
  'supi',
  'prona',
  'l-sit',
  'band assisted',
  'elevated',
  'default',
] as const;
export type WorkoutVariant = (typeof WORKOUT_VARIANTS)[number];

export const WORKOUT_EQUIPMENT = ['floor', 'parallette', 'rings', 'bar', 'dumbbell', 'band', 'barbell', 'machine'] as const;
export type WorkoutEquipment = (typeof WORKOUT_EQUIPMENT)[number];

export const setFormSchema = z.object({
  exerciseName: z.string().min(1, 'Select an exercise'),
  variants: z.array(
    z.enum(WORKOUT_VARIANTS, {
      required_error: 'Select a variant',
      invalid_type_error: 'Select a variant',
    })
  ),
  exoVariant: z.string().trim().optional(),
  equipment: z.enum(WORKOUT_EQUIPMENT, {
    required_error: 'Select equipment',
    invalid_type_error: 'Select equipment',
  }),
  weight: z.number().min(0, 'Weight must be positive').max(2000, 'Weight too high'),
  reps: z.number().int().min(1, 'At least 1 rep').max(100, 'Reps too high'),
});

export const noteFormSchema = z.object({
  note: z.string().min(1, 'Note cannot be empty').max(1000, 'Note too long'),
});

export const comboExerciseItemSchema = z.object({
  exerciseName: z.string().min(1, 'Select an exercise'),
  variants: z.array(
    z.enum(WORKOUT_VARIANTS, {
      required_error: 'Select a variant',
      invalid_type_error: 'Select a variant',
    })
  ),
  exoVariant: z.string().trim().optional(),
  equipment: z.enum(WORKOUT_EQUIPMENT, {
    required_error: 'Select equipment',
    invalid_type_error: 'Select equipment',
  }),
  weight: z.number().min(0, 'Weight must be positive').max(2000, 'Weight too high'),
  reps: z.number().int().min(1, 'At least 1 rep').max(100, 'Reps too high'),
});

export const comboFormSchema = z.object({
  name: z.string().trim().optional(),
  exercises: z.array(comboExerciseItemSchema).min(2, 'Un combo doit contenir au moins 2 exercices'),
});

export type SetFormData = z.infer<typeof setFormSchema>;
export type NoteFormData = z.infer<typeof noteFormSchema>;
export type ComboExerciseItemData = z.infer<typeof comboExerciseItemSchema>;
export type ComboFormData = z.infer<typeof comboFormSchema>;
