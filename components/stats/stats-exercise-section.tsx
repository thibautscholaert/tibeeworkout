'use client';

import { ConsistencyHeatmap } from '@/components/consistency-heatmap';
import { BestPerfTooltip } from '@/components/stats/best-perf-tooltip';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { EXERCISES } from '@/lib/exercises';
import { useReactFormPersistence } from '@/lib/form-persistence';
import {
  calculateLeverageScore,
  getExerciseLeverageProgress,
  getHspuProgression,
  getSetLeverageLevel,
  isLeverageExercise,
  LEVERAGE_LEVELS,
} from '@/lib/leverage';
import { calculate1RM, groupSetsBySession } from '@/lib/stats-utils';
import { evaluateTutStatus, getOptimalTutTarget, isIsometricExercise } from '@/lib/tut';
import type { WorkoutSet } from '@/lib/types';
import { calculateEstimated1RM, cn, formatDate, formatReps, formatWeight, isBW } from '@/lib/utils';
import {
  BicepsFlexed,
  Check,
  CheckCircle2,
  ChevronDown,
  Dumbbell,
  Flame,
  Layers,
  Lock,
  Rocket,
  Search,
  Sparkles,
  Star,
  Timer,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from 'recharts';

type StatsExerciseSectionProps = {
  history: WorkoutSet[];
};

export function StatsExerciseSection({ history }: StatsExerciseSectionProps) {
  const { loadSavedValues, saveFormValues } = useReactFormPersistence('stats-filters-form', {
    selectedExercise: '',
    searchQuery: '',
  });

  const [selectedExercise, setSelectedExercise] = useState<string>(() => {
    const saved = loadSavedValues();
    return saved?.selectedExercise || '';
  });
  const [selectedVariant, setSelectedVariant] = useState<string>('all');
  const [selectedEquipment, setSelectedEquipment] = useState<string>('all');
  const [exerciseOpen, setExerciseOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState<string>(() => {
    const saved = loadSavedValues();
    return saved?.searchQuery || '';
  });

  useEffect(() => {
    saveFormValues({ selectedExercise, searchQuery });
  }, [selectedExercise, searchQuery, saveFormValues]);

  // Reset variant and equipment filters when exercise changes
  useEffect(() => {
    setSelectedVariant('all');
    setSelectedEquipment('all');
  }, [selectedExercise]);

  const exercises = useMemo(() => {
    const unique = new Set(history.map((s) => s.exerciseName));
    return Array.from(unique).sort();
  }, [history]);

  const mostPracticedExercises = useMemo(() => {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const recentHistory = history.filter((set) => new Date(set.timestamp) >= sixMonthsAgo);
    const sourceHistory = recentHistory.length > 0 ? recentHistory : history;

    const exerciseCounts = new Map<string, number>();
    sourceHistory.forEach((set) => {
      const count = exerciseCounts.get(set.exerciseName) || 0;
      exerciseCounts.set(set.exerciseName, count + 1);
    });
    return Array.from(exerciseCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
  }, [history]);

  useEffect(() => {
    if (mostPracticedExercises.length > 0 && !selectedExercise) {
      setSelectedExercise(mostPracticedExercises[0]);
    } else if (exercises.length > 0 && !exercises.includes(selectedExercise)) {
      setSelectedExercise(exercises[0]);
    }
  }, [exercises, selectedExercise, mostPracticedExercises]);

  const filteredExercises = useMemo(() => {
    if (!searchQuery) return exercises;
    return exercises.filter((ex) => ex.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [exercises, searchQuery]);

  const exerciseData = useMemo(() => EXERCISES.find((ex) => ex.name === selectedExercise), [selectedExercise]);
  const repType = exerciseData?.repType ?? 'reps';
  const isMinutes = exerciseData?.repTypeUnit === 'minute';

  // Dynamic variants present in history for the selected exercise AND current equipment
  const availableVariants = useMemo(() => {
    if (!selectedExercise) return [];
    let exerciseSets = history.filter((s) => s.exerciseName === selectedExercise);
    if (selectedEquipment !== 'all') {
      exerciseSets = exerciseSets.filter((s) => (s.equipment || 'floor') === selectedEquipment);
    }
    const counts = new Map<string, number>();

    exerciseSets.forEach((s) => {
      const vars: string[] = [];
      if (s.variants && s.variants.length > 0) {
        vars.push(...s.variants.filter((v) => v !== 'default'));
      }
      if (s.exoVariant) {
        vars.push(s.exoVariant);
      }
      if (vars.length === 0) {
        vars.push('default');
      }
      const uniqueVars = Array.from(new Set(vars));
      uniqueVars.forEach((v) => {
        counts.set(v, (counts.get(v) || 0) + 1);
      });
    });

    const totalVariantsCount = Array.from(counts.values()).reduce((sum, c) => sum + c, 0);

    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([variant, count]) => ({
        variant,
        count,
        percent: totalVariantsCount > 0 ? Math.round((count / totalVariantsCount) * 100) : 0,
      }));
  }, [history, selectedExercise, selectedEquipment]);

  // Dynamic equipments present in history for the selected exercise AND current variant
  const availableEquipments = useMemo(() => {
    if (!selectedExercise) return [];
    let exerciseSets = history.filter((s) => s.exerciseName === selectedExercise);
    if (selectedVariant !== 'all') {
      exerciseSets = exerciseSets.filter((s) => {
        const vars = s.variants || [];
        if (selectedVariant === 'default') {
          return (vars.length === 0 || vars.includes('default')) && !s.exoVariant;
        }
        return vars.includes(selectedVariant as any) || (s.exoVariant && s.exoVariant.toLowerCase() === selectedVariant.toLowerCase());
      });
    }
    const counts = new Map<string, number>();

    exerciseSets.forEach((s) => {
      const eq = s.equipment || 'floor';
      counts.set(eq, (counts.get(eq) || 0) + 1);
    });

    const totalEquipmentsCount = Array.from(counts.values()).reduce((sum, c) => sum + c, 0);

    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([equipment, count]) => ({
        equipment,
        count,
        percent: totalEquipmentsCount > 0 ? Math.round((count / totalEquipmentsCount) * 100) : 0,
      }));
  }, [history, selectedExercise, selectedVariant]);

  // Auto-reset variant if it no longer exists for the newly selected equipment
  useEffect(() => {
    if (selectedVariant !== 'all' && availableVariants.length > 0) {
      const exists = availableVariants.some((v) => v.variant === selectedVariant);
      if (!exists) {
        setSelectedVariant('all');
      }
    }
  }, [availableVariants, selectedVariant]);

  // Auto-reset equipment if it no longer exists for the newly selected variant
  useEffect(() => {
    if (selectedEquipment !== 'all' && availableEquipments.length > 0) {
      const exists = availableEquipments.some((e) => e.equipment === selectedEquipment);
      if (!exists) {
        setSelectedEquipment('all');
      }
    }
  }, [availableEquipments, selectedEquipment]);

  // Filter exercise sets by selected variant and equipment
  const filteredExerciseSets = useMemo(() => {
    if (!selectedExercise) return [];
    let sets = history.filter((s) => s.exerciseName === selectedExercise);

    if (selectedVariant !== 'all') {
      sets = sets.filter((s) => {
        const vars = s.variants || [];
        if (selectedVariant === 'default') {
          return (vars.length === 0 || vars.includes('default')) && !s.exoVariant;
        }
        return vars.includes(selectedVariant as any) || (s.exoVariant && s.exoVariant.toLowerCase() === selectedVariant.toLowerCase());
      });
    }

    if (selectedEquipment !== 'all') {
      sets = sets.filter((s) => (s.equipment || 'floor') === selectedEquipment);
    }

    return sets;
  }, [history, selectedExercise, selectedVariant, selectedEquipment]);

  const selectedExerciseHistory = filteredExerciseSets;

  const chartData = useMemo(() => {
    const sessions = groupSetsBySession(filteredExerciseSets);
    const sessionData = Array.from(sessions.entries()).map(([sessionKey, sets]) => ({
      sessionKey,
      value: sets.reduce((sum, set) => sum + set.reps, 0),
      date: formatDate(new Date(sessionKey)),
    }));
    return sessionData
      .sort((a, b) => new Date(a.sessionKey).getTime() - new Date(b.sessionKey).getTime())
      .map((d) => ({
        date: d.date,
        value: d.value,
        label: isMinutes ? 'Total Minutes' : repType === 'time' ? 'Total Time' : 'Total Reps',
        metricType: 'reps' as const,
      }));
  }, [filteredExerciseSets, repType, isMinutes]);

  const bestPerfChartData = useMemo(() => {
    const sessions = groupSetsBySession(filteredExerciseSets);
    const sessionBestPerf = Array.from(sessions.entries()).map(([sessionKey, sets]) => {
      const bestSet = sets.sort((a, b) => {
        const oneRMA = calculateEstimated1RM(a.weight, a.reps, selectedExercise) || 0;
        const oneRMB = calculateEstimated1RM(b.weight, b.reps, selectedExercise) || 0;
        if (isBW(selectedExercise)) {
          if (oneRMA && oneRMB) return oneRMB - oneRMA;
          const volumeA = a.reps * (a.weight || 1);
          const volumeB = b.reps * (b.weight || 1);
          if (volumeB !== volumeA) return volumeB - volumeA;
          return b.weight - a.weight;
        }
        return oneRMB - oneRMA;
      })[0];
      if (!bestSet) return null;
      const oneRM = calculateEstimated1RM(bestSet.weight, bestSet.reps, selectedExercise);
      const value = oneRM || bestSet.weight;
      return {
        sessionKey,
        value,
        date: formatDate(new Date(sessionKey)),
        reps: bestSet.reps,
        weight: bestSet.weight,
        oneRM: value,
      };
    });
    return sessionBestPerf
      .filter((b): b is NonNullable<typeof b> => b !== null)
      .filter((b) => b.weight > 0)
      .sort((a, b) => new Date(a.sessionKey).getTime() - new Date(b.sessionKey).getTime())
      .map((d) => ({
        date: d.date,
        value: d.value,
        label: exerciseData?.bodyweight ? 'Meilleure perf (Reps)' : 'Meilleure perf (1RM)',
        metricType: exerciseData?.bodyweight ? ('reps' as const) : ('1rm' as const),
        reps: d.reps,
        weight: d.weight,
        oneRM: d.oneRM,
      }));
  }, [filteredExerciseSets, selectedExercise, exerciseData]);

  const volumeChartData = useMemo(() => {
    const sessions = groupSetsBySession(filteredExerciseSets);
    const sessionBestPerf = Array.from(sessions.entries()).map(([sessionKey, sets]) => {
      const bestSet = sets.sort((a, b) => {
        if (exerciseData?.bodyweight) return b.reps - a.reps;
        const volumeA = a.reps * a.weight;
        const volumeB = b.reps * b.weight;
        if (volumeB !== volumeA) return volumeB - volumeA;
        return b.weight - a.weight;
      })[0];
      let value: number;
      if (exerciseData?.bodyweight) {
        value = bestSet.reps;
      } else {
        const oneRM = calculateEstimated1RM(bestSet.weight, bestSet.reps, selectedExercise);
        value = oneRM || bestSet.weight;
      }
      return {
        sessionKey,
        value,
        date: formatDate(new Date(sessionKey)),
        reps: bestSet.reps,
        weight: bestSet.weight,
        oneRM: value,
      };
    });
    return sessionBestPerf
      .sort((a, b) => new Date(a.sessionKey).getTime() - new Date(b.sessionKey).getTime())
      .map((d) => ({
        date: d.date,
        value: d.value,
        label: exerciseData?.bodyweight ? 'Meilleure perf (Reps)' : 'Meilleure perf (1RM)',
        metricType: exerciseData?.bodyweight ? ('reps' as const) : ('1rm' as const),
        reps: d.reps,
        weight: d.weight,
        oneRM: d.oneRM,
      }));
  }, [filteredExerciseSets, selectedExercise, exerciseData]);

  // Évaluation de la progression sur l'échelle de levier pour la callisthénie
  const isLeverage = useMemo(() => isLeverageExercise(selectedExercise, history), [selectedExercise, history]);

  const leverageProgress = useMemo(() => getExerciseLeverageProgress(selectedExercise, history), [selectedExercise, history]);

  // Progression spécifique à la filière HSPU & 90° Push Up
  const hspuProgression = useMemo(() => getHspuProgression(selectedExercise, history), [selectedExercise, history]);

  const leverageChartData = useMemo(() => {
    if (!isLeverage) return [];
    const sessions = groupSetsBySession(filteredExerciseSets);
    const sessionLeverage = Array.from(sessions.entries()).map(([sessionKey, sets]) => {
      const validSets = sets
        .map((s) => ({ set: s, level: getSetLeverageLevel(s) }))
        .filter((item): item is { set: WorkoutSet; level: NonNullable<typeof item.level> } => item.level !== null);

      if (validSets.length === 0) return null;

      const best = validSets.sort((a, b) => {
        const scoreA = calculateLeverageScore(a.level.level, a.set.reps, a.set.weight);
        const scoreB = calculateLeverageScore(b.level.level, b.set.reps, b.set.weight);
        return scoreB - scoreA;
      })[0];

      const score = calculateLeverageScore(best.level.level, best.set.reps, best.set.weight);

      return {
        sessionKey,
        date: formatDate(new Date(sessionKey)),
        value: score,
        score,
        levelLabel: best.level.label,
        reps: best.set.reps,
        weight: best.set.weight,
        label: 'Score de Levier normalisé',
      };
    });

    return sessionLeverage
      .filter((b): b is NonNullable<typeof b> => b !== null)
      .sort((a, b) => new Date(a.sessionKey).getTime() - new Date(b.sessionKey).getTime());
  }, [isLeverage, filteredExerciseSets]);

  const maxRepsPerSet = useMemo(() => {
    if (filteredExerciseSets.length === 0) return null;
    const bestSet = filteredExerciseSets.reduce((max, current) => (current.reps > (max?.reps ?? -1) ? current : max), filteredExerciseSets[0]);
    return { date: bestSet.timestamp, count: bestSet.reps, weight: bestSet.weight };
  }, [filteredExerciseSets]);

  const maxPerSession = useMemo(() => {
    if (filteredExerciseSets.length === 0) return null;
    const sessions = groupSetsBySession(filteredExerciseSets);
    const sessionTotals = Array.from(sessions.entries()).map(([sessionKey, sets]) => ({
      date: new Date(sessionKey),
      count: sets.reduce((sum, set) => sum + set.reps, 0),
    }));
    return sessionTotals.reduce((max, current) => (current.count > (max?.count ?? -1) ? current : max), sessionTotals[0]);
  }, [filteredExerciseSets]);

  const bestPerfRepsWeight = useMemo(() => {
    if (filteredExerciseSets.length === 0) return null;
    const bestSet = [...filteredExerciseSets].sort((a, b) => {
      if (b.weight !== a.weight) return b.weight - a.weight;
      return b.reps - a.reps;
    })[0];
    return bestSet ? { reps: bestSet.reps, weight: bestSet.weight, volume: bestSet.reps * bestSet.weight, date: new Date(bestSet.timestamp) } : null;
  }, [filteredExerciseSets]);

  const best1RM = useMemo(() => {
    if (!exerciseData || filteredExerciseSets.length === 0) return null;
    const oneRMs = filteredExerciseSets.map((set) => ({
      oneRM: calculate1RM(set.weight, set.reps),
      weight: set.weight,
      reps: set.reps,
    }));
    return oneRMs.reduce((max, current) => (current.oneRM > max.oneRM ? current : max));
  }, [filteredExerciseSets, exerciseData]);

  // Analyse du Volume Isométrique Cumulé (TUT)
  const isIsometric = useMemo(() => isIsometricExercise(selectedExercise, exerciseData), [selectedExercise, exerciseData]);

  const tutStats = useMemo(() => {
    if (!isIsometric || filteredExerciseSets.length === 0) return null;
    const sessions = groupSetsBySession(filteredExerciseSets);
    const sessionTuts = Array.from(sessions.entries()).map(([sessionKey, sets]) => {
      const total = sets.reduce((sum, s) => sum + (s.reps || 0), 0);
      return { sessionKey, date: new Date(sessionKey), totalTut: total, setsCount: sets.length };
    });

    if (sessionTuts.length === 0) return null;

    const target = getOptimalTutTarget(selectedExercise);
    const maxSessionTut = sessionTuts.reduce((max, s) => (s.totalTut > max.totalTut ? s : max), sessionTuts[0]);
    const totalAllSessions = sessionTuts.reduce((sum, s) => sum + s.totalTut, 0);
    const avgSessionTut = Math.round((totalAllSessions / sessionTuts.length) * 10) / 10;
    const optimalSessionsCount = sessionTuts.filter((s) => s.totalTut >= target.optimalMin && s.totalTut <= target.optimalMax).length;
    const optimalPercent = Math.round((optimalSessionsCount / sessionTuts.length) * 100);

    return {
      target,
      maxSessionTut,
      avgSessionTut,
      optimalSessionsCount,
      optimalPercent,
      totalSessions: sessionTuts.length,
    };
  }, [isIsometric, filteredExerciseSets, selectedExercise]);

  const stats = useMemo(() => {
    if (chartData.length === 0) return null;
    const values = chartData.map((d) => d.value);
    const current = values[values.length - 1];
    const previous = values.length > 1 ? values[values.length - 2] : current;
    const max = Math.max(...values);
    const change = current - previous;
    const percentChange = previous > 0 ? ((change / previous) * 100).toFixed(1) : '0';
    const metricType = chartData[0]?.metricType || 'reps';
    return { current, max, bestSession: max, change, percentChange, metricType };
  }, [chartData]);

  return (
    <section className="flex flex-col gap-6">
      {/* <div className="flex items-center gap-2">
        <Dumbbell className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">Par exercice</h2>
      </div> */}

      {mostPracticedExercises.length > 0 && (
        <div className="space-y-1">
          <div className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground px-0.5">
            <Star className="h-3 w-3 text-amber-500 fill-current" />
            <span>Figures &amp; Exercices fréquents</span>
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-0.5 items-center">
            {mostPracticedExercises.map((exerciseName) => (
              <button
                key={exerciseName}
                type="button"
                onClick={() => setSelectedExercise(exerciseName)}
                className={cn(
                  'px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 shrink-0 cursor-pointer',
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

      <Popover open={exerciseOpen} onOpenChange={setExerciseOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={exerciseOpen}
            className={cn('w-full justify-between h-10 text-sm font-semibold rounded-xl', !selectedExercise && 'text-muted-foreground')}
          >
            <span className="truncate">{selectedExercise || 'Choisir un exercice...'}</span>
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
              filteredExercises.map((exercise) => {
                const exerciseData = EXERCISES.find((ex) => ex.name.toLowerCase() === exercise.toLowerCase());
                return (
                  <button
                    key={exercise}
                    type="button"
                    onClick={() => {
                      setSelectedExercise(exercise);
                      setExerciseOpen(false);
                      setSearchQuery('');
                    }}
                    className={cn(
                      'relative flex w-full cursor-pointer items-center rounded-md px-3 py-2.5 text-sm outline-none transition-colors',
                      'hover:bg-accent hover:text-accent-foreground',
                      selectedExercise === exercise && 'bg-accent/50'
                    )}
                  >
                    <Check className={cn('mr-2 h-4 w-4', selectedExercise === exercise ? 'opacity-100' : 'opacity-0')} />
                    {exerciseData?.favorite && <Star className="mr-2 h-4 w-4 fill-yellow-500 text-yellow-500" />}
                    {exercise}
                  </button>
                );
              })
            )}
          </div>
        </PopoverContent>
      </Popover>

      {!selectedExercise ? (
        <p className="text-sm text-muted-foreground text-center py-8">Sélectionnez un exercice pour voir ses statistiques</p>
      ) : (
        <>
          {/* Dynamic Variant Filter & Repartition KPI */}
          {availableVariants.length > 0 && (
            <Card className="border border-border/60 bg-gradient-to-br from-card via-card/80 to-primary/5 shadow-2xs overflow-hidden">
              <CardContent className="p-3.5 space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="flex items-center gap-1.5 text-muted-foreground uppercase tracking-wider text-[11px] font-bold">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    Variantes {selectedEquipment !== 'all' ? `[${selectedEquipment}]` : ''} ({availableVariants.length})
                  </span>

                  {selectedVariant !== 'all' ? (
                    <button
                      type="button"
                      onClick={() => setSelectedVariant('all')}
                      className="text-[11px] text-primary hover:underline font-semibold cursor-pointer"
                    >
                      Afficher tout
                    </button>
                  ) : (
                    <span className="text-[11px] text-muted-foreground">
                      Top : <strong className="text-foreground">{availableVariants[0].variant}</strong> ({availableVariants[0].percent}%)
                    </span>
                  )}
                </div>

                {/* Interactive Variant Filter Chips */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedVariant('all')}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer',
                      selectedVariant === 'all'
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'bg-muted/40 text-muted-foreground hover:bg-muted/80 hover:text-foreground border border-border/40'
                    )}
                  >
                    Toutes ({filteredExerciseSets.length})
                  </button>

                  {availableVariants.map(({ variant, count, percent }) => {
                    const isSelected = selectedVariant === variant;
                    return (
                      <button
                        key={variant}
                        type="button"
                        onClick={() => setSelectedVariant(isSelected ? 'all' : variant)}
                        className={cn(
                          'px-2.5 py-1 rounded-lg text-xs font-medium transition-all shrink-0 cursor-pointer flex items-center gap-1.5 border',
                          isSelected
                            ? 'bg-primary text-primary-foreground font-semibold border-primary shadow-xs'
                            : 'bg-muted/30 border-border/40 text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                        )}
                      >
                        <span className="capitalize">{variant}</span>
                        <span
                          className={cn(
                            'text-[10px] font-mono px-1 rounded',
                            isSelected ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-primary font-bold'
                          )}
                        >
                          {count} ({percent}%)
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Proportional Variant Repartition Progress Bar */}
                {availableVariants.length > 1 && (
                  <div className="space-y-1.5 pt-1 border-t border-border/40">
                    <div className="h-2 w-full bg-muted/60 rounded-full overflow-hidden flex gap-0.5 p-0.5">
                      {availableVariants.map(({ variant, percent }, idx) => {
                        const colors = ['bg-primary', 'bg-purple-500', 'bg-amber-500', 'bg-sky-500', 'bg-rose-500', 'bg-emerald-500'];
                        const color = colors[idx % colors.length];
                        return (
                          <div
                            key={variant}
                            className={cn('h-full rounded-full transition-all duration-300', color)}
                            style={{ width: `${percent}%` }}
                            title={`${variant}: ${percent}%`}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Dynamic Equipment Filter & Repartition KPI */}
          {availableEquipments.length > 1 && (
            <Card className="border border-border/60 bg-gradient-to-br from-card via-card/80 to-primary/5 shadow-2xs overflow-hidden">
              <CardContent className="p-3.5 space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="flex items-center gap-1.5 text-muted-foreground uppercase tracking-wider text-[11px] font-bold">
                    <Dumbbell className="h-3.5 w-3.5 text-primary" />
                    Équipements {selectedVariant !== 'all' ? `[${selectedVariant}]` : ''} ({availableEquipments.length})
                  </span>

                  {selectedEquipment !== 'all' ? (
                    <button
                      type="button"
                      onClick={() => setSelectedEquipment('all')}
                      className="text-[11px] text-primary hover:underline font-semibold cursor-pointer"
                    >
                      Afficher tout
                    </button>
                  ) : (
                    <span className="text-[11px] text-muted-foreground">
                      Top : <strong className="text-foreground capitalize">{availableEquipments[0].equipment}</strong> (
                      {availableEquipments[0].percent}%)
                    </span>
                  )}
                </div>

                {/* Interactive Equipment Filter Chips */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedEquipment('all')}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer',
                      selectedEquipment === 'all'
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'bg-muted/40 text-muted-foreground hover:bg-muted/80 hover:text-foreground border border-border/40'
                    )}
                  >
                    Tous ({filteredExerciseSets.length})
                  </button>

                  {availableEquipments.map(({ equipment, count, percent }) => {
                    const isSelected = selectedEquipment === equipment;
                    return (
                      <button
                        key={equipment}
                        type="button"
                        onClick={() => setSelectedEquipment(isSelected ? 'all' : equipment)}
                        className={cn(
                          'px-2.5 py-1 rounded-lg text-xs font-medium transition-all shrink-0 cursor-pointer flex items-center gap-1.5 border',
                          isSelected
                            ? 'bg-primary text-primary-foreground font-semibold border-primary shadow-xs'
                            : 'bg-muted/30 border-border/40 text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                        )}
                      >
                        <span className="capitalize">{equipment}</span>
                        <span
                          className={cn(
                            'text-[10px] font-mono px-1 rounded',
                            isSelected ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-primary font-bold'
                          )}
                        >
                          {count} ({percent}%)
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Proportional Equipment Repartition Progress Bar */}
                {availableEquipments.length > 1 && (
                  <div className="space-y-1.5 pt-1 border-t border-border/40">
                    <div className="h-2 w-full bg-muted/60 rounded-full overflow-hidden flex gap-0.5 p-0.5">
                      {availableEquipments.map(({ equipment, percent }, idx) => {
                        const colors = ['bg-primary', 'bg-sky-500', 'bg-amber-500', 'bg-purple-500', 'bg-emerald-500', 'bg-rose-500'];
                        const color = colors[idx % colors.length];
                        return (
                          <div
                            key={equipment}
                            className={cn('h-full rounded-full transition-all duration-300', color)}
                            style={{ width: `${percent}%` }}
                            title={`${equipment}: ${percent}%`}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Échelle de Levier Mécanique (Street Workout / Callisthénie) */}
          {isLeverage && leverageProgress.unlockedCount > 0 && (
            <Card className="border border-purple-500/30 bg-gradient-to-br from-card via-purple-500/5 to-card shadow-xs overflow-hidden">
              <CardHeader className="p-4 pb-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-purple-500/15 text-purple-600 dark:text-purple-400">
                      <Rocket className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-bold flex items-center gap-1.5">
                        <span>Échelle de Levier &amp; Détection de Level Up</span>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30">
                          {leverageProgress.unlockedCount}/6 Paliers
                        </span>
                      </CardTitle>
                      <CardDescription className="text-xs">Hiérarchie biomécanique par allongement du bras de levier</CardDescription>
                    </div>
                  </div>

                  {leverageProgress.currentMaxLevel && (
                    <div className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg bg-card border border-border/60 shadow-2xs">
                      <span className="text-muted-foreground">Palier actuel :</span>
                      <span className={cn('font-bold', leverageProgress.currentMaxLevel.badgeText)}>
                        Lvl {leverageProgress.currentMaxLevel.level} • {leverageProgress.currentMaxLevel.label}
                      </span>
                    </div>
                  )}
                </div>
              </CardHeader>

              <CardContent className="p-4 pt-0 space-y-3.5">
                {/* Grille des 6 paliers avec statut et record */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                  {leverageProgress.tiers.map((tier) => (
                    <div
                      key={tier.level.id}
                      className={cn(
                        'p-2.5 rounded-xl border flex flex-col justify-between transition-all',
                        tier.isCurrentTier
                          ? 'bg-purple-500/10 border-purple-500/40 ring-1 ring-purple-500/30 shadow-xs'
                          : tier.unlocked
                            ? 'bg-card/90 border-border/70 shadow-2xs'
                            : 'bg-muted/20 border-border/30 opacity-60'
                      )}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Niveau {tier.level.level}</span>
                          {tier.unlocked ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                          ) : (
                            <Lock className="h-3 w-3 text-muted-foreground/60 shrink-0" />
                          )}
                        </div>

                        <p className="text-xs font-bold text-foreground truncate">{tier.level.label}</p>
                        <p className="text-[10px] text-muted-foreground line-clamp-2 leading-tight">{tier.level.description}</p>
                      </div>

                      <div className="mt-2 pt-2 border-t border-border/40 space-y-0.5">
                        <div className="flex items-baseline justify-between">
                          <span className="text-[10px] text-muted-foreground">Record :</span>
                          <span className="text-xs font-mono font-bold text-foreground">{tier.unlocked ? `${tier.bestHoldSeconds}s` : '—'}</span>
                        </div>
                        {tier.unlocked && (
                          <div className="flex items-baseline justify-between text-[10px] text-muted-foreground">
                            <span>Score :</span>
                            <span className="font-mono font-semibold text-primary">{tier.bestScore} pts</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Historique des Level Ups (Jalons débloqués) */}
                {leverageProgress.levelUpEvents.length > 0 && (
                  <div className="rounded-xl border border-border/60 bg-card/60 p-3 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                      <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      <span>Historique des Level Ups Débloqués</span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {leverageProgress.levelUpEvents.map((evt) => (
                        <div
                          key={evt.level.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-card border border-border/70 text-xs shadow-2xs"
                        >
                          <Rocket className="h-3 w-3 text-purple-500 shrink-0" />
                          <span className="font-bold text-foreground">{evt.level.label}</span>
                          <span className="text-muted-foreground font-mono">
                            ({evt.holdSeconds}s • {evt.score} pts)
                          </span>
                          <span className="text-[10px] text-muted-foreground">le {formatDate(evt.date)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Progression HSPU & 90° Bent-Arm Push-Up */}
          {hspuProgression.isHspu && hspuProgression.tiers.some((t) => t.unlocked) && (
            <Card className="border border-sky-500/30 bg-gradient-to-br from-card via-sky-500/5 to-card shadow-xs overflow-hidden">
              <CardHeader className="p-4 pb-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
                      <Flame className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-bold flex items-center gap-1.5">
                        <span>Progression HSPU &amp; 90° Bent-Arm Push-Up</span>
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Du développé vertical strict à la transition bent arm planche (Straddle ➔ Full)
                      </CardDescription>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg bg-card border border-border/60 shadow-2xs">
                    <span className="text-muted-foreground">Niveau atteint :</span>
                    <span className="font-bold text-sky-600 dark:text-sky-400">{hspuProgression.currentMasteryTier}</span>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-4 pt-0 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {hspuProgression.tiers.map((tier) => (
                    <div
                      key={tier.id}
                      className={cn(
                        'p-3 rounded-xl border flex flex-col justify-between transition-all',
                        tier.isCurrentTier
                          ? 'bg-sky-500/10 border-sky-500/40 ring-1 ring-sky-500/30 shadow-xs'
                          : tier.unlocked
                            ? 'bg-card/90 border-border/70 shadow-2xs'
                            : 'bg-muted/20 border-border/30 opacity-60'
                      )}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className={cn('text-[10px] font-bold px-1.5 py-0.2 rounded border', tier.badgeBg, tier.badgeText, tier.badgeBorder)}>
                            {tier.shortName}
                          </span>
                          {tier.unlocked ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                          ) : (
                            <Lock className="h-3 w-3 text-muted-foreground/60 shrink-0" />
                          )}
                        </div>

                        <p className="text-sm font-bold text-foreground">{tier.label}</p>
                        <p className="text-[11px] text-muted-foreground leading-tight">{tier.description}</p>
                      </div>

                      <div className="mt-3 pt-2 border-t border-border/40 flex items-baseline justify-between text-xs">
                        <span className="text-muted-foreground">Meilleure série :</span>
                        <span className="font-mono font-bold text-foreground">
                          {tier.unlocked ? `${tier.bestReps} rep${tier.bestReps > 1 ? 's' : ''}` : '—'}
                          {tier.bestDate && <span className="text-[10px] text-muted-foreground font-normal ml-1">({formatDate(tier.bestDate)})</span>}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {stats && (
            <div className="space-y-4">
              <header className="flex items-center gap-2">
                <BicepsFlexed className="h-5 w-5 text-primary" />
                <h3 className="text-base font-medium">Statistiques de performance</h3>
              </header>

              <div className="grid gap-2.5 grid-cols-2">
                {bestPerfRepsWeight !== null && (
                  <Card className="border border-border/60 bg-gradient-to-br from-card to-card/60 shadow-2xs">
                    <CardContent className="p-3 space-y-1">
                      <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
                        <span className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-amber-500">
                          <Trophy className="h-3 w-3" />
                          Meilleure perf
                        </span>
                      </div>
                      <p className="text-xl font-black text-foreground font-mono">
                        {formatReps(bestPerfRepsWeight.reps, selectedExercise)} × {formatWeight(bestPerfRepsWeight.weight, selectedExercise)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">{formatDate(bestPerfRepsWeight.date)}</p>
                    </CardContent>
                  </Card>
                )}
                {best1RM !== null && (
                  <Card className="border border-border/60 bg-gradient-to-br from-card to-card/60 shadow-2xs">
                    <CardContent className="p-3 space-y-1">
                      <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
                        <span className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-primary">
                          <Zap className="h-3 w-3" />
                          1RM Estimé
                        </span>
                      </div>
                      <p className="text-xl font-black text-primary font-mono">{formatWeight(best1RM.oneRM, selectedExercise)}</p>
                      <p className="text-[11px] text-muted-foreground">
                        via {formatReps(best1RM.reps, selectedExercise)} × {formatWeight(best1RM.weight, selectedExercise)}
                      </p>
                    </CardContent>
                  </Card>
                )}
                {maxRepsPerSet !== null && (
                  <Card className="border border-border/60 bg-gradient-to-br from-card to-card/60 shadow-2xs">
                    <CardContent className="p-3 space-y-1">
                      <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
                        <span className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-orange-500">
                          <Flame className="h-3 w-3" />
                          {repType === 'time' ? (isMinutes ? 'Max Durée / Série' : 'Max Temps / Série') : 'Max Reps / Série'}
                        </span>
                      </div>
                      <p className="text-xl font-black text-foreground font-mono">
                        {formatReps(maxRepsPerSet.count, selectedExercise)}
                        {maxRepsPerSet.weight > 0 ? ` @+${maxRepsPerSet.weight}kg` : ''}
                      </p>
                      <p className="text-[11px] text-muted-foreground">{formatDate(new Date(maxRepsPerSet.date))}</p>
                    </CardContent>
                  </Card>
                )}
                {maxPerSession !== null && (
                  <Card className="border border-border/60 bg-gradient-to-br from-card to-card/60 shadow-2xs">
                    <CardContent className="p-3 space-y-1">
                      <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
                        <span className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-sky-500">
                          <TrendingUp className="h-3 w-3" />
                          {isIsometric ? 'Max TUT / Session' : repType === 'time' ? (isMinutes ? 'Max Durée / Session' : 'Max Temps / Session') : 'Max Reps / Session'}
                        </span>
                      </div>
                      <p className="text-xl font-black text-foreground font-mono">{formatReps(maxPerSession.count, selectedExercise)}</p>
                      <p className="text-[11px] text-muted-foreground">{formatDate(maxPerSession.date)}</p>
                    </CardContent>
                  </Card>
                )}
                {isIsometric && tutStats && (
                  <>
                    <Card className="border border-border/60 bg-gradient-to-br from-card to-card/60 shadow-2xs">
                      <CardContent className="p-3 space-y-1">
                        <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
                          <span className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-emerald-500">
                            <Timer className="h-3 w-3" />
                            Moyenne TUT / Session
                          </span>
                        </div>
                        <p className="text-xl font-black text-foreground font-mono">{tutStats.avgSessionTut}s</p>
                        <p className="text-[11px] text-muted-foreground">
                          sur {tutStats.totalSessions} séance{tutStats.totalSessions > 1 ? 's' : ''}
                        </p>
                      </CardContent>
                    </Card>

                    <Card className="border border-border/60 bg-gradient-to-br from-card to-card/60 shadow-2xs">
                      <CardContent className="p-3 space-y-1">
                        <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
                          <span className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-purple-500">
                            <Zap className="h-3 w-3" />
                            Zone Cible ({tutStats.target.optimalMin}-{tutStats.target.optimalMax}s)
                          </span>
                        </div>
                        <p className="text-xl font-black text-purple-600 dark:text-purple-400 font-mono">{tutStats.optimalPercent}%</p>
                        <p className="text-[11px] text-muted-foreground">
                          {tutStats.optimalSessionsCount}/{tutStats.totalSessions} séance
                          {tutStats.optimalSessionsCount > 1 ? 's' : ''} dans le sweet spot
                        </p>
                      </CardContent>
                    </Card>
                  </>
                )}
              </div>
            </div>
          )}

          <motion.div className="space-y-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
            <header className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              <h3 className="text-base font-medium">Progression — {selectedExercise}</h3>
            </header>

            <Card className="bg-gradient-to-br from-card to-card/50 border-border/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Consistance</CardTitle>
                <CardDescription>Activité par jour</CardDescription>
              </CardHeader>
              <CardContent>
                <ConsistencyHeatmap key={selectedExercise} history={selectedExerciseHistory} />
              </CardContent>
            </Card>

            {leverageChartData.length > 0 && (
              <Card className="bg-gradient-to-br from-card via-purple-500/5 to-card border-purple-500/30">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <CardTitle className="text-base flex items-center gap-1.5">
                        <Rocket className="h-4 w-4 text-purple-500" />
                        <span>Progression du Score de Levier (Effort Normalisé)</span>
                      </CardTitle>
                      <CardDescription>Visualisation de la progression continue à travers les variantes (Tuck ➔ Full)</CardDescription>
                    </div>
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30">
                      Record: {Math.max(...leverageChartData.map((d) => d.score))} pts
                    </span>
                  </div>
                </CardHeader>
                <CardContent>
                  <ChartContainer
                    config={{
                      value: {
                        label: 'Score normalisé',
                        color: 'hsl(270, 75%, 60%)',
                      },
                    }}
                    className="h-[250px] w-full"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={leverageChartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} className="fill-muted-foreground" />
                        <YAxis
                          tick={{ fontSize: 11 }}
                          tickLine={false}
                          axisLine={false}
                          className="fill-muted-foreground"
                          domain={['dataMin - 10', 'dataMax + 10']}
                        />
                        <ChartTooltip
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null;
                            const d = payload[0].payload;
                            return (
                              <div className="rounded-lg border bg-background p-2.5 shadow-md space-y-1 text-xs">
                                <p className="font-bold text-foreground">{d.date}</p>
                                <p className="text-purple-600 dark:text-purple-400 font-semibold">
                                  Palier : {d.levelLabel} ({d.reps}s)
                                </p>
                                <p className="font-mono text-primary font-bold">Score normalisé : {d.score} pts</p>
                              </div>
                            );
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="value"
                          stroke="hsl(270, 75%, 60%)"
                          strokeWidth={2.5}
                          dot={{ r: 4, fill: 'hsl(270, 75%, 60%)', strokeWidth: 1.5, stroke: 'hsl(var(--background))' }}
                          activeDot={{ r: 6 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </ChartContainer>
                </CardContent>
              </Card>
            )}

            {bestPerfChartData.length > 0 && (
              <Card className="bg-gradient-to-br from-card to-card/50 border-border/50">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Best 1RM Progress</CardTitle>
                  <CardDescription>Meilleure performance (1RM estimé) par session</CardDescription>
                </CardHeader>
                <CardContent>
                  <ChartContainer
                    config={{
                      value: {
                        label: exerciseData?.bodyweight ? 'Reps' : '1RM (kg)',
                        color: 'hsl(var(--chart-1))',
                      },
                    }}
                    className="h-[250px] w-full"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={bestPerfChartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} className="fill-muted-foreground" />
                        <YAxis
                          tick={{ fontSize: 11 }}
                          tickLine={false}
                          axisLine={false}
                          className="fill-muted-foreground"
                          domain={['dataMin - 5', 'dataMax + 5']}
                        />
                        <ChartTooltip
                          content={<BestPerfTooltip exerciseData={exerciseData} selectedExercise={selectedExercise} />}
                          cursor={{ stroke: 'hsl(var(--muted-foreground))', strokeWidth: 1 }}
                        />
                        <Line type="monotone" dataKey="value" />
                      </LineChart>
                    </ResponsiveContainer>
                  </ChartContainer>
                </CardContent>
              </Card>
            )}

            {volumeChartData.length > 0 && (
              <Card className="bg-gradient-to-br from-card to-card/50 border-border/50">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Volume Progress</CardTitle>
                  <CardDescription>Meilleure volume par session</CardDescription>
                </CardHeader>
                <CardContent>
                  <ChartContainer
                    config={{
                      value: {
                        label: exerciseData?.bodyweight ? 'Reps' : '1RM (kg)',
                        color: 'hsl(var(--chart-1))',
                      },
                    }}
                    className="h-[250px] w-full"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={volumeChartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} className="fill-muted-foreground" />
                        <YAxis
                          tick={{ fontSize: 11 }}
                          tickLine={false}
                          axisLine={false}
                          className="fill-muted-foreground"
                          domain={['dataMin - 5', 'dataMax + 5']}
                        />
                        <ChartTooltip
                          content={<BestPerfTooltip exerciseData={exerciseData} selectedExercise={selectedExercise} />}
                          cursor={{ stroke: 'hsl(var(--muted-foreground))', strokeWidth: 1 }}
                        />
                        <Line type="monotone" dataKey="value" />
                      </LineChart>
                    </ResponsiveContainer>
                  </ChartContainer>
                </CardContent>
              </Card>
            )}

            <Card className="bg-gradient-to-br from-card to-card/50 border-border/50">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <CardTitle className="text-base flex items-center gap-1.5">
                      {repType === 'time' && <Timer className="h-4 w-4 text-primary" />}
                      <span>
                        {isIsometric
                          ? 'Volume Isométrique Cumulé (TUT / session)'
                          : repType === 'time'
                          ? isMinutes
                            ? 'Durée totale de pratique par session'
                            : 'Temps total par session'
                          : 'Total Reps Progress'}
                      </span>
                    </CardTitle>
                    <CardDescription>
                      {isIsometric
                        ? `Temps sous tension cumulé par session (Cible recommandée : ${tutStats?.target.optimalMin ?? 25}s - ${tutStats?.target.optimalMax ?? 45}s)`
                        : repType === 'time'
                        ? isMinutes
                          ? 'Temps total de pratique cumulé par session en minutes'
                          : 'Temps cumulé par session'
                        : 'Cumulé des reps par session'}
                    </CardDescription>
                  </div>
                  {isIsometric && tutStats && (
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                      Sweet spot : {tutStats.target.optimalMin}s - {tutStats.target.optimalMax}s
                    </span>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {chartData.length > 0 ? (
                  <ChartContainer
                    config={{
                      value: {
                        label: chartData[0]?.label || 'Value',
                        color: 'hsl(var(--chart-1))',
                      },
                    }}
                    className="h-[250px] w-full"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} className="fill-muted-foreground" />
                        <YAxis
                          tick={{ fontSize: 11 }}
                          tickLine={false}
                          axisLine={false}
                          className="fill-muted-foreground"
                          domain={['dataMin - 5', 'dataMax + 5']}
                        />
                        <ChartTooltip content={<ChartTooltipContent />} cursor={{ stroke: 'hsl(var(--muted-foreground))', strokeWidth: 1 }} />
                        <Line type="monotone" dataKey="value" />
                      </LineChart>
                    </ResponsiveContainer>
                  </ChartContainer>
                ) : (
                  <p className="flex h-[250px] items-center justify-center text-sm text-muted-foreground">No data for this exercise yet</p>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </>
      )}
    </section>
  );
}
