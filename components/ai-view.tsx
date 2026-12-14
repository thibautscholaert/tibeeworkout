'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { DIFFICULTY_META, evaluateMilestones, type EvaluatedMilestone } from '@/lib/milestones';
import type { Profile, Program, WorkoutSet } from '@/lib/types';
import { useProfile } from '@/lib/use-profile';
import { cn, formatWeight, getDayLabel, groupSetsByDate, groupSetsByWeek } from '@/lib/utils';
import { useWorkout } from '@/lib/workout-context';
import {
  Bot,
  Calendar,
  Check,
  ClipboardList,
  Copy,
  Dumbbell,
  ExternalLink,
  Flame,
  Moon,
  Sparkles,
  Star,
  Target,
  Trophy,
  User,
  Zap,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

// ── Models & constants ────────────────────────────────────────────────────────

type AiProvider = 'chatgpt' | 'gemini';

const CHATGPT_PROJECT_URL = 'https://chatgpt.com/g/g-p-69c65f20f83c8191989c470b34aa8807-workout/project';
const GEMINI_APP_URL = 'https://gemini.google.com/app';

const DAYS_OF_WEEK = [
  { key: 'Lun', label: 'Lundi' },
  { key: 'Mar', label: 'Mardi' },
  { key: 'Mer', label: 'Mercredi' },
  { key: 'Jeu', label: 'Jeudi' },
  { key: 'Ven', label: 'Vendredi' },
  { key: 'Sam', label: 'Samedi' },
  { key: 'Dim', label: 'Dimanche' },
] as const;

type DayKey = (typeof DAYS_OF_WEEK)[number]['key'];
type DayStatus = 'workout' | 'rest';

const SCHEDULE_LS_KEY = 'ai-weekly-schedule-v2';
const PROVIDER_LS_KEY = 'ai-preferred-provider';

function loadStoredSchedule(): Record<DayKey, DayStatus> {
  const defaultSchedule: Record<DayKey, DayStatus> = {
    Lun: 'workout',
    Mar: 'rest',
    Mer: 'workout',
    Jeu: 'workout',
    Ven: 'rest',
    Sam: 'workout',
    Dim: 'rest',
  };

  if (typeof window === 'undefined') return defaultSchedule;
  try {
    const raw = localStorage.getItem(SCHEDULE_LS_KEY);
    if (!raw) return defaultSchedule;
    return { ...defaultSchedule, ...JSON.parse(raw) };
  } catch {
    return defaultSchedule;
  }
}

function loadStoredProvider(): AiProvider {
  if (typeof window === 'undefined') return 'gemini';
  try {
    const raw = localStorage.getItem(PROVIDER_LS_KEY);
    return raw === 'chatgpt' ? 'chatgpt' : 'gemini';
  } catch {
    return 'gemini';
  }
}

// ── Text Formatters ───────────────────────────────────────────────────────────

function formatSessionText(sets: WorkoutSet[]): string {
  if (sets.length === 0) return 'Aucune série enregistrée.';

  const byExercise = new Map<string, WorkoutSet[]>();
  for (const s of sets) {
    const arr = byExercise.get(s.exerciseName) ?? [];
    arr.push(s);
    byExercise.set(s.exerciseName, arr);
  }

  return Array.from(byExercise.entries())
    .map(([name, exSets]) => {
      const lines = exSets
        .map((s) => {
          const w = s.weight === 0 ? 'BW' : `+${s.weight}kg`;
          const v = s.variants && s.variants.length > 0 ? ` (${s.variants.join(',')})` : '';
          const exoV = s.exoVariant ? ` [${s.exoVariant}]` : '';
          return `${w} × ${s.reps}${v}${exoV}`;
        })
        .join(', ');
      return `- ${name} : ${lines}`;
    })
    .join('\n');
}

function formatWeekText(sets: WorkoutSet[]): string {
  if (sets.length === 0) return 'Aucune séance cette semaine.';

  const byDate = groupSetsByDate(sets);
  return Array.from(byDate.entries())
    .sort((a, b) => new Date(a[0]).getTime() - new Date(b[0]).getTime())
    .map(([dateStr, daySets]) => {
      const label = getDayLabel(new Date(dateStr));
      return `### ${label} (${new Date(dateStr).toLocaleDateString('fr-FR')})\n${formatSessionText(daySets)}`;
    })
    .join('\n\n');
}

function formatProgramText(program: Program): string {
  return program.sessions
    .map((session) => {
      const exercises = session.blocs
        .flatMap((b) => b.exercises)
        .map((e) => {
          let line = `- ${e.exerciseName} : ${e.sets}×${e.reps}`;
          if (e.charge) line += ` @${e.charge}`;
          if (e.notes) line += ` (${e.notes})`;
          return line;
        })
        .join('\n');
      return `### Session ${session.session} (${session.day})\n${exercises}`;
    })
    .join('\n\n');
}

function formatProfileText(profile: Profile | null): string {
  if (!profile) return '- Données de profil non renseignées.';

  let ageStr = '';
  if (profile.dob) {
    const birthDate = new Date(profile.dob);
    if (!isNaN(birthDate.getTime())) {
      const ageDiffMs = Date.now() - birthDate.getTime();
      const ageDate = new Date(ageDiffMs);
      const age = Math.abs(ageDate.getUTCFullYear() - 1970);
      ageStr = ` (${age} ans)`;
    }
  }

  return (
    `- Nom : ${profile.name || 'Athlète'}\n` +
    `- Date de naissance : ${profile.dob || 'Non précisée'}${ageStr}\n` +
    `- Poids de corps : ${profile.weight ? `${profile.weight} kg` : 'Non renseigné'}\n` +
    `- Taille : ${profile.size || 'Non renseignée'}\n` +
    `- Discipline : Callisthénie, Gymnastique & Street Lifting`
  );
}

function formatMilestonesText(evaluated: EvaluatedMilestone[]): { unlockedText: string; targetsText: string } {
  const unlocked = evaluated
    .filter((m) => m.status === 'unlocked')
    .sort((a, b) => (b.unlockedAt?.getTime() ?? 0) - (a.unlockedAt?.getTime() ?? 0));

  const HORIZON_ORDER: Record<string, number> = {
    court: 1,
    moyen: 2,
    long: 3,
    fondation: 4,
  };

  const locked = evaluated
    .filter((m) => m.status === 'locked')
    .sort((a, b) => {
      const orderA = HORIZON_ORDER[a.definition.horizon || 'moyen'] ?? 5;
      const orderB = HORIZON_ORDER[b.definition.horizon || 'moyen'] ?? 5;
      if (orderA !== orderB) return orderA - orderB;
      return b.progressPercent - a.progressPercent;
    });

  const unlockedLines =
    unlocked.length > 0
      ? unlocked
          .map((m) => {
            const def = m.definition;
            const diff = DIFFICULTY_META[def.difficulty].label;
            const date = m.unlockedAt ? ` [Débloqué le ${m.unlockedAt.toLocaleDateString('fr-FR')}]` : '';
            let perf = '';
            if (m.unlockedSet) {
              perf = ` : ${formatWeight(m.unlockedSet.weight, m.unlockedSet.exerciseName)} × ${m.unlockedSet.reps}`;
            }
            return `- ${def.title} (Niv. ${def.difficulty} - ${diff})${perf}${date}`;
          })
          .join('\n')
      : 'Aucun milestone débloqué pour le moment.';

  const targetLines =
    locked.length > 0
      ? locked
          .slice(0, 10)
          .map((m) => {
            const def = m.definition;
            const diff = DIFFICULTY_META[def.difficulty].label;
            const horizonLabel =
              def.horizon === 'court'
                ? '[COURT TERME] '
                : def.horizon === 'moyen'
                  ? '[MOYEN TERME] '
                  : def.horizon === 'long'
                    ? '[LONG TERME] '
                    : '';
            let current = 'Non commencé';
            if (m.currentBest) {
              current = `Record actuel: ${formatWeight(m.currentBest.weight, m.currentBest.set.exerciseName)} × ${m.currentBest.reps} (${m.progressPercent}%)`;
            }
            return `- ${horizonLabel}${def.title} (Niv. ${def.difficulty} - ${diff}) ➔ ${current}`;
          })
          .join('\n')
      : 'Tous les objectifs actuels sont débloqués !';

  return { unlockedText: unlockedLines, targetsText: targetLines };
}

// ── Components ────────────────────────────────────────────────────────────────

interface ActionCardProps {
  title: string;
  description: string;
  badge?: string;
  icon?: React.ReactNode;
  prompt: string;
  provider: AiProvider;
}

function ActionCard({ title, description, badge, icon, prompt, provider }: ActionCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      toast.success('Prompt copié dans le presse-papier !');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Erreur lors de la copie');
    }
  };

  const handleCopyAndOpen = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      toast.success(`Prompt copié ! Ouverture de ${provider === 'gemini' ? 'Gemini' : 'ChatGPT'}...`);
      const targetUrl = provider === 'gemini' ? GEMINI_APP_URL : CHATGPT_PROJECT_URL;
      window.open(targetUrl, '_blank');
    } catch {
      toast.error('Erreur lors de la copie');
    }
  };

  return (
    <Card className="border border-border/60 bg-card/80 shadow-xs hover:border-primary/40 transition-all">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            {icon && <div className="mt-0.5 text-primary">{icon}</div>}
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-sm leading-tight text-foreground">{title}</h3>
                {badge && (
                  <Badge variant="secondary" className="text-[10px] h-4 px-1.5 font-medium">
                    {badge}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 pt-1">
          <Button variant="outline" size="sm" onClick={handleCopy} className="h-8 text-xs gap-1.5 px-3">
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copié' : 'Copier'}</span>
          </Button>

          <Button size="sm" onClick={handleCopyAndOpen} className="h-8 text-xs flex-1 gap-1.5 font-medium">
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Copier &amp; Ouvrir {provider === 'gemini' ? 'Gemini' : 'ChatGPT'}</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Main View ─────────────────────────────────────────────────────────────────

export function AiView() {
  const { history, workoutPrograms } = useWorkout();
  const { profile } = useProfile();

  const [provider, setProvider] = useState<AiProvider>('gemini');
  const [schedule, setSchedule] = useState<Record<DayKey, DayStatus>>(loadStoredSchedule);
  const [selectedSkillTarget, setSelectedSkillTarget] = useState<string>('90° Bent Arm HSPU');

  useEffect(() => {
    setProvider(loadStoredProvider());
    setSchedule(loadStoredSchedule());
  }, []);

  const handleProviderChange = (p: AiProvider) => {
    setProvider(p);
    localStorage.setItem(PROVIDER_LS_KEY, p);
  };

  const toggleDayStatus = (key: DayKey) => {
    setSchedule((prev) => {
      const current = prev[key];
      const nextStatus: DayStatus = current === 'workout' ? 'rest' : 'workout';
      const updated = { ...prev, [key]: nextStatus };
      localStorage.setItem(SCHEDULE_LS_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  // Evaluate milestones
  const evaluatedMilestones = useMemo(() => evaluateMilestones(history), [history]);

  // Sets for today and this week
  const todaySets = useMemo(() => {
    const today = new Date().toDateString();
    return history.filter((s) => new Date(s.timestamp).toDateString() === today);
  }, [history]);

  const thisWeekSets = useMemo(() => {
    const byWeek = groupSetsByWeek(history);
    const sorted = Array.from(byWeek.entries()).sort((a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime());
    return sorted.length > 0 ? sorted[0][1] : [];
  }, [history]);

  const isCurrentWeek = useMemo(() => {
    if (thisWeekSets.length === 0) return false;
    const now = new Date();
    const dayOfWeek = now.getDay() === 0 ? 6 : now.getDay() - 1;
    const monday = new Date(now);
    monday.setDate(now.getDate() - dayOfWeek);
    monday.setHours(0, 0, 0, 0);
    const mostRecent = new Date(Math.max(...thisWeekSets.map((s) => new Date(s.timestamp).getTime())));
    return mostRecent >= monday;
  }, [thisWeekSets]);

  // Format strings
  const todayText = formatSessionText(todaySets);
  const weekText = formatWeekText(thisWeekSets);
  const profileText = formatProfileText(profile);
  const { unlockedText, targetsText } = formatMilestonesText(evaluatedMilestones);

  // Schedule summary
  const workoutDaysCount = Object.values(schedule).filter((s) => s === 'workout').length;
  const restDaysCount = 7 - workoutDaysCount;

  const scheduleText =
    `[PLANNING DE LA SEMAINE (ENTRAÎNEMENT & REPOS)]\n` +
    DAYS_OF_WEEK.map((d) => `- ${d.label} : ${schedule[d.key] === 'workout' ? '💪 Entraînement' : '💤 Repos'}`).join(
      '\n'
    ) +
    `\nTotal : ${workoutDaysCount} jours d'entraînement, ${restDaysCount} jours de repos.\n\n`;

  const dateHeader = `Nous sommes le ${new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })}.\n\n`;

  const athleteRoadmapText =
    `[FEUILLE DE ROUTE CIBLÉE DE L'ATHLÈTE (ROADMAP)]\n` +
    `- Objectifs Principaux : Handstand & variantes, Straddle Planche, Front Lever\n` +
    `- Court terme : Améliorer les 90° HSPU (actuellement max 2 singles), Planche Advanced Tuck, Front Lever Advanced Tuck / Straddle, Maintenir la force aux anneaux\n` +
    `- Moyen terme : 90° HSPU multi-reps (2+ reps enchaînées), Straddle Planche (3s à 5s), Front Lever complet (3s)\n` +
    `- Long terme : One Arm Pull-Up (OAP), Full Planche, Full Planche Push-Up, One Arm Handstand (OAHS), Human Flag\n\n`;

  // ── Prompt 1: Export Complet Performances & Profil ────────────────────────────
  const exportProfilePrompt =
    `@coach\n\n` +
    dateHeader +
    `[FICHE ATHLÈTE - PROFIL BIOMÉTRIQUE]\n${profileText}\n\n` +
    scheduleText +
    athleteRoadmapText +
    `[COMPÉTENCES CALLISTHÉNIE VALIDÉES (PERFORMANCES / PRs)]\n${unlockedText}\n\n` +
    `[OBJECTIFS PRIORITAIRES EN COURS]\n${targetsText}\n\n` +
    `[INSTRUCTION POUR LE COACH]\n` +
    `Voici ma fiche d'athlète complète et à jour. Analyse mes forces, mon ratio de force relative, et mes points de blocage potentiels par rapport à ma feuille de route. ` +
    `Garde ces données comme socle de référence pour orienter mes programmations futures.`;

  // ── Prompt 2: Ajustement de programme hebdomadaire ─────────────────────────────
  const programAdjustmentPrompt =
    `@coach\n\n` +
    dateHeader +
    `[PROFIL RAPIDE]\n${profileText}\n\n` +
    scheduleText +
    athleteRoadmapText +
    (workoutPrograms.length > 0
      ? `[PROGRAMME EN COURS]\n${formatProgramText(workoutPrograms[0])}\n\n`
      : '') +
    `[SÉANCES RÉALISÉES CETTE SEMAINE (${isCurrentWeek ? 'Semaine en cours' : 'Semaine dernière'})]\n${weekText}\n\n` +
    `[OBJECTIFS EN COURS]\n${targetsText}\n\n` +
    `[DEMANDE D'AJUSTEMENT]\n` +
    `En te basant sur mes séances réellement effectuées cette semaine, ma fatigue musculaire/nerveuse accumulée et mon planning de disponibilité (${workoutDaysCount} jours d'entraînement, ${restDaysCount} jours de repos), propose-moi un ajustement précis du programme pour la semaine prochaine.\n` +
    `Détaille pour chaque jour d'entraînement la structure des blocs, les exercices, les variantes, les séries, répétitions et charges/RPE cibles, tout en optimisant la surcompensation sur mes jours de repos.`;

  // ── Prompt 3: Analyse de la séance du jour ────────────────────────────────────
  const todayDebriefPrompt =
    `@coach\n\n` +
    dateHeader +
    `[PROFIL ATHLÈTE]\n${profileText}\n\n` +
    `[SÉANCE RÉALISÉE AUJOURD'HUI]\n${todayText}\n\n` +
    scheduleText +
    `[DEMANDE DE DEBRIEF]\n` +
    `Analyse ma séance d'aujourd'hui : volume, intensité relative, équilibre agoniste/antagoniste. ` +
    `Donne-moi tes retours concrets et indique-moi ce que je dois cibler pour ma récupération d'ici ma prochaine séance.`;

  // ── Prompt 4: Bilan Semaine ───────────────────────────────────────────────────
  const weeklyReviewPrompt =
    `@coach\n\n` +
    dateHeader +
    `[PROFIL ATHLÈTE]\n${profileText}\n\n` +
    `[BILAN SEMAINE (${isCurrentWeek ? 'Semaine en cours' : 'Semaine passée'})]\n${weekText}\n\n` +
    scheduleText +
    `[DEMANDE D'ANALYSE]\n` +
    `Fais une analyse critique de ma semaine d'entraînement : régularité, volume total par patron de mouvement (poussée verticale/horizontale, tirage, statiques), et donne-moi tes recommandations clés pour progresser.`;

  // ── Prompt 5: Focus progression skill ─────────────────────────────────────────
  const skillFocusPrompt =
    `@coach\n\n` +
    dateHeader +
    `[PROFIL ATHLÈTE]\n${profileText}\n\n` +
    `[OBJECTIF SKILL CIBLÉ : ${selectedSkillTarget}]\n\n` +
    scheduleText +
    `[ACQUIS ET PALIERS DÉJÀ DÉBLOQUÉS]\n${unlockedText}\n\n` +
    `[DEMANDE D'ASSISTANCE TECHNIQUE]\n` +
    `Mon objectif prioritaire est de débloquer ou perfectionner : "${selectedSkillTarget}".\n` +
    `En te basant sur mes compétences validées et mes ${workoutDaysCount} jours d'entraînement par semaine, propose-moi un protocole d'assistance spécifique : ` +
    `les meilleurs exercices accessoires, le tempo d'exécution, la fréquence optimale dans la semaine, et les repères techniques clés pour franchir ce palier sans blessure.`;

  return (
    <div className="flex flex-col gap-5 pb-12">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-md pt-2 pb-1 border-b border-border/40">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Sparkles className="h-6 w-6 text-primary" />
              <span>AI Coach Assistant</span>
            </h1>
            <p className="text-xs text-muted-foreground">Prompts contextualisés @coach prêts à copier</p>
          </div>

          <Badge variant="outline" className="text-xs py-1 px-2.5 bg-primary/10 text-primary border-primary/20 gap-1 font-semibold">
            <span>@coach</span>
          </Badge>
        </div>
      </div>

      {/* AI Model Switcher (Gemini vs ChatGPT - Compact) */}
      <div className="flex items-center justify-between px-3 py-1.5 rounded-xl border border-border/60 bg-muted/30">
        <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
          Plateforme IA
        </span>

        <div className="flex items-center p-0.5 bg-background rounded-lg border border-border/60 shadow-2xs">
          <button
            type="button"
            onClick={() => handleProviderChange('gemini')}
            className={cn(
              'flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer',
              provider === 'gemini'
                ? 'bg-sky-500 text-white shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Sparkles className="h-3 w-3" />
            <span>Gemini</span>
          </button>

          <button
            type="button"
            onClick={() => handleProviderChange('chatgpt')}
            className={cn(
              'flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer',
              provider === 'chatgpt'
                ? 'bg-emerald-500 text-white shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Bot className="h-3 w-3" />
            <span>ChatGPT</span>
          </button>
        </div>
      </div>

      {/* Weekly Schedule: Horizontal Gauge with Workout vs Rest */}
      <Card className="border border-border/60 bg-card/80 shadow-xs overflow-hidden">
        <CardContent className="p-3 space-y-2.5">
          {/* Gauge Summary: Icon + Number of days */}
          <div className="flex items-center justify-between text-xs font-bold px-0.5">
            <div className="flex items-center gap-1.5 text-primary">
              <span className="text-sm">💪</span>
              <span className="font-mono text-sm">{workoutDaysCount}j</span>
              <span className="text-[11px] text-muted-foreground font-medium">
                séance{workoutDaysCount > 1 ? 's' : ''}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-muted-foreground">
              <span className="text-[11px] font-medium">repos</span>
              <span className="font-mono text-sm text-foreground">{restDaysCount}j</span>
              <span className="text-sm">💤</span>
            </div>
          </div>

          {/* Horizontal Proportion Gauge Bar */}
          <div className="h-2.5 w-full bg-muted/60 rounded-full overflow-hidden flex p-0.5 border border-border/40 gap-0.5">
            <div
              className="h-full bg-primary rounded-full transition-all duration-300"
              style={{ width: `${(workoutDaysCount / 7) * 100}%` }}
            />
            <div
              className="h-full bg-muted-foreground/30 rounded-full transition-all duration-300"
              style={{ width: `${(restDaysCount / 7) * 100}%` }}
            />
          </div>

          {/* Interactive Day Toggle Chips */}
          <div className="grid grid-cols-7 gap-1 pt-0.5">
            {DAYS_OF_WEEK.map((day) => {
              const isWorkout = schedule[day.key] === 'workout';
              return (
                <button
                  key={day.key}
                  type="button"
                  onClick={() => toggleDayStatus(day.key)}
                  className={cn(
                    'flex flex-col items-center justify-center py-1.5 px-0.5 rounded-lg border transition-all text-center cursor-pointer',
                    isWorkout
                      ? 'bg-primary/15 border-primary/30 text-primary font-bold shadow-2xs'
                      : 'bg-muted/30 border-border/30 text-muted-foreground/70 hover:bg-muted/60'
                  )}
                >
                  <span className="text-[10px] font-medium">{day.key}</span>
                  <span className="text-xs mt-0.5">{isWorkout ? '💪' : '💤'}</span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* FEATURE: Export Performances & Profile Card */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-amber-500" />
          <span className="text-xs font-bold uppercase tracking-wide text-foreground">
            Fiche Athlète &amp; Performances
          </span>
        </div>

        <ActionCard
          title="Exporter Fiche Athlète (Profil &amp; Milestones)"
          description="Génère un prompt complet avec profil biométrique, skills débloqués et objectifs cibles pour initialiser votre coach."
          badge="Complet"
          icon={<Trophy className="h-4 w-4 text-amber-500" />}
          prompt={exportProfilePrompt}
          provider={provider}
        />
      </div>

      <Separator className="my-1" />

      {/* Action Prompts Section */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-primary" />
          <span className="text-xs font-bold uppercase tracking-wide text-foreground">
            Ajustements &amp; Programmation
          </span>
        </div>

        {/* 1. Ajustement Semaine Prochaine */}
        <ActionCard
          title="Ajustement de programme hebdomadaire"
          description={`Basé sur vos ${workoutDaysCount} jours d'entraînement prévus, vos séances réelles et la fatigue accumulée.`}
          badge="Recommandé"
          icon={<Dumbbell className="h-4 w-4 text-primary" />}
          prompt={programAdjustmentPrompt}
          provider={provider}
        />

        {/* 2. Séance du jour */}
        {todaySets.length > 0 && (
          <ActionCard
            title="Debrief de la séance du jour"
            description={`${todaySets.length} séries réalisées aujourd'hui · Analyse d'effort et récupération.`}
            icon={<Flame className="h-4 w-4 text-orange-500" />}
            prompt={todayDebriefPrompt}
            provider={provider}
          />
        )}

        {/* 3. Bilan Hebdomadaire */}
        {thisWeekSets.length > 0 && (
          <ActionCard
            title="Bilan d'entraînement de la semaine"
            description={`${thisWeekSets.length} séries enregistrées · Équilibre agoniste/antagoniste et progression.`}
            icon={<Calendar className="h-4 w-4 text-sky-500" />}
            prompt={weeklyReviewPrompt}
            provider={provider}
          />
        )}

        {/* 4. Focus Progression Skill */}
        <Card className="border border-border/60 bg-card/80 shadow-xs hover:border-primary/40 transition-all">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 text-amber-500">
                  <Zap className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm leading-tight text-foreground">
                    Protocole pour débloquer un Skill
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Génère un protocole d'assistance et accessoires adapté à votre niveau.
                  </p>
                </div>
              </div>
            </div>

            {/* Skill Selector */}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground">Figure / Skill cible :</label>
              <select
                value={selectedSkillTarget}
                onChange={(e) => setSelectedSkillTarget(e.target.value)}
                className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="90° Bent Arm HSPU Multi-reps">90° Bent Arm HSPU Multi-reps (Court/Moyen terme - Niv. 5)</option>
                <option value="Planche Advanced Tuck">Planche Advanced Tuck (Court terme - Niv. 3/4)</option>
                <option value="Straddle Planche">Straddle Planche hold (Moyen terme - Niv. 4/5)</option>
                <option value="Front Lever Advanced Tuck">Front Lever Advanced Tuck (Court terme - Niv. 3)</option>
                <option value="Straddle Front Lever">Straddle Front Lever (Court/Moyen terme - Niv. 4)</option>
                <option value="Full Front Lever">Full Front Lever hold (Moyen/Long terme - Niv. 5)</option>
                <option value="Force & Stabilité aux Anneaux">Force aux Anneaux / Ring dips & muscle-up (Court terme)</option>
                <option value="Back Lever anneaux supination">Back Lever anneaux supi 5s (Niv. 5)</option>
                <option value="One Arm Pull-Up (OAP)">One Arm Pull-Up (OAP) (Long terme - Niv. 5)</option>
                <option value="Full Planche">Full Planche hold (Long terme - Niv. 5)</option>
                <option value="Full Planche Push-Up">Full Planche Push-Up (Long terme - Niv. 5)</option>
                <option value="One Arm Handstand (OAHS)">One Arm Handstand (OAHS) (Long terme - Niv. 5)</option>
                <option value="Human Flag">Human Flag hold (Long terme - Niv. 4/5)</option>
              </select>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  await navigator.clipboard.writeText(skillFocusPrompt);
                  toast.success('Prompt copié !');
                }}
                className="h-8 text-xs gap-1.5 px-3"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Copier</span>
              </Button>

              <Button
                size="sm"
                onClick={async () => {
                  await navigator.clipboard.writeText(skillFocusPrompt);
                  toast.success(`Prompt copié ! Ouverture de ${provider === 'gemini' ? 'Gemini' : 'ChatGPT'}...`);
                  window.open(provider === 'gemini' ? GEMINI_APP_URL : CHATGPT_PROJECT_URL, '_blank');
                }}
                className="h-8 text-xs flex-1 gap-1.5 font-medium"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Copier &amp; Ouvrir {provider === 'gemini' ? 'Gemini' : 'ChatGPT'}</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Separator className="my-1" />

      {/* Program Context Section (if any exists) */}
      {workoutPrograms.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Programmes Enregistrés
            </span>
          </div>

          <div className="space-y-3">
            {workoutPrograms.map((program) => {
              const programText = formatProgramText(program);
              const programPrompt =
                `@coach\n\n` +
                dateHeader +
                `[PROFIL ATHLÈTE]\n${profileText}\n\n` +
                `[PROGRAMME "${program.title.toUpperCase()}"]\n${programText}\n\n` +
                scheduleText +
                `[DEMANDE D'ANALYSE]\n` +
                `Voici mon programme d'entraînement "${program.title}". Analyse sa structure, la périodisation, la répartition du volume par groupe musculaire et propose des ajustements pour maximiser ma progression en callisthénie.`;

              return (
                <ActionCard
                  key={program.id}
                  title={`Programme : ${program.title}`}
                  description={`${program.sessions.length} session${program.sessions.length > 1 ? 's' : ''} configurée${program.sessions.length > 1 ? 's' : ''}`}
                  prompt={programPrompt}
                  provider={provider}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
