'use client';

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import { copySessionToClipboard, copyWeekToClipboard } from '@/lib/clipboard-utils';
import { EXERCISES } from '@/lib/exercises';
import { useReactFormPersistence } from '@/lib/form-persistence';
import type { WorkoutVariant } from '@/lib/schemas';
import type { WorkoutSet } from '@/lib/types';
import { cn, formatDate, formatWeight, groupSetsByDate, groupSetsByWeek } from '@/lib/utils';
import { useWorkout } from '@/lib/workout-context';
import { isWarmupSet } from '@/lib/workout-suggestions';
import {
  BarChart3,
  BicepsFlexedIcon,
  Calendar,
  Check,
  ChevronDown,
  Copy,
  Filter,
  Flame,
  Search,
  Target,
  TrendingUp,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

function groupSetsByExerciseAndVariant(sets: WorkoutSet[]): Map<string, WorkoutSet[]> {
  const grouped = new Map<string, WorkoutSet[]>();

  sets.forEach((set) => {
    const variants = set.variants || [];
    const exoVariant = set.exoVariant || '';
    const equipment = set.equipment || 'floor';
    const key = `${set.exerciseName}\u0000${variants.join(',')}\u0000${exoVariant}\u0000${equipment}`;
    const existing = grouped.get(key) || [];
    grouped.set(key, [...existing, set]);
  });

  return grouped;
}

export function HistoryView() {
  const { history } = useWorkout();

  // Initialize form persistence for filters
  const { loadSavedValues, saveFormValues } = useReactFormPersistence('history-filters-form', {
    selectedExercises: [],
    searchQuery: '',
  });

  const [selectedExercises, setSelectedExercises] = useState<string[]>(() => {
    const saved = loadSavedValues();
    return saved?.selectedExercises || [];
  });
  const [filterOpen, setFilterOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState(() => {
    const saved = loadSavedValues();
    return saved?.searchQuery || '';
  });

  // Save filter state whenever it changes
  useEffect(() => {
    saveFormValues({ selectedExercises, searchQuery });
  }, [selectedExercises, searchQuery, saveFormValues]);

  // Get all unique exercise names from history
  const allExerciseNames = useMemo(() => {
    const names = Array.from(new Set(history.map((set) => set.exerciseName))).sort();
    return names;
  }, [history]);

  // Filter exercise names based on search query in popover
  const filteredExerciseNames = useMemo(() => {
    if (!searchQuery) return allExerciseNames;
    return allExerciseNames.filter((name) => name.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [allExerciseNames, searchQuery]);

  const groupedByWeek = useMemo(() => {
    const byWeek = groupSetsByWeek(history);
    return Array.from(byWeek.entries()).sort((a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime());
  }, [history]);

  // Filter sessions by selected exercises, keeping week structure
  const filteredGroupedByWeek = useMemo(() => {
    if (selectedExercises.length === 0) {
      return groupedByWeek;
    }

    const selectedExerciseNames = new Set(selectedExercises);

    return groupedByWeek
      .map(([weekStart, weekSets]): [string, WorkoutSet[]] => {
        const sessions = Array.from(groupSetsByDate(weekSets).values());
        const matchingSessions = sessions.filter((sessionSets) => sessionSets.some((set) => selectedExerciseNames.has(set.exerciseName)));
        return [weekStart, matchingSessions.flat()];
      })
      .filter(([, sets]) => sets.length > 0);
  }, [groupedByWeek, selectedExercises]);

  const filteredGroupedByDate = useMemo(() => {
    const allSets = filteredGroupedByWeek.flatMap(([_, sets]) => sets);
    const byDate = groupSetsByDate(allSets);
    return Array.from(byDate.entries()).sort((a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime());
  }, [filteredGroupedByWeek]);

  // Global aggregate stats
  const totalStats = useMemo(() => {
    const visibleSets = filteredGroupedByDate.flatMap(([, sets]) => sets);
    const totalVolume = visibleSets.reduce((acc, set) => acc + set.weight * set.reps, 0);
    const totalReps = visibleSets.reduce((acc, set) => acc + set.reps, 0);
    const uniqueExercises = new Set(visibleSets.map((set) => set.exerciseName)).size;

    return {
      totalVolume,
      totalReps,
      uniqueExercises,
      totalSessions: filteredGroupedByDate.length,
      totalSets: visibleSets.length,
    };
  }, [filteredGroupedByDate]);

  const toggleExercise = (exerciseName: string) => {
    setSelectedExercises((prev) => (prev.includes(exerciseName) ? prev.filter((e) => e !== exerciseName) : [...prev, exerciseName]));
  };

  const clearFilters = () => {
    setSelectedExercises([]);
    setSearchQuery('');
  };

  if (history.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-6 py-16 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20">
          <BarChart3 className="h-9 w-9 text-primary" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold tracking-tight">Aucun historique d'entraînement</h2>
          <p className="text-xs text-muted-foreground max-w-sm">
            Commencez à enregistrer vos séances de callisthénie pour visualiser votre progression ici.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 pb-12">
      {/* Sticky Header */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-md pt-2 pb-1 border-b border-border/40">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <BarChart3 className="h-6 w-6 text-primary" />
              <span>Historique</span>
            </h1>
            <p className="text-xs text-muted-foreground">Séances passées, charges et régularité</p>
          </div>

          <div className="flex items-center gap-1.5">
            <Badge variant="outline" className="text-xs py-1 px-2.5 bg-primary/10 text-primary border-primary/20 font-bold">
              {totalStats.totalSessions} séance{totalStats.totalSessions > 1 ? 's' : ''}
            </Badge>
          </div>
        </div>
      </div>

      {/* Global Stats Overview Card (Vibe consistent with Milestones & Log) */}
      <Card className="border border-border/60 bg-gradient-to-br from-card via-card/80 to-primary/5 shadow-xs overflow-hidden">
        <CardContent className="p-3.5 space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
            <span className="uppercase tracking-wider text-[11px] flex items-center gap-1.5 text-foreground">
              <Target className="h-3.5 w-3.5 text-primary" />
              Vue d'ensemble
            </span>
            {selectedExercises.length > 0 && (
              <span className="text-[11px] text-primary font-medium">
                Filtré sur {selectedExercises.length} exo{selectedExercises.length > 1 ? 's' : ''}
              </span>
            )}
          </div>

          <div className="grid grid-cols-4 gap-1.5 text-center">
            <div className="p-2 rounded-lg bg-background/50 border border-border/40 shadow-2xs">
              <div className="text-base sm:text-lg font-black text-primary">{totalStats.totalSessions}</div>
              <div className="text-[10px] text-muted-foreground font-medium">Séances</div>
            </div>
            <div className="p-2 rounded-lg bg-background/50 border border-border/40 shadow-2xs">
              <div className="text-base sm:text-lg font-black text-foreground">{totalStats.uniqueExercises}</div>
              <div className="text-[10px] text-muted-foreground font-medium">Figures/Exos</div>
            </div>
            <div className="p-2 rounded-lg bg-background/50 border border-border/40 shadow-2xs">
              <div className="text-base sm:text-lg font-black text-primary font-mono truncate">
                {totalStats.totalVolume > 1000 ? `${(totalStats.totalVolume / 1000).toFixed(1)}t` : `${totalStats.totalVolume.toLocaleString()}kg`}
              </div>
              <div className="text-[10px] text-muted-foreground font-medium">Tonnage</div>
            </div>
            <div className="p-2 rounded-lg bg-background/50 border border-border/40 shadow-2xs">
              <div className="text-base sm:text-lg font-black text-foreground font-mono">{totalStats.totalReps.toLocaleString()}</div>
              <div className="text-[10px] text-muted-foreground font-medium">Reps / Secs</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filter Bar */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Popover open={filterOpen} onOpenChange={setFilterOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 rounded-lg border-border/60">
                <Filter className="h-3.5 w-3.5" />
                <span>Filtrer par exercice</span>
                {selectedExercises.length > 0 && (
                  <Badge variant="default" className="ml-1 h-4 px-1.5 text-[10px] font-bold">
                    {selectedExercises.length}
                  </Badge>
                )}
                <ChevronDown className="h-3 w-3 opacity-50 ml-0.5" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[300px] p-0" align="start">
              <div className="p-2 border-b">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Rechercher un exercice..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-8 pl-8 text-xs"
                  />
                </div>
              </div>
              <div className="max-h-[280px] overflow-y-auto p-1">
                {filteredExerciseNames.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">Aucun exercice trouvé</p>
                ) : (
                  filteredExerciseNames.map((exerciseName) => {
                    const isSelected = selectedExercises.includes(exerciseName);
                    const exerciseData = EXERCISES.find((ex) => ex.name.toLowerCase() === exerciseName.toLowerCase());
                    const isBodyweight = exerciseData?.bodyweight || false;

                    return (
                      <button
                        key={exerciseName}
                        type="button"
                        onClick={() => toggleExercise(exerciseName)}
                        className={cn(
                          'relative flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs outline-none transition-colors cursor-pointer',
                          'hover:bg-accent hover:text-accent-foreground',
                          isSelected && 'bg-accent/60 font-semibold'
                        )}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <div
                            className={cn(
                              'flex h-3.5 w-3.5 items-center justify-center rounded border',
                              isSelected ? 'bg-primary border-primary text-primary-foreground' : 'border-border'
                            )}
                          >
                            {isSelected && <Check className="h-2.5 w-2.5" />}
                          </div>
                          <span className="truncate">{exerciseName}</span>
                        </div>
                        <span className="text-[10px] text-muted-foreground shrink-0 ml-2">{isBodyweight ? 'BW' : 'Lest'}</span>
                      </button>
                    );
                  })
                )}
              </div>
              {selectedExercises.length > 0 && (
                <div className="p-1.5 border-t">
                  <Button variant="ghost" size="sm" onClick={clearFilters} className="w-full h-7 text-xs text-destructive hover:bg-destructive/10">
                    <X className="h-3.5 w-3.5 mr-1" />
                    Effacer les filtres
                  </Button>
                </div>
              )}
            </PopoverContent>
          </Popover>

          {/* Quick clear button if filters active */}
          {selectedExercises.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 text-xs text-muted-foreground hover:text-foreground px-2">
              <X className="h-3.5 w-3.5 mr-1" />
              Réinitialiser
            </Button>
          )}
        </div>

        {/* Selected exercise badges */}
        {selectedExercises.length > 0 && (
          <div className="flex flex-wrap gap-1.5 items-center">
            {selectedExercises.map((exercise) => (
              <Badge key={exercise} variant="secondary" className="text-xs h-6 px-2 gap-1 rounded-md">
                <span>{exercise}</span>
                <button
                  type="button"
                  onClick={() => toggleExercise(exercise)}
                  className="hover:bg-muted-foreground/20 rounded-full p-0.5"
                  title="Retirer"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}
      </div>

      <Separator className="my-0 opacity-50" />

      {/* Sessions Grouped by Week */}
      {filteredGroupedByWeek.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-center border border-dashed rounded-xl p-6">
          <Filter className="h-8 w-8 text-muted-foreground/50 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold">Aucune session trouvée</h3>
            <p className="text-xs text-muted-foreground max-w-xs mx-auto">Aucune session ne contient les exercices sélectionnés.</p>
          </div>
          {selectedExercises.length > 0 && (
            <Button variant="outline" size="sm" onClick={clearFilters} className="h-8 text-xs mt-1">
              Effacer les filtres
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {filteredGroupedByWeek.map(([weekStart, weekSets]) => {
            const weekStartDate = new Date(weekStart);
            const weekEndDate = new Date(weekStartDate);
            weekEndDate.setDate(weekEndDate.getDate() + 6);

            const byDate = groupSetsByDate(weekSets);
            const sortedDates = Array.from(byDate.entries()).sort((a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime());

            const weekLabel = `${weekStartDate.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} – ${weekEndDate.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;

            return (
              <div key={weekStart} className="space-y-3">
                {/* Week Header Banner */}
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-primary" />
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{weekLabel}</span>
                    <Badge variant="outline" className="text-[10px] h-4 px-1.5 font-medium">
                      {sortedDates.length} séance{sortedDates.length > 1 ? 's' : ''}
                    </Badge>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyWeekToClipboard(weekSets)}
                    className="h-7 gap-1 text-xs text-muted-foreground hover:text-foreground"
                    title="Copier toute la semaine"
                  >
                    <Copy className="h-3 w-3" />
                    <span>Copier semaine</span>
                  </Button>
                </div>

                {/* Day Accordion List */}
                <Accordion type="multiple" className="space-y-2.5">
                  {sortedDates.map(([dateString, sets]) => {
                    const byExercise = groupSetsByExerciseAndVariant(sets);
                    const exerciseEntries = Array.from(byExercise.entries());
                    const date = new Date(dateString);
                    const isToday = dateString === new Date().toDateString();

                    return (
                      <AccordionItem
                        key={dateString}
                        value={`${weekStart}-${dateString}`}
                        className={cn(
                          'rounded-xl border border-border/60 bg-card/70 overflow-hidden shadow-2xs transition-all',
                          isToday && 'border-primary/40 bg-primary/5'
                        )}
                      >
                        <div className="relative">
                          <AccordionTrigger className="p-3.5 pr-11 hover:no-underline">
                            <div className="flex flex-col text-left gap-1.5 w-full pr-2">
                              {/* Session Date & Today badge */}
                              <div className="flex items-center gap-2 flex-wrap">
                                {isToday ? (
                                  <Flame className="h-4 w-4 text-orange-500 fill-current" />
                                ) : (
                                  <Calendar className="h-4 w-4 text-muted-foreground" />
                                )}
                                <span className={cn('font-bold text-sm sm:text-base capitalize', isToday && 'text-primary')}>{formatDate(date)}</span>
                                {isToday && (
                                  <Badge variant="default" className="text-[10px] h-4 px-1.5 bg-primary text-primary-foreground font-semibold">
                                    Aujourd'hui
                                  </Badge>
                                )}
                                <span className="text-xs text-muted-foreground font-medium">
                                  · {exerciseEntries.length} exo{exerciseEntries.length > 1 ? 's' : ''} ({sets.length} série
                                  {sets.length > 1 ? 's' : ''})
                                </span>
                              </div>

                              {/* Exercise Preview Chips */}
                              <div className="flex flex-wrap items-center gap-1 mt-0.5">
                                {exerciseEntries.map(([groupKey, exerciseSets]) => {
                                  const { exerciseName } = exerciseSets[0];
                                  const hasCombo = exerciseSets.some((s) => s.comboName || s.comboId);

                                  return (
                                    <span
                                      key={groupKey}
                                      className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md bg-muted/50 border border-border/40 text-muted-foreground"
                                    >
                                      {hasCombo && <Zap className="h-2.5 w-2.5 text-amber-500 fill-current" />}
                                      <span className="font-medium text-foreground">{exerciseName}</span>
                                      <span className="text-[10px] opacity-75">({exerciseSets.length})</span>
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          </AccordionTrigger>

                          {/* Copy Session Action Button - Placed at the right edge without overlapping chevron */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              copySessionToClipboard(sets);
                            }}
                            className="absolute right-2.5 top-3 flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors z-10"
                            title="Copier la session"
                            aria-label={`Copier la session du ${formatDate(date)}`}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* Accordion Body Details */}
                        <AccordionContent className="pt-0 px-3.5 pb-3.5">
                          <Separator className="mb-3 opacity-40" />

                          <div className="space-y-4">
                            {exerciseEntries.map(([groupKey, exerciseSets], exerciseIndex) => {
                              const exerciseName = exerciseSets[0].exerciseName;
                              const variants: WorkoutVariant[] = exerciseSets[0].variants || [];
                              const exoVariant = exerciseSets[0].exoVariant;
                              const equipment = exerciseSets[0].equipment || 'floor';
                              const totalVolume = exerciseSets.reduce((acc, s) => acc + s.weight * s.reps, 0);
                              const maxWeight = Math.max(...exerciseSets.map((s) => s.weight));
                              const avgReps = Math.round(exerciseSets.reduce((acc, s) => acc + s.reps, 0) / exerciseSets.length);

                              const allTimeSetsForExercise = history.filter((set) => set.exerciseName.toLowerCase() === exerciseName.toLowerCase());
                              const allTimeBest = allTimeSetsForExercise.reduce<any>((best, set) => {
                                if (!best) return set;
                                const bestScore = best.estimated1RM || best.weight * best.reps;
                                const setScore = set.estimated1RM || set.weight * set.reps;
                                return setScore > bestScore ? set : best;
                              }, null);

                              return (
                                <div key={groupKey} className="space-y-2">
                                  {/* Exercise Item Header */}
                                  <div className="flex items-center justify-between flex-wrap gap-2">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/15 text-xs font-bold text-primary">
                                        {exerciseIndex + 1}
                                      </div>
                                      <h4 className="font-semibold text-sm">{exerciseName}</h4>

                                      <div className="flex items-center gap-1 flex-wrap">
                                        {variants.map((variant) => (
                                          <Badge key={variant} variant="secondary" className="text-[10px] h-4 px-1">
                                            {variant}
                                          </Badge>
                                        ))}
                                        {exoVariant && (
                                          <Badge variant="secondary" className="text-[10px] h-4 px-1">
                                            {exoVariant}
                                          </Badge>
                                        )}
                                        <Badge variant="outline" className="text-[10px] h-4 px-1">
                                          {equipment}
                                        </Badge>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                      <span>{exerciseSets.length} séries</span>
                                      {maxWeight > 0 && <span className="font-semibold text-primary">Max: +{maxWeight}kg</span>}
                                    </div>
                                  </div>

                                  {/* Exercise Sets List */}
                                  <div className="grid grid-cols-1 gap-1.5">
                                    {exerciseSets.map((set, setIndex) => {
                                      const isWarmup = isWarmupSet(set, allTimeBest, exerciseSets);
                                      const exo = EXERCISES.find((e) => e.name.toLowerCase() === set.exerciseName.toLowerCase());
                                      const isTimeType = exo?.repType === 'time';

                                      return (
                                        <div
                                          key={set.id}
                                          className={cn(
                                            'flex items-center justify-between py-1.5 px-2.5 rounded-lg border text-xs transition-all',
                                            isWarmup
                                              ? 'border-orange-500/20 bg-orange-500/5'
                                              : 'border-border/50 bg-background/50 hover:border-border'
                                          )}
                                        >
                                          <div className="flex items-center gap-2.5">
                                            <div
                                              className={cn(
                                                'flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold',
                                                isWarmup ? 'bg-orange-500/15 text-orange-500' : 'bg-primary/10 text-primary'
                                              )}
                                            >
                                              {setIndex + 1}
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                              {isWarmup ? (
                                                <Flame className="h-3 w-3 text-orange-500" />
                                              ) : (
                                                <BicepsFlexedIcon className="h-3 w-3 text-primary" />
                                              )}
                                              <span className="font-semibold font-mono text-foreground">
                                                {formatWeight(set.weight, set.exerciseName)}
                                              </span>
                                              <span className="text-muted-foreground">×</span>
                                              <span className="font-semibold font-mono text-foreground">
                                                {set.reps}
                                                {isTimeType ? (exo?.repTypeUnit === 'minute' ? "'" : "''") : ''}
                                              </span>
                                            </div>

                                            {(set.comboName || set.comboId) && (
                                              <Badge
                                                variant="outline"
                                                className="text-[9px] h-3.5 px-1 bg-amber-500/10 text-amber-600 border-amber-500/20"
                                              >
                                                <Zap className="h-2 w-2 mr-0.5 fill-current" />
                                                {set.comboName || 'Combo'}
                                              </Badge>
                                            )}

                                            {set.estimated1RM ? (
                                              <div className="flex items-center gap-1 text-[11px] text-muted-foreground hidden sm:flex">
                                                <span>1RM:</span>
                                                <span className="font-medium text-primary">~{set.estimated1RM}kg</span>
                                              </div>
                                            ) : null}
                                          </div>

                                          <div className="text-[11px] text-muted-foreground/75 font-mono">
                                            {new Date(set.timestamp).toLocaleTimeString('fr-FR', {
                                              hour: '2-digit',
                                              minute: '2-digit',
                                            })}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>

                                  {/* Exercise summary footer bar */}
                                  <div className="flex items-center justify-between text-[11px] text-muted-foreground px-2 py-1 rounded-md bg-muted/30 border border-border/30">
                                    <div className="flex items-center gap-1">
                                      <BarChart3 className="h-3 w-3" />
                                      <span>Vol: {totalVolume.toLocaleString()}kg</span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <TrendingUp className="h-3 w-3" />
                                      <span>Moy: {avgReps} reps</span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <Trophy className="h-3 w-3 text-amber-500" />
                                      <span>Max: {formatWeight(maxWeight, exerciseName)}</span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    );
                  })}
                </Accordion>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
