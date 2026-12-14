'use client';

import { StatsExerciseSection } from '@/components/stats/stats-exercise-section';
import { StatsGlobalSection } from '@/components/stats/stats-global-section';
import { Badge } from '@/components/ui/badge';
import { useReactFormPersistence } from '@/lib/form-persistence';
import { cn } from '@/lib/utils';
import { useWorkout } from '@/lib/workout-context';
import { BarChart3, Dumbbell, Sparkles, TrendingUp } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';

export type StatsViewMode = 'global' | 'exercise';
export type TimeRange = '1w' | '2w' | '1m' | '3m' | 'all' | 'nw';

const SHORTCUT_OPTIONS: { value: TimeRange; label: string }[] = [
  { value: '1w', label: '1S' },
  { value: '2w', label: '2S' },
  { value: '1m', label: '1M' },
  { value: '3m', label: '3M' },
  { value: 'all', label: 'Tout' },
];

function filterHistoryByWeeks<T extends { timestamp: Date }>(history: T[], weeks: number): T[] {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - weeks * 7);
  return history.filter((s) => new Date(s.timestamp) >= cutoff);
}

function filterHistoryByRange<T extends { timestamp: Date }>(history: T[], range: TimeRange, customWeeks: number): T[] {
  if (range === 'all') return history;
  if (range === 'nw') return filterHistoryByWeeks(history, customWeeks);
  if (range === '1w') return filterHistoryByWeeks(history, 1);
  if (range === '2w') return filterHistoryByWeeks(history, 2);
  const now = new Date();
  const months = range === '1m' ? 1 : 3;
  const cutoff = new Date(now.getFullYear(), now.getMonth() - months, now.getDate());
  return history.filter((s) => new Date(s.timestamp) >= cutoff);
}

export function StatsView() {
  const { history, isLoading } = useWorkout();

  const { loadSavedValues, saveFormValues } = useReactFormPersistence('stats-view-mode', {
    view: 'global' as StatsViewMode,
    timeRange: 'all' as TimeRange,
    customWeeks: 4,
  });

  const [view, setView] = useState<StatsViewMode>(() => {
    const saved = loadSavedValues();
    return saved?.view === 'exercise' ? 'exercise' : 'global';
  });

  const [timeRange, setTimeRange] = useState<TimeRange>(() => {
    const saved = loadSavedValues();
    const validRanges: TimeRange[] = ['1w', '2w', '1m', '3m', 'all', 'nw'];
    return validRanges.includes(saved?.timeRange) ? saved.timeRange : 'all';
  });

  const [customWeeks, setCustomWeeks] = useState<number>(() => {
    const saved = loadSavedValues();
    return typeof saved?.customWeeks === 'number' && saved.customWeeks > 0 ? saved.customWeeks : 4;
  });

  useEffect(() => {
    saveFormValues({ view, timeRange, customWeeks });
  }, [view, timeRange, customWeeks, saveFormValues]);

  const filteredHistory = useMemo(
    () => filterHistoryByRange(history, timeRange, customWeeks),
    [history, timeRange, customWeeks]
  );

  const exerciseCount = useMemo(
    () => new Set(filteredHistory.map((s) => s.exerciseName)).size,
    [filteredHistory]
  );

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center gap-6 py-16 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20">
          <TrendingUp className="h-9 w-9 text-primary animate-pulse" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold tracking-tight">Chargement des statistiques...</h2>
          <p className="text-xs text-muted-foreground">Synchronisation de vos séances</p>
        </div>
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-6 py-16 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20">
          <TrendingUp className="h-9 w-9 text-primary" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold tracking-tight">Aucune statistique disponible</h2>
          <p className="text-xs text-muted-foreground max-w-sm">
            Enregistrez quelques séries dans la vue Log pour observer votre progression.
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
              <TrendingUp className="h-6 w-6 text-primary" />
              <span>Stats &amp; Analyse</span>
            </h1>
            <p className="text-xs text-muted-foreground">Volume, consistance et records de progression</p>
          </div>

          <Badge variant="outline" className="text-xs py-1 px-2.5 bg-primary/10 text-primary border-primary/20 font-bold">
            {exerciseCount} figure{exerciseCount > 1 ? 's' : ''}
          </Badge>
        </div>
      </div>

      {/* Period Filter Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1 rounded-xl border border-border/60 bg-muted/40 p-1">
          {SHORTCUT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setTimeRange(opt.value)}
              className={cn(
                'flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                timeRange === opt.value
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {opt.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setTimeRange('nw')}
            className={cn(
              'px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer',
              timeRange === 'nw'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Perso
          </button>
        </div>

        {timeRange === 'nw' && (
          <div className="flex items-center justify-center gap-2 py-1 px-3 bg-muted/30 rounded-lg border border-border/40 text-xs text-muted-foreground">
            <span>Afficher les</span>
            <input
              type="number"
              min={1}
              max={104}
              value={customWeeks}
              onChange={(e) => {
                const val = Math.max(1, Math.min(104, Number(e.target.value)));
                setCustomWeeks(val);
              }}
              className="w-12 h-6 rounded-md border border-border/60 px-1 text-center font-bold text-foreground bg-background text-xs"
            />
            <span>dernières semaines</span>
          </div>
        )}
      </div>

      {/* View Mode Switcher */}
      <div className="grid grid-cols-2 gap-2 p-1 bg-muted/60 rounded-xl border border-border/50">
        <button
          type="button"
          onClick={() => setView('global')}
          className={cn(
            'flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer',
            view === 'global'
              ? 'bg-background text-foreground shadow-xs font-bold'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <BarChart3 className="h-4 w-4 text-primary" />
          <span>Vue Globale</span>
        </button>

        <button
          type="button"
          onClick={() => setView('exercise')}
          className={cn(
            'flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer',
            view === 'exercise'
              ? 'bg-background text-foreground shadow-xs font-bold'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Dumbbell className="h-4 w-4 text-primary" />
          <span>Par Exercice</span>
        </button>
      </div>

      {/* Content Section */}
      <motion.div
        key={view}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        {view === 'global' ? (
          <StatsGlobalSection history={filteredHistory} />
        ) : (
          <StatsExerciseSection history={filteredHistory} />
        )}
      </motion.div>
    </div>
  );
}
