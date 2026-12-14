'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Program, WorkoutSet } from '@/lib/types';
import { cn, formatWeight } from '@/lib/utils';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, Copy, ExternalLink, Flame, Sparkles, X, Zap } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';

const GEMINI_APP_URL = 'https://gemini.google.com/app';

const QUICK_FEELINGS = [
  { id: 'fresh', label: '⚡ En pleine forme', promptText: 'Énergie au top, je peux envoyer du lourd.' },
  { id: 'neutral', label: '👌 Énergie normale', promptText: 'Niveau d’énergie normal.' },
  { id: 'tired', label: '💤 Début de fatigue', promptText: 'Je ressens la fatigue, privilégie du volume modéré ou accessoires.' },
  { id: 'wrists', label: '⚠️ Poignets / Épaules chargés', promptText: 'Poignets ou épaules déjà bien sollicités, évite de surcharger la poussée lourde.' },
  { id: 'hurry', label: '⏱️ Pressé (15-20 min max)', promptText: 'Je n’ai plus que 15 à 20 minutes disponibles.' },
] as const;

interface QuickAiPopinProps {
  todaySession: WorkoutSet[];
  selectedProgram?: string;
  selectedSession?: string;
  workoutPrograms?: Program[];
}

export function QuickAiPopin({
  todaySession,
  selectedProgram,
  selectedSession,
  workoutPrograms = [],
}: QuickAiPopinProps) {
  const [open, setOpen] = useState(false);
  const [selectedFeeling, setSelectedFeeling] = useState<string | null>(null);
  const [customNote, setCustomNote] = useState('');
  const [copied, setCopied] = useState(false);

  // Group today's session by exercise for clean display and prompt
  const sessionSummary = useMemo(() => {
    if (todaySession.length === 0) return 'Aucune série enregistrée pour l’instant.';

    const byExercise = new Map<string, WorkoutSet[]>();
    for (const set of todaySession) {
      const arr = byExercise.get(set.exerciseName) ?? [];
      arr.push(set);
      byExercise.set(set.exerciseName, arr);
    }

    return Array.from(byExercise.entries())
      .map(([name, sets]) => {
        const lines = sets
          .map((s) => {
            const w = s.weight === 0 ? 'BW' : `+${s.weight}kg`;
            const v = s.variants && s.variants.length > 0 ? ` (${s.variants.join(',')})` : '';
            const exoV = s.exoVariant ? ` [${s.exoVariant}]` : '';
            const combo = s.comboName ? ` {Combo: ${s.comboName}}` : '';
            return `${w} × ${s.reps}${v}${exoV}${combo}`;
          })
          .join(', ');
        return `- ${name} : ${lines}`;
      })
      .join('\n');
  }, [todaySession]);

  // Program details if any
  const currentProgramContext = useMemo(() => {
    if (!selectedProgram || workoutPrograms.length === 0) return null;
    const prog = workoutPrograms.find((p) => p.id === selectedProgram || p.title === selectedProgram);
    if (!prog) return null;
    const session = prog.sessions.find((s) => s.day === selectedSession || s.session === selectedSession);
    return {
      title: prog.title,
      session: session ? `${session.session} (${session.day})` : selectedSession,
    };
  }, [selectedProgram, selectedSession, workoutPrograms]);

  // Generate the @coach prompt
  const generatedPrompt = useMemo(() => {
    const feelingObj = QUICK_FEELINGS.find((f) => f.id === selectedFeeling);
    const feelingLine = feelingObj ? `- Ressenti : ${feelingObj.promptText}\n` : '';
    const noteLine = customNote.trim() ? `- Note additionnelle : ${customNote.trim()}\n` : '';

    let programBlock = '';
    if (currentProgramContext) {
      programBlock = `[CONTEXTE PROGRAMME]\n- Programme : ${currentProgramContext.title}\n- Séance prévue : ${currentProgramContext.session}\n\n`;
    }

    const isMidSession = todaySession.length > 0;

    return (
      `@coach\n\n` +
      `[SÉANCE EN COURS - QUE FAIRE ENSUITE ?]\n` +
      `Nous sommes en plein milieu de ma séance d'entraînement.\n\n` +
      programBlock +
      `[EXERCICES DÉJÀ EFFECTUÉS AUJOURD'HUI (${todaySession.length} séries)]\n` +
      `${sessionSummary}\n\n` +
      (feelingLine || noteLine ? `[ÉTAT ACTUEL & CONTRAINTES]\n${feelingLine}${noteLine}\n` : '') +
      `[OBJECTIFS PRINCIPAUX]\n` +
      `- Handstand & 90° HSPU\n- Straddle Planche\n- Front Lever\n\n` +
      `[DEMANDE AU COACH]\n` +
      (isMidSession
        ? `En te basant sur ce que je viens d'effectuer et mon ressenti, que me conseilles-tu de faire maintenant pour compléter ma séance ? ` +
          `Propose-moi 1 à 3 exercices pertinents (séries, reps/secondes, récup) qui s'intègrent logiquement sans surcharger inutilement les mêmes angles articulaires.`
        : `Je commence ma séance aujourd'hui. Que me conseilles-tu comme échauffement spécifique et premiers blocs selon mes objectifs ?`)
    );
  }, [todaySession, sessionSummary, currentProgramContext, selectedFeeling, customNote]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setCopied(true);
      toast.success('Prompt copié dans le presse-papier !');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Erreur lors de la copie');
    }
  };

  const handleCopyAndOpenGemini = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      toast.success('Prompt copié ! Ouverture de Gemini...');
      window.open(GEMINI_APP_URL, '_blank');
      setOpen(false);
    } catch {
      toast.error('Erreur lors de la copie');
    }
  };

  return (
    <>
      {/* Floating Sticky Trigger Button Container - Aligned with max-w-md layout */}
      <div className="fixed bottom-20 left-0 right-0 z-40 pointer-events-none">
        <div className="mx-auto max-w-md px-4 flex justify-end">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={cn(
              'pointer-events-auto relative',
              'flex h-11 w-11 items-center justify-center rounded-full',
              'bg-gradient-to-tr from-primary via-emerald-600 to-sky-600 text-white',
              'shadow-lg hover:shadow-xl hover:scale-110 active:scale-95 transition-all duration-200 cursor-pointer',
              'border border-white/25 backdrop-blur-md'
            )}
            title="Coach IA · What's next ?"
            aria-label="Coach IA · What's next ?"
          >
            <Sparkles className="h-5 w-5 fill-current" />
            {todaySession.length > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary-foreground text-primary text-[10px] font-extrabold shadow-xs border border-background">
                {todaySession.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Popin / Modal Dialog */}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm animate-in fade-in-0" />
          <Dialog.Content
            className={cn(
              'fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2',
              'w-[calc(100vw-2rem)] max-w-md max-h-[85vh] overflow-y-auto',
              'rounded-2xl border border-border/80 bg-card p-4 text-card-foreground shadow-2xl',
              'space-y-4 animate-in fade-in-0 zoom-in-95 duration-200'
            )}
          >
            {/* Popin Header */}
            <div className="flex items-start justify-between gap-2 border-b border-border/50 pb-2.5">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-primary fill-current" />
                  <Dialog.Title className="text-base font-bold">Coach IA · What's next ?</Dialog.Title>
                </div>
                <Dialog.Description className="text-xs text-muted-foreground">
                  Ajustez votre séance en direct avec Gemini
                </Dialog.Description>
              </div>

              <Dialog.Close asChild>
                <Button variant="ghost" size="icon-sm" className="h-7 w-7 rounded-full text-muted-foreground">
                  <X className="h-4 w-4" />
                </Button>
              </Dialog.Close>
            </div>

            {/* Current Session Recap */}
            <div className="rounded-xl border border-border/60 bg-muted/40 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-muted-foreground uppercase tracking-wider text-[10px]">
                  État actuel de la séance
                </span>
                <Badge variant="outline" className="text-[10px] h-4 bg-primary/10 text-primary border-primary/20">
                  {todaySession.length} série{todaySession.length !== 1 ? 's' : ''} réalisée{todaySession.length !== 1 ? 's' : ''}
                </Badge>
              </div>

              <div className="max-h-28 overflow-y-auto font-mono text-xs text-muted-foreground space-y-1 pr-1">
                {todaySession.length === 0 ? (
                  <p className="italic text-muted-foreground/70">Aucune série effectuée pour le moment.</p>
                ) : (
                  todaySession.map((s, idx) => (
                    <div key={s.id || idx} className="flex items-center justify-between text-[11px]">
                      <span className="truncate max-w-[180px]">
                        {idx + 1}. {s.exerciseName}
                      </span>
                      <span className="font-semibold text-foreground">
                        {formatWeight(s.weight, s.exerciseName)} × {s.reps}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Quick Feelings / Constraints */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Ressenti / Contrainte (optionnel) :</label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_FEELINGS.map((feeling) => {
                  const isSelected = selectedFeeling === feeling.id;
                  return (
                    <button
                      key={feeling.id}
                      type="button"
                      onClick={() => setSelectedFeeling(isSelected ? null : feeling.id)}
                      className={cn(
                        'px-2 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer',
                        isSelected
                          ? 'bg-primary text-primary-foreground border-primary font-semibold shadow-xs'
                          : 'bg-muted/40 border-border/50 text-muted-foreground hover:bg-muted/80 hover:text-foreground'
                      )}
                    >
                      {feeling.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Note Input */}
            <div className="space-y-1">
              <input
                type="text"
                placeholder="Autre précision (ex: mal à l'épaule gauche, 15 min max...)"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-input bg-background text-xs placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>

            {/* Prompt Actions */}
            <div className="flex items-center gap-2 pt-2 border-t border-border/50">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopy}
                className="h-9 px-3 text-xs gap-1.5"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copié' : 'Copier'}</span>
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={handleCopyAndOpenGemini}
                className="h-9 flex-1 text-xs gap-1.5 font-semibold bg-gradient-to-r from-sky-600 to-primary text-white shadow-sm"
              >
                <Sparkles className="h-3.5 w-3.5 fill-current" />
                <span>Copier &amp; Ouvrir Gemini ➔</span>
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
