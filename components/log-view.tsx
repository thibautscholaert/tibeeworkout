'use client';

import { deleteWorkoutCombo, deleteWorkoutSet, saveWorkoutSet } from '@/app/actions';
import { ChronoIndicator } from '@/components/chrono-indicator';
import { ComboForm } from '@/components/combo-form';
import { ExerciseSparkline } from '@/components/exercise-sparkline';
import { ExerciseTutorials } from '@/components/exercise-tutorials';
import { NotesForm } from '@/components/notes-form';
import { QuickAiPopin } from '@/components/quick-ai-popin';
import { StickyRestTime } from '@/components/sticky-rest-time';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import {
  clearRestAlert,
  createRestAlert,
  extendRestAlert,
  getChronoElapsed,
  markRestAlertNotified,
  readChronoState,
  readRestAlert,
  startChronoIfNeeded,
  type RestAlertState,
} from '@/lib/chrono';
import { copySessionToClipboard } from '@/lib/clipboard-utils';
import { getDynamicShortcuts } from '@/lib/dynamic-shortcuts';
import { EXERCISES, getDefaultEquipment } from '@/lib/exercises';
import { useReactFormPersistence } from '@/lib/form-persistence';
import { HAPTIC_PATTERNS, vibrate } from '@/lib/haptics';
import { checkIfSetIsLevelUp, LEVERAGE_LEVELS } from '@/lib/leverage';
import { setFormSchema, WORKOUT_EQUIPMENT, WORKOUT_VARIANTS, WorkoutEquipment, WorkoutVariant, type SetFormData } from '@/lib/schemas';
import { getSmartExerciseDefaults } from '@/lib/smart-defaults';
import { getWithTTL, setWithTTL } from '@/lib/storage';
import { getTodaySession, groupTodaySession } from '@/lib/today-session';
import { evaluateTutStatus, getOptimalTutTarget, getTodayExerciseTut, isIsometricExercise } from '@/lib/tut';
import type { WorkoutSet } from '@/lib/types';
import { useWakeLock } from '@/lib/use-wake-lock';
import { areSameVariants, cn, formatReps, formatWeight, roundToNearest5 } from '@/lib/utils';
import { useWorkout } from '@/lib/workout-context';
import { getWorkoutSuggestions, isWarmupSet } from '@/lib/workout-suggestions';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  BarChart3,
  Bed,
  BicepsFlexed,
  BicepsFlexedIcon,
  Check,
  ChevronDown,
  Copy,
  Dumbbell,
  DumbbellIcon,
  Flame,
  Lightbulb,
  LightbulbIcon,
  ListCheckIcon,
  Loader2,
  Minus,
  NotebookIcon,
  PersonStandingIcon,
  Play,
  Plus,
  Search,
  SkipForward,
  Star,
  Sun,
  Target,
  TargetIcon,
  Timer,
  Trash2,
  Trophy,
  Zap,
} from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

// Fonction pour obtenir le jour de la semaine en français
function getCurrentDayInFrench(): string {
  const days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  const today = new Date();
  // return 'Lundi' // for testing
  return days[today.getDay()];
}

// Fonction pour normaliser les noms de jours (gérer les variations)
function normalizeDayName(day: string): string {
  const dayMap: { [key: string]: string } = {
    lundi: 'Lundi',
    mardi: 'Mardi',
    mercredi: 'Mercredi',
    jeudi: 'Jeudi',
    vendredi: 'Vendredi',
    samedi: 'Samedi',
    dimanche: 'Dimanche',
    monday: 'Lundi',
    tuesday: 'Mardi',
    wednesday: 'Mercredi',
    thursday: 'Jeudi',
    friday: 'Vendredi',
    saturday: 'Samedi',
    sunday: 'Dimanche',
  };

  return dayMap[day.toLowerCase()] || day;
}

function formatRestSeconds(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  if (minutes > 0 && remainingSeconds > 0) {
    return `${minutes}' ${remainingSeconds}''`;
  }

  return minutes > 0 ? `${minutes}'` : `${remainingSeconds}''`;
}

function formatRestSecondsRange(range?: [number, number]): string {
  if (!range) return '';

  const [minSeconds, maxSeconds] = range;

  if (minSeconds === maxSeconds) {
    return formatRestSeconds(minSeconds);
  }

  return `${formatRestSeconds(minSeconds)} - ${formatRestSeconds(maxSeconds)}`;
}

