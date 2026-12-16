'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { EXERCISES } from '@/lib/exercises';
import { cn } from '@/lib/utils';
import { Check, ChevronDown, Dumbbell, PersonStandingIcon, Search } from 'lucide-react';
import { useState } from 'react';

interface ExercisePickerProps {
  value: string;
  onChange: (exerciseName: string) => void;
  className?: string;
}

export function ExercisePicker({ value, onChange, className }: ExercisePickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filteredExercises = EXERCISES.filter((ex) => ex.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" role="combobox" className={cn('w-full justify-between h-9 text-xs font-medium bg-background', className)}>
          <span className="truncate">{value || 'Sélectionner un exercice'}</span>
          <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[calc(100vw-3rem)] max-w-sm p-0 shadow-lg" align="start">
        <div className="p-2 border-b flex items-center gap-2">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <Input
            placeholder="Rechercher un exercice..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 text-xs border-none shadow-none focus-visible:ring-0 p-0"
            autoFocus
          />
        </div>
        <div className="max-h-[260px] overflow-y-auto p-1 divide-y divide-border/20">
          {filteredExercises.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">Aucun exercice trouvé</p>
          ) : (
            filteredExercises.map((exercise) => {
              const isSelected = exercise.name.toLowerCase() === value.toLowerCase();
              return (
                <button
                  key={exercise.name}
                  type="button"
                  onClick={() => {
                    onChange(exercise.name);
                    setOpen(false);
                    setSearch('');
                  }}
                  className={cn(
                    'relative flex w-full cursor-pointer items-center justify-between rounded-md px-2.5 py-2 text-xs outline-none transition-colors text-left',
                    'hover:bg-accent hover:text-accent-foreground',
                    isSelected && 'bg-accent/70 font-semibold'
                  )}
                >
                  <div className="flex items-center gap-2 truncate">
                    {exercise.bodyweight ? (
                      <PersonStandingIcon className="h-3.5 w-3.5 text-green-500 shrink-0" />
                    ) : (
                      <Dumbbell className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                    )}
                    <span className="truncate">{exercise.name}</span>
                  </div>
                  {isSelected && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
