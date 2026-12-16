'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { copyProgramToClipboard } from '@/lib/clipboard-utils';
import { EXERCISES } from '@/lib/exercises';
import { Program, ProgramBloc, ProgramExercise, ProgramSession } from '@/lib/types';
import { Check, Copy, Dumbbell, Flame, Layers, PersonStandingIcon } from 'lucide-react';
import { useState } from 'react';

interface ProgramCardProps {
  session: ProgramSession;
  program: Program;
  isToday: boolean;
}

export function ProgramCard({ session, program, isToday }: ProgramCardProps) {
  const [copied, setCopied] = useState(false);

  const sessionExercises = session.blocs.flatMap((bloc) => bloc.exercises);
  const sessionExerciseCount = sessionExercises.length;
  const sessionSetsCount = sessionExercises.reduce((acc, ex) => acc + (ex.sets || 1), 0);

  // Compter le type d'exercices
  const uniqueExerciseNames = Array.from(new Set(sessionExercises.map((ex) => ex.exerciseName)));
  const bodyweightCount = uniqueExerciseNames.filter((name) => {
    const data = EXERCISES.find((ex) => ex.name.toLowerCase() === name.toLowerCase());
    return data?.bodyweight;
  }).length;
  const otherCount = uniqueExerciseNames.length - bodyweightCount;

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await copyProgramToClipboard(program, session.day);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4">
      {/* En-tête de la séance sélectionnée */}
      <div
        className={`p-4 rounded-2xl border transition-all ${
          isToday ? 'border-primary/50 bg-gradient-to-r from-primary/10 via-card to-card shadow-sm' : 'border-border/70 bg-card/70'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-bold tracking-wider uppercase px-2.5 py-0.5 rounded-full ${
                  isToday ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                }`}
              >
                {session.day}
              </span>
              {isToday && (
                <Badge variant="default" className="text-xs px-2 py-0.5 gap-1 bg-orange-500 hover:bg-orange-600 text-white border-none shadow-xs">
                  <Flame className="h-3.5 w-3.5 fill-current" />
                  Aujourd'hui
                </Badge>
              )}
            </div>
            <h3 className="font-extrabold text-xl leading-tight tracking-tight pt-0.5">{session.session}</h3>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleCopy}
            className="h-8 px-2.5 gap-1.5 text-xs text-muted-foreground hover:text-foreground shrink-0 border-border/60"
            title="Copier la séance"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copié' : 'Copier'}</span>
          </Button>
        </div>

        {/* Badges récapitulatifs */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground pt-3 mt-3 border-t border-border/40">
          <span className="font-semibold text-foreground">
            {sessionExerciseCount} exercice{sessionExerciseCount > 1 ? 's' : ''}
          </span>
          <span>•</span>
          <span className="font-semibold text-foreground">
            {sessionSetsCount} série{sessionSetsCount > 1 ? 's' : ''}
          </span>
          {otherCount > 0 && (
            <Badge variant="outline" className="text-[11px] px-2 py-0.5 bg-blue-500/10 text-blue-600 border-blue-300/40">
              <Dumbbell className="h-3 w-3 mr-1" />
              {otherCount} fonte
            </Badge>
          )}
          {bodyweightCount > 0 && (
            <Badge variant="outline" className="text-[11px] px-2 py-0.5 bg-green-500/10 text-green-600 border-green-300/40">
              <PersonStandingIcon className="h-3 w-3 mr-1" />
              {bodyweightCount} PDC
            </Badge>
          )}
        </div>
      </div>

      {/* Liste des blocs et exercices */}
      {session.blocs.length === 0 ? (
        <div className="text-center py-8 border rounded-xl border-dashed">
          <Layers className="h-6 w-6 mx-auto text-muted-foreground/40 mb-1" />
          <p className="text-xs text-muted-foreground">Aucun exercice dans cette séance.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {session.blocs.map((bloc: ProgramBloc, blocIndex: number) => (
            <div key={bloc.id || blocIndex} className="space-y-2.5">
              {/* En-tête de bloc clair */}
              <div className="flex items-center gap-2 px-1">
                <span className="flex h-5 w-5 items-center justify-center rounded-md bg-primary/15 text-[11px] font-bold text-primary">
                  {blocIndex + 1}
                </span>
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{bloc.name}</h4>
                <div className="flex-1 border-b border-border/40" />
              </div>

              {/* Liste aérée des exercices */}
              <div className="space-y-2.5">
                {bloc.exercises.map((exercise: ProgramExercise, exerciseIndex: number) => {
                  const exerciseData = EXERCISES.find((ex) => ex.name.toLowerCase() === exercise.exerciseName.toLowerCase());
                  const isBodyweight = exerciseData?.bodyweight || false;

                  return (
                    <div
                      key={exercise.id || exerciseIndex}
                      className="rounded-xl border border-border/60 bg-card p-3.5 space-y-3 shadow-xs hover:border-border transition-colors"
                    >
                      {/* Titre de l'exercice et badges de variantes */}
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-muted-foreground/70">{exerciseIndex + 1}.</span>
                          <h5 className="font-bold text-base text-foreground leading-tight">{exercise.exerciseName}</h5>
                        </div>

                        {/* Badges variantes / matériel */}
                        <div className="flex flex-wrap items-center gap-1.5 pl-4">
                          {exercise.variants && exercise.variants.length > 0 && (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4.5 font-normal">
                              {exercise.variants.join(', ')}
                            </Badge>
                          )}

                          {exercise.exoVariant && (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4.5 font-normal">
                              {exercise.exoVariant}
                            </Badge>
                          )}

                          {exercise.equipment && (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4.5 text-muted-foreground font-normal">
                              {exercise.equipment}
                            </Badge>
                          )}

                          {isBodyweight && (
                            <Badge
                              variant="outline"
                              className="text-[10px] px-1.5 py-0 h-4.5 bg-green-500/10 text-green-600 border-green-300/40"
                              title="Poids du corps"
                            >
                              <PersonStandingIcon className="h-3 w-3 mr-0.5" />
                              PDC
                            </Badge>
                          )}
                        </div>
                      </div>

                      {/* Grille des 4 métriques : Séries, Reps, Charge, Repos */}
                      <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-border/40 text-center">
                        <div className="bg-muted/40 rounded-lg py-2 px-1">
                          <span className="block text-[10px] uppercase font-bold text-muted-foreground">Séries</span>
                          <span className="text-sm font-extrabold text-foreground">{exercise.sets || 1}</span>
                        </div>
                        <div className="bg-muted/40 rounded-lg py-2 px-1">
                          <span className="block text-[10px] uppercase font-bold text-muted-foreground">Reps</span>
                          <span className="text-sm font-extrabold text-foreground">{exercise.reps || '-'}</span>
                        </div>
                        <div className="bg-muted/40 rounded-lg py-2 px-1">
                          <span className="block text-[10px] uppercase font-bold text-muted-foreground">Charge</span>
                          <span className="text-sm font-extrabold text-primary">{exercise.charge || 'BW'}</span>
                        </div>
                        <div className="bg-muted/40 rounded-lg py-2 px-1">
                          <span className="block text-[10px] uppercase font-bold text-muted-foreground">Repos</span>
                          <span className="text-sm font-extrabold text-foreground">{exercise.recovery || '-'}</span>
                        </div>
                      </div>

                      {/* Notes / Focus technique */}
                      {exercise.notes && (
                        <div className="text-xs text-muted-foreground bg-primary/5 border border-primary/20 p-2.5 rounded-lg leading-relaxed">
                          <span className="font-semibold text-primary">Focus : </span>
                          {exercise.notes}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