function formatDuration(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes.toString().padStart(2, '0')}min`;
  }

  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

function getSetScore(set: WorkoutSet | null | undefined): number {
  if (!set) return 0;

  const weight = set.weight > 0 ? set.weight : 1;

  return set.estimated1RM || weight * set.reps;
}

type SetComparisonInput = {
  exerciseName: string;
  variants: WorkoutVariant[];
  equipment: WorkoutEquipment;
  exoVariant?: WorkoutSet['exoVariant'];
  todaySets: WorkoutSet[];
};

type SetComparisonResult = {
  todayBest: WorkoutSet | null;
  allTimeBest: WorkoutSet | null;
};

function InactiveRestBanner({ lastSet, onStartRest }: { lastSet: WorkoutSet | null; onStartRest: () => void }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const update = () => setNow(Date.now());
    const interval = setInterval(update, 5000);
    return () => clearInterval(interval);
  }, []);

  if (!lastSet) return null;

  const elapsedMs = Math.max(0, now - new Date(lastSet.timestamp).getTime());

  return (
    <div className="flex items-center justify-between rounded-lg border border-border/40 bg-muted/20 px-3 py-1.5 text-xs text-muted-foreground my-2">
      <span className="flex items-center gap-1.5 truncate">
        <Bed className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate">
          Dernier log : <strong className="font-medium text-foreground">{lastSet.exerciseName}</strong> ({formatDuration(elapsedMs)})
        </span>
      </span>
      <button
        type="button"
        onClick={onStartRest}
        className="inline-flex items-center gap-1 text-primary hover:text-primary/80 font-medium px-2 py-0.5 rounded-md hover:bg-primary/10 transition-colors shrink-0 cursor-pointer"
        title="Démarrer le repos"
      >
        <Play className="h-3 w-3 fill-current" />
        <span>Repos</span>
      </button>
    </div>
  );
}

// Memoized component for exercise set item to prevent unnecessary re-renders
const ExerciseSetItem = memo(
  ({
    set,
    sets,
    index,
    totalSets,
    exerciseName,
    getBestSetComparison,
    onRequestDelete,
    isDeleting,
  }: {
    set: WorkoutSet;
    sets: WorkoutSet[];
    index: number;
    totalSets: number;
    exerciseName: string;
    getBestSetComparison: (payload: SetComparisonInput) => SetComparisonResult;
    onRequestDelete: (set: WorkoutSet) => void;
    isDeleting: boolean;
  }) => {
    const { allTimeBest } = getBestSetComparison({ ...set, todaySets: [] });
    const isWarmup = isWarmupSet(set, allTimeBest, sets);
    const exo = EXERCISES.find((ex) => ex.name.toLocaleLowerCase() === set.exerciseName.toLocaleLowerCase());

    return (
      <div
        key={set.id}
        className={cn(
          'group relative overflow-hidden rounded-lg border py-1 px-2 transition-all hover:shadow-sm',
          isWarmup
            ? 'bg-gradient-to-r from-orange-50/10 to-card/80 hover:border-orange-300/50'
            : 'border-border/50 bg-gradient-to-r from-card to-card/50 hover:border-primary/30'
        )}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold',
                isWarmup ? 'bg-orange-100/20 text-orange-400' : 'bg-primary/10 text-primary'
              )}
            >
              {index + 1}
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1">
                {isWarmup ? <Flame className="h-4 w-4 text-orange-500 mr-1" /> : <BicepsFlexedIcon className="h-4 w-4 text-primary mr-1" />}
                <span className="text-sm font-medium">{formatWeight(set.weight, set.exerciseName)}</span>
                <span className="text-xs text-muted-foreground">×</span>
                <span className="text-sm font-medium">{set.reps}</span>
                {exo && (
                  <span className="text-sm text-muted-foreground">
                    {exo.repType === 'time' ? (exo.repTypeUnit === 'minute' ? 'min' : 'sec') : `rep${set.reps > 1 ? 's' : ''}`}
                  </span>
                )}
              </div>
              {set.estimated1RM && (
                <div className="flex items-center gap-1">
                  <span className="text-xs text-muted-foreground">1RM:</span>
                  <span className="text-xs font-medium text-primary">~{set.estimated1RM}kg</span>
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-xs text-muted-foreground">
              {new Date(set.timestamp).toLocaleTimeString('fr-FR', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => onRequestDelete(set)}
              disabled={isDeleting}
              aria-label="Supprimer cette série"
              className="h-7 w-7 text-muted-foreground opacity-70 hover:bg-destructive/10 hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100"
            >
              {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {/* Barre de progression visuelle */}
        <div
          className={cn(
            'absolute bottom-0 left-0 h-0.5 transition-all group-hover:h-1',
            isWarmup ? 'bg-gradient-to-r from-orange-300/30 to-orange-400/50' : 'bg-gradient-to-r from-primary/20 to-primary/40'
          )}
          style={{
            width: `${((index + 1) / totalSets) * 100}%`,
          }}
        />
      </div>
    );
  }
);

ExerciseSetItem.displayName = 'ExerciseSetItem';

export function LogView() {
  const { notes, history, fetchHistory, workoutPrograms } = useWorkout();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [exerciseOpen, setExerciseOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [targetWeight, setTargetWeight] = useState<number>(0);
  const [targetReps, setTargetReps] = useState<number>(0);
  const [selectedProgram, setSelectedProgram] = useState<string>('');
  const [selectedSession, setSelectedSession] = useState<string>('');
  const [programOpen, setProgramOpen] = useState(false);
  const [sessionOpen, setSessionOpen] = useState(false);
  const [suggestionIndex, setSuggestionIndex] = useState(0);
  const [restAlert, setRestAlert] = useState<RestAlertState | null>(null);
  const [setToDelete, setSetToDelete] = useState<WorkoutSet | null>(null);
  const [deletingSetKey, setDeletingSetKey] = useState<string | null>(null);
  const [logMode, setLogMode] = useState<'single' | 'combo'>('single');
  const [comboToDelete, setComboToDelete] = useState<{ comboId: string; name: string; count: number } | null>(null);
  const [isDeletingCombo, setIsDeletingCombo] = useState(false);

  // Maintien de l'écran allumé pendant la séance (Screen Wake Lock API)
  const { isSupported: isWakeLockSupported, isActive: isWakeLockActive, toggle: toggleWakeLock } = useWakeLock();

  // Load selected program/day from localStorage on mount
  useEffect(() => {
    const storedProgramTitle = getWithTTL<string>('selectedProgram');
    const storedDay = getWithTTL<string>('selectedSession');

    if (storedProgramTitle && workoutPrograms.length > 0) {
      // Find program by title instead of ID
      const program = workoutPrograms.find((p) => p.title === storedProgramTitle);
      if (program) {
        setSelectedProgram(program.id); // Store ID for internal use
        if (storedDay) {
          setSelectedSession(storedDay);
        }
      } else {
        // Clear invalid program from storage
        localStorage.removeItem('selectedProgram');
        localStorage.removeItem('selectedSession');
      }
    } else {
      // Auto-detect today's workout from history
      if (workoutPrograms.length > 0) {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);

        const todaySets = history.filter((set) => {
          const setDate = new Date(set.timestamp);
          return setDate >= todayStart;
        });

        if (todaySets.length > 0) {
          // Get unique exercises from today
          const todayExercises = Array.from(new Set(todaySets.map((set) => set.exerciseName.toLowerCase())));

          // Try to match with a program/session
          for (const program of workoutPrograms) {
            for (const session of program.sessions) {
              const sessionExercises = session.blocs.flatMap((bloc) => bloc.exercises.map((ex) => ex.exerciseName.toLowerCase()));

              // Check if today's exercises match this session (at least 50% overlap)
              const matchCount = todayExercises.filter((ex) => sessionExercises.includes(ex)).length;
              const matchPercentage = matchCount / todayExercises.length;

              if (matchPercentage >= 0.5) {
                // console.log('Match found:', program.title, session.session);
                setSelectedProgram(program.id);
                const isAnyDay = session.day.toLowerCase() === 'any';
                setSelectedSession(isAnyDay ? session.session : session.day);
                // Save to localStorage
                setWithTTL('selectedProgram', program.title, 2 * 60 * 60 * 1000);
                setWithTTL('selectedSession', isAnyDay ? session.session : session.day, 2 * 60 * 60 * 1000);
                return; // Exit early once match is found
              }
            }
          }
        } else {
          // No session recorded today - try to match by day of week
          const currentDay = getCurrentDayInFrench();

          for (const program of workoutPrograms) {
            for (const session of program.sessions) {
              const normalizedSessionDay = normalizeDayName(session.day);

              // Check if this session matches today's day
              if (normalizedSessionDay === currentDay) {
                // console.log('Day match found:', program.title, session.session);
                setSelectedProgram(program.id);
                const isAnyDay = session.day.toLowerCase() === 'any';
                setSelectedSession(isAnyDay ? session.session : session.day);
                // Save to localStorage
                setWithTTL('selectedProgram', program.title, 2 * 60 * 60 * 1000);
                setWithTTL('selectedSession', isAnyDay ? session.session : session.day, 2 * 60 * 60 * 1000);
                return; // Exit early once match is found
              }
            }
          }
        }
      }
    }
  }, [workoutPrograms, history]);

  useEffect(() => {
    setRestAlert(readRestAlert());
  }, []);

  function playTone(ctx: AudioContext, freq: number, startTime: number, duration = 0.25, volume = 0.2) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    // 'sine' pour la douceur, mais 'triangle' tranche un peu mieux si la musique est forte
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    // Enveloppe : Attaque ultra rapide (5ms) + Decay naturel
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  function ringAlert() {
    try {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;

      const ctx = new AudioContextClass();
      const now = ctx.currentTime;

      // Motif : Trio de double-bips (Ré5 -> La5) répété 3 fois
      // Total : ~3.2 secondes, idéal pour percer au-dessus d'un fond musical
      const repetitions = 3;
      const intervalBetweenReps = 0.9; // Pause de 900ms entre chaque salve

      for (let i = 0; i < repetitions; i++) {
        const repStart = now + i * intervalBetweenReps;

        // Note 1 (Ré5 - 587.33 Hz)
        playTone(ctx, 587.33, repStart, 0.2, 0.25);

        // Note 2 (La5 - 880.00 Hz) - Jouée 140ms plus tard, résonne légèrement plus long
        playTone(ctx, 880.0, repStart + 0.14, 0.35, 0.25);
      }
    } catch (error) {
      console.warn('Erreur AudioContext :', error);
    }
  }

  useEffect(() => {
    if (!restAlert || restAlert.notifiedAtRange.every(Boolean)) return;

    const interval = setInterval(() => {
      const chronoState = readChronoState();
      if (!chronoState) return;

      const elapsed = getChronoElapsed(chronoState);
      let updatedAlert = restAlert;

      restAlert.targetElapsedRange.forEach((targetElapsed, index) => {
        const alertIndex = index as 0 | 1;
        if (updatedAlert.notifiedAtRange[alertIndex] || elapsed < targetElapsed) return;

        updatedAlert = markRestAlertNotified(updatedAlert, alertIndex);
        setRestAlert(updatedAlert);
        ringAlert(); // Un bip aigu d'un quart de seconde
        vibrate(alertIndex === 0 ? HAPTIC_PATTERNS.restMin : HAPTIC_PATTERNS.restMax);
        toast.warning(alertIndex === 0 ? 'Temps de repos minimum atteint' : 'Temps de repos maximum atteint', {
          description: `${updatedAlert.exerciseName} • ${formatRestSeconds(updatedAlert.restSecondsRange[alertIndex])}`,
          duration: 10000,
        });
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [restAlert]);

  const todaySession = useMemo(() => {
    return getTodaySession(history);
  }, [history]);

  const lastLoggedSet = todaySession[todaySession.length - 1] ?? null;

  const todaySessionGrouped = useMemo(() => {
    return groupTodaySession(todaySession);
  }, [todaySession]);

  // Volume isométrique cumulé (TUT) total de la séance d'aujourd'hui
  const todayTotalIsometricTut = useMemo(() => {
    return todaySession.filter((s) => isIsometricExercise(s.exerciseName)).reduce((sum, s) => sum + (s.reps || 0), 0);
  }, [todaySession]);

  // Obtenir les suggestions intelligentes (array)
  const allSuggestions = useMemo(() => {
    return getWorkoutSuggestions(workoutPrograms, history, selectedProgram, selectedSession);
  }, [workoutPrograms, history, selectedProgram, selectedSession]);

  // Memoized event handlers to prevent unnecessary re-renders
  const handleProgramSelect = useCallback(
    (programId: string) => {
      const program = workoutPrograms.find((p) => p.id === programId);
      if (program) {
        setSelectedProgram(programId);
        const sessions = workoutPrograms.find((p) => p.id === programId)?.sessions;
        if (sessions && sessions.length > 0) {
          handleSessionSelect(sessions[0].day);
        } else {
          handleSessionSelect('');
        }
        setProgramOpen(false);
        setWithTTL('selectedProgram', program.title, 2 * 60 * 60 * 1000); // Store title, not ID
      }
    },
    [workoutPrograms]
  );

  const handleSessionSelect = useCallback((day: string) => {
    setSelectedSession(day);
    setSessionOpen(false);
    setWithTTL('selectedSession', day, 2 * 60 * 60 * 1000); // 2 hours in milliseconds
  }, []);

  const handleSkipSuggestion = useCallback(() => {
    if (suggestionIndex < allSuggestions.length - 1) {
      setSuggestionIndex((prev) => prev + 1);
    } else {
      // Loop back to the first suggestion
      setSuggestionIndex(0);
    }
  }, [suggestionIndex, allSuggestions.length]);

  const handleCopySession = useCallback(async () => {
    await copySessionToClipboard(todaySession);
  }, [todaySession]);

  const handleDeleteSet = useCallback(async () => {
    if (!setToDelete) return;

    setDeletingSetKey(setToDelete.id);
    try {
      const result = await deleteWorkoutSet({
        exerciseName: setToDelete.exerciseName,
        timestamp: setToDelete.sourceTimestamp ?? setToDelete.timestamp.toISOString(),
        comboId: setToDelete.comboId,
        comboOrder: setToDelete.comboOrder,
      });

      if (result.success) {
        toast.success('Série supprimée');
        setSetToDelete(null);
        fetchHistory(true);
      } else {
        toast.error(result.error || 'Impossible de supprimer la série');
      }
    } catch (error) {
      console.error('Failed to delete workout set:', error);
      toast.error('Impossible de supprimer la série');
    } finally {
      setDeletingSetKey(null);
    }
  }, [fetchHistory, setToDelete]);

  const handleDeleteCombo = useCallback(async () => {
    if (!comboToDelete) return;

    setIsDeletingCombo(true);
    try {
      const result = await deleteWorkoutCombo(comboToDelete.comboId);
      if (result.success) {
        toast.success('Combo supprimé');
        setComboToDelete(null);
        fetchHistory(true);
      } else {
        toast.error(result.error || 'Impossible de supprimer le combo');
      }
    } catch (error) {
      console.error('Failed to delete combo:', error);
      toast.error('Impossible de supprimer le combo');
    } finally {
      setIsDeletingCombo(false);
    }
  }, [comboToDelete, fetchHistory]);

  // Obtenir la suggestion actuelle en fonction de l'index
  const suggestions = useMemo(() => {
    if (allSuggestions.length === 0) {
      return {
        nextExercise: null,
        programName: null,
        blocName: null,
        completedSeries: 0,
        totalSeries: 0,
        suggestedReps: null,
        suggestedCharge: null,
        suggestedVariants: [],
        suggestedExoVariant: undefined,
        suggestedEquipment: 'floor',
        exerciseDetails: null,
        completedExercises: [],
        remainingExercises: [],
        isCompletingCurrentExercise: false,
      };
    }
    return allSuggestions[Math.min(suggestionIndex, allSuggestions.length - 1)];
  }, [allSuggestions, suggestionIndex]);

  // Reset suggestion index when suggestions change
  useEffect(() => {
    setSuggestionIndex(0);
  }, [allSuggestions.length, selectedProgram, selectedSession]);

  // Calculate most practiced exercises (last 6 months, favorite exercises)
  const mostPracticedExercises = useMemo(() => {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const recentHistory = history.filter((set) => new Date(set.timestamp) >= sixMonthsAgo);
    const sourceHistory = recentHistory.length > 0 ? recentHistory : history;

    const exerciseCounts = new Map<string, number>();
    sourceHistory
      .filter((set) => {
        const exercice = EXERCISES.find((e) => e.name === set.exerciseName);
        return exercice && exercice.favorite;
      })
      .forEach((set) => {
        const key = `${set.exerciseName}`;
        const count = exerciseCounts.get(key) || 0;
        exerciseCounts.set(key, count + 1);
      });

    return Array.from(exerciseCounts.entries())
      .sort((a, b) => b[1] - a[1]) // Sort by count descending
      .slice(0, 19) // Take top 19 to prevent excessive renders
      .sort(([a], [b]) => Number(b.toLowerCase().includes('handstand')) - Number(a.toLowerCase().includes('handstand')))
      .sort(([a], [b]) => Number(b.toLowerCase() === 'handstand') - Number(a.toLowerCase() === 'handstand'))
      .map(([name]) => name); // Extract just the names
  }, [history]);

  // Get the suggested exercise as default, fallback to most practiced
  const defaultExercise = suggestions.nextExercise || (mostPracticedExercises.length > 0 ? mostPracticedExercises[0] : 'Pull up');

  // Get selected program details
  const selectedProgramData = useMemo(() => {
    // console.log("selectedProgram", selectedProgram)
    return workoutPrograms.find((program) => program.id === selectedProgram);
  }, [workoutPrograms, selectedProgram]);

  // Get available sessions for selected program
  const availableDays = useMemo(() => {
    return selectedProgramData?.sessions || [];
  }, [selectedProgramData]);

  const hasOnlyAnyDay = useMemo(() => {
    return availableDays.every((session) => session.day.toLowerCase() === 'any');
  }, [availableDays]);

  // Initialize form persistence
  const { loadSavedValues, saveFormValues } = useReactFormPersistence('workout-log-form', {
    exerciseName: defaultExercise,
    variants: [],
    equipment: 'floor',
    weight: 0,
    reps: 0,
  });

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<SetFormData>({
    resolver: zodResolver(setFormSchema),
    defaultValues: {
      exerciseName: 'Pull up',
      variants: [],
      exoVariant: undefined,
      equipment: 'bar',
      weight: 0,
      reps: 0,
    },
  });

  const hasRestoredForm = useRef(false);
  const [isFormReady, setIsFormReady] = useState(false);

  useEffect(() => {
    if (hasRestoredForm.current) return;

    const savedValues = loadSavedValues();
    const savedExercise = getWithTTL<string>('selectedExercise');

    // Priorité :
    // formulaire sauvegardé > exercice sauvegardé > défaut
    const exerciseName = savedValues?.exerciseName || savedExercise || defaultExercise;

    const initialValues: SetFormData = {
      weight: 0,
      reps: 0,
      variants: [],
      exoVariant: undefined,
      equipment: getDefaultEquipment(exerciseName),
      ...savedValues,
      exerciseName,
    };

    reset(initialValues);

    hasRestoredForm.current = true;
    setIsFormReady(true);
  }, [loadSavedValues, defaultExercise, reset]);

  const selectedExercise = watch('exerciseName');
  const selectedVariants = watch('variants');
  const selectedExoVariant = watch('exoVariant');
  const selectedEquipment = watch('equipment');

  const handleExerciseSelect = (exerciseName: string) => {
    if (exerciseName === selectedExercise) return;

    // Détermination intelligente du poids, des répétitions, de l'équipement et des variantes
    // en fonction de la séance en cours ou de la dernière séance passée
    const defaults = getSmartExerciseDefaults(exerciseName, todaySession, history);

    const targetExerciseData = EXERCISES.find((ex) => ex.name.toLowerCase() === exerciseName.toLowerCase());

    // Valider que l'exoVariant suggéré appartient bien aux variantes autorisées de cet exercice
    const safeExoVariant = defaults.exoVariant && targetExerciseData?.exoVariants?.includes(defaults.exoVariant) ? defaults.exoVariant : undefined;

    setValue('exerciseName', exerciseName, { shouldDirty: true, shouldValidate: true });
    setValue('equipment', defaults.equipment, { shouldDirty: true, shouldValidate: true });
    setValue('variants', defaults.variants, { shouldDirty: true, shouldValidate: true });
    setValue('exoVariant', safeExoVariant, { shouldDirty: true, shouldValidate: true });
    setValue('weight', defaults.weight, { shouldDirty: true, shouldValidate: true });
    setValue('reps', defaults.reps, { shouldDirty: true, shouldValidate: true });

    vibrate(HAPTIC_PATTERNS.light);
  };

  const note = useMemo(() => {
    return notes.find((note) => note.exerciseName === selectedExercise);
  }, [notes, selectedExercise]);

  const watchedValues = watch();

  useEffect(() => {
    if (!isFormReady) return;

    const timeoutId = setTimeout(() => {
      saveFormValues(watchedValues);
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [isFormReady, watchedValues, saveFormValues]);

  useEffect(() => {
    if (!isFormReady || !selectedExercise) return;

    const timeoutId = setTimeout(() => {
      setWithTTL('selectedExercise', selectedExercise, 2 * 60 * 60 * 1000);
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [isFormReady, selectedExercise]);

  const selectedExerciseData = useMemo(() => {
    return EXERCISES.find((ex) => ex.name.toLowerCase() === selectedExercise.toLowerCase());
  }, [selectedExercise]);
  const setPreviewWeight = watchedValues.weight ?? 0;
  const setPreviewReps = watchedValues.reps ?? 0;
  const isSetPreviewBodyweight = Boolean(selectedExerciseData?.bodyweight && setPreviewWeight === 0);

  // Détection d'exercice isométrique / hold statique
  const isIsometric = useMemo(() => {
    return isIsometricExercise(selectedExercise, selectedExerciseData);
  }, [selectedExercise, selectedExerciseData]);

  // TUT cumulé de la séance d'aujourd'hui pour l'exercice sélectionné
  const todayExerciseTut = useMemo(() => {
    if (!isIsometric) return null;
    return getTodayExerciseTut(todaySession, selectedExercise);
  }, [isIsometric, todaySession, selectedExercise]);

  // Raccourcis dynamiques de poids et reps basés sur l'historique réel
  const dynamicShortcuts = useMemo(() => {
    return getDynamicShortcuts(selectedExercise, history, setPreviewWeight);
  }, [selectedExercise, history, setPreviewWeight]);
  const setPreviewRepsLabel = (reps: number) => {
    return selectedExerciseData?.repType === 'time'
      ? selectedExerciseData.repTypeUnit === 'minute'
        ? 'min'
        : "''"
      : `${'rep' + (reps > 1 ? 's' : '')}`;
  };

  // Calculate best 1RM for selected exercise (for target weight default / warmup)
  const best1RM = useMemo(() => {
    if (!selectedExerciseData || selectedExerciseData.bodyweight) return null;

    const exerciseSets = history.filter((set) => set.exerciseName === selectedExercise);
    if (exerciseSets.length === 0) return null;

    const oneRMs = exerciseSets.filter((set) => set.estimated1RM).map((set) => set.estimated1RM!);
    if (oneRMs.length === 0) return null;
    return Math.max(...oneRMs);
  }, [history, selectedExercise]);

  // Best perf (same as stats page): best set by weight then reps
  const bestPerfRepsWeight = useMemo(() => {
    const exerciseSets = history.filter((s) => s.exerciseName === selectedExercise);
    if (exerciseSets.length === 0) return null;

    const bestSet = [...exerciseSets].sort((a, b) => {
      if (b.weight !== a.weight) return b.weight - a.weight;
      return b.reps - a.reps;
    })[0];

    return bestSet ? { reps: bestSet.reps, weight: bestSet.weight } : null;
  }, [history, selectedExercise]);

  // Dans LogView
  const getBestSetComparison = useCallback(
    ({ exerciseName, variants, equipment, exoVariant, todaySets }: SetComparisonInput): SetComparisonResult => {
      const normalizeName = (name: string) => name.trim().toLowerCase();

      const normalizedExerciseName = normalizeName(exerciseName);

      const exerciseData = EXERCISES.find((exercise) => normalizeName(exercise.name) === normalizedExerciseName);

      const isBodyweight = exerciseData?.bodyweight ?? false;

      // Une série est comparable uniquement si toute sa configuration
      // correspond à celle demandée.
      const isMatchingSet = (set: WorkoutSet): boolean =>
        normalizeName(set.exerciseName) === normalizedExerciseName &&
        set.equipment === equipment &&
        areSameVariants(set.variants ?? [], variants ?? []) &&
        (set.exoVariant ?? undefined) === (exoVariant ?? undefined);

      // Calcul du score conservé par rapport à ta version.
      const getScore = (set: WorkoutSet): number => {
        if (isBodyweight && set.weight === 0) {
          return set.reps;
        }

        return set.estimated1RM || set.weight * set.reps;
      };

      const findBestSet = (sets: WorkoutSet[]): WorkoutSet | null =>
        sets.reduce<WorkoutSet | null>((best, current) => {
          if (!best) return current;

          return getScore(current) > getScore(best) ? current : best;
        }, null);

      return {
        todayBest: findBestSet(todaySets.filter(isMatchingSet)),
        allTimeBest: findBestSet(history.filter(isMatchingSet)),
      };
    },
    [history]
  );

  // Update target weight and target reps when exercise changes
  useEffect(() => {
    const defaultTargetWeight = bestPerfRepsWeight?.weight ?? 0;
    const defaultTargetReps = bestPerfRepsWeight?.reps ?? 0;
    setTargetWeight(defaultTargetWeight);
    setTargetReps(defaultTargetReps);
  }, [selectedExercise, best1RM, selectedExerciseData, bestPerfRepsWeight]);

  // Actions pour le composant Sticky Rest Time
  const handleDismissRest = useCallback(() => {
    clearRestAlert();
    setRestAlert(null);
    toast.info('Repos terminé');
  }, []);

  const handleAddRestSeconds = useCallback((extraSeconds = 30) => {
    setRestAlert((current) => {
      if (!current) return null;
      const updated = extendRestAlert(current, extraSeconds);
      toast.info(`Repos prolongé de +${extraSeconds}s`);
      return updated;
    });
  }, []);

  const handleStartManualRest = useCallback(
    (seconds?: number) => {
      const now = Date.now();
      startChronoIfNeeded(now);
      const startElapsed = getChronoElapsed(readChronoState(), now);
      const targetRange: [number, number] = seconds ? [seconds, seconds] : selectedExerciseData?.restSecondsRange || [90, 120];
      const name = selectedExerciseData?.name || lastLoggedSet?.exerciseName || 'Repos';
      const alert = createRestAlert(name, targetRange, startElapsed, now);
      setRestAlert(alert);
      toast.info(`Repos démarré : ${name}`);
    },
    [selectedExerciseData, lastLoggedSet]
  );

  const filteredExercises = useMemo(() => {
    let exercises = EXERCISES;
    if (searchQuery) {
      exercises = EXERCISES.filter((ex) => ex.name.toLowerCase().includes(searchQuery.toLowerCase()));
    }
    // Sort favorites first
    return [...exercises].sort((a, b) => {
      if (a.favorite && !b.favorite) return -1;
      if (!a.favorite && b.favorite) return 1;
      return 0;
    });
  }, [searchQuery]);

  const onSubmit = async (data: SetFormData) => {
    setIsSubmitting(true);
    try {
      const timestamp = new Date();
      const levelUpResult = checkIfSetIsLevelUp(
        {
          exerciseName: data.exerciseName,
          variants: data.variants,
          exoVariant: data.exoVariant,
          reps: data.reps,
          weight: data.weight,
          timestamp,
        },
        history
      );

      await saveWorkoutSet({ ...data, timestamp });

      if (levelUpResult?.isLevelUp) {
        vibrate(HAPTIC_PATTERNS.levelUp);
        fetchHistory(true);
        toast.success(
          `🚀 LEVEL UP ! Palier ${levelUpResult.newLevel.fullName} débloqué (${data.reps}s • ${levelUpResult.newScore} pts) sur ${data.exerciseName} !`,
          { duration: 5500 }
        );
      } else {
        vibrate(HAPTIC_PATTERNS.success);
        fetchHistory(true);
        toast.success(`${data.exerciseName} set logged successfully!`);
      }

      const exerciseData = EXERCISES.find((exercise) => exercise.name.toLowerCase() === data.exerciseName.toLowerCase());
      if (exerciseData?.restSecondsRange) {
        const now = Date.now();
        const chronoState = startChronoIfNeeded(now);
        const startElapsed = getChronoElapsed(chronoState, now);
        const alert = createRestAlert(data.exerciseName, exerciseData.restSecondsRange, startElapsed, now);
        setRestAlert(alert);
      }
    } catch (error) {
      console.error('Failed to save set:', error);
      toast.error('Failed to save workout set');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-1 pb-24">
      <ConfirmationDialog
        open={Boolean(setToDelete)}
        onOpenChange={(open) => {
          if (!open && !deletingSetKey) {
            setSetToDelete(null);
          }
        }}
        title="Supprimer cette série ?"
        description={
          setToDelete
            ? `${setToDelete.exerciseName} - ${formatWeight(setToDelete.weight, setToDelete.exerciseName)} x ${formatReps(setToDelete.reps, setToDelete.exerciseName)}`
            : undefined
        }
        confirmLabel="Supprimer"
        destructive
        isConfirming={Boolean(deletingSetKey)}
        onConfirm={handleDeleteSet}
      />

      <ConfirmationDialog
        open={Boolean(comboToDelete)}
        onOpenChange={(open) => {
          if (!open && !isDeletingCombo) {
            setComboToDelete(null);
          }
        }}
        title="Supprimer tout le combo ?"
        description={
          comboToDelete ? `Êtes-vous sûr de vouloir supprimer le combo "${comboToDelete.name}" (${comboToDelete.count} exercices) ?` : undefined
        }
        confirmLabel="Supprimer le combo"
        destructive
        isConfirming={isDeletingCombo}
        onConfirm={handleDeleteCombo}
      />

      {/* Header */}
      <div className="sticky top-0 z-20 bg-background/95 backdrop-blur-md pb-2 pt-1 border-b border-border/40">
        <div className="flex items-center justify-between my-1">
          <div className="space-y-1">
            <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight">
              Log Workout
              {isWakeLockSupported && (
                <button
                  type="button"
                  onClick={() => {
                    vibrate(HAPTIC_PATTERNS.light);
                    toggleWakeLock();
                  }}
                  className={cn(
                    'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium transition-all cursor-pointer border',
                    isWakeLockActive
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 shadow-xs'
                      : 'text-muted-foreground/70 hover:text-foreground hover:bg-muted border-transparent'
                  )}
                  title={
                    isWakeLockActive ? 'Écran maintenu allumé (cliquer pour désactiver)' : "Maintien de l'écran désactivé (cliquer pour activer)"
                  }
                >
                  <Sun className={cn('h-3 w-3', isWakeLockActive ? 'text-amber-500 fill-amber-500 animate-pulse' : '')} />
                  {/* <span>{isWakeLockActive ? 'Écran actif' : 'Veille'}</span> */}
                </button>
              )}
            </h1>
            <div className="text-xs text-muted-foreground">
              <span>
                {new Date().toLocaleDateString('fr-FR', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <ChronoIndicator />
          </div>
        </div>
      </div>

      {/* Sticky Rest Time Indicator with colored Donut */}
      {restAlert && <StickyRestTime restAlert={restAlert} onDismiss={handleDismissRest} onAddSeconds={handleAddRestSeconds} />}

      {/* Inactive Rest Banner (visible when no rest is active, but sets were logged) */}
      {!restAlert && lastLoggedSet && <InactiveRestBanner lastSet={lastLoggedSet} onStartRest={() => handleStartManualRest()} />}

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-2 my-2 p-1 bg-muted/60 rounded-xl border border-border/50">
        <button
          type="button"
          onClick={() => setLogMode('single')}
          className={cn(
            'flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer',
            logMode === 'single' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Dumbbell className="h-4 w-4 text-primary" />
          <span>Série simple</span>
        </button>
        <button
          type="button"
          onClick={() => setLogMode('combo')}
          className={cn(
            'flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer',
            logMode === 'combo' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Zap className="h-4 w-4 text-amber-500 fill-current" />
          <span>Combo / Enchaînement</span>
        </button>
      </div>

      {logMode === 'combo' ? (
        <ComboForm fetchHistory={fetchHistory} setRestAlert={setRestAlert} />
      ) : (
        <>
          {/* PROGRAM & SESSION SELECTOR (COMPACT V2) */}
          {workoutPrograms.length > 0 && (
            <div className="flex items-center gap-2">
              <Popover open={programOpen} onOpenChange={setProgramOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="flex-1 justify-between h-8 text-xs">
                    <span className="truncate">{selectedProgramData?.title || 'Programme...'}</span>
                    <ChevronDown className="h-3 w-3 opacity-50 ml-1 shrink-0" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[calc(100vw-2rem)] max-w-sm p-1" align="start">
                  <div className="max-h-[240px] overflow-y-auto space-y-0.5">
                    {workoutPrograms.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleProgramSelect(p.id)}
                        className={cn(
                          'w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left cursor-pointer hover:bg-accent',
                          selectedProgram === p.id && 'bg-accent/60 font-bold text-primary'
                        )}
                      >
                        <span>{p.title}</span>
                        {selectedProgram === p.id && <Check className="h-3 w-3 text-primary" />}
                      </button>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>

              {availableDays.length > 0 && (
                <Popover open={sessionOpen} onOpenChange={setSessionOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="flex-1 justify-between h-8 text-xs" disabled={!selectedProgram}>
                      <span className="truncate">{selectedSession || (hasOnlyAnyDay ? 'Séance...' : 'Jour...')}</span>
                      <ChevronDown className="h-3 w-3 opacity-50 ml-1 shrink-0" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[calc(100vw-2rem)] max-w-xs p-1" align="end">
                    <div className="max-h-[240px] overflow-y-auto space-y-0.5">
                      {availableDays.map((session) => {
                        const isAnyDay = session.day.toLowerCase() === 'any';
                        const label = isAnyDay ? session.session : `${session.day} - ${session.session}`;
                        const value = isAnyDay ? session.session : session.day;
                        const isSelected = selectedSession === value || selectedSession === session.session || selectedSession === session.day;
                        return (
                          <button
                            key={session.session + session.day}
                            type="button"
                            onClick={() => handleSessionSelect(value)}
                            className={cn(
                              'w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left cursor-pointer hover:bg-accent',
                              isSelected && 'bg-accent/60 font-bold text-primary'
                            )}
                          >
                            <span>{label}</span>
                            {isSelected && <Check className="h-3 w-3 text-primary" />}
                          </button>
                        );
                      })}
                    </div>
                  </PopoverContent>
                </Popover>
              )}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
            {/* Smart Suggestions */}
            {suggestions.nextExercise && (
              <Card className="bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
                <CardContent className="px-2">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-1">
                      <Flame className="h-4 w-4 text-orange-500" />
                      <span className="font-semibold text-sm">
                        Suggestion{' '}
                        <span className="font-normal text-xs">
                          ({suggestionIndex + 1}/{allSuggestions.length})
                        </span>
                      </span>
                    </div>
                    <Badge variant={suggestions.isCompletingCurrentExercise ? 'default' : 'outline'} className="shrink-0 text-xs">
                      {suggestions.completedSeries}/{suggestions.totalSeries} série{`${suggestions.totalSeries > 1 ? 's' : ''}`}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1 justify-between">
                        <p className="font-medium text-sm overflow-ellipsis line-clamp-1">{suggestions.nextExercise}</p>
                        <div className="flex gap-1">
                          {suggestions.suggestedVariants.map((suggestedVariant) => (
                            <Badge key={suggestedVariant} variant="secondary" className="shrink-0 text-xs">
                              {suggestedVariant}
                            </Badge>
                          ))}
                          {suggestions.suggestedExoVariant && (
                            <Badge variant="secondary" className="shrink-0 text-xs">
                              {suggestions.suggestedExoVariant}
                            </Badge>
                          )}

                          <Badge variant="outline" className="shrink-0 text-xs">
                            {suggestions.suggestedEquipment}
                          </Badge>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground mb-1">
                        <BicepsFlexedIcon className="inline h-4 w-4 mr-1" />
                        {suggestions.blocName && suggestions.blocName.length > 0 ? `Bloc: ${suggestions.blocName} - ` : ''}{' '}
                        {`${suggestions.totalSeries} séries • ${suggestions.suggestedReps} ${suggestions.exercise?.repType === 'time' ? (suggestions.exercise?.repTypeUnit === 'minute' ? "'" : "''") : 'reps'}`}
                      </p>

                      <p className="text-xs text-muted-foreground flex gap-1 items-center">
                        {(suggestions.suggestedCharge ?? 0) > 0 ? (
                          <>
                            <DumbbellIcon className="inline h-4 w-4 mr-1" /> {suggestions.suggestedCharge} kg
                          </>
                        ) : (
                          <>
                            <PersonStandingIcon className="inline h-4 w-4 mr-1" /> Poids du corps
                          </>
                        )}
                      </p>

                      {suggestions.exercise?.restSecondsRange && (
                        <p className="text-xs text-muted-foreground flex gap-1 items-center mt-1">
                          <Bed className="inline h-4 w-4 mr-1" />
                          {formatRestSecondsRange(suggestions.exercise.restSecondsRange)}
                        </p>
                      )}

                      <p className="text-xs text-primary/80 italic mt-1 flex gap-1 items-center min-h-4">
                        {suggestions.exerciseDetails?.notes && (
                          <>
                            <Lightbulb className="inline h-4 w-4 mr-1 shrink-0" />
                            {suggestions.exerciseDetails?.notes}
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex flex-col gap-2 ml-3">
                      <Button
                        type="button"
                        onClick={() => {
                          const exerciseName = suggestions.nextExercise;
                          if (!exerciseName) return;

                          reset((currentValues) => ({
                            ...currentValues,
                            exerciseName,
                            equipment: suggestions.suggestedEquipment,
                            variants: suggestions.suggestedVariants,
                            exoVariant: suggestions.suggestedExoVariant,
                            reps: suggestions.suggestedReps ?? currentValues.reps,
                            weight: suggestions.suggestedCharge ?? currentValues.weight,
                          }));
                        }}
                        className="text-sm"
                      >
                        <Zap className="mr-1 h-4 w-4" />
                        Utiliser
                      </Button>
                      <Button
                        type="button"
                        onClick={handleSkipSuggestion}
                        variant="secondary"
                        className="text-sm"
                        disabled={!allSuggestions || allSuggestions.length <= 1}
                      >
                        <SkipForward className="mr-1 h-4 w-4" />
                        Skip
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Exercise Select */}
            <div className="space-y-2">
              {/* Exercise Favorites - Subtle suggestions */}
              {mostPracticedExercises.length > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                    <Star className="h-3 w-3 text-amber-500 fill-current" />
                    <span>Favoris récents</span>
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-0.5 items-center">
                    {mostPracticedExercises.map((exerciseName) => (
                      <button
                        key={exerciseName}
                        type="button"
                        onClick={() => handleExerciseSelect(exerciseName)}
                        className={cn(
                          'px-2.5 py-1 rounded-full text-xs font-medium transition-all duration-200 shrink-0 cursor-pointer',
                          'border border-border/50 bg-card hover:bg-accent hover:border-border',
                          'text-muted-foreground hover:text-foreground',
                          selectedExercise === exerciseName && 'bg-primary text-primary-foreground font-semibold border-primary shadow-xs'
                        )}
                      >
                        {exerciseName}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* <Label htmlFor="exercise">Exercise</Label> */}
              <Popover open={exerciseOpen} onOpenChange={setExerciseOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={exerciseOpen}
                    className={cn('w-full justify-between ', !selectedExercise && 'text-muted-foreground')}
                  >
                    {selectedExercise || 'Select exercise...'}
                    <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[calc(100vw-3rem)] max-w-md p-0" align="start">
                  <div className="flex items-center border-b border-border px-3">
                    <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
                    <Input
                      placeholder="Search exercises..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="border-0 focus-visible:ring-0 h-11"
                    />
                  </div>
                  <div className="max-h-[300px] overflow-y-auto p-1">
                    {filteredExercises.length === 0 ? (
                      <p className="py-6 text-center text-sm text-muted-foreground">No exercise found.</p>
                    ) : (
                      filteredExercises.map((exercise) => (
                        <button
                          key={exercise.name}
                          type="button"
                          onClick={() => {
                            handleExerciseSelect(exercise.name);
                            setExerciseOpen(false);
                            setSearchQuery('');
                          }}
                          className={cn(
                            'relative flex w-full cursor-pointer items-center rounded-md px-3 py-2.5 text-sm outline-none transition-colors',
                            'hover:bg-accent hover:text-accent-foreground',
                            selectedExercise === exercise.name && 'bg-accent/50'
                          )}
                        >
                          <Check className={cn('mr-2 h-4 w-4', selectedExercise === exercise.name ? 'opacity-100' : 'opacity-0')} />
                          {exercise.favorite && <Star className="mr-2 h-4 w-4 fill-yellow-500 text-yellow-500" />}
                          {exercise.name}
                        </button>
                      ))
                    )}
                  </div>
                </PopoverContent>
              </Popover>

              {errors.exerciseName && <p className="text-sm text-destructive">{errors.exerciseName.message}</p>}
            </div>

            {note && (
              <>
                {/* <Separator className="" /> */}
                <div className="flex items-center gap-2 mb-2">
                  <NotebookIcon className="h-5 w-5 text-primary shrink-0" />
                  <span className="text-sm text-muted-foreground" dangerouslySetInnerHTML={{ __html: note.note.replace(/\n/g, '<br>') }} />
                </div>
              </>
            )}

            <Separator className="" />

            {/* Warmup Protocol + Target + Best perf */}
            <div className="bg-muted/30 rounded-lg p-2 border border-border/50 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-0.5 flex-wrap">
                <div className="flex items-center gap-0.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setValue('weight', roundToNearest5(targetWeight));
                      setValue('reps', targetReps);
                    }}
                  >
                    <TargetIcon className="h-5 w-5 text-green-600" />
                  </button>
                  <Input
                    type="number"
                    placeholder="target"
                    step={0.5}
                    value={targetWeight}
                    onChange={(e) => setTargetWeight(parseFloat(e.target.value) || 0)}
                    className="h-6 w-10 text-xs text-center border-border/50 cursor-pointer hover:bg-accent/50 transition-colors"
                  />
                  <span className="text-xs font-bold text-muted-foreground">kg</span>
                  <span className="text-xs text-muted-foreground">×</span>
                  <Input
                    type="number"
                    placeholder="reps"
                    min={1}
                    value={targetReps || ''}
                    onChange={(e) => setTargetReps(parseInt(e.target.value, 10) || 0)}
                    className="h-6 w-9 text-xs text-center border-border/50 cursor-pointer hover:bg-accent/50 transition-colors"
                  />
                  {/* <span className="text-xs text-muted-foreground">reps</span> */}
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  {bestPerfRepsWeight != null && (
                    <button
                      type="button"
                      onClick={() => {
                        setValue('weight', bestPerfRepsWeight.weight);
                        setTargetWeight(bestPerfRepsWeight.weight);
                        setValue('reps', bestPerfRepsWeight.reps);
                        setTargetReps(bestPerfRepsWeight.reps);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 hover:border-primary/40 transition-colors cursor-pointer"
                    >
                      <Trophy className="h-4 w-4" />
                      {formatReps(bestPerfRepsWeight.reps, selectedExercise)} × {formatWeight(bestPerfRepsWeight.weight, selectedExercise)}
                    </button>
                  )}
                  {/* {best1RM != null && (
                <button
                  type="button"
                  onClick={() => {
                    setValue('weight', roundToNearest5(best1RM));
                    setTargetWeight(roundToNearest5(best1RM));
                    setValue('reps', 1);
                    setTargetReps(1);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-amber-500/10 text-amber-600 border border-amber-500/20 hover:bg-amber-500/20 hover:border-amber-500/40 transition-colors cursor-pointer"
                >
                  <Star className="h-4 w-4" />
                  1RM: {best1RM}kg
                </button>
              )} */}
                  {selectedExerciseData?.restSecondsRange && (
                    <button
                      type="button"
                      onClick={() => handleStartManualRest()}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium bg-sky-500/10 text-sky-700 dark:text-sky-400 border border-sky-500/20 hover:bg-sky-500/20 transition-colors cursor-pointer"
                      title="Démarrer le repos pour cet exercice"
                    >
                      <Bed className="h-4 w-4" />
                      <span>{formatRestSecondsRange(selectedExerciseData.restSecondsRange)}</span>
                      <Play className="h-2.5 w-2.5 fill-current ml-0.5 opacity-70" />
                    </button>
                  )}
                </div>
              </div>

              {/* Jauge compacte de Volume Isométrique Cumulé (Cumulative TUT) */}
              {isIsometric && todayExerciseTut && (
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-background/80 border border-border/40 text-xs flex-wrap">
                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    <Timer className="h-3.5 w-3.5 text-primary" />
                    <span className="font-semibold text-foreground">
                      TUT : <strong className="font-mono">{todayExerciseTut.totalTut}s</strong>
                    </span>
                    {(watch('reps') ?? 0) > 0 && (
                      <span className="text-primary font-mono text-[11px] font-semibold">
                        (+{watch('reps')}s ➔ {todayExerciseTut.totalTut + (watch('reps') ?? 0)}s)
                      </span>
                    )}
                    {todayExerciseTut.patternTotalTut > todayExerciseTut.totalTut && (
                      <span className="text-[11px] text-muted-foreground font-mono">
                        • {todayExerciseTut.patternLabel} : <strong className="text-foreground">{todayExerciseTut.patternTotalTut}s</strong>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-1 min-w-[100px] max-w-[140px] sm:max-w-[180px]">
                    <div className="relative h-2 w-full bg-muted rounded-full overflow-hidden">
                      <div
                        className="absolute top-0 bottom-0 bg-emerald-500/25 border-x border-emerald-500/40"
                        style={{
                          left: `${(todayExerciseTut.target.optimalMin / todayExerciseTut.target.highVolumeMax) * 100}%`,
                          width: `${((todayExerciseTut.target.optimalMax - todayExerciseTut.target.optimalMin) / todayExerciseTut.target.highVolumeMax) * 100}%`,
                        }}
                      />
                      <div
                        className="h-full bg-primary rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, (todayExerciseTut.totalTut / todayExerciseTut.target.highVolumeMax) * 100)}%`,
                        }}
                      />
                    </div>
                    <span className="text-[9px] font-mono text-muted-foreground shrink-0 hidden sm:inline">
                      {todayExerciseTut.target.optimalMin}-{todayExerciseTut.target.optimalMax}s
                    </span>
                  </div>

                  <span
                    className={cn(
                      'text-[10px] px-1.5 py-0.2 rounded font-bold border shrink-0',
                      todayExerciseTut.evaluation.badgeBg,
                      todayExerciseTut.evaluation.badgeText,
                      todayExerciseTut.evaluation.badgeBorder
                    )}
                  >
                    {todayExerciseTut.evaluation.shortLabel}
                  </span>
                </div>
              )}

              {selectedExerciseData?.warmupProtocol && (
                <div className="flex gap-1 flex-wrap items-center justify-center">
                  <Flame className="h-3 w-3 text-orange-500" />
                  <span className="text-xs text-muted-foreground">Warmup</span>
                  {selectedExerciseData.warmupProtocol.map((warmupSet, index) => {
                    const calculatedWeight =
                      warmupSet.weightUnit === '%' && targetWeight
                        ? roundToNearest5(targetWeight * (parseFloat(warmupSet.weight) / 100))
                        : roundToNearest5(parseFloat(warmupSet.weight));

                    return (
                      <button
                        key={index}
                        type="button"
                        onClick={() => {
                          setValue('weight', calculatedWeight);
                          setValue('reps', warmupSet.reps);
                        }}
                        className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-background border border-border/50 hover:border-primary/50 hover:bg-primary/5 transition-colors"
                      >
                        <span className="font-medium">
                          {warmupSet.weightUnit === '%' && targetWeight
                            ? `${calculatedWeight}kg`
                            : warmupSet.weightUnit === '%'
                              ? `${warmupSet.weight}%`
                              : `${warmupSet.weight}kg`}
                        </span>
                        <span className="text-muted-foreground">×{warmupSet.reps}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* LE DECK DE SAISIE TACTILE (Charge & Reps/Temps) */}
            <div className="grid grid-cols-2 gap-2">
              {/* CARTE CHARGE / POIDS */}
              <div className="rounded-2xl border border-border/60 bg-card p-3 shadow-xs space-y-2">
                <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
                  <span className="flex items-center gap-1">
                    <Dumbbell className="h-3.5 w-3.5 text-primary" />
                    <span>Charge (kg)</span>
                  </span>
                  <span className="font-mono text-[10px]">{setPreviewWeight === 0 ? 'PDC / BW' : `+${setPreviewWeight} kg`}</span>
                </div>

                {/* Stepper Charge */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      vibrate(HAPTIC_PATTERNS.light);
                      const current = Number.isFinite(setPreviewWeight) ? Number(setPreviewWeight) : 0;
                      const nextWeight = Math.max(0, Math.round((current - 2.5) * 10) / 10);
                      setValue('weight', nextWeight, { shouldDirty: true, shouldValidate: true });
                      setTargetWeight(nextWeight);
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted/60 hover:bg-muted active:scale-95 transition-all text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <Input
                    id="weight"
                    type="number"
                    step={0.5}
                    inputMode="decimal"
                    placeholder="0"
                    className="h-10 text-center text-lg font-black font-mono border-border/50"
                    {...register('weight', { valueAsNumber: true })}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      vibrate(HAPTIC_PATTERNS.light);
                      const current = Number.isFinite(setPreviewWeight) ? Number(setPreviewWeight) : 0;
                      const nextWeight = Math.max(0, Math.round((current + 2.5) * 10) / 10);
                      setValue('weight', nextWeight, { shouldDirty: true, shouldValidate: true });
                      setTargetWeight(nextWeight);
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted/60 hover:bg-muted active:scale-95 transition-all text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {/* Raccourcis dynamiques de charge */}
                <div className="flex items-center gap-1 justify-center flex-wrap pt-0.5">
                  {dynamicShortcuts.weightShortcuts.slice(0, 4).map((sc) => {
                    const isSelected = setPreviewWeight === sc.value;
                    return (
                      <button
                        key={`${sc.label}-${sc.value}`}
                        type="button"
                        onClick={() => {
                          vibrate(HAPTIC_PATTERNS.light);
                          setValue('weight', sc.value, { shouldDirty: true, shouldValidate: true });
                          setTargetWeight(sc.value);
                        }}
                        className={cn(
                          'text-[10px] px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer border',
                          isSelected
                            ? 'bg-primary text-primary-foreground border-primary shadow-2xs font-bold'
                            : 'bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground border-border/40'
                        )}
                        title={sc.isBW ? 'Poids du corps (0 kg)' : `${sc.value} kg`}
                      >
                        {sc.label}
                      </button>
                    );
                  })}
                </div>
                {errors.weight && <p className="text-xs text-destructive">{errors.weight.message}</p>}
              </div>

              {/* CARTE TEMPS / RÉPÉTITIONS */}
              <div className="rounded-2xl border border-border/60 bg-card p-3 shadow-xs space-y-2">
                <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
                  <span className="flex items-center gap-1">
                    {isIsometric ? (
                      <Timer className="h-3.5 w-3.5 text-amber-500" />
                    ) : selectedExerciseData?.repType === 'time' ? (
                      <Timer className="h-3.5 w-3.5 text-primary" />
                    ) : (
                      <BicepsFlexed className="h-3.5 w-3.5 text-primary" />
                    )}
                    <span>
                      {selectedExerciseData?.repType === 'time'
                        ? selectedExerciseData?.repTypeUnit === 'minute'
                          ? 'Durée (min)'
                          : 'Maintien (sec)'
                        : 'Répétitions'}
                    </span>
                  </span>
                  <span className="font-mono text-[10px]">
                    {setPreviewReps}{' '}
                    {selectedExerciseData?.repType === 'time'
                      ? selectedExerciseData?.repTypeUnit === 'minute'
                        ? 'min'
                        : 'sec'
                      : 'reps'}
                  </span>
                </div>

                {/* Stepper Reps/Temps */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      vibrate(HAPTIC_PATTERNS.light);
                      const current = Number.isFinite(setPreviewReps) ? Number(setPreviewReps) : 0;
                      const nextReps = Math.max(1, current - 1);
                      setValue('reps', nextReps, { shouldDirty: true, shouldValidate: true });
                      setTargetReps(nextReps);
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted/60 hover:bg-muted active:scale-95 transition-all text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <Input
                    id="reps"
                    type="number"
                    inputMode="numeric"
                    placeholder="0"
                    className="h-10 text-center text-lg font-black font-mono border-border/50"
                    {...register('reps', { valueAsNumber: true })}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      vibrate(HAPTIC_PATTERNS.light);
                      const current = Number.isFinite(setPreviewReps) ? Number(setPreviewReps) : 0;
                      const nextReps = current + 1;
                      setValue('reps', nextReps, { shouldDirty: true, shouldValidate: true });
                      setTargetReps(nextReps);
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted/60 hover:bg-muted active:scale-95 transition-all text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {/* Raccourcis dynamiques de reps/temps */}
                <div className="flex items-center gap-1 justify-center flex-wrap pt-0.5">
                  {dynamicShortcuts.repShortcuts.slice(0, 4).map((sc) => {
                    const isSelected = setPreviewReps === sc.value;
                    return (
                      <button
                        key={`${sc.label}-${sc.value}`}
                        type="button"
                        onClick={() => {
                          vibrate(HAPTIC_PATTERNS.light);
                          setValue('reps', sc.value, { shouldDirty: true, shouldValidate: true });
                          setTargetReps(sc.value);
                        }}
                        className={cn(
                          'text-[10px] px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer border',
                          isSelected
                            ? 'bg-primary text-primary-foreground border-primary shadow-2xs font-bold'
                            : 'bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground border-border/40'
                        )}
                        title={`${sc.value} ${
                          selectedExerciseData?.repType === 'time'
                            ? selectedExerciseData?.repTypeUnit === 'minute'
                              ? 'minutes'
                              : 'secondes'
                            : 'reps'
                        }`}
                      >
                        {sc.label}
                      </button>
                    );
                  })}
                </div>
                {errors.reps && <p className="text-xs text-destructive">{errors.reps.message}</p>}
              </div>
            </div>

            {/* SÉLECTEUR ÉQUIPEMENT & VARIANTES & EXO-VARIANTS */}
            <div className="rounded-xl border border-border/50 bg-card/60 p-2 space-y-1.5">
              <input type="hidden" {...register('equipment')} />
              <input type="hidden" {...register('variants')} />
              {selectedExerciseData?.exoVariants?.length ? (
                <input type="hidden" {...register('exoVariant', { required: false })} />
              ) : null}

              <div className="flex items-center justify-between text-[11px] text-muted-foreground font-semibold px-0.5">
                <span>Équipement &amp; Variantes</span>
                <span className="text-[10px] text-foreground font-mono truncate max-w-[65%] text-right">
                  {selectedEquipment} {selectedVariants && selectedVariants.length > 0 ? `• ${selectedVariants.join(', ')}` : ''}{' '}
                  {selectedExoVariant ? `• ${selectedExoVariant}` : ''}
                </span>
              </div>

              {/* Équipement */}
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none">
                {WORKOUT_EQUIPMENT.map((eq) => {
                  const isSelected = selectedEquipment === eq;
                  return (
                    <button
                      key={eq}
                      type="button"
                      onClick={() => {
                        vibrate(HAPTIC_PATTERNS.light);
                        setValue('equipment', eq, { shouldDirty: true, shouldValidate: true });
                      }}
                      className={cn(
                        'text-[10px] px-2 py-1 rounded-md font-semibold capitalize whitespace-nowrap transition-all cursor-pointer border shrink-0',
                        isSelected
                          ? 'bg-primary/20 text-primary border-primary font-bold shadow-2xs'
                          : 'bg-muted/30 text-muted-foreground hover:text-foreground border-border/40'
                      )}
                    >
                      {eq}
                    </button>
                  );
                })}
              </div>

              {/* Variantes de levier / variantes d'exécution */}
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none">
                {WORKOUT_VARIANTS.map((v) => {
                  const isSelected = selectedVariants?.includes(v);
                  const leverageTier = LEVERAGE_LEVELS.find((lvl) =>
                    lvl.aliases.some((alias) => alias === v || alias.toLowerCase() === v.toLowerCase())
                  );

                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => {
                        vibrate(HAPTIC_PATTERNS.light);
                        const current = selectedVariants || [];
                        const next = isSelected ? current.filter((x) => x !== v) : [...current, v];
                        setValue('variants', next, { shouldDirty: true, shouldValidate: true });
                      }}
                      className={cn(
                        'text-[10px] px-2 py-0.5 rounded-md font-semibold capitalize whitespace-nowrap transition-all cursor-pointer border shrink-0 flex items-center gap-1',
                        isSelected
                          ? 'bg-primary text-primary-foreground border-primary shadow-2xs font-bold'
                          : 'bg-muted/20 text-muted-foreground hover:text-foreground border-border/30'
                      )}
                    >
                      <span>{v}</span>
                      {leverageTier && <span className="text-[9px] opacity-80 font-mono">L{leverageTier.level}</span>}
                    </button>
                  );
                })}
              </div>

              {/* ExoVariants (ex: 90°, archer, scapula, etc.) si configuré pour cet exercice */}
              {selectedExerciseData?.exoVariants && selectedExerciseData.exoVariants.length > 0 && (
                <div className="flex items-center gap-1 overflow-x-auto pt-1 border-t border-border/30 scrollbar-none">
                  <span className="text-[10px] font-bold text-muted-foreground shrink-0 mr-1">Spécifique :</span>
                  <button
                    type="button"
                    onClick={() => {
                      vibrate(HAPTIC_PATTERNS.light);
                      setValue('exoVariant', undefined, { shouldDirty: true, shouldValidate: true });
                    }}
                    className={cn(
                      'text-[10px] px-2 py-0.5 rounded-md font-semibold whitespace-nowrap transition-all cursor-pointer border shrink-0',
                      !selectedExoVariant
                        ? 'bg-primary/20 text-primary border-primary font-bold'
                        : 'bg-muted/20 text-muted-foreground border-border/30'
                    )}
                  >
                    Aucune
                  </button>
                  {selectedExerciseData.exoVariants.map((exoVar) => {
                    const isSelected = selectedExoVariant === exoVar;
                    return (
                      <button
                        key={exoVar}
                        type="button"
                        onClick={() => {
                          vibrate(HAPTIC_PATTERNS.light);
                          setValue('exoVariant', isSelected ? undefined : exoVar, { shouldDirty: true, shouldValidate: true });
                        }}
                        className={cn(
                          'text-[10px] px-2 py-0.5 rounded-md font-semibold whitespace-nowrap transition-all cursor-pointer border shrink-0',
                          isSelected
                            ? 'bg-sky-500/20 text-sky-600 dark:text-sky-400 border-sky-500/40 font-bold shadow-2xs'
                            : 'bg-muted/20 text-muted-foreground hover:text-foreground border-border/30'
                        )}
                      >
                        {exoVar}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            {errors.equipment && <p className="text-xs text-destructive">{errors.equipment.message}</p>}
            {errors.variants && <p className="text-xs text-destructive">{errors.variants.message}</p>}
            {errors.exoVariant && <p className="text-xs text-destructive">{errors.exoVariant.message}</p>}

            {/* Mini-Graphique Sparkline de progression adapté Callisthénie */}
            {selectedExercise && (
              <ExerciseSparkline
                exerciseName={selectedExercise}
                history={history}
                selectedVariants={selectedVariants}
                selectedExoVariant={selectedExoVariant}
                selectedEquipment={selectedEquipment}
                currentWeight={setPreviewWeight}
                onSelectPerf={(weight, reps, variants, exoVariant, equipment) => {
                  vibrate(HAPTIC_PATTERNS.light);
                  setValue('weight', roundToNearest5(weight));
                  setTargetWeight(roundToNearest5(weight));
                  setValue('reps', reps);
                  setTargetReps(reps);
                  if (variants && variants.length > 0) {
                    setValue('variants', variants, { shouldDirty: true, shouldValidate: true });
                  }
                  if (exoVariant !== undefined) {
                    setValue('exoVariant', exoVariant, { shouldDirty: true, shouldValidate: true });
                  }
                  if (equipment) {
                    setValue('equipment', equipment, { shouldDirty: true, shouldValidate: true });
                  }
                }}
              />
            )}

            {/* Quick Add Button - Fixed au bas de l'écran juste au-dessus de la BottomNav */}
            <div className="fixed bottom-16 left-0 right-0 z-40 pointer-events-none">
              <div className="mx-auto max-w-md px-3 py-2 pointer-events-auto bg-background/90 backdrop-blur-md border-t border-border/40 shadow-lg">
                <Button
                  type="submit"
                  size="lg"
                  className="group relative h-auto min-h-12 w-full overflow-hidden rounded-xl border border-primary/25 bg-primary px-3 py-2 text-left shadow-sm transition-all hover:bg-primary/95 active:scale-[0.99] cursor-pointer"
                  disabled={isSubmitting}
                >
                  <div className="relative flex w-full items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-foreground/15 text-primary-foreground">
                      <Plus className="h-5 w-5" />
                    </div>
                    <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold leading-tight text-primary-foreground">
                          {isSubmitting ? 'Ajout en cours...' : selectedExercise || 'Exercice'}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-primary-foreground/75 flex items-center gap-1">
                          <span>{selectedEquipment}</span>
                          {selectedVariants.length > 0 && <span>• {selectedVariants.join(', ')}</span>}
                          {selectedExoVariant && <span>• {selectedExoVariant}</span>}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-md bg-primary-foreground/15 px-2 py-1 text-xs font-semibold text-primary-foreground">
                          {isSetPreviewBodyweight ? (
                            <PersonStandingIcon className="h-3.5 w-3.5" />
                          ) : (
                            <>
                              <DumbbellIcon className="h-3.5 w-3.5" />
                              {formatWeight(setPreviewWeight, selectedExercise)}
                            </>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-primary-foreground/15 px-2 py-1 text-xs font-semibold text-primary-foreground">
                          {selectedExerciseData?.repType === 'time' ? (
                            <Timer className="h-3.5 w-3.5" />
                          ) : (
                            <BicepsFlexedIcon className="h-3.5 w-3.5" />
                          )}
                          {setPreviewReps || 0} {setPreviewRepsLabel(setPreviewReps || 0)}
                        </span>
                      </div>
                    </div>
                  </div>
                </Button>
              </div>
            </div>
          </form>

          {selectedExerciseData?.description && (
            <div className="relative mt-4 p-3 bg-muted rounded-lg border border-border space-y-2">
              <LightbulbIcon className="absolute top-2 right-2 h-6 w-6 text-primary animate-pulse" />
              <p className="font-medium text-primary text-base pr-8">{selectedExerciseData.description.title}</p>
              <div className="text-sm" dangerouslySetInnerHTML={{ __html: selectedExerciseData.description.content }} />
            </div>
          )}
        </>
      )}

      <Separator className="my-3" />

      {/* Today's Session */}
      {todaySession.length > 0 && (
        <>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ListCheckIcon className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-semibold">Résumé</h2>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={handleCopySession} className="h-8 px-3 text-xs">
                  <Copy className="mr-1 h-3 w-3" />
                  Copier
                </Button>
                {todayTotalIsometricTut > 0 && (
                  <div
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-mono font-semibold"
                    title="Volume isométrique cumulé (TUT) aujourd'hui"
                  >
                    <Timer className="h-3.5 w-3.5" />
                    <span>{todayTotalIsometricTut}s TUT</span>
                  </div>
                )}
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary">
                  {todaySession.length}
                </div>
                <span className="text-sm text-muted-foreground">série{todaySession.length !== 1 ? 's' : ''}</span>
              </div>
            </div>

            {/* Affichage groupé par exercice ou combo */}
            <div className="space-y-4">
              {todaySessionGrouped.map((exerciseGroup, groupIndex) => {
                if (exerciseGroup.type === 'combo') {
                  const comboSets = exerciseGroup.sets;
                  const comboTime = new Date(exerciseGroup.timestamp).toLocaleTimeString('fr-FR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div key={`combo_${exerciseGroup.comboId}_${groupIndex}`} className="relative">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500/20 to-amber-500/10 border border-amber-500/30">
                          <Zap className="h-5 w-5 text-amber-500 fill-current" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex gap-1 flex-col">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="font-semibold text-base">{exerciseGroup.comboName || 'Combo'}</h3>
                                <Badge variant="outline" className="text-xs bg-amber-500/10 text-amber-600 border-amber-500/20">
                                  Combo ({comboSets.length} exos)
                                </Badge>
                              </div>
                              <p className="text-xs text-muted-foreground truncate max-w-xs sm:max-w-md">
                                {comboSets.map((s) => s.exerciseName).join(' ➔ ')}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-muted-foreground">{comboTime}</span>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                onClick={() =>
                                  setComboToDelete({
                                    comboId: exerciseGroup.comboId,
                                    name: exerciseGroup.comboName || 'Combo',
                                    count: comboSets.length,
                                  })
                                }
                                title="Supprimer tout le combo"
                                className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 ml-13">
                        {comboSets.map((set, stepIndex) => {
                          const exo = EXERCISES.find((ex) => ex.name.toLowerCase() === set.exerciseName.toLowerCase());
                          const isTimeType = exo?.repType === 'time';

                          return (
                            <div
                              key={set.id}
                              className="flex items-center justify-between p-2 rounded-lg border border-border/50 bg-card/60 transition-all hover:border-amber-500/30"
                            >
                              <div className="flex items-center gap-2.5">
                                <div className="flex h-6 w-6 items-center justify-center rounded-md bg-amber-500/15 text-xs font-bold text-amber-600">
                                  {stepIndex + 1}
                                </div>
                                <div className="flex flex-col">
                                  <span className="text-sm font-semibold">{set.exerciseName}</span>
                                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground flex-wrap">
                                    {set.variants?.map((v) => (
                                      <Badge key={v} variant="secondary" className="text-[10px] h-4 px-1">
                                        {v}
                                      </Badge>
                                    ))}
                                    {set.exoVariant && (
                                      <Badge key={set.exoVariant} variant="secondary" className="text-[10px] h-4 px-1">
                                        {set.exoVariant}
                                      </Badge>
                                    )}
                                    <Badge variant="outline" className="text-[10px] h-4 px-1">
                                      {set.equipment}
                                    </Badge>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-3">
                                <div className="text-right">
                                  <span className="text-sm font-semibold">{formatWeight(set.weight, set.exerciseName)}</span>
                                  <span className="text-xs text-muted-foreground"> × </span>
                                  <span className="text-sm font-semibold">{set.reps}</span>
                                  <span className="text-xs text-muted-foreground">
                                    {isTimeType ? (exo?.repTypeUnit === 'minute' ? "'" : "''") : ' reps'}
                                  </span>
                                </div>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => setSetToDelete(set)}
                                  disabled={deletingSetKey === set.id}
                                  title="Supprimer cette série"
                                  className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                >
                                  {deletingSetKey === set.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {groupIndex < todaySessionGrouped.length - 1 && <Separator className="mt-6" />}
                    </div>
                  );
                }

                return (
                  <div key={`${exerciseGroup.exerciseName}_${groupIndex}`} className="relative">
                    {/* Header de l'exercice */}
                    <div className="flex items-center gap-3 mb-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 border border-primary/20">
                        <span className="text-lg font-bold text-primary">{groupIndex + 1}</span>
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex gap-1 flex-col">
                            <h3 className="font-semibold text-base">{exerciseGroup.exerciseName}</h3>
                            {(() => {
                              const isGroupIsometric = isIsometricExercise(exerciseGroup.exerciseName);
                              const groupExo = EXERCISES.find(
                                (ex) => ex.name.toLowerCase() === exerciseGroup.exerciseName.toLowerCase()
                              );
                              const isGroupTime = groupExo?.repType === 'time';
                              const isGroupMinutes = groupExo?.repTypeUnit === 'minute';
                              const totalCount = exerciseGroup.sets.reduce((total, set) => total + set.reps, 0);

                              if (isGroupIsometric) {
                                const tutTarget = getOptimalTutTarget(exerciseGroup.exerciseName);
                                const tutEval = evaluateTutStatus(totalCount, tutTarget);

                                return (
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <p className="text-xs text-muted-foreground">
                                      {exerciseGroup.totalSets} série{exerciseGroup.totalSets !== 1 ? 's' : ''} •{' '}
                                      <strong className="text-foreground font-mono">{totalCount}s TUT</strong>
                                    </p>
                                    <span
                                      className={cn(
                                        'text-[10px] px-1.5 py-0.2 rounded font-semibold border',
                                        tutEval.badgeBg,
                                        tutEval.badgeText,
                                        tutEval.badgeBorder
                                      )}
                                    >
                                      {tutEval.shortLabel}
                                    </span>
                                  </div>
                                );
                              }

                              if (isGroupTime) {
                                const unitLabel = isGroupMinutes ? 'min' : 'sec';
                                return (
                                  <p className="text-xs text-muted-foreground">
                                    {exerciseGroup.totalSets} série{exerciseGroup.totalSets !== 1 ? 's' : ''} • {totalCount} {unitLabel} au total
                                  </p>
                                );
                              }

                              return (
                                <p className="text-xs text-muted-foreground">
                                  {exerciseGroup.totalSets} série{exerciseGroup.totalSets !== 1 ? 's' : ''} • {totalCount} reps au total
                                </p>
                              );
                            })()}
                          </div>
                          <div className="flex gap-1 flex-col">
                            {exerciseGroup.variants.map((variant) => (
                              <Badge variant="secondary" className="text-xs" key={variant}>
                                {variant}
                              </Badge>
                            ))}
                            {exerciseGroup.exoVariant && (
                              <Badge variant="secondary" className="text-xs" key={exerciseGroup.exoVariant}>
                                {exerciseGroup.exoVariant}
                              </Badge>
                            )}
                            <Badge variant="outline" className="text-xs">
                              {exerciseGroup.equipment}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-muted-foreground">
                          {new Date(exerciseGroup.sets[0].timestamp).toLocaleTimeString('fr-FR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                          {exerciseGroup.sets.length > 1 && (
                            <span>
                              {' '}
                              -{' '}
                              {new Date(exerciseGroup.sets[exerciseGroup.sets.length - 1].timestamp).toLocaleTimeString('fr-FR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 ml-13">
                      {exerciseGroup.sets.map((set, index) => (
                        <ExerciseSetItem
                          key={set.id}
                          set={set}
                          index={index}
                          totalSets={exerciseGroup.totalSets}
                          sets={exerciseGroup.sets}
                          exerciseName={exerciseGroup.exerciseName}
                          getBestSetComparison={getBestSetComparison}
                          onRequestDelete={setSetToDelete}
                          isDeleting={deletingSetKey === set.id}
                        />
                      ))}
                    </div>

                    {/* Statistiques de l'exercice - Améliorées */}
                    {(() => {
                      const { todayBest, allTimeBest } = getBestSetComparison({
                        exerciseName: exerciseGroup.exerciseName,
                        variants: exerciseGroup.variants,
                        equipment: exerciseGroup.equipment,
                        exoVariant: exerciseGroup.exoVariant,
                        todaySets: exerciseGroup.sets,
                      });

                      const totalReps = exerciseGroup.sets.reduce((total, set) => total + set.reps, 0);

                      const todayScore = getSetScore(todayBest);
                      const allTimeScore = getSetScore(allTimeBest);

                      const isNewRecord = Boolean(todayBest) && todayScore >= allTimeScore;

                      const exo = EXERCISES.find((ex) => ex.name.toLocaleLowerCase() === exerciseGroup.exerciseName.toLocaleLowerCase());

                      const formatSetPerformance = (set: WorkoutSet): string => {
                        const unit = exo?.repType === 'time' ? (exo.repTypeUnit === 'minute' ? ' min' : ' sec') : ` rep${set.reps > 1 ? 's' : ''}`;

                        return `${formatWeight(set.weight, set.exerciseName)} × ${set.reps}${unit}`;
                      };

                      return (
                        <div className="mt-3 ml-13 flex items-center gap-4 rounded-lg bg-muted/30 p-2 text-xs text-muted-foreground">
                          <div className={`flex items-center gap-1 ${isNewRecord ? 'text-green-600 font-medium' : ''}`}>
                            <Trophy className={`h-3 w-3 ${isNewRecord ? 'text-green-600' : ''}`} />
                            <span>
                              Today: {formatWeight(todayBest?.weight || 0, exerciseGroup.exerciseName)} × {todayBest?.reps || 0}
                              {exo?.repType === 'time' ? (exo?.repTypeUnit === 'minute' ? ' min' : "''") : ' reps'}
                              {todayBest?.estimated1RM ? ` (~${todayBest.estimated1RM}kg)` : <></>}
                              {isNewRecord && todayScore > 0 ? ' 🔥' : <></>}
                            </span>
                          </div>

                          {allTimeBest && (
                            <div className={`flex items-center gap-1 ${!isNewRecord ? 'text-amber-600 font-medium' : ''}`}>
                              <Star className={`h-3 w-3 ${!isNewRecord ? 'text-amber-600' : ''}`} />
                              <span>
                                Best: {formatSetPerformance(allTimeBest)}
                                {allTimeBest.estimated1RM ? ` (~${allTimeBest.estimated1RM}kg)` : null}
                                {!isNewRecord ? ' 👑' : null}
                              </span>
                            </div>
                          )}
                          <div className="flex items-center gap-1">
                            <BarChart3 className="h-3 w-3" />
                            <span>
                              {totalReps} {exo?.repType === 'time' ? (exo?.repTypeUnit === 'minute' ? 'min' : 'sec') : 'reps'} total
                            </span>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Separator entre les exercices */}
                    {groupIndex < todaySessionGrouped.length - 1 && <Separator className="mt-6" />}
                  </div>
                );
              })}
            </div>

            <Separator className="my-3" />

            {/* Résumé global de la session */}
            <div className="mt-6 rounded-xl bg-gradient-to-r from-primary/5 via-primary/10 to-transparent border border-primary/20 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-primary" />
                  <span className="font-semibold text-sm">Résumé de la session</span>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-lg bg-background/60 border border-border/50 shadow-2xs">
                  <div className="text-xl font-black text-primary">{todaySessionGrouped.length}</div>
                  <div className="text-[11px] text-muted-foreground font-medium">Blocs / Exos</div>
                </div>
                <div className="p-2.5 rounded-lg bg-background/60 border border-border/50 shadow-2xs">
                  <div className="text-xl font-black text-primary">{todaySession.length}</div>
                  <div className="text-[11px] text-muted-foreground font-medium">Séries totales</div>
                </div>
                <div className="p-2.5 rounded-lg bg-background/60 border border-border/50 shadow-2xs">
                  <div className="text-xl font-black text-primary">{todaySession.reduce((total, set) => total + set.reps, 0)}</div>
                  <div className="text-[11px] text-muted-foreground font-medium">Reps / Secs</div>
                </div>
              </div>
            </div>
          </div>{' '}
          <Separator className="my-3" />
        </>
      )}

      <div className="">
        <NotesForm selectedExercise={selectedExercise} note={note} />
      </div>

      <Separator className="my-3" />

      <ExerciseTutorials selectedExercise={selectedExercise} />

      {/* Quick AI What's Next sticky button & popin */}
      <QuickAiPopin
        todaySession={todaySession}
        selectedProgram={selectedProgram}
        selectedSession={selectedSession}
        workoutPrograms={workoutPrograms}
      />
    </div>
  );
}
