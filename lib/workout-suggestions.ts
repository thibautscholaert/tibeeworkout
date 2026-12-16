import { Exercise, EXERCISES, getDefaultEquipment } from './exercises';
import { WorkoutEquipment, WorkoutVariant } from './schemas';
import { Program, ProgramExercise, WorkoutSet } from './types';

// Fonction pour obtenir le jour de la semaine en français
function getCurrentDayInFrench(): string {
  const days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  const today = new Date();
  return days[today.getDay()];
}

// Fonction pour déterminer si une série est un échauffement
// Une série est considérée comme échauffement si sa charge est < 80% de la meilleure charge
export function isWarmupSet(set: WorkoutSet, bestPerformance: WorkoutSet | null, session: WorkoutSet[]): boolean {
  const exerciseData = EXERCISES.find((ex) => ex.name.toLowerCase() === set.exerciseName.toLowerCase());
  const isBodyweight = exerciseData?.bodyweight || false;

  // Si une session est fournie, calculer la meilleure performance de cette session
  let bestRef = bestPerformance;
  if (session && session.length > 0) {
    const exerciseData = EXERCISES.find((ex) => ex.name.toLowerCase() === set.exerciseName.toLowerCase());
    const isBodyweight = exerciseData?.bodyweight || false;

    bestRef = session.reduce<WorkoutSet | null>((best, s) => {
      if (!best) return s;

      // Pour les exercices au poids de corps sans lest (weight = 0), comparer par reps
      if (isBodyweight && s.weight === 0 && best.weight === 0) {
        return s.reps > best.reps ? s : best;
      }

      // Pour les exercices avec charge (ou poids de corps lesté)
      const bestScore = best.estimated1RM || best.weight * best.reps;
      const setScore = s.estimated1RM || s.weight * s.reps;
      return setScore > bestScore ? s : best;
    }, null);
  }

  if (!bestRef) {
    return false; // Pas de référence, on compte la série
  }

  if (session && session.length > 0) {
    const bestIndexById = bestRef.id ? session.findIndex((s) => s.id === bestRef!.id) : -1;
    const setIndexById = set.id ? session.findIndex((s) => s.id === set.id) : -1;

    if (bestIndexById !== -1 && setIndexById !== -1 && setIndexById > bestIndexById) {
      return false;
    }

    if (bestIndexById === -1 || setIndexById === -1) {
      const bestTs = new Date(bestRef.timestamp).getTime();
      const setTs = new Date(set.timestamp).getTime();
      if (Number.isFinite(bestTs) && Number.isFinite(setTs) && setTs > bestTs) {
        return false;
      }
    }

    // Bodyweight-specific rule: if any set in session has weight > 0, then all 0kg sets are warmup
    if (isBodyweight && set.weight === 0) {
      const hasWeightedSet = session.some((s) => s.weight > 0);
      if (hasWeightedSet) {
        return true;
      }
    }
  }

  // Pour les exercices bodyweight sans session ou sans règle spécifique, on ne considère pas d'échauffement
  if (isBodyweight) {
    return false;
  }

  const warmupThreshold = 0.9;

  // Pour les exercices avec charge (ou poids de corps lesté)
  const bestPerf = bestRef.estimated1RM || bestRef.weight * bestRef.reps;
  const setPerf = set.estimated1RM || set.weight * set.reps;

  // Une série est un échauffement si sa charge est < 80% de la meilleure charge
  return setPerf < bestPerf * warmupThreshold;
}

