'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  CATEGORY_META,
  DIFFICULTY_META,
  HORIZON_META,
  evaluateMilestones,
  getMilestoneStats,
  type EvaluatedMilestone,
  type SkillCategory,
  type SkillDifficulty,
  type SkillHorizon,
} from '@/lib/milestones';
import { cn, formatWeight } from '@/lib/utils';
import { useWorkout } from '@/lib/workout-context';
import {
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Dumbbell,
  Filter,
  Flame,
  GitBranch,
  Lock,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

type ViewMode = 'timeline' | 'tree' | 'targets';

export const SKILL_FAMILIES = [
  { id: 'planche', label: 'Planche', match: (m: EvaluatedMilestone) => m.definition.id.includes('planche') },
  {
    id: 'handstand',
    label: 'Handstand & HSPU',
    match: (m: EvaluatedMilestone) => m.definition.id.includes('hs_') || m.definition.id.includes('hspu') || m.definition.id.includes('oahs'),
  },
  { id: 'front_lever', label: 'Front lever', match: (m: EvaluatedMilestone) => m.definition.id.includes('fl_') },
  { id: 'muscle_up', label: 'Muscle-up', match: (m: EvaluatedMilestone) => m.definition.id.includes('muscleup') },
  {
    id: 'pullup_oap',
    label: 'Tractions & OAP',
    match: (m: EvaluatedMilestone) => m.definition.id.includes('pull') || m.definition.id.includes('oap'),
  },
  {
    id: 'dips_rings',
    label: 'Dips & Anneaux',
    match: (m: EvaluatedMilestone) => m.definition.id.includes('dips') || m.definition.id.includes('rings_support'),
  },
  { id: 'back_lever', label: 'Back lever', match: (m: EvaluatedMilestone) => m.definition.id.includes('back_lever') },
  { id: 'human_flag', label: 'Human flag', match: (m: EvaluatedMilestone) => m.definition.id.includes('human_flag') },
  {
    id: 'lsit_vsit',
    label: 'L-sit & V-sit',
    match: (m: EvaluatedMilestone) => m.definition.id.includes('lsit') || m.definition.id.includes('vsit'),
  },
] as const;

export function MelistonesView() {
  const { history } = useWorkout();
  const [viewMode, setViewMode] = useState<ViewMode>('tree');
  const [selectedCategory, setSelectedCategory] = useState<SkillCategory | 'all'>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<SkillDifficulty | 'all'>('all');
  const [selectedSkill, setSelectedSkill] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

  // Evaluate all milestones against workout history
  const evaluatedMilestones = useMemo(() => {
    return evaluateMilestones(history);
  }, [history]);

  const stats = useMemo(() => {
    return getMilestoneStats(evaluatedMilestones);
  }, [evaluatedMilestones]);

  // Filtered milestones based on controls
  const filteredMilestones = useMemo(() => {
    return evaluatedMilestones.filter((m) => {
      if (selectedCategory !== 'all' && m.definition.category !== selectedCategory) {
        return false;
      }
      if (selectedDifficulty !== 'all' && m.definition.difficulty !== selectedDifficulty) {
        return false;
      }
      if (selectedSkill !== 'all') {
        const family = SKILL_FAMILIES.find((f) => f.id === selectedSkill);
        if (family && !family.match(m)) {
          return false;
        }
      }
      if (viewMode === 'tree') {
        if (statusFilter === 'unlocked' && m.status !== 'unlocked') {
          return false;
        }
        if (statusFilter === 'locked' && m.status !== 'locked') {
          return false;
        }
      }
      return true;
    });
  }, [evaluatedMilestones, selectedCategory, selectedDifficulty, selectedSkill, statusFilter, viewMode]);

  // Grouped by category for tree view
  const categorizedMilestones = useMemo(() => {
    const categories: SkillCategory[] = ['push', 'pull', 'statics', 'weighted'];
    const groups: { category: SkillCategory; milestones: EvaluatedMilestone[] }[] = [];

    categories.forEach((cat) => {
      if (selectedCategory !== 'all' && selectedCategory !== cat) return;
      const list = filteredMilestones.filter((m) => m.definition.category === cat).sort((a, b) => a.definition.difficulty - b.definition.difficulty);

      if (list.length > 0) {
        groups.push({ category: cat, milestones: list });
      }
    });

    return groups;
  }, [filteredMilestones, selectedCategory]);

  // Chronological timeline of unlocked skills (respects active filters)
  const timelineMilestones = useMemo(() => {
    return filteredMilestones.filter((m) => m.status === 'unlocked').sort((a, b) => (b.unlockedAt?.getTime() ?? 0) - (a.unlockedAt?.getTime() ?? 0));
  }, [filteredMilestones]);

  // Nearest locked targets sorted by user roadmap (court terme en premier !)
  const nextTargets = useMemo(() => {
    const HORIZON_ORDER: Record<string, number> = {
      court: 1,
      moyen: 2,
      long: 3,
      fondation: 4,
    };

    return filteredMilestones
      .filter((m) => m.status === 'locked')
      .sort((a, b) => {
        const orderA = HORIZON_ORDER[a.definition.horizon || 'moyen'] ?? 5;
        const orderB = HORIZON_ORDER[b.definition.horizon || 'moyen'] ?? 5;
        if (orderA !== orderB) {
          return orderA - orderB;
        }
        // Then by progress descending, then by difficulty ascending
        if (b.progressPercent !== a.progressPercent) {
          return b.progressPercent - a.progressPercent;
        }
        return a.definition.difficulty - b.definition.difficulty;
      });
  }, [filteredMilestones]);

  return (
    <div className="flex flex-col gap-5 pb-12">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-md pt-2 pb-1 border-b border-border/40">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Trophy className="h-6 w-6 text-amber-500" />
              <span>Milestones & Skills</span>
            </h1>
            <p className="text-xs text-muted-foreground">Progression & déblocage de figures de callisthénie</p>
          </div>

          <Badge variant="outline" className="text-xs py-1 px-2.5 bg-amber-500/10 text-amber-600 border-amber-500/30 gap-1 font-semibold">
            <Star className="h-3.5 w-3.5 fill-current" />
            <span>{stats.earnedPoints.toLocaleString()} XP</span>
          </Badge>
        </div>
      </div>

      {/* Hero Overview Card */}
      <Card className="border border-border/60 bg-gradient-to-br from-card via-card/80 to-primary/5 shadow-xs overflow-hidden relative">
        <div className="absolute top-0 right-0 p-6 opacity-10 pointer-events-none">
          <Trophy className="h-28 w-28 text-primary" />
        </div>

        <CardContent className="p-4 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-foreground">{stats.unlockedCount}</span>
                <span className="text-sm font-semibold text-muted-foreground">/ {stats.total} figures débloquées</span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">{stats.percent}% de l’arbre de compétences complété</p>
            </div>

            <div className="flex flex-col items-end">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Score de Maîtrise</div>
              <div className="text-lg font-bold text-primary">
                {stats.earnedPoints} <span className="text-xs text-muted-foreground font-normal">/ {stats.totalPoints} pts</span>
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="h-2.5 w-full bg-muted/60 rounded-full overflow-hidden p-0.5 border border-border/40">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary via-purple-500 to-amber-500 transition-all duration-500"
                style={{ width: `${Math.max(5, stats.percent)}%` }}
              />
            </div>
          </div>

          {/* Difficulty Tiers Breakdown */}
          <div className="grid grid-cols-5 gap-1.5 pt-1">
            {([1, 2, 3, 4, 5] as SkillDifficulty[]).map((diff) => {
              const meta = DIFFICULTY_META[diff];
              const diffStats = stats.countByDifficulty[diff];
              const isSelected = selectedDifficulty === diff;

              return (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setSelectedDifficulty(isSelected ? 'all' : diff)}
                  className={cn(
                    'flex flex-col items-center justify-center py-1.5 px-1 rounded-lg border transition-all text-center cursor-pointer',
                    meta.bgColor,
                    meta.borderColor,
                    isSelected ? 'ring-2 ring-primary ring-offset-1 font-semibold' : 'opacity-85 hover:opacity-100'
                  )}
                >
                  <span className={cn('text-[10px] font-bold leading-none truncate max-w-full', meta.color)}>{meta.label}</span>
                  <span className="text-xs font-extrabold mt-1 text-foreground">
                    {diffStats.unlocked}/{diffStats.total}
                  </span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* View Mode Switcher */}
      <div className="grid grid-cols-3 gap-1.5 p-1 bg-muted/60 rounded-xl border border-border/50">
        <button
          type="button"
          onClick={() => setViewMode('tree')}
          className={cn(
            'flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer',
            viewMode === 'tree' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <GitBranch className="h-3.5 w-3.5 text-primary" />
          <span>Arbre (Skills)</span>
        </button>

        <button
          type="button"
          onClick={() => setViewMode('timeline')}
          className={cn(
            'flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer',
            viewMode === 'timeline' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Clock className="h-3.5 w-3.5 text-amber-500" />
          <span>Timeline ({timelineMilestones.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setViewMode('targets')}
          className={cn(
            'flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer',
            viewMode === 'targets' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Target className="h-3.5 w-3.5 text-emerald-500" />
          <span>Objectifs ({nextTargets.length})</span>
        </button>
      </div>

      {/* Filter Chips Bar */}
      <div className="flex flex-col gap-2">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs no-scrollbar">
          <Button
            variant={selectedCategory === 'all' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSelectedCategory('all')}
            className="h-7 text-xs rounded-full px-3"
          >
            Tous
          </Button>
          {(['push', 'pull', 'statics', 'weighted'] as SkillCategory[]).map((cat) => {
            const meta = CATEGORY_META[cat];
            const isSelected = selectedCategory === cat;
            return (
              <Button
                key={cat}
                variant={isSelected ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedCategory(isSelected ? 'all' : cat)}
                className="h-7 text-xs rounded-full px-2.5 gap-1 shrink-0"
              >
                <span>{meta.icon}</span>
                <span>{meta.label}</span>
              </Button>
            );
          })}
        </div>

        {/* Discreet Skill Family Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 text-xs">
          <span className="text-[11px] font-semibold text-muted-foreground shrink-0 flex items-center gap-1 pl-0.5">
            <Sparkles className="h-3 w-3 text-primary" />
            <span>Figure :</span>
          </span>

          <button
            type="button"
            onClick={() => setSelectedSkill('all')}
            className={cn(
              'px-2.5 py-1 rounded-md text-[11px] font-medium transition-all shrink-0 cursor-pointer',
              selectedSkill === 'all'
                ? 'bg-foreground text-background font-bold shadow-2xs'
                : 'bg-muted/40 text-muted-foreground hover:bg-muted/70 hover:text-foreground'
            )}
          >
            Toutes
          </button>

          {SKILL_FAMILIES.map((skill) => {
            const isSelected = selectedSkill === skill.id;
            return (
              <button
                key={skill.id}
                type="button"
                onClick={() => setSelectedSkill(isSelected ? 'all' : skill.id)}
                className={cn(
                  'px-2.5 py-1 rounded-md text-[11px] font-medium transition-all shrink-0 cursor-pointer border',
                  isSelected
                    ? 'bg-primary text-primary-foreground border-primary font-bold shadow-2xs'
                    : 'bg-card/60 border-border/40 text-muted-foreground hover:bg-accent hover:text-foreground'
                )}
              >
                <span>{skill.label}</span>
              </button>
            );
          })}
        </div>

        {viewMode !== 'timeline' && viewMode !== 'targets' && (
          <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
            <div className="flex items-center gap-1">
              <Filter className="h-3.5 w-3.5" />
              <span>Statut :</span>
              <button
                type="button"
                onClick={() => setStatusFilter(statusFilter === 'all' ? 'unlocked' : statusFilter === 'unlocked' ? 'locked' : 'all')}
                className="font-medium underline cursor-pointer text-foreground"
              >
                {statusFilter === 'all' ? 'Tous' : statusFilter === 'unlocked' ? 'Débloqués uniquement' : 'Verrouillés uniquement'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              {selectedSkill !== 'all' && (
                <button type="button" onClick={() => setSelectedSkill('all')} className="text-xs text-primary hover:underline cursor-pointer">
                  Effacer figure
                </button>
              )}
              {selectedDifficulty !== 'all' && (
                <button type="button" onClick={() => setSelectedDifficulty('all')} className="text-xs text-primary hover:underline cursor-pointer">
                  Effacer difficulté
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* VIEW A: 🕒 TIMELINE VIEW */}
      {viewMode === 'timeline' && (
        <div className="space-y-4">
          {timelineMilestones.length === 0 ? (
            <div className="text-center py-12 space-y-2 border border-dashed rounded-xl p-6">
              <Trophy className="h-10 w-10 text-muted-foreground/50 mx-auto" />
              <h3 className="font-semibold text-base">Aucun skill débloqué</h3>
              <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                {selectedSkill !== 'all'
                  ? 'Aucun jalon débloqué pour la figure sélectionnée.'
                  : selectedCategory !== 'all'
                    ? `Aucun jalon débloqué dans la catégorie "${CATEGORY_META[selectedCategory].label}".`
                    : 'Commencez à enregistrer vos séances de callisthénie pour débloquer automatiquement vos premiers jalons chronologiques !'}
              </p>
              {(selectedCategory !== 'all' || selectedSkill !== 'all' || selectedDifficulty !== 'all') && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSelectedSkill('all');
                    setSelectedDifficulty('all');
                  }}
                  className="mt-2 text-xs"
                >
                  Réinitialiser les filtres
                </Button>
              )}
            </div>
          ) : (
            <div className="relative pl-6 space-y-6 before:absolute before:bottom-0 before:top-2 before:left-[11px] before:w-[2px] before:bg-gradient-to-b before:from-primary before:via-amber-500 before:to-muted-foreground/20">
              {timelineMilestones.map((milestone) => {
                const def = milestone.definition;
                const diffMeta = DIFFICULTY_META[def.difficulty];
                const dateStr = milestone.unlockedAt
                  ? milestone.unlockedAt.toLocaleDateString('fr-FR', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })
                  : '';

                return (
                  <div key={def.id} className="relative group">
                    {/* Node Dot */}
                    <div className="absolute -left-[30px] top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-background border-2 border-primary shadow-xs">
                      <span className="text-xs">{def.iconSymbol}</span>
                    </div>

                    <Card className="border border-border/60 bg-card/80 shadow-xs hover:border-primary/40 transition-all">
                      <CardContent className="p-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h3 className="font-bold text-sm text-foreground">{def.title}</h3>
                              <Badge
                                variant="outline"
                                className={cn('text-[10px] h-4 px-1.5 font-bold', diffMeta.bgColor, diffMeta.color, diffMeta.borderColor)}
                              >
                                {diffMeta.label}
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">{def.description}</p>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="flex items-center gap-1 text-[11px] font-semibold text-primary">
                              <Calendar className="h-3 w-3" />
                              <span>{dateStr}</span>
                            </div>
                          </div>
                        </div>

                        {/* Unlocked Set Details */}
                        {milestone.unlockedSet && (
                          <div className="flex items-center justify-between text-xs bg-muted/40 rounded-md px-2.5 py-1.5 border border-border/40">
                            <div className="flex items-center gap-1.5">
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                              <span className="font-medium">{milestone.unlockedSet.exerciseName}</span>
                              <Badge variant="outline" className="text-[10px] h-4 px-1">
                                {milestone.unlockedSet.equipment}
                              </Badge>
                            </div>

                            <div className="font-mono font-semibold">
                              {formatWeight(milestone.unlockedSet.weight, milestone.unlockedSet.exerciseName)} × {milestone.unlockedSet.reps}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW B: 🌳 SKILL TREE VIEW */}
      {viewMode === 'tree' && (
        <div className="space-y-6">
          {categorizedMilestones.map((group) => {
            const catMeta = CATEGORY_META[group.category];
            const unlockedInCat = group.milestones.filter((m) => m.status === 'unlocked').length;

            return (
              <div key={group.category} className="space-y-3">
                {/* Category Header */}
                <div className="flex items-center justify-between border-b border-border/50 pb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{catMeta.icon}</span>
                    <h2 className="font-bold text-base tracking-tight">{catMeta.label}</h2>
                  </div>
                  <Badge variant="secondary" className="text-xs">
                    {unlockedInCat} / {group.milestones.length} débloqués
                  </Badge>
                </div>

                {/* Milestones in this category */}
                <div className="grid grid-cols-1 gap-2.5">
                  {group.milestones.map((milestone) => {
                    const def = milestone.definition;
                    const diffMeta = DIFFICULTY_META[def.difficulty];
                    const isUnlocked = milestone.status === 'unlocked';

                    return (
                      <Card
                        key={def.id}
                        className={cn(
                          'border transition-all relative overflow-hidden',
                          isUnlocked
                            ? 'border-emerald-500/30 bg-gradient-to-r from-emerald-500/5 via-card to-card hover:border-emerald-500/50'
                            : 'border-border/60 bg-card/40 opacity-90 hover:opacity-100 hover:border-border'
                        )}
                      >
                        <CardContent className="p-3.5 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5">
                              {/* Status Icon */}
                              <div
                                className={cn(
                                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold border',
                                  isUnlocked
                                    ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30'
                                    : 'bg-muted text-muted-foreground border-border/50'
                                )}
                              >
                                {isUnlocked ? def.iconSymbol : <Lock className="h-4 w-4" />}
                              </div>

                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <h3 className={cn('font-bold text-sm leading-tight', isUnlocked ? 'text-foreground' : 'text-muted-foreground')}>
                                    {def.title}
                                  </h3>
                                  <Badge
                                    variant="outline"
                                    className={cn('text-[10px] h-4 px-1.5 font-bold', diffMeta.bgColor, diffMeta.color, diffMeta.borderColor)}
                                  >
                                    {diffMeta.label}
                                  </Badge>
                                  {def.horizon && (
                                    <Badge
                                      variant="outline"
                                      className={cn('text-[10px] h-4 px-1.5 font-semibold', HORIZON_META[def.horizon].badgeColor)}
                                    >
                                      {HORIZON_META[def.horizon].label}
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-xs text-muted-foreground leading-snug">{def.description}</p>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <span className="text-[11px] font-bold text-amber-500">+{diffMeta.points} pts</span>
                            </div>
                          </div>

                          {/* Unlocked Details OR Progress Towards Lock */}
                          {isUnlocked ? (
                            <div className="flex items-center justify-between text-xs bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 rounded-md px-2.5 py-1.5 border border-emerald-500/20 font-medium">
                              <div className="flex items-center gap-1.5">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                                <span>
                                  Débloqué le{' '}
                                  {milestone.unlockedAt?.toLocaleDateString('fr-FR', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                  })}
                                </span>
                              </div>
                              {milestone.unlockedSet && (
                                <span className="font-mono font-semibold">
                                  {formatWeight(milestone.unlockedSet.weight, milestone.unlockedSet.exerciseName)} × {milestone.unlockedSet.reps}
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="space-y-1 pt-1">
                              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                                <span>
                                  {milestone.currentBest ? (
                                    <>
                                      Record actuel :{' '}
                                      <span className="font-semibold text-foreground font-mono">
                                        {formatWeight(milestone.currentBest.weight, milestone.currentBest.set.exerciseName)} ×{' '}
                                        {milestone.currentBest.reps}
                                      </span>
                                    </>
                                  ) : (
                                    'Pas encore tenté'
                                  )}
                                </span>
                                <span className="font-semibold">{milestone.progressPercent}%</span>
                              </div>
                              <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-primary/70 rounded-full transition-all duration-300"
                                  style={{ width: `${milestone.progressPercent}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW C: 🎯 PROCHAINS OBJECTIFS */}
      {viewMode === 'targets' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <p className="text-xs text-muted-foreground">
              Voici vos figures et paliers cibles les plus proches à débloquer en fonction de vos performances actuelles :
            </p>
          </div>

          {nextTargets.length === 0 ? (
            <div className="text-center py-12 space-y-2 border border-dashed rounded-xl p-6">
              <Sparkles className="h-10 w-10 text-amber-500 mx-auto" />
              <h3 className="font-semibold text-base">Aucun objectif verrouillé</h3>
              <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                {selectedSkill !== 'all'
                  ? 'Tous les objectifs pour cette figure sont déjà débloqués !'
                  : selectedCategory !== 'all'
                    ? `Toutes les figures de la catégorie "${CATEGORY_META[selectedCategory].label}" sont déjà débloquées !`
                    : 'Toutes les figures répertoriées sont déjà accomplies !'}
              </p>
              {(selectedCategory !== 'all' || selectedSkill !== 'all' || selectedDifficulty !== 'all') && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSelectedSkill('all');
                    setSelectedDifficulty('all');
                  }}
                  className="mt-2 text-xs"
                >
                  Réinitialiser les filtres
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5">
              {nextTargets.map((milestone) => {
                const def = milestone.definition;
                const diffMeta = DIFFICULTY_META[def.difficulty];
                const catMeta = CATEGORY_META[def.category];

                return (
                  <Card key={def.id} className="border border-border/60 bg-card/60 shadow-xs hover:border-primary/40 transition-all">
                    <CardContent className="p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground text-sm border border-border/50">
                            {def.iconSymbol}
                          </div>
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h3 className="font-bold text-sm">{def.title}</h3>
                              <Badge
                                variant="outline"
                                className={cn('text-[10px] h-4 px-1.5 font-bold', diffMeta.bgColor, diffMeta.color, diffMeta.borderColor)}
                              >
                                {diffMeta.label}
                              </Badge>
                              {def.horizon && (
                                <Badge variant="outline" className={cn('text-[10px] h-4 px-1.5 font-semibold', HORIZON_META[def.horizon].badgeColor)}>
                                  {HORIZON_META[def.horizon].label}
                                </Badge>
                              )}
                              <Badge variant="secondary" className="text-[10px] h-4 px-1.5">
                                {catMeta.label}
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">{def.description}</p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-xs font-bold text-amber-500">+{diffMeta.points} pts</span>
                        </div>
                      </div>

                      {/* Progress indicator */}
                      <div className="space-y-1 bg-muted/30 rounded-md p-2 border border-border/40">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">
                            {milestone.currentBest ? (
                              <>
                                Meilleur log :{' '}
                                <span className="font-semibold text-foreground font-mono">
                                  {formatWeight(milestone.currentBest.weight, milestone.currentBest.set.exerciseName)} × {milestone.currentBest.reps}
                                </span>
                              </>
                            ) : (
                              'Non commencé'
                            )}
                          </span>
                          <span className="font-bold text-primary">{milestone.progressPercent}%</span>
                        </div>
                        <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-primary to-amber-500 rounded-full transition-all duration-300"
                            style={{ width: `${Math.max(3, milestone.progressPercent)}%` }}
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export const MilestonesView = MelistonesView;
