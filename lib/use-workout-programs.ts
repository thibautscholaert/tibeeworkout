import { deleteProgram as deleteProgramAction, getPrograms, saveProgram as saveProgramAction } from '@/app/actions';
import { Program } from '@/lib/types';
import { useEffect, useState } from 'react';

export function useWorkoutPrograms() {
  const [workoutPrograms, setWorkoutPrograms] = useState<Program[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPrograms = async () => {
    try {
      setIsLoading(true);
      const result = await getPrograms();
      if (result.success) {
        setWorkoutPrograms(result.data);
        setError(null);
      } else {
        setError(result.error || 'Failed to fetch programs');
      }
    } catch (err) {
      setError('Failed to fetch programs');
      console.error('Error fetching programs:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const saveProgram = async (program: Program, originalTitle?: string) => {
    try {
      setIsSaving(true);
      const result = await saveProgramAction(program, originalTitle);
      if (result.success) {
        // Mise à jour optimiste
        setWorkoutPrograms((prev) => {
          const index = prev.findIndex((p) => p.title === (originalTitle || program.title));
          if (index >= 0) {
            const next = [...prev];
            next[index] = program;
            return next;
          }
          return [...prev, program];
        });
        await fetchPrograms();
        return { success: true };
      } else {
        return { success: false, error: result.error };
      }
    } catch (err) {
      console.error('Error in saveProgram:', err);
      return { success: false, error: 'Erreur lors de la sauvegarde du programme' };
    } finally {
      setIsSaving(false);
    }
  };

  const deleteProgram = async (title: string) => {
    try {
      setIsSaving(true);
      const result = await deleteProgramAction(title);
      if (result.success) {
        setWorkoutPrograms((prev) => prev.filter((p) => p.title !== title));
        return { success: true };
      } else {
        return { success: false, error: result.error };
      }
    } catch (err) {
      console.error('Error in deleteProgram:', err);
      return { success: false, error: 'Erreur lors de la suppression' };
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    fetchPrograms();
  }, []);

  return {
    workoutPrograms,
    isLoading,
    isSaving,
    error,
    fetchPrograms,
    saveProgram,
    deleteProgram,
  };
}
