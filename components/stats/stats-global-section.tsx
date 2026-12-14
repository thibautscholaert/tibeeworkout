'use client';

import { ConsistencyHeatmap } from '@/components/consistency-heatmap';
import { ExerciseCatsRepartitionChart } from '@/components/exercise-cats-repartition-chart';
import { ExerciseTagsRepartitionChart } from '@/components/exercise-tags-repartition-chart';
import { TrainingStyleRepartitionChart } from '@/components/training-style-repartition-chart';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { WorkoutSet } from '@/lib/types';
import { cn, groupSetsByDate } from '@/lib/utils';
import { Activity, Calendar, Dumbbell, Flame, PieChart, Sparkles, Target, TrendingUp } from 'lucide-react';
import React, { useMemo, useState } from 'react';

type StatsGlobalSectionProps = {
  history: WorkoutSet[];
};

type RepartitionTab = 'categories' | 'tags' | 'styles';

export function StatsGlobalSection({ history }: StatsGlobalSectionProps) {
  const [activeTab, setActiveTab] = useState<RepartitionTab>('categories');

  // Compute aggregate stats from the history
  const globalKpis = useMemo(() => {
    const byDate = groupSetsByDate(history);
    const totalDays = byDate.size;
    const totalVolume = history.reduce((sum, s) => sum + s.weight * s.reps, 0);
    const totalReps = history.reduce((sum, s) => sum + s.reps, 0);
    const totalSets = history.length;

    return {
      totalDays,
      totalVolume,
      totalReps,
      totalSets,
    };
  }, [history]);

  return (
    <section className="flex flex-col gap-5">
      {/* Overview Stat Tiles (matching Log & History vibe) */}
      <Card className="border border-border/60 bg-gradient-to-br from-card via-card/80 to-primary/5 shadow-xs overflow-hidden">
        <CardContent className="p-3.5 space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
            <span className="uppercase tracking-wider text-[11px] flex items-center gap-1.5 text-foreground">
              <Activity className="h-3.5 w-3.5 text-primary" />
              Volume &amp; Régularité
            </span>
            <Badge variant="outline" className="text-[10px] h-4 px-1.5 font-bold">
              {globalKpis.totalDays} jour{globalKpis.totalDays > 1 ? 's' : ''} actif{globalKpis.totalDays > 1 ? 's' : ''}
            </Badge>
          </div>

          <div className="grid grid-cols-4 gap-1.5 text-center">
            <div className="p-2 rounded-lg bg-background/50 border border-border/40 shadow-2xs">
              <div className="text-base sm:text-lg font-black text-primary">{globalKpis.totalDays}</div>
              <div className="text-[10px] text-muted-foreground font-medium">Jours</div>
            </div>
            <div className="p-2 rounded-lg bg-background/50 border border-border/40 shadow-2xs">
              <div className="text-base sm:text-lg font-black text-foreground font-mono truncate">
                {globalKpis.totalVolume > 1000
                  ? `${(globalKpis.totalVolume / 1000).toFixed(1)}t`
                  : `${globalKpis.totalVolume.toLocaleString()}kg`}
              </div>
              <div className="text-[10px] text-muted-foreground font-medium">Tonnage</div>
            </div>
            <div className="p-2 rounded-lg bg-background/50 border border-border/40 shadow-2xs">
              <div className="text-base sm:text-lg font-black text-primary font-mono">{globalKpis.totalSets}</div>
              <div className="text-[10px] text-muted-foreground font-medium">Séries</div>
            </div>
            <div className="p-2 rounded-lg bg-background/50 border border-border/40 shadow-2xs">
              <div className="text-base sm:text-lg font-black text-foreground font-mono">
                {globalKpis.totalReps.toLocaleString()}
              </div>
              <div className="text-[10px] text-muted-foreground font-medium">Reps / Secs</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Consistency Section */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <div className="flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-primary" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Consistance &amp; Heatmap
            </h3>
          </div>
        </div>

        <Card className="border border-border/60 bg-card/80 shadow-xs">
          <CardHeader className="p-3.5 pb-1">
            <CardTitle className="text-sm font-semibold">Activité par semaine</CardTitle>
            <CardDescription className="text-xs">Fréquence d'entraînement dans le temps</CardDescription>
          </CardHeader>
          <CardContent className="p-3.5 pt-2">
            <ConsistencyHeatmap history={history} />
          </CardContent>
        </Card>
      </section>

      {/* Repartitions Section with Tab Switcher */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <div className="flex items-center gap-1.5">
            <PieChart className="h-4 w-4 text-primary" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Répartition du volume
            </h3>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-muted/60 rounded-xl border border-border/50">
          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={cn(
              'py-1.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer truncate',
              activeTab === 'categories'
                ? 'bg-background text-foreground shadow-xs font-bold'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Catégories
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tags')}
            className={cn(
              'py-1.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer truncate',
              activeTab === 'tags'
                ? 'bg-background text-foreground shadow-xs font-bold'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Muscles &amp; Tags
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('styles')}
            className={cn(
              'py-1.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer truncate',
              activeTab === 'styles'
                ? 'bg-background text-foreground shadow-xs font-bold'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Styles
          </button>
        </div>

        {/* Selected Repartition Content */}
        <Card className="border border-border/60 bg-card/80 shadow-xs">
          <CardHeader className="p-3.5 pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <PieChart className="h-4 w-4 text-primary" />
              <span>
                {activeTab === 'categories' && 'Répartition par catégories motrices'}
                {activeTab === 'tags' && 'Répartition par groupes musculaires (Tags)'}
                {activeTab === 'styles' && 'Répartition par styles d’entraînement'}
              </span>
            </CardTitle>
            <CardDescription className="text-xs">
              {activeTab === 'categories' && 'Poussée, tirage, statiques, gainage et jambes'}
              {activeTab === 'tags' && 'Groupes musculaires les plus ciblés par vos séries'}
              {activeTab === 'styles' && 'Callisthénie au poids de corps vs charges additionnelles'}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-3.5 pt-0">
            {activeTab === 'categories' && <ExerciseCatsRepartitionChart history={history} />}
            {activeTab === 'tags' && <ExerciseTagsRepartitionChart history={history} />}
            {activeTab === 'styles' && <TrainingStyleRepartitionChart history={history} />}
          </CardContent>
        </Card>
      </section>
    </section>
  );
}
