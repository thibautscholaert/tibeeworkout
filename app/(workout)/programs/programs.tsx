'use client';

import { useWorkoutPrograms } from '@/lib/use-workout-programs';
import { Program } from '@/lib/types';
import { Calendar, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ProgramEditor } from './program-editor';
import { ProgramView } from './program-view';

function getCurrentDayInFrench(): string {
  const days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  const today = new Date();
  return days[today.getDay()];
}

export default function Programs() {
  const { workoutPrograms: programs, isLoading, isSaving, saveProgram, deleteProgram } = useWorkoutPrograms();

  const [currentDay, setCurrentDay] = useState<string>('');
  const [selectedProgram, setSelectedProgram] = useState<Program | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editingProgram, setEditingProgram] = useState<Program | null>(null);
  const [isNewProgram, setIsNewProgram] = useState(false);

  useEffect(() => {
    setCurrentDay(getCurrentDayInFrench());
  }, []);

  useEffect(() => {
    if (programs.length > 0 && !selectedProgram) {
      setSelectedProgram(programs[0]);
    } else if (programs.length > 0 && selectedProgram) {
      // Mettre à jour la référence si le programme sélectionné a changé suite à un re-fetch
      const updated = programs.find((p) => p.title === selectedProgram.title);
      if (updated) {
        setSelectedProgram(updated);
      }
    }
  }, [programs, selectedProgram]);

  const handleStartEdit = (programToEdit: Program) => {
    setEditingProgram(programToEdit);
    setIsNewProgram(false);
    setIsEditing(true);
  };

  const handleStartCreate = () => {
    const newEmptyProgram: Program = {
      id: crypto.randomUUID(),
      title: 'Nouveau programme',
      sessions: [
        {
          id: crypto.randomUUID(),
          day: 'Lundi',
          session: 'Séance 1',
          blocs: [
            {
              id: crypto.randomUUID(),
              name: 'Bloc Principal',
              exercises: [
                {
                  id: crypto.randomUUID(),
                  exerciseName: 'Pull up',
                  variants: [],
                  sets: 3,
                  reps: '8-10',
                  charge: 'BW',
                  recovery: "2'00",
                },
              ],
            },
          ],
        },
      ],
    };

    setEditingProgram(newEmptyProgram);
    setIsNewProgram(true);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditingProgram(null);
    setIsNewProgram(false);
  };

  const handleSave = async (updatedProgram: Program, originalTitle?: string) => {
    const result = await saveProgram(updatedProgram, originalTitle);
    if (result.success) {
      toast.success(isNewProgram ? 'Nouveau programme créé avec succès !' : 'Programme mis à jour avec succès !');
      setSelectedProgram(updatedProgram);
      setIsEditing(false);
      setEditingProgram(null);
      setIsNewProgram(false);
    } else {
      toast.error(result.error || 'Erreur lors de la sauvegarde dans Google Sheets');
    }
  };

  const handleDelete = async (title: string) => {
    const result = await deleteProgram(title);
    if (result.success) {
      toast.success(`Le programme "${title}" a été supprimé.`);
      setIsEditing(false);
      setEditingProgram(null);
      const remaining = programs.filter((p) => p.title !== title);
      setSelectedProgram(remaining[0] || null);
    } else {
      toast.error(result.error || 'Erreur lors de la suppression');
    }
  };

  if (isLoading && programs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Chargement de vos programmes...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* En-tête principal */}
      {!isEditing && (
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-primary/10 text-primary">
            <Calendar className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Programmes</h1>
            <p className="text-xs text-muted-foreground">Visualisez et personnalisez vos routines d'entraînement</p>
          </div>
        </div>
      )}

      {/* Mode Édition vs Mode Vue */}
      {isEditing && editingProgram ? (
        <ProgramEditor
          initialProgram={editingProgram}
          isNew={isNewProgram}
          onSave={handleSave}
          onCancel={handleCancelEdit}
          onDelete={isNewProgram ? undefined : handleDelete}
          isSaving={isSaving}
        />
      ) : (
        <ProgramView
          programs={programs}
          selectedProgram={selectedProgram}
          onSelectProgram={setSelectedProgram}
          onEditProgram={handleStartEdit}
          onCreateProgram={handleStartCreate}
          currentDay={currentDay}
        />
      )}
    </div>
  );
}
