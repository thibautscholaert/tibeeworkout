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
  ChevronUp,
  Clock,
  Copy,
  Dumbbell,
  DumbbellIcon,
  Flame,
  Lightbulb,
  Minus,
  PersonStanding,
  PersonStandingIcon,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  SkipForward,
  Sparkles,
  Star,
  Target,
  Timer,
  Trash2,
  Trophy,
  Zap,
} from 'lucide-react';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

function formatRestSecondsRange(range?: [number, number]): string {
  if (!range) return '';
  const [min, max] = range;
  if (min === max) return `${min}s`;
  return `${min}-${max}s`;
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
    <div className="flex items-center justify-between rounded-xl border border-border/40 bg-muted/20 px-3 py-1.5 text-xs text-muted-foreground my-1 shadow-2xs">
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

interface LogViewV2Props {
  onSwitchToV1?: () => void;
}

export function LogViewV2({ onSwitchToV1 }: LogViewV2Props) {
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
  const [variantOpen, setVariantOpen] = useState(false);
  const [exoVariantOpen, setExoVariantOpen] = useState(false);
  const [restAlert, setRestAlert] = useState<RestAlertState | null>(null);
  const [setToDelete, setSetToDelete] = useState<WorkoutSet | null>(null);
  const [deletingSetKey, setDeletingSetKey] = useState<string | null>(null);
  const [isDeepDiveExpanded, setIsDeepDiveExpanded] = useState(false);
  const [logMode, setLogMode] = useState<'single' | 'combo'>('single');
  const [suggestionIndex, setSuggestionIndex] = useState(0);
  const [comboToDelete, setComboToDelete] = useState<{ comboId: string; name: string; count: number } | null>(null);
  const [isDeletingCombo, setIsDeletingCombo] = useState(false);

  // Maintien de l'écran allumé pendant la séance (Screen Wake Lock API)
  const { isSupported: isWakeLockSupported, isActive: isWakeLockActive, toggle: toggleWakeLock } = useWakeLock();

  const { loadSavedValues, saveFormValues } = useReactFormPersistence('workout-set-form-v2', {
    exerciseName: 'Pull up',
    weight: 0,
    reps: 8,
    variants: [],
    exoVariant: undefined,
    equipment: 'bar',
  });

  const form = useForm<SetFormData>({
    resolver: zodResolver(setFormSchema),
    defaultValues: {
      exerciseName: 'Pull up',
      weight: 0,
      reps: 8,
      variants: [],
      exoVariant: undefined,
      equipment: 'bar',
    },
  });

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = form;

  // Watchers stables par champ (évite l'écoute globale qui déclenche des re-renders infinis)
  const selectedExercise = watch('exerciseName') || '';
  const selectedVariants = (watch('variants') || []) as WorkoutVariant[];
  const selectedExoVariant = watch('exoVariant');
  const selectedEquipment = (watch('equipment') || 'floor') as WorkoutEquipment;
  const currentWeight = watch('weight') ?? 0;
  const currentReps = watch('reps') ?? 0;

  // Restauration contrôlée une seule fois au montage
  const hasRestoredForm = useRef(false);
  useEffect(() => {
    if (hasRestoredForm.current) return;
    hasRestoredForm.current = true;

    const saved = loadSavedValues();
    const savedEx = getWithTTL<string>('selectedExercise');
    const initialExercise = saved?.exerciseName || savedEx || 'Pull up';

    reset({
      exerciseName: initialExercise,
      weight: typeof saved?.weight === 'number' ? saved.weight : 0,
      reps: typeof saved?.reps === 'number' ? saved.reps : 8,
      variants: (saved?.variants as WorkoutVariant[]) || [],
      exoVariant: saved?.exoVariant,
      equipment: (saved?.equipment as WorkoutEquipment) || getDefaultEquipment(initialExercise),
    });

    setRestAlert(readRestAlert());
  }, [loadSavedValues, reset]);

  // Sauvegarde automatique sans boucle de re-render
  useEffect(() => {
    const subscription = watch((values) => {
      saveFormValues({
        exerciseName: values.exerciseName || '',
        weight: values.weight ?? 0,
        reps: values.reps ?? 0,
        variants: (values.variants || []) as WorkoutVariant[],
        exoVariant: values.exoVariant,
        equipment: (values.equipment || 'floor') as WorkoutEquipment,
      });
    });
    return () => subscription.unsubscribe();
  }, [watch, saveFormValues]);

  // Surveillance des alertes de repos
  useEffect(() => {
    if (!restAlert || restAlert.notifiedAtRange.every(Boolean)) return;

    const interval = setInterval(() => {
      const chronoState = readChronoState();
      if (!chronoState) return;

      const elapsed = getChronoElapsed(chronoState);
      let updatedAlert = restAlert;

      restAlert.targetElapsedRange.forEach((targetElapsed, index) => {
        if (!restAlert.notifiedAtRange[index] && elapsed >= targetElapsed) {
          vibrate(index === 0 ? HAPTIC_PATTERNS.restMin : HAPTIC_PATTERNS.restMax);
          updatedAlert = markRestAlertNotified(updatedAlert, index as 0 | 1);
          setRestAlert(updatedAlert);
        }
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [restAlert]);

  // Session du jour
  const todaySession = useMemo(() => getTodaySession(history), [history]);
  const lastLoggedSet = todaySession[todaySession.length - 1] ?? null;
  const todaySessionGrouped = useMemo(() => groupTodaySession(todaySession), [todaySession]);

  const todayTotalIsometricTut = useMemo(() => {
    return todaySession.filter((s) => isIsometricExercise(s.exerciseName)).reduce((sum, s) => sum + (s.reps || 0), 0);
  }, [todaySession]);

  const selectedExerciseData = useMemo(() => {
    return EXERCISES.find((ex) => ex.name.toLowerCase() === selectedExercise.toLowerCase());
  }, [selectedExercise]);

  const isIsometric = useMemo(() => {
    return isIsometricExercise(selectedExercise, selectedExerciseData);
  }, [selectedExercise, selectedExerciseData]);

  const todayExerciseTut = useMemo(() => {
    if (!isIsometric) return null;
    return getTodayExerciseTut(todaySession, selectedExercise);
  }, [isIsometric, todaySession, selectedExercise]);

  const dynamicShortcuts = useMemo(() => {
    return getDynamicShortcuts(selectedExercise, history, currentWeight);
  }, [selectedExercise, history, currentWeight]);

  // Programme et suggestions
  const selectedProgramData = useMemo(() => {
    return workoutPrograms.find((p) => p.id === selectedProgram);
  }, [workoutPrograms, selectedProgram]);

  const availableSessions = useMemo(() => {
    return selectedProgramData?.sessions || [];
  }, [selectedProgramData]);

  const hasOnlyAnyDay = useMemo(() => {
    return availableSessions.length > 0 && availableSessions.every((s) => s.day.toLowerCase() === 'any');
  }, [availableSessions]);

  const allSuggestions = useMemo(() => {
    return getWorkoutSuggestions(workoutPrograms, history, selectedProgram, selectedSession);
  }, [workoutPrograms, history, selectedProgram, selectedSession]);

  const currentSuggestion = allSuggestions[suggestionIndex] || null;

  // Calcul des exercices les plus pratiqués (Favoris récents)
  const mostPracticedExercises = useMemo(() => {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const recentHistory = history.filter((set) => new Date(set.timestamp) >= sixMonthsAgo);
    const sourceHistory = recentHistory.length > 0 ? recentHistory : history;

    const counts = new Map<string, number>();
    sourceHistory
      .filter((set) => {
        const ex = EXERCISES.find((e) => e.name === set.exerciseName);
        return ex && ex.favorite;
      })
      .forEach((set) => {
        counts.set(set.exerciseName, (counts.get(set.exerciseName) || 0) + 1);
      });

    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(([name]) => name);
  }, [history]);

  // Meilleur set historique
  const bestPerf = useMemo(() => {
    const sets = history.filter((s) => s.exerciseName.toLowerCase() === selectedExercise.toLowerCase());
    if (sets.length === 0) return null;
    return [...sets].sort((a, b) => {
      if (b.weight !== a.weight) return b.weight - a.weight;
      return b.reps - a.reps;
    })[0];
  }, [history, selectedExercise]);

  const sortedExercises = useMemo(() => {
    return [...EXERCISES].sort((a, b) => {
      if (a.favorite && !b.favorite) return -1;
      if (!a.favorite && b.favorite) return 1;
      return a.name.localeCompare(b.name);
    });
  }, []);

  const filteredExercises = useMemo(() => {
    if (!searchQuery) return sortedExercises;
    const query = searchQuery.toLowerCase();
    return sortedExercises.filter((e) => e.name.toLowerCase().includes(query) || (e.tags && e.tags.some((t) => t.toLowerCase().includes(query))));
  }, [searchQuery, sortedExercises]);

  const handleSelectExercise = useCallback(
    (exerciseName: string) => {
      setValue('exerciseName', exerciseName);
      setExerciseOpen(false);

      const exMeta = EXERCISES.find((e) => e.name.toLowerCase() === exerciseName.toLowerCase());
      const defaults = getSmartExerciseDefaults(exerciseName, todaySession, history);
      if (defaults.equipment) setValue('equipment', defaults.equipment);
      if (defaults.variants) setValue('variants', defaults.variants);
      if (defaults.exoVariant !== undefined) setValue('exoVariant', defaults.exoVariant);

      if (exMeta) {
        setValue('weight', defaults.weight ?? 0);
        setValue('reps', defaults.reps ?? (exMeta.repType === 'time' ? 10 : 8));
      }
    },
    [history, todaySession, setValue]
  );

  const handleProgramSelect = useCallback(
    (programId: string) => {
      const program = workoutPrograms.find((p) => p.id === programId);
      if (program) {
        setSelectedProgram(programId);
        const sessions = program.sessions;
        if (sessions && sessions.length > 0) {
          setSelectedSession(sessions[0].day);
          setWithTTL('selectedSession', sessions[0].day, 2 * 60 * 60 * 1000);
        }
        setProgramOpen(false);
        setWithTTL('selectedProgram', program.title, 2 * 60 * 60 * 1000);
      }
    },
    [workoutPrograms]
  );

  const handleSessionSelect = useCallback((day: string) => {
    setSelectedSession(day);
    setSessionOpen(false);
    setWithTTL('selectedSession', day, 2 * 60 * 60 * 1000);
  }, []);

  const handleDismissRest = useCallback(() => {
    clearRestAlert();
    setRestAlert(null);
  }, []);

  const handleAddRestSeconds = useCallback((extraSeconds: number) => {
    setRestAlert((current) => {
      if (!current) return null;
      return extendRestAlert(current, extraSeconds);
    });
  }, []);

  const handleStartManualRest = useCallback(
    (seconds?: number) => {
      const now = Date.now();
      const targetRange: [number, number] = seconds ? [seconds, seconds] : selectedExerciseData?.restSecondsRange || [90, 120];
      const name = selectedExerciseData?.name || lastLoggedSet?.exerciseName || 'Repos';

      startChronoIfNeeded(now);
      const startElapsed = getChronoElapsed(readChronoState(), now);
      const alert = createRestAlert(name, targetRange, startElapsed, now);
      setRestAlert(alert);
    },
    [selectedExerciseData, lastLoggedSet]
  );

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
        toast.success(`🚀 LEVEL UP ! Palier ${levelUpResult.newLevel.fullName} validé (${data.reps}s • ${levelUpResult.newScore} pts) !`, {
          duration: 5500,
        });
      } else {
        vibrate(HAPTIC_PATTERNS.success);
        fetchHistory(true);
        toast.success(`${data.exerciseName} enregistré !`);
      }

      if (selectedExerciseData?.restSecondsRange) {
        const now = Date.now();
        const chronoState = startChronoIfNeeded(now);
        const startElapsed = getChronoElapsed(chronoState, now);
        const alert = createRestAlert(data.exerciseName, selectedExerciseData.restSecondsRange, startElapsed, now);
        setRestAlert(alert);
      }
    } catch (error) {
      console.error('Failed to save set:', error);
      toast.error('Erreur lors de l’enregistrement');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteSet = async () => {
    if (!setToDelete) return;
    setDeletingSetKey(setToDelete.id);
    try {
      const result = await deleteWorkoutSet({
        exerciseName: setToDelete.exerciseName,
        timestamp: setToDelete.sourceTimestamp ?? new Date(setToDelete.timestamp).toISOString(),
        comboId: setToDelete.comboId,
        comboOrder: setToDelete.comboOrder,
      });

      if (result.success) {
        vibrate(HAPTIC_PATTERNS.success);
        fetchHistory(true);
        toast.success('Série supprimée');
        setSetToDelete(null);
      } else {
        toast.error(result.error || 'Échec de la suppression');
      }
    } catch {
      toast.error('Échec de la suppression');
    } finally {
      setDeletingSetKey(null);
    }
  };

  const handleDeleteCombo = async () => {
    if (!comboToDelete) return;
    setIsDeletingCombo(true);
    try {
      const result = await deleteWorkoutCombo(comboToDelete.comboId);
      if (result.success) {
        vibrate(HAPTIC_PATTERNS.success);
        fetchHistory(true);
        toast.success('Combo supprimé');
        setComboToDelete(null);
      } else {
        toast.error(result.error || 'Échec de la suppression du combo');
      }
    } catch {
      toast.error('Échec de la suppression du combo');
    } finally {
      setIsDeletingCombo(false);
    }
  };

  const note = notes.find((n) => n.exerciseName.toLowerCase() === selectedExercise.toLowerCase());

  return (
    <div className="flex flex-col gap-3 pb-28">
      {/* Dialogs de suppression */}
      <ConfirmationDialog
        open={Boolean(setToDelete)}
        onOpenChange={(open) => !open && setSetToDelete(null)}
        title="Supprimer cette série ?"
        description={
          setToDelete
            ? `${setToDelete.exerciseName} - ${formatWeight(setToDelete.weight, setToDelete.exerciseName)} × ${formatReps(setToDelete.reps, setToDelete.exerciseName)}`
            : undefined
        }
        confirmLabel="Supprimer"
        destructive
        isConfirming={Boolean(deletingSetKey)}
        onConfirm={handleDeleteSet}
      />

      <ConfirmationDialog
        open={Boolean(comboToDelete)}
        onOpenChange={(open) => !open && setComboToDelete(null)}
        title="Supprimer tout le combo ?"
        description={comboToDelete ? `Supprimer le combo "${comboToDelete.name}" (${comboToDelete.count} exercices) ?` : undefined}
        confirmLabel="Supprimer le combo"
        destructive
        isConfirming={isDeletingCombo}
        onConfirm={handleDeleteCombo}
      />

      {/* TOP HEADER : Date, Chrono, WakeLock & Switcher V1/V2 */}
      <div className="flex items-center justify-between gap-2 pt-1 pb-1 border-b border-border/40">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 font-bold text-sm text-foreground">
            <Dumbbell className="h-4 w-4 text-primary" />
            <span>TibeeWorkout</span>
          </div>
          <span className="text-[10px] px-1.5 py-0.2 rounded font-bold bg-primary/10 text-primary border border-primary/20">V2 Streamline</span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Toggle Screen WakeLock */}
          {isWakeLockSupported && (
            <button
              type="button"
              onClick={toggleWakeLock}
              className={cn(
                'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border transition-all cursor-pointer',
                isWakeLockActive
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                  : 'bg-muted/40 text-muted-foreground border-border/40 hover:text-foreground'
              )}
              title={isWakeLockActive ? 'Écran maintenu allumé' : 'Activer le maintien de l’écran allumé'}
            >
              <Lightbulb className={cn('h-3 w-3', isWakeLockActive && 'animate-pulse text-amber-500')} />
              <span className="hidden sm:inline">{isWakeLockActive ? 'Écran On' : 'Écran'}</span>
            </button>
          )}

          {/* Chrono indicator */}
          <ChronoIndicator />

          {/* Bouton retour vers V1 */}
          {onSwitchToV1 && (
            <button
              type="button"
              onClick={onSwitchToV1}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground border border-border/50 transition-colors cursor-pointer"
              title="Basculer vers la vue V1 classique"
            >
              <RotateCcw className="h-3 w-3" />
              <span>V1</span>
            </button>
          )}
        </div>
      </div>

      {/* REST TIMER ALERTS */}
      {restAlert && <StickyRestTime restAlert={restAlert} onDismiss={handleDismissRest} onAddSeconds={handleAddRestSeconds} />}
      {!restAlert && lastLoggedSet && <InactiveRestBanner lastSet={lastLoggedSet} onStartRest={() => handleStartManualRest()} />}

      {/* SÉLECTEUR DE MODE : SÉRIE SIMPLE VS COMBO */}
      <div className="grid grid-cols-2 gap-1.5 p-1 bg-muted/50 rounded-xl border border-border/40 text-xs">
        <button
          type="button"
          onClick={() => setLogMode('single')}
          className={cn(
            'flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg font-bold transition-all cursor-pointer',
            logMode === 'single' ? 'bg-background text-foreground shadow-2xs border border-border/40' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Dumbbell className="h-3.5 w-3.5 text-primary" />
          <span>Série simple</span>
        </button>
        <button
          type="button"
          onClick={() => setLogMode('combo')}
          className={cn(
            'flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg font-bold transition-all cursor-pointer',
            logMode === 'combo' ? 'bg-background text-foreground shadow-2xs border border-border/40' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Zap className="h-3.5 w-3.5 text-amber-500 fill-current" />
          <span>Combo / Enchaînement</span>
        </button>
      </div>

      {logMode === 'combo' ? (
        <ComboForm fetchHistory={fetchHistory} setRestAlert={setRestAlert} />
      ) : (
        <>
          {/* PROGRAM & SESSION SELECTOR (COMPACT) */}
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

              {availableSessions.length > 0 && (
                <Popover open={sessionOpen} onOpenChange={setSessionOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="flex-1 justify-between h-8 text-xs">
                      <span className="truncate">{selectedSession || 'Séance...'}</span>
                      <ChevronDown className="h-3 w-3 opacity-50 ml-1 shrink-0" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[calc(100vw-2rem)] max-w-xs p-1" align="end">
                    <div className="max-h-[240px] overflow-y-auto space-y-0.5">
                      {availableSessions.map((s) => (
                        <button
                          key={s.day}
                          type="button"
                          onClick={() => handleSessionSelect(s.day)}
                          className={cn(
                            'w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left cursor-pointer hover:bg-accent',
                            selectedSession === s.day && 'bg-accent/60 font-bold text-primary'
                          )}
                        >
                          <span>
                            {s.day} - {s.session}
                          </span>
                          {selectedSession === s.day && <Check className="h-3 w-3 text-primary" />}
                        </button>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              )}
            </div>
          )}

          {/* SUGGESTION SUIVANTE DANS LE PROGRAMME */}
          {currentSuggestion && currentSuggestion.nextExercise && (
            <div className="rounded-xl border border-primary/25 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-2.5 flex items-center justify-between gap-2 shadow-2xs">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] text-primary font-bold uppercase tracking-wider">
                  <Sparkles className="h-3 w-3" />
                  <span>Suivant dans {selectedProgramData?.title || 'Programme'}</span>
                </div>
                <p className="text-xs font-bold text-foreground truncate mt-0.5">
                  {currentSuggestion.nextExercise} • {currentSuggestion.suggestedReps} {currentSuggestion.exercise?.repType === 'time' ? 's' : 'reps'}
                  {currentSuggestion.suggestedCharge ? ` @+${currentSuggestion.suggestedCharge}kg` : ' (BW)'}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    handleSelectExercise(currentSuggestion.nextExercise!);
                    if (currentSuggestion.suggestedCharge != null) setValue('weight', currentSuggestion.suggestedCharge);
                    if (currentSuggestion.suggestedReps != null) setValue('reps', currentSuggestion.suggestedReps);
                    if (currentSuggestion.suggestedEquipment) setValue('equipment', currentSuggestion.suggestedEquipment);
                    if (currentSuggestion.suggestedVariants) setValue('variants', currentSuggestion.suggestedVariants);
                    if (currentSuggestion.suggestedExoVariant) setValue('exoVariant', currentSuggestion.suggestedExoVariant);
                  }}
                  className="h-7 px-2.5 text-xs font-semibold"
                >
                  <Zap className="h-3 w-3 mr-1" />
                  Utiliser
                </Button>
                {allSuggestions.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSuggestionIndex((prev) => (prev + 1) % allSuggestions.length)}
                    className="h-7 px-1.5 text-xs text-muted-foreground"
                    title="Passer à l'exercice suivant"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* FAVORIS RÉCENTS (1-TAP SHORTCUTS) */}
          {mostPracticedExercises.length > 0 && (
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider shrink-0 mr-1 flex items-center gap-1">
                <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                <span>Favoris :</span>
              </span>
              {mostPracticedExercises.slice(0, 10).map((exName) => {
                const isSelected = selectedExercise.toLowerCase() === exName.toLowerCase();
                return (
                  <button
                    key={exName}
                    type="button"
                    onClick={() => handleSelectExercise(exName)}
                    className={cn(
                      'text-[11px] px-2.5 py-1 rounded-full font-medium whitespace-nowrap transition-all cursor-pointer border shrink-0',
                      isSelected
                        ? 'bg-primary text-primary-foreground border-primary font-bold shadow-2xs scale-105'
                        : 'bg-card hover:bg-accent text-muted-foreground hover:text-foreground border-border/50'
                    )}
                  >
                    {exName}
                  </button>
                );
              })}
            </div>
          )}

          {/* FORMULAIRE PRINCIPAL */}
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-2.5">
            {/* CARTE EXERCICE PRINCIPAL (HERO) */}
            <div className="rounded-2xl border border-border/60 bg-gradient-to-br from-card via-card to-primary/5 p-3.5 shadow-xs space-y-2.5">
              {/* Sélection de l'exercice */}
              <div className="flex items-center justify-between gap-2">
                <Popover open={exerciseOpen} onOpenChange={setExerciseOpen}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="flex items-center justify-between gap-2 flex-1 text-left rounded-xl border border-border/60 bg-background/80 hover:bg-background px-3 py-2 transition-all cursor-pointer shadow-2xs group"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Exercice</span>
                        <h2 className="text-base font-black text-foreground truncate group-hover:text-primary transition-colors">
                          {selectedExercise || 'Sélectionner un exercice'}
                        </h2>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isIsometric ? (
                          <span className="text-[10px] px-1.5 py-0.5 rounded font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            Isométrie (s)
                          </span>
                        ) : (
                          <span className="text-[10px] px-1.5 py-0.5 rounded font-bold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
                            Répétitions
                          </span>
                        )}
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[calc(100vw-2rem)] max-w-md p-0" align="start">
                    <div className="flex items-center border-b border-border px-3">
                      <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
                      <Input
                        placeholder="Rechercher un exercice..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="border-0 focus-visible:ring-0 h-11"
                      />
                    </div>
                    <div className="max-h-[300px] overflow-y-auto p-1">
                      {filteredExercises.map((exercise) => (
                        <button
                          key={exercise.name}
                          type="button"
                          onClick={() => handleSelectExercise(exercise.name)}
                          className="flex w-full items-center justify-between px-2.5 py-2 text-sm rounded-lg hover:bg-accent cursor-pointer text-left"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">{exercise.name}</span>
                            {exercise.favorite && <Star className="h-3 w-3 fill-amber-500 text-amber-500" />}
                          </div>
                          <span className="text-[10px] text-muted-foreground font-mono">{exercise.repType === 'time' ? 'Holds' : 'Reps'}</span>
                        </button>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>

                {/* Bouton déclenchement du repos pour cet exercice */}
                {selectedExerciseData?.restSecondsRange && (
                  <button
                    type="button"
                    onClick={() => handleStartManualRest()}
                    className="flex flex-col items-center justify-center h-12 w-12 rounded-xl border border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-400 hover:bg-sky-500/20 transition-all shrink-0 cursor-pointer"
                    title={`Lancer le repos (${formatRestSecondsRange(selectedExerciseData.restSecondsRange)})`}
                  >
                    <Bed className="h-4 w-4" />
                    <span className="text-[9px] font-mono font-bold mt-0.5">{selectedExerciseData.restSecondsRange[0]}s</span>
                  </button>
                )}
              </div>

              {/* BANDEAU CONTEXTE : Record, TUT Cumulé */}
              <div className="flex items-center gap-1.5 flex-wrap text-xs">
                {bestPerf && (
                  <button
                    type="button"
                    onClick={() => {
                      setValue('weight', roundToNearest5(bestPerf.weight));
                      setValue('reps', bestPerf.reps);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-colors cursor-pointer"
                    title="Appliquer votre record"
                  >
                    <Trophy className="h-3 w-3" />
                    <span>
                      Record: {formatWeight(bestPerf.weight, selectedExercise)} × {formatReps(bestPerf.reps, selectedExercise)}
                    </span>
                  </button>
                )}

                {/* TUT Cumulé si exercice isométrique */}
                {isIsometric && todayExerciseTut && (
                  <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-muted/60 border border-border/50 font-mono text-xs">
                    <Timer className="h-3 w-3 text-primary" />
                    <span>
                      TUT : <strong>{todayExerciseTut.totalTut}s</strong>
                      {currentReps > 0 && (
                        <span className="text-primary font-bold">
                          {' '}
                          (+{currentReps}s ➔ {todayExerciseTut.totalTut + currentReps}s)
                        </span>
                      )}
                    </span>
                    <span
                      className={cn(
                        'text-[9px] px-1 rounded font-bold uppercase tracking-wider',
                        todayExerciseTut.evaluation.badgeBg,
                        todayExerciseTut.evaluation.badgeText
                      )}
                    >
                      {todayExerciseTut.evaluation.shortLabel}
                    </span>
                  </div>
                )}
              </div>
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
                  <span className="font-mono text-[10px]">{currentWeight === 0 ? 'PDC / BW' : `+${currentWeight} kg`}</span>
                </div>

                {/* Stepper Charge */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      vibrate(HAPTIC_PATTERNS.light);
                      setValue('weight', Math.max(0, roundToNearest5(currentWeight - 2.5)));
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted/60 hover:bg-muted active:scale-95 transition-all text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <Input
                    type="number"
                    step={0.5}
                    inputMode="decimal"
                    className="h-10 text-center text-lg font-black font-mono border-border/50"
                    {...register('weight', { valueAsNumber: true })}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      vibrate(HAPTIC_PATTERNS.light);
                      setValue('weight', roundToNearest5(currentWeight + 2.5));
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted/60 hover:bg-muted active:scale-95 transition-all text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {/* Raccourcis dynamiques de charge */}
                <div className="flex items-center gap-1 justify-center flex-wrap pt-0.5">
                  {dynamicShortcuts.weightShortcuts.slice(0, 4).map((sc) => {
                    const isSelected = currentWeight === sc.value;
                    return (
                      <button
                        key={`${sc.label}-${sc.value}`}
                        type="button"
                        onClick={() => {
                          vibrate(HAPTIC_PATTERNS.light);
                          setValue('weight', sc.value, { shouldDirty: true, shouldValidate: true });
                        }}
                        className={cn(
                          'text-[10px] px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer border',
                          isSelected
                            ? 'bg-primary text-primary-foreground border-primary shadow-2xs font-bold'
                            : 'bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground border-border/40'
                        )}
                      >
                        {sc.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* CARTE TEMPS / RÉPÉTITIONS */}
              <div className="rounded-2xl border border-border/60 bg-card p-3 shadow-xs space-y-2">
                <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
                  <span className="flex items-center gap-1">
                    {isIsometric ? <Timer className="h-3.5 w-3.5 text-amber-500" /> : <BicepsFlexed className="h-3.5 w-3.5 text-primary" />}
                    <span>{isIsometric ? 'Maintien (sec)' : 'Répétitions'}</span>
                  </span>
                  <span className="font-mono text-[10px]">
                    {currentReps} {isIsometric ? 'sec' : 'reps'}
                  </span>
                </div>

                {/* Stepper Reps/Temps */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      vibrate(HAPTIC_PATTERNS.light);
                      setValue('reps', Math.max(1, currentReps - 1));
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted/60 hover:bg-muted active:scale-95 transition-all text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <Input
                    type="number"
                    inputMode="numeric"
                    className="h-10 text-center text-lg font-black font-mono border-border/50"
                    {...register('reps', { valueAsNumber: true })}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      vibrate(HAPTIC_PATTERNS.light);
                      setValue('reps', currentReps + 1);
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted/60 hover:bg-muted active:scale-95 transition-all text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {/* Raccourcis dynamiques de reps/temps */}
                <div className="flex items-center gap-1 justify-center flex-wrap pt-0.5">
                  {dynamicShortcuts.repShortcuts.slice(0, 4).map((sc) => {
                    const isSelected = currentReps === sc.value;
                    return (
                      <button
                        key={`${sc.label}-${sc.value}`}
                        type="button"
                        onClick={() => {
                          vibrate(HAPTIC_PATTERNS.light);
                          setValue('reps', sc.value, { shouldDirty: true, shouldValidate: true });
                        }}
                        className={cn(
                          'text-[10px] px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer border',
                          isSelected
                            ? 'bg-primary text-primary-foreground border-primary shadow-2xs font-bold'
                            : 'bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground border-border/40'
                        )}
                      >
                        {sc.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* SÉLECTEUR ÉQUIPEMENT & VARIANTES & EXO-VARIANTS */}
            <div className="rounded-xl border border-border/50 bg-card/60 p-2 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground font-semibold px-0.5">
                <span>Équipement &amp; Variantes</span>
                <span className="text-[10px] text-foreground font-mono">
                  {selectedEquipment} {selectedVariants.length > 0 ? `• ${selectedVariants.join(', ')}` : ''}{' '}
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
                  const isSelected = selectedVariants.includes(v);
                  const leverageTier = LEVERAGE_LEVELS.find((lvl) =>
                    lvl.aliases.some((alias) => alias === v || alias.toLowerCase() === v.toLowerCase())
                  );

                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => {
                        vibrate(HAPTIC_PATTERNS.light);
                        const next = isSelected ? selectedVariants.filter((x) => x !== v) : [...selectedVariants, v];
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
                    onClick={() => setValue('exoVariant', undefined, { shouldDirty: true, shouldValidate: true })}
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

            {/* ACCORDION : PROGRESSION, SPARKLINE & ÉCHAUFFEMENT */}
            <div className="rounded-xl border border-border/40 bg-card/40 overflow-hidden">
              <button
                type="button"
                onClick={() => setIsDeepDiveExpanded((prev) => !prev)}
                className="flex w-full items-center justify-between px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  <span>Progression, Échelle de Levier &amp; Détails</span>
                </span>
                {isDeepDiveExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>

              {isDeepDiveExpanded && (
                <div className="p-2.5 pt-0 space-y-2 border-t border-border/30">
                  <ExerciseSparkline
                    exerciseName={selectedExercise}
                    history={history}
                    selectedVariants={selectedVariants}
                    selectedExoVariant={selectedExoVariant}
                    currentWeight={currentWeight}
                    onSelectPerf={(weight, reps, variants, exoVariant) => {
                      vibrate(HAPTIC_PATTERNS.light);
                      setValue('weight', roundToNearest5(weight));
                      setValue('reps', reps);
                      if (variants && variants.length > 0) setValue('variants', variants);
                      if (exoVariant !== undefined) setValue('exoVariant', exoVariant);
                    }}
                  />

                  {/* Protocole d'échauffement si configuré */}
                  {selectedExerciseData?.warmupProtocol && (
                    <div className="p-2 rounded-lg bg-muted/20 border border-border/30 space-y-1 text-xs">
                      <div className="flex items-center gap-1 font-semibold text-orange-500 text-[11px]">
                        <Flame className="h-3 w-3" />
                        <span>Protocole d'échauffement</span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {selectedExerciseData.warmupProtocol.map((w, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setValue('weight', parseFloat(w.weight) || 0);
                              setValue('reps', w.reps);
                            }}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-background border border-border/40 hover:border-primary cursor-pointer font-mono"
                          >
                            {w.weight}kg × {w.reps}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* QUICK ADD BUTTON - FIXED BOTTOM ANCRÉ AU-DESSUS DU BOTTOMNAV */}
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
                          {currentWeight === 0 ? (
                            <PersonStanding className="h-3.5 w-3.5" />
                          ) : (
                            <>
                              <Dumbbell className="h-3.5 w-3.5" />+{currentWeight}kg
                            </>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-primary-foreground/15 px-2 py-1 text-xs font-semibold text-primary-foreground">
                          {isIsometric ? <Timer className="h-3.5 w-3.5" /> : <BicepsFlexed className="h-3.5 w-3.5" />}
                          {currentReps} {isIsometric ? 's' : 'reps'}
                        </span>
                      </div>
                    </div>
                  </div>
                </Button>
              </div>
            </div>
          </form>
        </>
      )}

      {/* SESSION D'AUJOURD'HUI (FEED CHRONOLOGIQUE) */}
      {todaySession.length > 0 && (
        <div className="space-y-3 mt-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Dumbbell className="h-4 w-4 text-primary" />
              <h3 className="text-base font-bold text-foreground">Séance d'aujourd'hui</h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => copySessionToClipboard(todaySession)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground border border-border/40 transition-colors cursor-pointer"
              >
                <Copy className="h-3 w-3" />
                <span>Copier</span>
              </button>
              {todayTotalIsometricTut > 0 && (
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                  {todayTotalIsometricTut}s TUT
                </span>
              )}
              <span className="text-xs font-semibold text-muted-foreground">
                {todaySession.length} série{todaySession.length > 1 ? 's' : ''}
              </span>
            </div>
          </div>

          {/* Groupes d'exercices et Combos */}
          <div className="space-y-3">
            {todaySessionGrouped.map((group, groupIndex) => {
              if (group.type === 'combo') {
                return (
                  <div
                    key={`${group.comboId}_${groupIndex}`}
                    className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 shadow-2xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-amber-500/20 text-xs font-bold text-amber-600 dark:text-amber-400">
                          ⚡
                        </div>
                        <div>
                          <h4 className="font-bold text-sm text-foreground leading-tight">{group.comboName || 'Combo'}</h4>
                          <span className="text-[11px] text-muted-foreground font-mono">{group.sets.length} exercices</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setComboToDelete({ comboId: group.comboId, name: group.comboName || 'Combo', count: group.sets.length })}
                        className="text-muted-foreground hover:text-destructive p-1 rounded cursor-pointer"
                        title="Supprimer ce combo"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="space-y-1.5 pt-1 border-t border-border/30">
                      {group.sets.map((set, setIdx) => (
                        <div key={set.id} className="flex items-center justify-between gap-2 px-2.5 py-1 rounded bg-background/50 text-xs">
                          <span className="font-semibold">{set.exerciseName}</span>
                          <span className="font-mono">
                            {formatWeight(set.weight, set.exerciseName)} × {formatReps(set.reps, set.exerciseName)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              }

              const isGroupIsometric = isIsometricExercise(group.exerciseName);
              const totalCount = group.sets.reduce((total, set) => total + set.reps, 0);

              return (
                <div key={`${group.exerciseName}_${groupIndex}`} className="rounded-xl border border-border/50 bg-card p-3 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex h-6 w-6 items-center justify-center rounded-md bg-primary/15 text-xs font-bold text-primary">
                        {groupIndex + 1}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-foreground leading-tight">{group.exerciseName}</h4>
                        <span className="text-[11px] text-muted-foreground font-mono">
                          {group.totalSets} série{group.totalSets > 1 ? 's' : ''} • {isGroupIsometric ? `${totalCount}s TUT` : `${totalCount} reps`}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectExercise(group.exerciseName)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                    >
                      <Repeat className="h-3 w-3" />
                      <span>Ajouter</span>
                    </button>
                  </div>

                  <div className="space-y-1.5 pt-1 border-t border-border/30">
                    {group.sets.map((set, setIndex) => (
                      <div
                        key={set.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-muted/20 border border-border/20 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-muted-foreground text-[11px]">#{setIndex + 1}</span>
                          <span className="font-mono font-bold text-foreground">
                            {formatWeight(set.weight, set.exerciseName)} × {formatReps(set.reps, set.exerciseName)}
                          </span>
                          {set.variants && set.variants.length > 0 && set.variants[0] !== 'default' && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-primary/10 text-primary border border-primary/20 capitalize font-medium">
                              {set.variants.join(', ')}
                            </span>
                          )}
                          {set.exoVariant && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 font-medium">
                              {set.exoVariant}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-muted-foreground font-mono">
                            {new Date(set.timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSetToDelete(set)}
                            className="text-muted-foreground hover:text-destructive p-1 rounded transition-colors cursor-pointer"
                            title="Supprimer cette série"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Résumé global de la session */}
          <div className="rounded-xl bg-gradient-to-r from-primary/5 via-primary/10 to-transparent border border-primary/20 p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <Target className="h-4 w-4 text-primary" />
              <span>Résumé de la session</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2 rounded-lg bg-background/60 border border-border/40 shadow-2xs">
                <div className="text-lg font-black text-primary">{todaySessionGrouped.length}</div>
                <div className="text-[10px] text-muted-foreground font-medium">Exercices</div>
              </div>
              <div className="p-2 rounded-lg bg-background/60 border border-border/40 shadow-2xs">
                <div className="text-lg font-black text-primary">{todaySession.length}</div>
                <div className="text-[10px] text-muted-foreground font-medium">Séries totales</div>
              </div>
              <div className="p-2 rounded-lg bg-background/60 border border-border/40 shadow-2xs">
                <div className="text-lg font-black text-primary">{todaySession.reduce((total, set) => total + set.reps, 0)}</div>
                <div className="text-[10px] text-muted-foreground font-medium">Reps / Secs</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OUTILS CONTEXTUELS : NOTES, TUTORIELS VIDÉO, IA COACH */}
      <div className="space-y-3 pt-2 border-t border-border/40">
        <NotesForm selectedExercise={selectedExercise} note={note} />
        <ExerciseTutorials selectedExercise={selectedExercise} />
        <QuickAiPopin
          todaySession={todaySession}
          selectedProgram={selectedProgram}
          selectedSession={selectedSession}
          workoutPrograms={workoutPrograms}
        />
      </div>
    </div>
  );
}
