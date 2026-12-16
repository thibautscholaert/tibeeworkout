'use client';

import { EXERCISES } from '@/lib/exercises';
import { type WorkoutVariant } from '@/lib/schemas';
import { groupSetsBySession } from '@/lib/stats-utils';
import type { WorkoutSet } from '@/lib/types';
import { calculateEstimated1RM, cn, formatDate } from '@/lib/utils';
import {
  Calendar,
  ChevronRight,
  Dumbbell,
  PersonStanding,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Zap,
} from 'lucide-react';
import React, { memo, useCallback, useEffect, useId, useMemo, useState } from 'react';

export interface SessionPoint {
  sessionKey: string;
  date: Date;
  dateFormatted: string;
  weight: number;
  reps: number;
  oneRM: number;
  variants: WorkoutVariant[];
  exoVariant?: string;
  equipment?: string;
  value: number; // Valeur sur l'axe Y (1RM ou charge pour lesté, reps/secondes pour PDC)
  isTimeBased: boolean;
  isBodyweight: boolean;
  displayPerf: string;
}

interface ExerciseSparklineProps {
  exerciseName: string;
  history: WorkoutSet[];
  selectedVariants?: WorkoutVariant[];
  selectedExoVariant?: string;
  currentWeight?: number;
  onSelectPerf?: (weight: number, reps: number, variants?: WorkoutVariant[], exoVariant?: string) => void;
  className?: string;
}

