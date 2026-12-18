'use client';

import { saveWorkoutCombo } from '@/app/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { createRestAlert, getChronoElapsed, startChronoIfNeeded } from '@/lib/chrono';
import { EXERCISES, getDefaultEquipment } from '@/lib/exercises';
import { WORKOUT_EQUIPMENT, WORKOUT_VARIANTS, type ComboExerciseItemData, type WorkoutEquipment, type WorkoutVariant } from '@/lib/schemas';
import { cn } from '@/lib/utils';
import { ArrowDown, ArrowUp, Bed, Check, ChevronDown, Dumbbell, Flame, Layers, Loader2, Plus, Sparkles, Trash2, Zap } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';

interface ComboStepState {
  id: string;
  exerciseName: string;
  variants: WorkoutVariant[];
  exoVariant?: string;
  equipment: WorkoutEquipment;
  weight: number;
  reps: number;
  selectorOpen?: boolean;
  searchQuery?: string;
  variantsOpen?: boolean;
}

interface ComboFormProps {
  fetchHistory: (forceRefresh?: boolean) => void | Promise<void>;
  setRestAlert: (alert: any) => void;
}

function createEmptyStep(exerciseName = 'L-sit hold'): ComboStepState {
  const initialExo = EXERCISES.find((e) => e.name.toLowerCase() === exerciseName.toLowerCase()) || EXERCISES[0];
  const defaultEq = getDefaultEquipment(initialExo.name);
  const defaultReps = initialExo.repType === 'time' ? 10 : 5;

  return {
    id: crypto.randomUUID(),
    exerciseName: initialExo.name,
    variants: [],
    exoVariant: '',
    equipment: defaultEq,
    weight: 0,
    reps: defaultReps,
    selectorOpen: false,
    searchQuery: '',
    variantsOpen: false,
  };
}

