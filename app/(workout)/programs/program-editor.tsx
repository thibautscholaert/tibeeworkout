'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { getDefaultEquipment } from '@/lib/exercises';
import { WORKOUT_EQUIPMENT, WORKOUT_VARIANTS, WorkoutEquipment, WorkoutVariant } from '@/lib/schemas';
import { Program, ProgramBloc, ProgramExercise, ProgramSession } from '@/lib/types';
import { closestCenter, DndContext, DragEndEvent, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, ChevronDown, GripVertical, Loader2, Plus, Save, Settings2, Trash2, X } from 'lucide-react';
import React, { useState } from 'react';
import { ExercisePicker } from './exercise-picker';

const DAYS_OF_WEEK = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

interface ProgramEditorProps {
  initialProgram: Program;
  isNew?: boolean;
  onSave: (program: Program, originalTitle?: string) => Promise<void>;
  onCancel: () => void;
  onDelete?: (title: string) => Promise<void>;
  isSaving: boolean;
}

// Composant pour un exercice déplaçable avec @dnd-kit
function SortableExerciseRow({
  id,
  children,
}: {
  id: string;
  children: (dragHandleProps: { ref: (element: HTMLElement | null) => void; attributes: any; listeners: any }) => React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div ref={setNodeRef} style={style}>
      {children({ ref: setActivatorNodeRef, attributes, listeners })}
    </div>
  );
}