export const ExerciseSparkline = memo(function ExerciseSparkline({
  exerciseName,
  history,
  selectedVariants = [],
  selectedExoVariant,
  currentWeight = 0,
  onSelectPerf,
  className,
}: ExerciseSparklineProps) {
  const gradientId = useId();
  const [selectedPointIndex, setSelectedPointIndex] = useState<number | null>(null);

  const exerciseData = useMemo(
    () => EXERCISES.find((ex) => ex.name.toLowerCase() === exerciseName.toLowerCase()),
    [exerciseName]
  );

  // Détecter si l'exercice est à maintien isométrique (temps en secondes) ou répétitions
  const isTimeBased = useMemo(() => {
    if (exerciseData?.repType === 'time') return true;
    if (exerciseData?.repTypeUnit === 'second' || exerciseData?.repTypeUnit === 'minute') return true;
    return /hold|lever|planche|l-sit|v-sit|hang|plank|flag/i.test(exerciseName);
  }, [exerciseData, exerciseName]);

  const isBodyweightExercise = Boolean(exerciseData?.bodyweight);

  // Récupérer tous les sets pour cet exercice
  const allExerciseSets = useMemo(() => {
    if (!exerciseName || history.length === 0) return [];
    const norm = exerciseName.toLowerCase();
    return history.filter((s) => s.exerciseName.toLowerCase() === norm);
  }, [exerciseName, history]);

  // Séparation étanche : séries lestées vs séries au poids de corps (PDC)
  const weightedSets = useMemo(() => allExerciseSets.filter((s) => s.weight > 0), [allExerciseSets]);
  const bodyweightSets = useMemo(() => allExerciseSets.filter((s) => s.weight === 0), [allExerciseSets]);

  const weightedSessionCount = useMemo(() => groupSetsBySession(weightedSets).size, [weightedSets]);
  const bwSessionCount = useMemo(() => groupSetsBySession(bodyweightSets).size, [bodyweightSets]);

  const hasBothCategories = weightedSessionCount > 0 && bwSessionCount > 0;

  // Mode actif : Lesté vs Poids de corps
  const [weightMode, setWeightMode] = useState<'weighted' | 'bodyweight'>(() => {
    if (currentWeight > 0 && weightedSets.length > 0) return 'weighted';
    if (currentWeight === 0 && bodyweightSets.length > 0) return 'bodyweight';
    return weightedSets.length > 0 ? 'weighted' : 'bodyweight';
  });

  // Bascule automatique contextuelle selon la charge tapée dans le formulaire
  useEffect(() => {
    if (currentWeight > 0 && weightedSets.length > 0) {
      setWeightMode('weighted');
      setSelectedPointIndex(null);
    } else if (currentWeight === 0 && bodyweightSets.length > 0) {
      setWeightMode('bodyweight');
      setSelectedPointIndex(null);
    }
  }, [currentWeight, weightedSets.length, bodyweightSets.length]);

  // Filtrage combiné par variations : variants ET/OU exoVariant
  const [variantFilterMode, setVariantFilterMode] = useState<'variant' | 'all'>('variant');
  const hasActiveVariantFilter = selectedVariants.length > 0;
  const hasActiveExoVariantFilter = Boolean(selectedExoVariant);
  const hasActiveVariationFilter = hasActiveVariantFilter || hasActiveExoVariantFilter;

  // Libellé de la variation active pour les boutons de filtre
  const activeVariationLabel = useMemo(() => {
    const parts: string[] = [];
    if (selectedExoVariant) parts.push(selectedExoVariant);
    if (selectedVariants.length > 0) parts.push(...selectedVariants);
    return parts.join(' • ');
  }, [selectedExoVariant, selectedVariants]);

  // Prédicat de correspondance pour une série avec la variation active
  const isSetMatchingVariation = useCallback(
    (s: WorkoutSet) => {
      // 1. Si un exoVariant est sélectionné, la série doit correspondre
      if (selectedExoVariant) {
        if ((s.exoVariant || '').trim().toLowerCase() !== selectedExoVariant.trim().toLowerCase()) {
          return false;
        }
      }
      // 2. Si des variantes sont sélectionnées, la série doit contenir au moins une de ces variantes
      if (selectedVariants.length > 0) {
        const hasVariantMatch = s.variants?.some((v) => selectedVariants.includes(v));
        if (!hasVariantMatch) {
          return false;
        }
      }
      return true;
    },
    [selectedExoVariant, selectedVariants]
  );

  const targetCategorySets = weightMode === 'weighted' ? weightedSets : bodyweightSets;

  const matchingVariationSetsCount = useMemo(() => {
    if (!hasActiveVariationFilter) return 0;
    return targetCategorySets.filter(isSetMatchingVariation).length;
  }, [targetCategorySets, hasActiveVariationFilter, isSetMatchingVariation]);

  const isFilteringByVariation =
    hasActiveVariationFilter && variantFilterMode === 'variant' && matchingVariationSetsCount > 0;

  // Construction des points chronologiques de la courbe
  const sessionPoints = useMemo<SessionPoint[]>(() => {
    if (targetCategorySets.length === 0) return [];

    let filtered = targetCategorySets;
    if (isFilteringByVariation) {
      filtered = targetCategorySets.filter(isSetMatchingVariation);
    }

    if (filtered.length === 0) return [];

    const sessions = groupSetsBySession(filtered);
    const points: SessionPoint[] = [];

    sessions.forEach((sets, sessionKey) => {
      if (sets.length === 0) return;

      // Meilleure série de la séance selon le mode actif
      const bestSet = [...sets].sort((a, b) => {
        // En mode lesté : meilleur 1RM estimé ou plus lourd × reps
        if (weightMode === 'weighted') {
          const oneRMA = a.estimated1RM || calculateEstimated1RM(a.weight, a.reps, exerciseName) || a.weight;
          const oneRMB = b.estimated1RM || calculateEstimated1RM(b.weight, b.reps, exerciseName) || b.weight;
          if (oneRMB !== oneRMA) return oneRMB - oneRMA;
          if (b.weight !== a.weight) return b.weight - a.weight;
          return b.reps - a.reps;
        }

        // En mode PDC isométrique : durée de maintien maximale (secondes)
        if (isTimeBased) {
          return b.reps - a.reps;
        }

        // En mode PDC dynamique (reps) : max répétitions
        return b.reps - a.reps;
      })[0];

      const oneRM =
        bestSet.estimated1RM ||
        calculateEstimated1RM(bestSet.weight, bestSet.reps, exerciseName) ||
        bestSet.weight;

      // Valeur numérique pour l'axe Y
      let value: number;
      if (weightMode === 'weighted') {
        value = oneRM || bestSet.weight;
      } else {
        value = bestSet.reps;
      }

      // Formatage du texte de performance
      let displayPerf = '';
      if (weightMode === 'weighted') {
        displayPerf = `${bestSet.reps} reps × +${bestSet.weight}kg`;
      } else if (isTimeBased) {
        displayPerf = `${bestSet.reps}s hold (PDC)`;
      } else {
        displayPerf = `${bestSet.reps} reps (PDC)`;
      }

      points.push({
        sessionKey,
        date: new Date(bestSet.timestamp),
        dateFormatted: formatDate(new Date(bestSet.timestamp)),
        weight: bestSet.weight,
        reps: bestSet.reps,
        oneRM,
        variants: bestSet.variants || [],
        exoVariant: bestSet.exoVariant,
        equipment: bestSet.equipment,
        value,
        isTimeBased,
        isBodyweight: weightMode === 'bodyweight',
        displayPerf,
      });
    });

    // Trier chronologiquement et garder jusqu'aux 8 dernières séances
    return points.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(-8);
  }, [
    targetCategorySets,
    isFilteringByVariation,
    isSetMatchingVariation,
    weightMode,
    isTimeBased,
    exerciseName,
  ]);

  // Si aucun historique pour cet exercice
  if (allExerciseSets.length === 0) {
    return null;
  }

  // Si la variation demandée (variants / exoVariant) n'a pas encore d'historique dans ce mode
  if (hasActiveVariationFilter && matchingVariationSetsCount === 0 && variantFilterMode === 'variant') {
    return (
      <div className={cn('rounded-xl border border-border/50 bg-card/60 p-2.5 shadow-xs backdrop-blur-xs my-2', className)}>
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Zap className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            <span>
              Nouvelle variation {weightMode === 'weighted' ? 'lestée' : 'PDC'} : <strong className="text-foreground">{activeVariationLabel}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setVariantFilterMode('all')}
            className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
          >
            Voir tout ({targetCategorySets.length})
          </button>
        </div>
      </div>
    );
  }

  if (sessionPoints.length === 0) return null;

  // Calcul du delta de tendance par rapport à la séance précédente
  const firstPoint = sessionPoints[0];
  const lastPoint = sessionPoints[sessionPoints.length - 1];
  const previousPoint = sessionPoints.length >= 2 ? sessionPoints[sessionPoints.length - 2] : null;

  const diffFromPrevious = previousPoint ? lastPoint.value - previousPoint.value : 0;
  const isUp = diffFromPrevious > 0;
  const isDown = diffFromPrevious < 0;

  // Paramètres SVG
  const svgWidth = 260;
  const svgHeight = 44;
  const padX = 10;
  const padY = 8;

  const values = sessionPoints.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const valRange = maxVal === minVal ? 1 : maxVal - minVal;

  const coords = sessionPoints.map((p, i) => {
    const x =
      sessionPoints.length === 1
        ? svgWidth / 2
        : padX + (i / (sessionPoints.length - 1)) * (svgWidth - padX * 2);
    const y = svgHeight - padY - ((p.value - minVal) / valRange) * (svgHeight - padY * 2);
    return { x, y, point: p, index: i };
  });

  // Tracé lissé SVG
  let linePath = '';
  let areaPath = '';

  if (coords.length === 1) {
    linePath = `M ${coords[0].x - 12} ${coords[0].y} L ${coords[0].x + 12} ${coords[0].y}`;
  } else {
    coords.forEach((curr, i) => {
      if (i === 0) {
        linePath += `M ${curr.x} ${curr.y}`;
      } else {
        const prev = coords[i - 1];
        const cp1x = prev.x + (curr.x - prev.x) / 2;
        const cp1y = prev.y;
        const cp2x = prev.x + (curr.x - prev.x) / 2;
        const cp2y = curr.y;
        linePath += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${curr.x} ${curr.y}`;
      }
    });

    const first = coords[0];
    const last = coords[coords.length - 1];
    areaPath = `${linePath} L ${last.x} ${svgHeight} L ${first.x} ${svgHeight} Z`;
  }

  // Point inspecté (dernier par défaut)
  const activePoint =
    selectedPointIndex !== null && coords[selectedPointIndex]
      ? coords[selectedPointIndex].point
      : lastPoint;

  return (
    <div
      className={cn(
        'rounded-xl border border-border/50 bg-card/60 p-2.5 transition-all shadow-xs backdrop-blur-xs my-2',
        className
      )}
    >
      {/* En-tête : Titre contextuel + Onglets Lesté / PDC + Filtre Variation + Badge Tendance */}
      <div className="flex items-center justify-between gap-1.5 mb-1.5 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="text-xs font-semibold text-foreground">
            {weightMode === 'weighted' ? 'Force Lestée' : isTimeBased ? 'Holds PDC' : 'Volume PDC'}
          </span>

          {/* Onglets contextuels Lesté vs PDC si les deux existent pour cet exercice */}
          {hasBothCategories && (
            <div className="inline-flex rounded-md bg-muted/60 p-0.5 border border-border/40 text-[10px]">
              <button
                type="button"
                onClick={() => {
                  setWeightMode('weighted');
                  setSelectedPointIndex(null);
                }}
                className={cn(
                  'px-1.5 py-0.5 rounded font-medium transition-colors cursor-pointer flex items-center gap-1',
                  weightMode === 'weighted'
                    ? 'bg-background text-foreground shadow-2xs font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                )}
                title="Afficher uniquement les séries lestées (> 0 kg)"
              >
                <Dumbbell className="h-2.5 w-2.5" />
                <span>Lesté ({weightedSessionCount})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setWeightMode('bodyweight');
                  setSelectedPointIndex(null);
                }}
                className={cn(
                  'px-1.5 py-0.5 rounded font-medium transition-colors cursor-pointer flex items-center gap-1',
                  weightMode === 'bodyweight'
                    ? 'bg-background text-foreground shadow-2xs font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                )}
                title="Afficher uniquement les séries au poids de corps (finishers / volume)"
              >
                <PersonStanding className="h-2.5 w-2.5" />
                <span>PDC ({bwSessionCount})</span>
              </button>
            </div>
          )}

          {/* Filtre variation active (variants + exoVariant) */}
          {hasActiveVariationFilter && matchingVariationSetsCount > 0 && (
            <div className="inline-flex rounded-md bg-muted/60 p-0.5 border border-border/40 text-[10px]">
              <button
                type="button"
                onClick={() => {
                  setVariantFilterMode('variant');
                  setSelectedPointIndex(null);
                }}
                className={cn(
                  'px-1.5 py-0.2 rounded font-medium transition-colors cursor-pointer',
                  isFilteringByVariation
                    ? 'bg-background text-foreground shadow-2xs font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                )}
                title={`Filtrer uniquement sur ${activeVariationLabel}`}
              >
                {activeVariationLabel}
              </button>
              <button
                type="button"
                onClick={() => {
                  setVariantFilterMode('all');
                  setSelectedPointIndex(null);
                }}
                className={cn(
                  'px-1.5 py-0.2 rounded font-medium transition-colors cursor-pointer',
                  !isFilteringByVariation
                    ? 'bg-background text-foreground shadow-2xs font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                )}
                title="Afficher toutes les variations de cette catégorie"
              >
                Tout ({targetCategorySets.length})
              </button>
            </div>
          )}
        </div>

        {/* Badge Tendance */}
        {previousPoint && (
          <div
            className={cn(
              'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold border shrink-0',
              isUp
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                : isDown
                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                : 'bg-muted/40 text-muted-foreground border-border/40'
            )}
          >
            {isUp ? <TrendingUp className="h-3 w-3" /> : isDown ? <TrendingDown className="h-3 w-3" /> : null}
            <span>
              {isUp ? '+' : ''}
              {weightMode === 'weighted'
                ? `${diffFromPrevious.toFixed(1)} kg`
                : isTimeBased
                ? `${Math.round(diffFromPrevious)}s`
                : `${Math.round(diffFromPrevious)} reps`}
            </span>
          </div>
        )}
      </div>

      {/* Graphique SVG Sparkline sans scale CSS (zéro décalage) */}
      <div className="relative w-full h-[46px] my-1">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-full overflow-visible"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.25" />
              <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Dégradé sous la courbe */}
          {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}

          {/* Ligne de tendance */}
          <path
            d={linePath}
            fill="none"
            className="stroke-primary"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Points interactifs */}
          {coords.map((c, i) => {
            const isLast = i === coords.length - 1;
            const isSelected = selectedPointIndex === i;

            return (
              <g
                key={c.point.sessionKey}
                className="cursor-pointer"
                onClick={() => setSelectedPointIndex(i)}
              >
                {/* Zone de clic élargie pour smartphone */}
                <circle cx={c.x} cy={c.y} r="12" fill="transparent" />

                {/* Halo de sélection centré */}
                {isSelected && (
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r="6.5"
                    className="fill-primary/20 stroke-primary/50"
                    strokeWidth="1.5"
                  />
                )}

                {/* Halo pulsant sur la dernière séance */}
                {isLast && !isSelected && (
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r="5.5"
                    className="fill-primary/20 stroke-primary/40 animate-pulse"
                    strokeWidth="1"
                  />
                )}

                {/* Point central (rayon pur SVG) */}
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isSelected ? 4 : isLast ? 3.5 : 2.5}
                  className={cn(
                    'stroke-background stroke-2 transition-colors',
                    isSelected
                      ? 'fill-primary'
                      : isLast
                      ? 'fill-primary'
                      : 'fill-primary/75 hover:fill-primary'
                  )}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Détail de la séance sélectionnée (Date, Variante, Perf, Appliquer) */}
      <div className="flex items-center justify-between gap-1.5 mt-1 pt-1.5 border-t border-border/40 text-xs">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <Calendar className="h-3 w-3 text-muted-foreground shrink-0" />
          <span className="text-[11px] text-muted-foreground shrink-0">
            {activePoint.dateFormatted} :
          </span>

          {/* Badge de la variante (si différente du default) */}
          {activePoint.variants.length > 0 && activePoint.variants[0] !== 'default' && (
            <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium bg-primary/10 text-primary border border-primary/20">
              {activePoint.variants.join(', ')}
            </span>
          )}

          {/* Badge exoVariant (ex: scapula, 90°, chest to bar, etc.) */}
          {activePoint.exoVariant && (
            <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium bg-sky-500/10 text-sky-700 dark:text-sky-400 border border-sky-500/20">
              {activePoint.exoVariant}
            </span>
          )}

          {/* Performance adaptée (sans mélange lesté / PDC) */}
          <span className="font-semibold text-foreground text-xs whitespace-nowrap">
            {activePoint.displayPerf}
          </span>

          {/* 1RM estimé si lesté */}
          {weightMode === 'weighted' && activePoint.oneRM > 0 && (
            <span className="text-[10px] text-primary/80 font-mono hidden sm:inline">
              (~{activePoint.oneRM}kg 1RM)
            </span>
          )}
        </div>

        {/* Bouton pour appliquer la charge, répétitions et variations */}
        {onSelectPerf && (
          <button
            type="button"
            onClick={() =>
              onSelectPerf(
                activePoint.weight,
                activePoint.reps,
                activePoint.variants,
                activePoint.exoVariant
              )
            }
            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:text-primary/80 hover:bg-primary/10 px-1.5 py-0.5 rounded transition-colors shrink-0 cursor-pointer"
            title="Appliquer cette séance dans le formulaire"
          >
            <span>Appliquer</span>
            <ChevronRight className="h-3 w-3" />
          </button>
        )}
      </div>
    </div>
  );
});