export function ComboForm({ fetchHistory, setRestAlert }: ComboFormProps) {
  const [comboName, setComboName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedRounds, setCompletedRounds] = useState(0);

  const [steps, setSteps] = useState<ComboStepState[]>([createEmptyStep('L-sit hold'), createEmptyStep('Handstand hold')]);

  // Dynamic placeholder based on configured exercises
  const defaultComboTitle = useMemo(() => {
    return steps.map((s) => s.exerciseName).join(' ➔ ');
  }, [steps]);

  // Max rest time among selected exercises
  const estimatedRest = useMemo(() => {
    const ranges = steps
      .map((s) => EXERCISES.find((e) => e.name.toLowerCase() === s.exerciseName.toLowerCase())?.restSecondsRange)
      .filter((r): r is [number, number] => Boolean(r));

    if (ranges.length === 0) return null;
    return ranges.reduce((max, curr) => (curr[1] > max[1] ? curr : max), ranges[0]);
  }, [steps]);

  const updateStep = (id: string, updates: Partial<ComboStepState>) => {
    setSteps((prev) => prev.map((step) => (step.id === id ? { ...step, ...updates } : step)));
  };

  const handleSelectExercise = (id: string, exerciseName: string) => {
    const exo = EXERCISES.find((e) => e.name.toLowerCase() === exerciseName.toLowerCase());
    const equipment = getDefaultEquipment(exerciseName);
    const defaultReps = exo?.repType === 'time' ? 10 : 5;

    updateStep(id, {
      exerciseName,
      equipment,
      variants: [],
      exoVariant: '',
      reps: defaultReps,
      selectorOpen: false,
      searchQuery: '',
    });
  };

  const toggleVariant = (id: string, variant: WorkoutVariant) => {
    const step = steps.find((s) => s.id === id);
    if (!step) return;

    const exists = step.variants.includes(variant);
    const nextVariants = exists ? step.variants.filter((v) => v !== variant) : [...step.variants, variant];
    updateStep(id, { variants: nextVariants });
  };

  const addStep = () => {
    const newStep = createEmptyStep('Handstand push up');
    setSteps((prev) => [...prev, newStep]);
  };

  const removeStep = (id: string) => {
    if (steps.length <= 2) {
      toast.error('Un combo doit contenir au moins 2 exercices');
      return;
    }
    setSteps((prev) => prev.filter((s) => s.id !== id));
  };

  const moveStep = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= steps.length) return;

    setSteps((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = temp;
      return next;
    });
  };

  const handleSubmitCombo = async (e: React.FormEvent) => {
    e.preventDefault();

    if (steps.length < 2) {
      toast.error('Un combo doit contenir au moins 2 exercices');
      return;
    }

    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      if (!s.exerciseName) {
        toast.error(`Veuillez choisir un exercice pour l'étape ${i + 1}`);
        return;
      }
      if (!s.reps || s.reps <= 0) {
        toast.error(`Veuillez saisir un nombre de reps ou secondes valide pour l'étape ${i + 1}`);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const timestamp = new Date();
      const exercisesPayload: ComboExerciseItemData[] = steps.map((s) => ({
        exerciseName: s.exerciseName,
        variants: s.variants,
        exoVariant: s.exoVariant || undefined,
        equipment: s.equipment,
        weight: Number(s.weight) || 0,
        reps: Number(s.reps) || 1,
      }));

      const finalName = comboName.trim() || defaultComboTitle;

      const result = await saveWorkoutCombo({
        name: finalName,
        exercises: exercisesPayload,
        timestamp,
      });

      if (result.success) {
        const roundNum = completedRounds + 1;
        setCompletedRounds(roundNum);
        toast.success(`Combo "${finalName}" enregistré ! (Tour ${roundNum})`);

        await fetchHistory(true);

        // Start recovery timer
        if (estimatedRest) {
          const now = Date.now();
          const chronoState = startChronoIfNeeded(now);
          const startElapsed = getChronoElapsed(chronoState, now);
          const alert = createRestAlert(`Combo: ${finalName}`, estimatedRest, startElapsed, now);
          setRestAlert(alert);
        }
      } else {
        toast.error(result.error || "Erreur lors de l'enregistrement du combo");
      }
    } catch (error) {
      console.error('Failed to log combo:', error);
      toast.error('Erreur lors de la sauvegarde');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmitCombo} className="space-y-4">
      {/* Combo Title */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="comboName" className="text-sm font-medium flex items-center gap-1.5">
            <Zap className="h-4 w-4 text-amber-500" />
            Nom du combo <span className="text-xs text-muted-foreground">(optionnel)</span>
          </Label>
          {completedRounds > 0 && (
            <Badge variant="secondary" className="text-xs bg-primary/10 text-primary border-primary/20">
              {completedRounds} tour{completedRounds > 1 ? 's' : ''} effectué{completedRounds > 1 ? 's' : ''}
            </Badge>
          )}
        </div>
        <Input
          id="comboName"
          placeholder={defaultComboTitle || 'ex: L-sit > Handstand > HSPU'}
          value={comboName}
          onChange={(e) => setComboName(e.target.value)}
          className="h-9 text-sm"
        />
      </div>

      {/* Steps List */}
      <div className="space-y-3">
        {steps.map((step, index) => {
          const exerciseData = EXERCISES.find((ex) => ex.name.toLowerCase() === step.exerciseName.toLowerCase());
          const isTimeType = exerciseData?.repType === 'time';
          const query = (step.searchQuery || '').toLowerCase();
          const filteredExercises = EXERCISES.filter((ex) => ex.name.toLowerCase().includes(query));

          return (
            <React.Fragment key={step.id}>
              {index > 0 && (
                <div className="flex items-center justify-center -my-1 text-muted-foreground/60">
                  <div className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider bg-muted/40 px-2 py-0.5 rounded-full border border-border/40">
                    <ArrowDown className="h-3 w-3 text-primary" />
                    <span>enchaîné avec</span>
                  </div>
                </div>
              )}

              <Card className="border border-border/60 bg-card/60 shadow-xs relative overflow-hidden">
                <CardContent className="p-3 space-y-3">
                  {/* Step Header */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex h-6 w-6 items-center justify-center rounded-md bg-primary/15 text-xs font-bold text-primary">
                        {index + 1}
                      </div>
                      <span className="text-xs font-semibold text-muted-foreground uppercase">Étape {index + 1}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={index === 0}
                        onClick={() => moveStep(index, 'up')}
                        title="Monter"
                        className="h-7 w-7 text-muted-foreground"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={index === steps.length - 1}
                        onClick={() => moveStep(index, 'down')}
                        title="Descendre"
                        className="h-7 w-7 text-muted-foreground"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={steps.length <= 2}
                        onClick={() => removeStep(step.id)}
                        title="Supprimer l'exercice"
                        className="h-7 w-7 text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* Exercise Selector */}
                  <div>
                    <Popover open={step.selectorOpen} onOpenChange={(open) => updateStep(step.id, { selectorOpen: open })}>
                      <PopoverTrigger asChild>
                        <Button variant="outline" role="combobox" className="w-full justify-between h-9 text-sm font-medium">
                          <span className="truncate">{step.exerciseName}</span>
                          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[calc(100vw-3rem)] max-w-sm p-0" align="start">
                        <div className="p-2 border-b">
                          <Input
                            placeholder="Rechercher un exercice..."
                            value={step.searchQuery || ''}
                            onChange={(e) => updateStep(step.id, { searchQuery: e.target.value })}
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="max-h-[240px] overflow-y-auto p-1">
                          {filteredExercises.length === 0 ? (
                            <p className="py-4 text-center text-xs text-muted-foreground">Aucun exercice trouvé</p>
                          ) : (
                            filteredExercises.map((exercise) => {
                              const isSelected = exercise.name.toLowerCase() === step.exerciseName.toLowerCase();
                              return (
                                <button
                                  key={exercise.name}
                                  type="button"
                                  onClick={() => handleSelectExercise(step.id, exercise.name)}
                                  className={cn(
                                    'relative flex w-full cursor-pointer items-center justify-between rounded-md px-2.5 py-1.5 text-xs outline-none transition-colors',
                                    'hover:bg-accent hover:text-accent-foreground',
                                    isSelected && 'bg-accent/50 font-medium'
                                  )}
                                >
                                  <div className="flex items-center gap-2 truncate">
                                    <Check className={cn('h-3.5 w-3.5 shrink-0', isSelected ? 'opacity-100 text-primary' : 'opacity-0')} />
                                    <span className="truncate">{exercise.name}</span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {exercise.favorite && (
                                      <Badge variant="secondary" className="text-[10px] h-4 px-1">
                                        ★
                                      </Badge>
                                    )}
                                    <span className="text-[10px] text-muted-foreground">{exercise.equipment}</span>
                                  </div>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>

                  {/* Weight, Reps/Time & Equipment Row */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[11px] text-muted-foreground">Lest (kg)</Label>
                      <Input
                        type="number"
                        step={0.5}
                        min={0}
                        value={step.weight === 0 ? '' : step.weight}
                        placeholder="0"
                        onChange={(e) => updateStep(step.id, { weight: parseFloat(e.target.value) || 0 })}
                        className="h-8 text-center text-xs font-semibold"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[11px] text-muted-foreground">
                        {isTimeType ? `Temps (${exerciseData?.repTypeUnit === 'minute' ? 'min' : 'sec'})` : 'Reps'}
                      </Label>
                      <Input
                        type="number"
                        min={1}
                        value={step.reps || ''}
                        placeholder={isTimeType ? '10' : '5'}
                        onChange={(e) => updateStep(step.id, { reps: parseInt(e.target.value, 10) || 0 })}
                        className="h-8 text-center text-xs font-semibold"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[11px] text-muted-foreground">Équipement</Label>
                      <select
                        value={step.equipment}
                        onChange={(e) => updateStep(step.id, { equipment: e.target.value as WorkoutEquipment })}
                        className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs font-medium focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      >
                        {WORKOUT_EQUIPMENT.map((eq) => (
                          <option key={eq} value={eq}>
                            {eq}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Variants Selector */}
                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => updateStep(step.id, { variantsOpen: !step.variantsOpen })}
                        className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer"
                      >
                        <span>
                          Variantes{' '}
                          {(step.variants.length > 0 || Boolean(step.exoVariant)) &&
                            `(${step.variants.length + (step.exoVariant ? 1 : 0)})`}
                        </span>
                        <ChevronDown className={cn('h-3 w-3 transition-transform', step.variantsOpen && 'rotate-180')} />
                      </button>

                      <div className="flex gap-1 flex-wrap items-center">
                        {step.exoVariant && (
                          <Badge
                            variant="secondary"
                            className="text-[10px] h-4 px-1 cursor-pointer bg-sky-500/15 text-sky-700 dark:text-sky-400 border border-sky-500/30 hover:bg-sky-500/25"
                            onClick={() => updateStep(step.id, { exoVariant: '' })}
                            title="Supprimer la variante spécifique"
                          >
                            {step.exoVariant} ✕
                          </Badge>
                        )}
                        {step.variants.map((v) => (
                          <Badge
                            key={v}
                            variant="secondary"
                            className="text-[10px] h-4 px-1 cursor-pointer"
                            onClick={() => toggleVariant(step.id, v)}
                          >
                            {v} ✕
                          </Badge>
                        ))}
                      </div>
                    </div>

                    {step.variantsOpen && (
                      <div className="p-2.5 rounded-lg bg-muted/40 border border-border/40 mt-1.5 space-y-2.5">
                        {/* Section 1 : Variante spécifique à l'exercice (exoVariant) */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-muted-foreground flex items-center gap-1">
                              <Sparkles className="h-3 w-3 text-sky-500" />
                              <span>Précision variante (exoVariant) :</span>
                            </span>
                            {step.exoVariant && (
                              <button
                                type="button"
                                onClick={() => updateStep(step.id, { exoVariant: '' })}
                                className="text-[10px] text-muted-foreground hover:text-destructive cursor-pointer"
                              >
                                Effacer
                              </button>
                            )}
                          </div>

                          {/* Chips des exoVariants prédéfinies si l'exercice en possède */}
                          {exerciseData?.exoVariants && exerciseData.exoVariants.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {exerciseData.exoVariants.map((exoVar) => {
                                const isSelected = step.exoVariant?.toLowerCase() === exoVar.toLowerCase();
                                return (
                                  <button
                                    key={exoVar}
                                    type="button"
                                    onClick={() =>
                                      updateStep(step.id, {
                                        exoVariant: isSelected ? '' : exoVar,
                                      })
                                    }
                                    className={cn(
                                      'px-2 py-0.5 rounded text-[10px] font-medium transition-all cursor-pointer border',
                                      isSelected
                                        ? 'bg-sky-500/20 text-sky-700 dark:text-sky-300 border-sky-500/40 font-bold shadow-2xs'
                                        : 'bg-background hover:bg-accent text-muted-foreground border-border/40'
                                    )}
                                  >
                                    {exoVar}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {/* Champ de saisie libre pour exoVariant */}
                          <Input
                            value={step.exoVariant || ''}
                            onChange={(e) => updateStep(step.id, { exoVariant: e.target.value })}
                            placeholder={
                              exerciseData?.exoVariants && exerciseData.exoVariants.length > 0
                                ? 'Ou saisir une variante spécifique libre...'
                                : 'Ex: prise neutre, incliné, tempo, scapula...'
                            }
                            className="h-7 text-xs bg-background/80 border-border/50"
                          />
                        </div>

                        {/* Section 2 : Variantes générales d'exécution (WORKOUT_VARIANTS) */}
                        <div className="space-y-1 pt-1.5 border-t border-border/30">
                          <span className="text-[11px] font-semibold text-muted-foreground block">
                            Variantes générales (levier / tempo) :
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {WORKOUT_VARIANTS.map((variant) => {
                              const active = step.variants.includes(variant);
                              return (
                                <button
                                  key={variant}
                                  type="button"
                                  onClick={() => toggleVariant(step.id, variant)}
                                  className={cn(
                                    'px-2 py-0.5 rounded text-[10px] transition-colors cursor-pointer border',
                                    active
                                      ? 'bg-primary text-primary-foreground font-medium border-primary'
                                      : 'bg-background hover:bg-accent text-muted-foreground border-border/40'
                                  )}
                                >
                                  {variant}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </React.Fragment>
          );
        })}
      </div>

      {/* Add Step Button */}
      <Button type="button" variant="outline" onClick={addStep} className="w-full border-dashed h-9 text-xs gap-1.5">
        <Plus className="h-3.5 w-3.5" />
        Ajouter un exercice à l&apos;enchaînement
      </Button>

      {/* Estimated Rest indicator */}
      {estimatedRest && (
        <div className="flex items-center justify-between text-xs text-muted-foreground px-2 py-1 bg-sky-500/10 border border-sky-500/20 rounded-md">
          <div className="flex items-center gap-1.5 text-sky-700 dark:text-sky-400">
            <Bed className="h-4 w-4" />
            <span>Repos estimé après ce combo :</span>
          </div>
          <span className="font-semibold text-sky-700 dark:text-sky-400">
            {Math.floor(estimatedRest[0] / 60)}&apos; - {Math.floor(estimatedRest[1] / 60)}&apos;
          </span>
        </div>
      )}

      {/* Submit Button */}
      <Button type="submit" disabled={isSubmitting} className="w-full h-11 text-sm font-semibold gap-2 shadow-sm">
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Enregistrement du combo...
          </>
        ) : (
          <>
            <Zap className="h-4 w-4 fill-current text-amber-300" />
            Enregistrer le combo ({steps.length} exercices)
          </>
        )}
      </Button>
    </form>
  );
}