export function ProgramEditor({ initialProgram, isNew = false, onSave, onCancel, onDelete, isSaving }: ProgramEditorProps) {
  // S'assurer que tous les niveaux ont un id
  const [program, setProgram] = useState<Program>(() => {
    return {
      ...initialProgram,
      id: initialProgram.id || crypto.randomUUID(),
      sessions: (initialProgram.sessions || []).map((session) => ({
        ...session,
        id: session.id || crypto.randomUUID(),
        blocs: (session.blocs || []).map((bloc) => ({
          ...bloc,
          id: bloc.id || crypto.randomUUID(),
          exercises: (bloc.exercises || []).map((ex) => ({
            ...ex,
            id: ex.id || crypto.randomUUID(),
          })),
        })),
      })),
    };
  });

  const [activeSessionIndex, setActiveSessionIndex] = useState(0);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [expandedExerciseId, setExpandedExerciseId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const currentSession = program.sessions[activeSessionIndex];

  // Gestion du titre du programme
  const handleTitleChange = (title: string) => {
    setProgram((prev) => ({ ...prev, title }));
  };

  // Sessions : Ajout, Déplacement, Suppression
  const handleAddSession = () => {
    const existingDays = program.sessions.map((s) => s.day);
    const nextDay = DAYS_OF_WEEK.find((d) => !existingDays.includes(d)) || 'Lundi';

    const newSession: ProgramSession = {
      id: crypto.randomUUID(),
      day: nextDay,
      session: `Séance ${program.sessions.length + 1}`,
      blocs: [
        {
          id: crypto.randomUUID(),
          name: 'Principal',
          exercises: [],
        },
      ],
    };

    setProgram((prev) => ({
      ...prev,
      sessions: [...prev.sessions, newSession],
    }));
    setActiveSessionIndex(program.sessions.length);
  };

  const handleRemoveSession = (index: number) => {
    setProgram((prev) => {
      const nextSessions = prev.sessions.filter((_, i) => i !== index);
      return { ...prev, sessions: nextSessions };
    });
    if (activeSessionIndex >= index && activeSessionIndex > 0) {
      setActiveSessionIndex(activeSessionIndex - 1);
    }
  };

  const handleMoveSession = (index: number, direction: 'left' | 'right') => {
    const targetIndex = direction === 'left' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= program.sessions.length) return;

    setProgram((prev) => {
      const nextSessions = arrayMove(prev.sessions, index, targetIndex);
      return { ...prev, sessions: nextSessions };
    });
    setActiveSessionIndex(targetIndex);
  };

  const handleUpdateSessionInfo = (field: 'day' | 'session', value: string) => {
    setProgram((prev) => {
      const nextSessions = [...prev.sessions];
      nextSessions[activeSessionIndex] = {
        ...nextSessions[activeSessionIndex],
        [field]: value,
      };
      return { ...prev, sessions: nextSessions };
    });
  };

  // Blocs : Ajout, Renommage, Déplacement, Suppression
  const handleAddBloc = () => {
    const newBloc: ProgramBloc = {
      id: crypto.randomUUID(),
      name: `Bloc ${currentSession.blocs.length + 1}`,
      exercises: [],
    };

    setProgram((prev) => {
      const nextSessions = [...prev.sessions];
      nextSessions[activeSessionIndex] = {
        ...nextSessions[activeSessionIndex],
        blocs: [...nextSessions[activeSessionIndex].blocs, newBloc],
      };
      return { ...prev, sessions: nextSessions };
    });
  };

  const handleRemoveBloc = (blocIndex: number) => {
    setProgram((prev) => {
      const nextSessions = [...prev.sessions];
      const nextBlocs = nextSessions[activeSessionIndex].blocs.filter((_, i) => i !== blocIndex);
      nextSessions[activeSessionIndex] = {
        ...nextSessions[activeSessionIndex],
        blocs: nextBlocs,
      };
      return { ...prev, sessions: nextSessions };
    });
  };

  const handleMoveBloc = (blocIndex: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? blocIndex - 1 : blocIndex + 1;
    if (targetIndex < 0 || targetIndex >= currentSession.blocs.length) return;

    setProgram((prev) => {
      const nextSessions = [...prev.sessions];
      const nextBlocs = arrayMove(nextSessions[activeSessionIndex].blocs, blocIndex, targetIndex);
      nextSessions[activeSessionIndex] = {
        ...nextSessions[activeSessionIndex],
        blocs: nextBlocs,
      };
      return { ...prev, sessions: nextSessions };
    });
  };

  const handleUpdateBlocName = (blocIndex: number, name: string) => {
    setProgram((prev) => {
      const nextSessions = [...prev.sessions];
      const nextBlocs = [...nextSessions[activeSessionIndex].blocs];
      nextBlocs[blocIndex] = { ...nextBlocs[blocIndex], name };
      nextSessions[activeSessionIndex] = { ...nextSessions[activeSessionIndex], blocs: nextBlocs };
      return { ...prev, sessions: nextSessions };
    });
  };

  // Exercices : Ajout, Mise à jour, Déplacement (Drag & Drop + Boutons), Suppression
  const handleAddExercise = (blocIndex: number) => {
    const defaultExoName = 'Pull up';
    const newExo: ProgramExercise = {
      id: crypto.randomUUID(),
      exerciseName: defaultExoName,
      variants: [],
      equipment: getDefaultEquipment(defaultExoName),
      sets: 3,
      reps: '8-10',
      charge: '',
      recovery: "2'00",
      notes: '',
    };

    setProgram((prev) => {
      const nextSessions = [...prev.sessions];
      const nextBlocs = [...nextSessions[activeSessionIndex].blocs];
      nextBlocs[blocIndex] = {
        ...nextBlocs[blocIndex],
        exercises: [...nextBlocs[blocIndex].exercises, newExo],
      };
      nextSessions[activeSessionIndex] = { ...nextSessions[activeSessionIndex], blocs: nextBlocs };
      return { ...prev, sessions: nextSessions };
    });
  };

  const handleRemoveExercise = (blocIndex: number, exerciseIndex: number) => {
    setProgram((prev) => {
      const nextSessions = [...prev.sessions];
      const nextBlocs = [...nextSessions[activeSessionIndex].blocs];
      nextBlocs[blocIndex] = {
        ...nextBlocs[blocIndex],
        exercises: nextBlocs[blocIndex].exercises.filter((_, i) => i !== exerciseIndex),
      };
      nextSessions[activeSessionIndex] = { ...nextSessions[activeSessionIndex], blocs: nextBlocs };
      return { ...prev, sessions: nextSessions };
    });
  };

  const handleUpdateExercise = (blocIndex: number, exerciseIndex: number, field: keyof ProgramExercise, value: any) => {
    setProgram((prev) => {
      const nextSessions = [...prev.sessions];
      const nextBlocs = [...nextSessions[activeSessionIndex].blocs];
      const nextExercises = [...nextBlocs[blocIndex].exercises];
      nextExercises[exerciseIndex] = {
        ...nextExercises[exerciseIndex],
        [field]: value,
      };

      // Si on change l'exercice, mettre à jour l'équipement par défaut si non spécifié
      if (field === 'exerciseName') {
        nextExercises[exerciseIndex].equipment = getDefaultEquipment(value);
      }

      nextBlocs[blocIndex] = { ...nextBlocs[blocIndex], exercises: nextExercises };
      nextSessions[activeSessionIndex] = { ...nextSessions[activeSessionIndex], blocs: nextBlocs };
      return { ...prev, sessions: nextSessions };
    });
  };

  const handleMoveExercise = (blocIndex: number, exerciseIndex: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? exerciseIndex - 1 : exerciseIndex + 1;
    const blocExercises = currentSession.blocs[blocIndex].exercises;
    if (targetIndex < 0 || targetIndex >= blocExercises.length) return;

    setProgram((prev) => {
      const nextSessions = [...prev.sessions];
      const nextBlocs = [...nextSessions[activeSessionIndex].blocs];
      nextBlocs[blocIndex] = {
        ...nextBlocs[blocIndex],
        exercises: arrayMove(nextBlocs[blocIndex].exercises, exerciseIndex, targetIndex),
      };
      nextSessions[activeSessionIndex] = { ...nextSessions[activeSessionIndex], blocs: nextBlocs };
      return { ...prev, sessions: nextSessions };
    });
  };

  // Drag & drop avec @dnd-kit au sein d'un bloc
  const handleDragEnd = (event: DragEndEvent, blocIndex: number) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const exercises = currentSession.blocs[blocIndex].exercises;
    const oldIndex = exercises.findIndex((ex) => ex.id === active.id);
    const newIndex = exercises.findIndex((ex) => ex.id === over.id);

    if (oldIndex !== -1 && newIndex !== -1) {
      setProgram((prev) => {
        const nextSessions = [...prev.sessions];
        const nextBlocs = [...nextSessions[activeSessionIndex].blocs];
        nextBlocs[blocIndex] = {
          ...nextBlocs[blocIndex],
          exercises: arrayMove(exercises, oldIndex, newIndex),
        };
        nextSessions[activeSessionIndex] = { ...nextSessions[activeSessionIndex], blocs: nextBlocs };
        return { ...prev, sessions: nextSessions };
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!program.title.trim()) return;
    await onSave(program, isNew ? undefined : initialProgram.title);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-20">
      {/* Barre de navigation / actions supérieure */}
      <div className="sticky top-0 z-20 -mx-4 px-4 py-3 bg-background/90 backdrop-blur-md border-b flex items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-2">
          <Button type="button" variant="ghost" size="icon-sm" onClick={onCancel} disabled={isSaving} className="h-8 w-8 text-muted-foreground">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <span className="font-bold text-sm truncate">{isNew ? 'Nouveau programme' : `Édition : ${initialProgram.title}`}</span>
        </div>

        <div className="flex items-center gap-2">
          {!isNew && onDelete && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setDeleteConfirmOpen(true)}
              disabled={isSaving}
              className="text-destructive hover:bg-destructive/10 h-8 px-2.5 text-xs"
            >
              <Trash2 className="h-3.5 w-3.5 mr-1" />
              <span className="hidden sm:inline">Supprimer</span>
            </Button>
          )}

          <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={isSaving} className="h-8 px-3 text-xs">
            Annuler
          </Button>

          <Button type="submit" size="sm" disabled={isSaving || !program.title.trim()} className="gap-1.5 h-8 px-3.5 text-xs">
            {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>Enregistrer</span>
          </Button>
        </div>
      </div>

      {/* Titre du programme */}
      <div className="p-4 rounded-xl border bg-card/60 space-y-2">
        <Label htmlFor="program-title" className="text-xs font-semibold text-muted-foreground">
          Nom du programme
        </Label>
        <Input
          id="program-title"
          value={program.title}
          onChange={(e) => handleTitleChange(e.target.value)}
          placeholder="Ex: PPL Hypertrophie, Full Body Force..."
          className="font-bold text-base h-10"
          required
        />
      </div>

      {/* Onglets / Sélecteur de séances (Jours) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Séances ({program.sessions.length})</Label>
          <Button type="button" variant="outline" size="sm" onClick={handleAddSession} className="h-7 text-xs gap-1 border-dashed">
            <Plus className="h-3 w-3" />
            Ajouter une séance
          </Button>
        </div>

        {/* Barre d'onglets des séances */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
          {program.sessions.map((session, index) => {
            const isActive = index === activeSessionIndex;
            const exCount = session.blocs.reduce((acc, b) => acc + b.exercises.length, 0);

            return (
              <button
                key={session.id || index}
                type="button"
                onClick={() => setActiveSessionIndex(index)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all shrink-0 ${
                  isActive
                    ? 'bg-primary text-primary-foreground border-primary shadow-xs font-semibold'
                    : 'bg-card text-muted-foreground border-border/60 hover:bg-muted/40'
                }`}
              >
                <span>{session.day}</span>
                <span
                  className={`text-[10px] px-1 py-0.2 rounded-full ${
                    isActive ? 'bg-primary-foreground/20 text-white' : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {exCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Contenu de la séance sélectionnée */}
      {currentSession ? (
        <div className="p-4 rounded-xl border bg-card/60 space-y-6">
          {/* Header de la séance : Nom du jour, Titre de la séance, Réorganisation & Suppression */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-md">
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-muted-foreground">Jour</Label>
                <select
                  value={currentSession.day}
                  onChange={(e) => handleUpdateSessionInfo('day', e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {DAYS_OF_WEEK.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-muted-foreground">Nom de la séance</Label>
                <Input
                  value={currentSession.session}
                  onChange={(e) => handleUpdateSessionInfo('session', e.target.value)}
                  placeholder="Ex: Push Force, Pull..."
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="flex items-center gap-1 self-end sm:self-center">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={activeSessionIndex === 0}
                onClick={() => handleMoveSession(activeSessionIndex, 'left')}
                title="Déplacer vers la gauche"
                className="h-8 w-8 text-muted-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={activeSessionIndex === program.sessions.length - 1}
                onClick={() => handleMoveSession(activeSessionIndex, 'right')}
                title="Déplacer vers la droite"
                className="h-8 w-8 text-muted-foreground"
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={program.sessions.length <= 1}
                onClick={() => handleRemoveSession(activeSessionIndex)}
                title="Supprimer la séance"
                className="h-8 w-8 text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* Liste des blocs de la séance */}
          <div className="space-y-6">
            {currentSession.blocs.map((bloc, blocIndex) => (
              <div key={bloc.id || blocIndex} className="p-3.5 rounded-xl border bg-background/50 space-y-3">
                {/* Header du bloc */}
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-border/50">
                  <div className="flex items-center gap-2 flex-1 max-w-xs">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                      {blocIndex + 1}
                    </span>
                    <Input
                      value={bloc.name}
                      onChange={(e) => handleUpdateBlocName(blocIndex, e.target.value)}
                      placeholder="Nom du bloc"
                      className="h-7 text-xs font-semibold uppercase tracking-wider"
                    />
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={blocIndex === 0}
                      onClick={() => handleMoveBloc(blocIndex, 'up')}
                      title="Monter le bloc"
                      className="h-7 w-7 text-muted-foreground"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={blocIndex === currentSession.blocs.length - 1}
                      onClick={() => handleMoveBloc(blocIndex, 'down')}
                      title="Descendre le bloc"
                      className="h-7 w-7 text-muted-foreground"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={currentSession.blocs.length <= 1}
                      onClick={() => handleRemoveBloc(blocIndex)}
                      title="Supprimer le bloc"
                      className="h-7 w-7 text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Liste des exercices avec @dnd-kit SortableContext */}
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(e) => handleDragEnd(e, blocIndex)}>
                  <SortableContext items={bloc.exercises.map((e) => e.id || '')} strategy={verticalListSortingStrategy}>
                    <div className="space-y-2">
                      {bloc.exercises.map((exercise, exerciseIndex) => {
                        const isExpanded = expandedExerciseId === exercise.id;

                        return (
                          <SortableExerciseRow key={exercise.id || exerciseIndex} id={exercise.id || ''}>
                            {({ ref: dragHandleRef, attributes, listeners }) => (
                              <div className="p-3 rounded-lg border bg-card/80 space-y-2.5 transition-all">
                                {/* Ligne supérieure de l'exercice */}
                                <div className="flex items-center gap-2">
                                  {/* Poignée de drag */}
                                  <button
                                    type="button"
                                    ref={dragHandleRef}
                                    {...attributes}
                                    {...listeners}
                                    className="cursor-grab active:cursor-grabbing p-1 text-muted-foreground/60 hover:text-foreground touch-none shrink-0"
                                    title="Glisser pour réordonner"
                                  >
                                    <GripVertical className="h-4 w-4" />
                                  </button>

                                  {/* Sélecteur d'exercice */}
                                  <div className="flex-1 min-w-0">
                                    <ExercisePicker
                                      value={exercise.exerciseName}
                                      onChange={(name) => handleUpdateExercise(blocIndex, exerciseIndex, 'exerciseName', name)}
                                    />
                                  </div>

                                  {/* Boutons monter/descendre & options & supprimer */}
                                  <div className="flex items-center gap-0.5 shrink-0">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-sm"
                                      disabled={exerciseIndex === 0}
                                      onClick={() => handleMoveExercise(blocIndex, exerciseIndex, 'up')}
                                      className="h-7 w-7 text-muted-foreground"
                                    >
                                      <ArrowUp className="h-3 w-3" />
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-sm"
                                      disabled={exerciseIndex === bloc.exercises.length - 1}
                                      onClick={() => handleMoveExercise(blocIndex, exerciseIndex, 'down')}
                                      className="h-7 w-7 text-muted-foreground"
                                    >
                                      <ArrowDown className="h-3 w-3" />
                                    </Button>
                                    <Button
                                      type="button"
                                      variant={isExpanded ? 'secondary' : 'ghost'}
                                      size="icon-sm"
                                      onClick={() => setExpandedExerciseId(isExpanded ? null : exercise.id || null)}
                                      className="h-7 w-7 text-muted-foreground"
                                      title="Options avancées (variante, équipement, notes)"
                                    >
                                      <Settings2 className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-sm"
                                      onClick={() => handleRemoveExercise(blocIndex, exerciseIndex)}
                                      className="h-7 w-7 text-destructive hover:bg-destructive/10"
                                      title="Supprimer l'exercice"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </Button>
                                  </div>
                                </div>

                                {/* Métriques principales : Séries, Reps, Charge, Repos */}
                                <div className="grid grid-cols-4 gap-2 pt-1">
                                  <div className="space-y-1">
                                    <Label className="text-[10px] text-muted-foreground">Séries</Label>
                                    <Input
                                      type="number"
                                      min={1}
                                      max={20}
                                      value={exercise.sets || 1}
                                      onChange={(e) => handleUpdateExercise(blocIndex, exerciseIndex, 'sets', parseInt(e.target.value, 10) || 1)}
                                      className="h-7 text-xs px-2"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="text-[10px] text-muted-foreground">Reps</Label>
                                    <Input
                                      value={exercise.reps || ''}
                                      onChange={(e) => handleUpdateExercise(blocIndex, exerciseIndex, 'reps', e.target.value)}
                                      placeholder="8-10"
                                      className="h-7 text-xs px-2"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="text-[10px] text-muted-foreground">Charge</Label>
                                    <Input
                                      value={exercise.charge || ''}
                                      onChange={(e) => handleUpdateExercise(blocIndex, exerciseIndex, 'charge', e.target.value)}
                                      placeholder="BW / 15kg"
                                      className="h-7 text-xs px-2"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="text-[10px] text-muted-foreground">Repos</Label>
                                    <Input
                                      value={exercise.recovery || ''}
                                      onChange={(e) => handleUpdateExercise(blocIndex, exerciseIndex, 'recovery', e.target.value)}
                                      placeholder="2'00"
                                      className="h-7 text-xs px-2"
                                    />
                                  </div>
                                </div>

                                {/* Options avancées dépliables */}
                                {isExpanded && (
                                  <div className="pt-2 border-t border-border/40 space-y-3 bg-muted/20 -mx-3 -mb-3 p-3 rounded-b-lg">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                      <div className="space-y-1">
                                        <Label className="text-[10px] text-muted-foreground">Équipement</Label>
                                        <select
                                          value={exercise.equipment || ''}
                                          onChange={(e) =>
                                            handleUpdateExercise(blocIndex, exerciseIndex, 'equipment', e.target.value as WorkoutEquipment)
                                          }
                                          className="w-full h-7 rounded border border-input bg-background px-2 text-xs"
                                        >
                                          {WORKOUT_EQUIPMENT.map((eq) => (
                                            <option key={eq} value={eq}>
                                              {eq}
                                            </option>
                                          ))}
                                        </select>
                                      </div>

                                      <div className="space-y-1">
                                        <Label className="text-[10px] text-muted-foreground">Précision variante (exoVariant)</Label>
                                        <Input
                                          value={exercise.exoVariant || ''}
                                          onChange={(e) => handleUpdateExercise(blocIndex, exerciseIndex, 'exoVariant', e.target.value)}
                                          placeholder="Ex: prise neutre, incliné..."
                                          className="h-7 text-xs"
                                        />
                                      </div>
                                    </div>

                                    {/* Sélecteur de tags de variantes */}
                                    <div className="space-y-1">
                                      <Label className="text-[10px] text-muted-foreground">Variantes d'exécution</Label>
                                      <div className="flex flex-wrap gap-1">
                                        {WORKOUT_VARIANTS.map((v) => {
                                          const isSelected = (exercise.variants || []).includes(v);
                                          return (
                                            <button
                                              key={v}
                                              type="button"
                                              onClick={() => {
                                                const current = exercise.variants || [];
                                                const next = isSelected ? current.filter((item) => item !== v) : [...current, v];
                                                handleUpdateExercise(blocIndex, exerciseIndex, 'variants', next);
                                              }}
                                              className={`text-[10px] px-2 py-0.5 rounded-full border transition-colors ${
                                                isSelected
                                                  ? 'bg-primary text-primary-foreground border-primary font-medium'
                                                  : 'bg-background text-muted-foreground border-border hover:bg-muted'
                                              }`}
                                            >
                                              {v}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    {/* Notes / Focus technique */}
                                    <div className="space-y-1">
                                      <Label className="text-[10px] text-muted-foreground">Notes / Focus Technique</Label>
                                      <Input
                                        value={exercise.notes || ''}
                                        onChange={(e) => handleUpdateExercise(blocIndex, exerciseIndex, 'notes', e.target.value)}
                                        placeholder="Ex: Focus tempo 3s excentrique, coudes serrés..."
                                        className="h-7 text-xs"
                                      />
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </SortableExerciseRow>
                        );
                      })}
                    </div>
                  </SortableContext>
                </DndContext>

                {/* Bouton d'ajout d'exercice */}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleAddExercise(blocIndex)}
                  className="w-full h-8 text-xs gap-1 border-dashed text-muted-foreground hover:text-primary mt-2"
                >
                  <Plus className="h-3 w-3" />
                  Ajouter un exercice dans {bloc.name}
                </Button>
              </div>
            ))}
          </div>

          {/* Bouton d'ajout de bloc */}
          <Button type="button" variant="outline" size="sm" onClick={handleAddBloc} className="w-full h-9 text-xs gap-1.5 border-dashed">
            <Plus className="h-3.5 w-3.5" />
            Ajouter un nouveau bloc à cette séance
          </Button>
        </div>
      ) : (
        <div className="text-center py-12 border rounded-xl border-dashed">
          <p className="text-xs text-muted-foreground mb-3">Aucune séance dans ce programme.</p>
          <Button type="button" size="sm" onClick={handleAddSession} className="gap-1 text-xs">
            <Plus className="h-3.5 w-3.5" />
            Ajouter la première séance
          </Button>
        </div>
      )}

      {/* Boîte de dialogue de confirmation de suppression */}
      <ConfirmationDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Supprimer le programme ?"
        description={`Es-tu certain de vouloir supprimer le programme "${program.title}" ? Cette action est irréversible dans Google Sheets.`}
        confirmLabel="Supprimer définitivement"
        cancelLabel="Annuler"
        destructive
        isConfirming={isSaving}
        onConfirm={async () => {
          if (onDelete && initialProgram.title) {
            await onDelete(initialProgram.title);
          }
        }}
      />
    </form>
  );
}
