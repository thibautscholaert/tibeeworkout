'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { copyProgramToClipboard } from '@/lib/clipboard-utils';
import { Program } from '@/lib/types';
import { Calendar, Check, Copy, Flame, Pencil, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ProgramCard } from './program-card';

// Normalisation des noms de jours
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

interface ProgramViewProps {
  programs: Program[];
  selectedProgram: Program | null;
  onSelectProgram: (program: Program) => void;
  onEditProgram: (program: Program) => void;
  onCreateProgram: () => void;
  currentDay: string;
}

export function ProgramView({ programs, selectedProgram, onSelectProgram, onEditProgram, onCreateProgram, currentDay }: ProgramViewProps) {
  const [copied, setCopied] = useState(false);
  const [activeSessionIndex, setActiveSessionIndex] = useState(0);

  // Positionner l'onglet par défaut sur la séance d'aujourd'hui si elle existe
  useEffect(() => {
    if (selectedProgram && selectedProgram.sessions.length > 0) {
      const todayIndex = selectedProgram.sessions.findIndex((s) => normalizeDayName(s.day) === currentDay);
      setActiveSessionIndex(todayIndex >= 0 ? todayIndex : 0);
    } else {
      setActiveSessionIndex(0);
    }
  }, [selectedProgram?.id, selectedProgram?.title, currentDay]);

  const handleCopyProgram = async () => {
    if (selectedProgram) {
      await copyProgramToClipboard(selectedProgram);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const activeSession = selectedProgram?.sessions[activeSessionIndex];
  const isTodaySession = activeSession ? normalizeDayName(activeSession.day) === currentDay : false;

  return (
    <div className="space-y-5">
      {/* Sélecteur horizontal de programmes */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide -mx-1 px-1">
        {programs.map((program) => {
          const isSelected = selectedProgram?.id === program.id;
          const hasTodaySession = program.sessions.some((s) => normalizeDayName(s.day) === currentDay);

          return (
            <button
              key={program.id || program.title}
              onClick={() => onSelectProgram(program)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap border ${
                isSelected
                  ? 'bg-primary text-primary-foreground border-primary shadow-xs scale-102'
                  : 'bg-card text-muted-foreground border-border/70 hover:bg-muted/50 hover:text-foreground'
              }`}
            >
              <span>{program.title}</span>
              {hasTodaySession && <Flame className={`h-3.5 w-3.5 ${isSelected ? 'text-white' : 'text-orange-500 fill-orange-500'}`} />}
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  isSelected ? 'bg-primary-foreground/20 text-white' : 'bg-muted text-muted-foreground'
                }`}
              >
                {program.sessions.length}j
              </span>
            </button>
          );
        })}

        <Button
          variant="outline"
          size="sm"
          onClick={onCreateProgram}
          className="rounded-xl border-dashed border-border/80 text-muted-foreground hover:text-primary gap-1 whitespace-nowrap px-3 h-8 text-xs shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Nouveau</span>
        </Button>
      </div>

      {selectedProgram ? (
        <div className="space-y-4">
          {/* Header du programme avec Titre et Actions principales */}
          <div className="flex items-center justify-between gap-2 p-3.5 rounded-xl border bg-card/60 shadow-xs">
            <div className="space-y-0.5 min-w-0">
              <h2 className="text-lg font-bold tracking-tight truncate">{selectedProgram.title}</h2>
              <p className="text-xs text-muted-foreground">
                {selectedProgram.sessions.length} séance{selectedProgram.sessions.length > 1 ? 's' : ''} au total
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyProgram}
                className="h-8 px-2.5 text-xs gap-1 border-border/60"
                title="Copier tout le programme"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{copied ? 'Copié' : 'Copier tout'}</span>
              </Button>

              <Button onClick={() => onEditProgram(selectedProgram)} size="sm" className="h-8 px-3 text-xs gap-1.5 shadow-xs">
                <Pencil className="h-3.5 w-3.5" />
                <span>Modifier</span>
              </Button>
            </div>
          </div>

          {/* Barre d'onglets pour les séances (Tabs par jour) */}
          {selectedProgram.sessions.length > 0 ? (
            <div className="space-y-4">
              <div className="overflow-x-auto pb-1 scrollbar-hide -mx-1 px-1">
                <div className="flex items-center gap-1.5 min-w-max p-1 bg-muted/30 rounded-xl border border-border/50">
                  {selectedProgram.sessions.map((session, index) => {
                    const isSelected = activeSessionIndex === index;
                    const isToday = normalizeDayName(session.day) === currentDay;

                    return (
                      <button
                        key={session.id || `${session.day}-${index}`}
                        type="button"
                        onClick={() => setActiveSessionIndex(index)}
                        className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                          isSelected
                            ? 'bg-background text-foreground shadow-xs border border-border/50 font-bold'
                            : isToday
                              ? 'bg-orange-500/10 text-orange-600 font-semibold'
                              : 'text-muted-foreground hover:text-foreground hover:bg-background/40'
                        }`}
                      >
                        <span>{session.day}</span>
                        {isToday && <Flame className="h-3.5 w-3.5 text-orange-500 fill-orange-500 shrink-0" />}
                        <span className="opacity-60 text-[10px] font-normal">({session.session})</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Vue de la séance active (pleine largeur, uncompressed) */}
              {activeSession ? (
                <ProgramCard session={activeSession} program={selectedProgram} isToday={isTodaySession} />
              ) : (
                <div className="text-center py-10 border rounded-xl border-dashed">
                  <p className="text-xs text-muted-foreground">Sélectionnez une séance pour l'afficher.</p>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-12 border rounded-xl border-dashed space-y-3">
              <Calendar className="h-8 w-8 mx-auto text-muted-foreground/40" />
              <p className="text-xs text-muted-foreground">Aucune séance dans ce programme.</p>
              <Button variant="outline" size="sm" onClick={() => onEditProgram(selectedProgram)} className="gap-1 text-xs">
                <Plus className="h-3.5 w-3.5" />
                Ajouter une séance
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center py-16 border rounded-xl border-dashed space-y-3">
          <Calendar className="h-10 w-10 mx-auto text-muted-foreground/40" />
          <h3 className="font-semibold text-sm">Aucun programme sélectionné</h3>
          <p className="text-xs text-muted-foreground">Sélectionne un programme existant ou crée-en un nouveau.</p>
          <Button onClick={onCreateProgram} size="sm" className="gap-1.5 text-xs">
            <Plus className="h-4 w-4" />
            Créer un programme
          </Button>
        </div>
      )}
    </div>
  );
}