// Fonction pour normaliser les noms de jours
function normalizeDayName(day: string): string {
  const dayMap: { [key: string]: string } = {
    // French variations
    lundi: 'Lundi',
    mardi: 'Mardi',
    mercredi: 'Mercredi',
    jeudi: 'Jeudi',
    vendredi: 'Vendredi',
    samedi: 'Samedi',
    dimanche: 'Dimanche',
    // English variations
    monday: 'Lundi',
    tuesday: 'Mardi',
    wednesday: 'Mercredi',
    thursday: 'Jeudi',
    friday: 'Vendredi',
    saturday: 'Samedi',
    sunday: 'Dimanche',
    // Short variations
    lun: 'Lundi',
    mar: 'Mardi',
    mer: 'Mercredi',
    jeu: 'Jeudi',
    ven: 'Vendredi',
    sam: 'Samedi',
    dim: 'Dimanche',
    mon: 'Lundi',
    tue: 'Mardi',
    wed: 'Mercredi',
    thu: 'Jeudi',
    fri: 'Vendredi',
    sat: 'Samedi',
    sun: 'Dimanche',
    // Numeric variations (1 = Monday, 7 = Sunday)
    '1': 'Lundi',
    '2': 'Mardi',
    '3': 'Mercredi',
    '4': 'Jeudi',
    '5': 'Vendredi',
    '6': 'Samedi',
    '7': 'Dimanche',
  };

  const normalized = dayMap[day.toLowerCase().trim()];
  return normalized || day;
}

// Fonction pour obtenir les séries réalisées aujourd'hui par exercice
function getExerciseVariantKey(
  exerciseName: string,
  variants: WorkoutVariant[] = [],
  equipment: WorkoutEquipment = getDefaultEquipment(exerciseName)
) {
  return `${exerciseName}\u0000${variants.join(',')}\u0000${equipment}`;
}

function getTodayExerciseStats(history: WorkoutSet[]): Map<string, WorkoutSet[]> {
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  const exerciseStats = new Map<string, WorkoutSet[]>();

  history
    .filter((set) => {
      const setDate = new Date(set.timestamp);
      return setDate >= todayStart;
    })
    .forEach((set) => {
      const key = getExerciseVariantKey(set.exerciseName, set.variants || [], set.equipment || getDefaultEquipment(set.exerciseName));
      if (!exerciseStats.has(key)) {
        exerciseStats.set(key, []);
      }
      exerciseStats.get(key)!.push(set);
    });
  return exerciseStats;
}

// Fonction pour vérifier si un exercice est complété
function isExerciseCompleted(exercise: ProgramExercise, completedSets: WorkoutSet[]): boolean {
  return completedSets.length >= exercise.sets;
}

// Type pour une suggestion d'exercice
export interface ExerciseSuggestion {
  nextExercise: string | null;
  programName: string | null;
  blocName: string | null;
  completedSeries: number;
  totalSeries: number;
  suggestedReps: number | null;
  suggestedCharge: number | null;
  suggestedVariants: WorkoutVariant[];
  suggestedExoVariant?: string;
  suggestedEquipment: WorkoutEquipment;
  exerciseDetails: ProgramExercise | null;
  completedExercises: string[];
  remainingExercises: string[];
  isCompletingCurrentExercise: boolean;
  exercise: Exercise | null;
}

// Fonction principale pour obtenir les suggestions (retourne maintenant un tableau)
export function getWorkoutSuggestions(
  programs: Program[],
  history: WorkoutSet[],
  selectedProgramId?: string,
  selectedDay?: string
): ExerciseSuggestion[] {
  const currentDay = selectedDay || getCurrentDayInFrench();
  const todayStats = getTodayExerciseStats(history);

  // Filtrer les programmes selon la sélection
  const programsToCheck = selectedProgramId ? programs.filter((program) => program.id === selectedProgramId) : programs;

  const suggestions: ExerciseSuggestion[] = [];

  // Trouver le programme du jour actuel ou du programme sélectionné
  for (const program of programsToCheck) {
    const todayProgram = program.sessions.find((session) => {
      const normalizedDay = normalizeDayName(session.day);
      const normalizedCurrentDay = normalizeDayName(currentDay);
      return normalizedDay === normalizedCurrentDay;
    });

    const selectedProgram = todayProgram ?? program.sessions[0];

    if (selectedProgram) {
      // Collecter tous les exercices incomplets dans l'ordre
      for (const bloc of selectedProgram.blocs) {
        for (const exercise of bloc.exercises) {
          const variants = exercise.variants || [];
          const exoVariants = exercise.exoVariant;
          const equipment = exercise.equipment || getDefaultEquipment(exercise.exerciseName);
          const exerciseKey = getExerciseVariantKey(exercise.exerciseName, variants, equipment);
          const allTimeSets = history.filter(
            (set) =>
              set.exerciseName === exercise.exerciseName &&
              (set.variants || []) === variants &&
              (set.equipment || getDefaultEquipment(set.exerciseName)) === equipment
          );
          const allTimeBest = allTimeSets.reduce<any>((best, set) => {
            if (!best) return set;
            const bestScore = best.estimated1RM || best.weight * best.reps;
            const setScore = set.estimated1RM || set.weight * set.reps;
            return setScore > bestScore ? set : best;
          }, null);

          const todaySets = todayStats.get(exerciseKey) || [];
          const completedSets = todaySets.filter((set) => !isWarmupSet(set, allTimeBest, todaySets));

          if (!isExerciseCompleted(exercise, completedSets)) {
            const completedExerciseNames = selectedProgram.blocs
              .flatMap((b) => b.exercises)
              .filter((programExercise) => {
                const key = getExerciseVariantKey(
                  programExercise.exerciseName,
                  programExercise.variants || [],
                  programExercise.equipment || getDefaultEquipment(programExercise.exerciseName)
                );
                return isExerciseCompleted(programExercise, todayStats.get(key) || []);
              })
              .map((programExercise) => programExercise.exerciseName);

            const remainingInBloc = bloc.exercises.filter((ex) => {
              const key = getExerciseVariantKey(ex.exerciseName, ex.variants || [], ex.equipment || getDefaultEquipment(ex.exerciseName));
              return !isExerciseCompleted(ex, todayStats.get(key) || []);
            });

            const suggestedCharge = allTimeBest ? allTimeBest.weight : 0;

            // Filtrer les séries d'échauffement pour le compteur

            suggestions.push({
              nextExercise: exercise.exerciseName,
              programName: program.title,
              blocName: bloc.name,
              completedSeries: completedSets.length, // Utilise workingSets au lieu de completedSets
              totalSeries: exercise.sets,
              suggestedReps: parseInt(exercise.reps),
              suggestedCharge,
              suggestedVariants: variants,
              suggestedExoVariant: exoVariants,
              suggestedEquipment: equipment,
              exerciseDetails: exercise,
              completedExercises: completedExerciseNames,
              remainingExercises: remainingInBloc.map((ex) => ex.exerciseName),
              isCompletingCurrentExercise: completedSets.length > 0,
              exercise: EXERCISES.find((ex) => ex.name === exercise.exerciseName) || null,
            });
          }
        }
      }

      // Si aucune suggestion n'a été trouvée, tous les exercices sont terminés
      if (suggestions.length === 0) {
        const allCompletedExercises = Array.from(todayStats.keys()).map((key) => key.split('\u0000')[0]);
        suggestions.push({
          nextExercise: null,
          programName: program.title,
          blocName: null,
          completedSeries: 0,
          totalSeries: 0,
          suggestedReps: null,
          suggestedCharge: null,
          suggestedVariants: [],
          suggestedEquipment: 'floor',
          exerciseDetails: null,
          completedExercises: allCompletedExercises,
          remainingExercises: [],
          isCompletingCurrentExercise: false,
          exercise: null,
        });
      }

      // Retourner les suggestions du premier programme trouvé
      return suggestions;
    }
  }

  // Aucun programme trouvé pour aujourd'hui
  return [
    {
      nextExercise: null,
      programName: null,
      blocName: null,
      completedSeries: 0,
      totalSeries: 0,
      suggestedReps: null,
      suggestedCharge: null,
      suggestedVariants: [],
      suggestedEquipment: 'floor',
      exerciseDetails: null,
      completedExercises: [],
      remainingExercises: [],
      isCompletingCurrentExercise: false,
      exercise: null,
    },
  ];
}
