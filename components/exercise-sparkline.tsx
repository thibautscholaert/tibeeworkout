'use client';

import { EXERCISES, getDefaultEquipment } from '@/lib/exercises';
import {
  calculateLeverageScore,
  getExerciseLeverageProgress,
  getSetLeverageLevel,
  isLeverageExercise,
  LEVERAGE_LEVELS,
  type LeverageLevel,
  type LeverageTierId,
} from '@/lib/leverage';
import { type WorkoutEquipment, type WorkoutVariant } from '@/lib/schemas';
import { groupSetsBySession } from '@/lib/stats-utils';
import type { WorkoutSet } from '@/lib/types';
import { calculateEstimated1RM, cn, formatDate } from '@/lib/utils';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Dumbbell,
  Layers,
  Lock,
  PersonStanding,
  Rocket,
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
  equipment?: WorkoutEquipment;
  value: number; // Valeur sur l'axe Y (1RM ou charge pour lesté, reps/secondes pour BW, ou score de levier normalisé)
  isTimeBased: boolean;
  isMinutes?: boolean;
  isBodyweight: boolean;
  displayPerf: string;
  leverageLevel?: LeverageLevel | null;
  leverageScore?: number;
  isLevelUp?: boolean;
  sessionTotalTut?: number;
  sessionSetsCount?: number;
}

interface ExerciseSparklineProps {
  exerciseName: string;
  history: WorkoutSet[];
  selectedVariants?: WorkoutVariant[];
  selectedExoVariant?: string;
  selectedEquipment?: WorkoutEquipment;
  currentWeight?: number;
  onSelectPerf?: (
    weight: number,
    reps: number,
    variants?: WorkoutVariant[],
    exoVariant?: string,
    equipment?: WorkoutEquipment
  ) => void;
  className?: string;
}

export const ExerciseSparkline = memo(function ExerciseSparkline({
  exerciseName,
  history,
  selectedVariants = [],
  selectedExoVariant,
  selectedEquipment,
  currentWeight = 0,
  onSelectPerf,
  className,
}: ExerciseSparklineProps) {
  const gradientId = useId();
  const [selectedPointIndex, setSelectedPointIndex] = useState<number | null>(null);

  const defaultEquipment = useMemo(() => getDefaultEquipment(exerciseName), [exerciseName]);

  const exerciseData = useMemo(() => EXERCISES.find((ex) => ex.name.toLowerCase() === exerciseName.toLowerCase()), [exerciseName]);
  const isMinutes = exerciseData?.repTypeUnit === 'minute';

  // Détecter si l'exercice est à maintien isométrique (temps en secondes) ou répétitions
  const isTimeBased = useMemo(() => {
    if (isMinutes) return false;
    if (exerciseData?.repType === 'time') return true;
    if (exerciseData?.repTypeUnit === 'second') return true;
    return /hold|lever|planche|l-sit|v-sit|hang|plank|flag/i.test(exerciseName);
  }, [exerciseData, exerciseName, isMinutes]);

  const isBodyweightExercise = Boolean(exerciseData?.bodyweight);

  // Récupérer tous les sets pour cet exercice avec équipement normalisé
  const allExerciseSets = useMemo(() => {
    if (!exerciseName || history.length === 0) return [];
    const norm = exerciseName.toLowerCase();
    return history
      .filter((s) => s.exerciseName.toLowerCase() === norm)
      .map((s) => ({
        ...s,
        equipment: (s.equipment || defaultEquipment) as WorkoutEquipment,
      }));
  }, [exerciseName, history, defaultEquipment]);

  // Équipements uniques présents dans l'historique pour cet exercice
  const availableEquipments = useMemo(() => {
    const counts = new Map<WorkoutEquipment, number>();
    allExerciseSets.forEach((s) => {
      const eq = s.equipment;
      counts.set(eq, (counts.get(eq) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([equipment, count]) => ({ equipment, count }));
  }, [allExerciseSets]);

  // Filtre d'équipement actif (synchronisé par défaut sur selectedEquipment si fourni)
  const [equipmentFilter, setEquipmentFilter] = useState<WorkoutEquipment | 'all'>(() => {
    if (selectedEquipment) return selectedEquipment;
    if (availableEquipments.length > 0) return availableEquipments[0].equipment;
    return defaultEquipment;
  });

  // Synchronisation contextuelle quand l'utilisateur change d'équipement dans le formulaire
  useEffect(() => {
    if (selectedEquipment) {
      setEquipmentFilter(selectedEquipment);
      setSelectedPointIndex(null);
    }
  }, [selectedEquipment]);

  // Séries filtrées par équipement
  const equipmentFilteredSets = useMemo(() => {
    if (equipmentFilter === 'all') return allExerciseSets;
    return allExerciseSets.filter((s) => s.equipment === equipmentFilter);
  }, [allExerciseSets, equipmentFilter]);

  // Détection de figure statique de levier
  const isLeverage = useMemo(() => isLeverageExercise(exerciseName, equipmentFilteredSets), [exerciseName, equipmentFilteredSets]);

  const leverageProgress = useMemo(() => getExerciseLeverageProgress(exerciseName, equipmentFilteredSets), [exerciseName, equipmentFilteredSets]);

  // Mode de métrique pour les leviers : Score normalisé vs Temps brut
  const [leverageMetricMode, setLeverageMetricMode] = useState<'score' | 'raw'>('score');

  // Séparation étanche : séries lestées vs séries au poids de corps (BW)
  const weightedSets = useMemo(() => equipmentFilteredSets.filter((s) => s.weight > 0), [equipmentFilteredSets]);
  const bodyweightSets = useMemo(() => equipmentFilteredSets.filter((s) => s.weight === 0), [equipmentFilteredSets]);

  const weightedSessionCount = useMemo(() => groupSetsBySession(weightedSets).size, [weightedSets]);
  const bwSessionCount = useMemo(() => groupSetsBySession(bodyweightSets).size, [bodyweightSets]);

  const hasBothCategories = weightedSessionCount > 0 && bwSessionCount > 0;

  // Mode actif : Lesté vs Poids de corps
  const [weightMode, setWeightMode] = useState<'weighted' | 'bodyweight'>(() => {
    if (currentWeight > 0 && weightedSets.length > 0) return 'weighted';
    if (currentWeight === 0 && bodyweightSets.length > 0) return 'bodyweight';
    return weightedSets.length > 0 ? 'weighted' : 'bodyweight';
  });

  // Sélection interactive du palier de levier (Ladder tier filter)
  const [selectedLeverageTier, setSelectedLeverageTier] = useState<LeverageTierId | 'all'>('all');

  // État dépliable pour préserver la lisibilité et l'espace vertical sur smartphone
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  // Synchronisation contextuelle quand l'utilisateur change de variante dans le formulaire
  useEffect(() => {
    if (isLeverage && selectedVariants.length > 0) {
      const match = LEVERAGE_LEVELS.find((l) => selectedVariants.includes(l.id as WorkoutVariant));
      if (match) {
        setSelectedLeverageTier(match.id);
      }
    }
  }, [isLeverage, selectedVariants]);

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
      // Pour les figures de levier : filtrage selon le palier sélectionné dans l'échelle
      if (isLeverage && selectedLeverageTier !== 'all') {
        const lvl = getSetLeverageLevel(s);
        return lvl?.id === selectedLeverageTier;
      }

      // Pour les exercices classiques : filtrage par variation du formulaire
      if (!isLeverage) {
        if (selectedExoVariant) {
          if ((s.exoVariant || '').trim().toLowerCase() !== selectedExoVariant.trim().toLowerCase()) {
            return false;
          }
        }
        if (selectedVariants.length > 0) {
          const hasVariantMatch = s.variants?.some((v) => selectedVariants.includes(v));
          if (!hasVariantMatch) {
            return false;
          }
        }
      }
      return true;
    },
    [isLeverage, selectedLeverageTier, selectedExoVariant, selectedVariants]
  );

  const targetCategorySets = weightMode === 'weighted' ? weightedSets : bodyweightSets;

  const matchingVariationSetsCount = useMemo(() => {
    if (!hasActiveVariationFilter) return 0;
    return targetCategorySets.filter(isSetMatchingVariation).length;
  }, [targetCategorySets, hasActiveVariationFilter, isSetMatchingVariation]);

  const isFilteringByVariation = isLeverage
    ? selectedLeverageTier !== 'all'
    : hasActiveVariationFilter && variantFilterMode === 'variant' && matchingVariationSetsCount > 0;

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

        // En mode BW isométrique : durée de maintien maximale (secondes)
        if (isTimeBased) {
          return b.reps - a.reps;
        }

        // En mode BW dynamique (reps) : max répétitions
        return b.reps - a.reps;
      })[0];

      const oneRM = bestSet.estimated1RM || calculateEstimated1RM(bestSet.weight, bestSet.reps, exerciseName) || bestSet.weight;

      // Volume isométrique cumulé (TUT en secondes) ou temps total en minutes
      const sessionTotalTut = isTimeBased || isMinutes ? sets.reduce((sum, s) => sum + (s.reps || 0), 0) : undefined;
      const sessionSetsCount = sets.length;

      // Palier de levier et score normalisé d'effort
      const leverageLevel = getSetLeverageLevel(bestSet);
      const leverageScore = leverageLevel ? calculateLeverageScore(leverageLevel.level, bestSet.reps, bestSet.weight) : undefined;

      // Valeur numérique pour l'axe Y
      let value: number;
      if (weightMode === 'weighted') {
        value = oneRM || bestSet.weight;
      } else if (isLeverage && leverageMetricMode === 'score' && selectedLeverageTier === 'all' && leverageScore !== undefined) {
        value = leverageScore;
      } else {
        value = bestSet.reps;
      }

      // Formatage du texte de performance
      let displayPerf = '';
      if (weightMode === 'weighted') {
        displayPerf = `${bestSet.reps} reps × +${bestSet.weight}kg`;
      } else if (isLeverage && leverageScore !== undefined && selectedLeverageTier === 'all' && leverageMetricMode === 'score') {
        displayPerf = `${bestSet.reps}s hold • ${leverageScore} pts`;
      } else if (isMinutes) {
        displayPerf = `${bestSet.reps} min (BW)`;
      } else if (isTimeBased) {
        displayPerf = `${bestSet.reps}s hold (BW)`;
      } else {
        displayPerf = `${bestSet.reps} reps (BW)`;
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
        isMinutes,
        isBodyweight: weightMode === 'bodyweight',
        displayPerf,
        leverageLevel,
        leverageScore,
        sessionTotalTut,
        sessionSetsCount,
      });
    });

    // Trier chronologiquement et garder jusqu'aux 8 dernières séances
    const sortedPoints = points.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(-8);

    // Annoter chaque point avec isLevelUp si son niveau de levier surpasse le record ABSOLU de palier antérieur
    // (évite tout faux Level Up si l'athlète a fait une série moins intense en mode éco entre deux)
    let runningAllTimeMaxLevel = 0;
    return sortedPoints.map((pt) => {
      const ptLevel = pt.leverageLevel?.level ?? 0;
      const isLevelUp = ptLevel > runningAllTimeMaxLevel && runningAllTimeMaxLevel > 0;
      if (ptLevel > runningAllTimeMaxLevel) {
        runningAllTimeMaxLevel = ptLevel;
      }
      return { ...pt, isLevelUp };
    });
  }, [
    targetCategorySets,
    isFilteringByVariation,
    isSetMatchingVariation,
    weightMode,
    isTimeBased,
    isLeverage,
    selectedLeverageTier,
    leverageMetricMode,
    exerciseName,
  ]);

  // Si aucun historique pour cet exercice
  if (allExerciseSets.length === 0) {
    return null;
  }

  // Si l'équipement sélectionné n'a pas encore d'historique
  if (equipmentFilteredSets.length === 0 && allExerciseSets.length > 0) {
    return (
      <div className={cn('rounded-xl border border-border/50 bg-card/60 p-2.5 shadow-xs backdrop-blur-xs my-2', className)}>
        <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
            <span>
              Nouvel équipement : <strong className="text-foreground capitalize">{equipmentFilter}</strong> (0 série)
            </span>
          </div>
          {availableEquipments.length > 0 && (
            <div className="flex items-center gap-1.5 text-[11px] flex-wrap">
              <span className="text-muted-foreground">Historique :</span>
              {availableEquipments.map((eq) => (
                <button
                  key={eq.equipment}
                  type="button"
                  onClick={() => {
                    setEquipmentFilter(eq.equipment);
                    setSelectedPointIndex(null);
                  }}
                  className="text-primary hover:underline font-medium cursor-pointer capitalize"
                >
                  {eq.equipment} ({eq.count})
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Si la variation demandée (variants / exoVariant) n'a pas encore d'historique dans ce mode
  if (hasActiveVariationFilter && matchingVariationSetsCount === 0 && variantFilterMode === 'variant') {
    return (
      <div className={cn('rounded-xl border border-border/50 bg-card/60 p-2.5 shadow-xs backdrop-blur-xs my-2', className)}>
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Zap className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            <span>
              Nouvelle variation {weightMode === 'weighted' ? 'lestée' : 'BW'} : <strong className="text-foreground">{activeVariationLabel}</strong>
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
    const x = sessionPoints.length === 1 ? svgWidth / 2 : padX + (i / (sessionPoints.length - 1)) * (svgWidth - padX * 2);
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
  const activePoint = selectedPointIndex !== null && coords[selectedPointIndex] ? coords[selectedPointIndex].point : lastPoint;

  return (
    <div className={cn('rounded-xl border border-border/50 bg-card/60 p-2.5 transition-all shadow-xs backdrop-blur-xs my-2', className)}>
      {/* En-tête : Titre contextuel + Aperçu dernière séance + Badge Tendance + Bouton Déplier/Replier */}
      <div className="flex items-center justify-between gap-1.5 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="text-xs font-semibold text-foreground">
            {weightMode === 'weighted' ? 'Force Lestée' : isMinutes ? 'Durée (min)' : isTimeBased ? 'Holds BW' : 'Volume BW'}
          </span>

          {/* Badge équipement si plusieurs équipements présents dans l'historique ou filtre actif */}
          {(availableEquipments.length > 1 || equipmentFilter !== 'all') && (
            <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-primary/10 text-primary border border-primary/20 capitalize">
              {equipmentFilter === 'all' ? 'Tous' : equipmentFilter}
            </span>
          )}

          {/* Résumé de la dernière performance (visible surtout quand replié) */}
          <span className="text-xs font-mono font-bold text-foreground">{lastPoint.displayPerf}</span>

          {/* Onglets contextuels Équipement (visibles quand déplié si plusieurs équipements) */}
          {isExpanded && availableEquipments.length > 1 && (
            <div className="inline-flex rounded-md bg-muted/60 p-0.5 border border-border/40 text-[10px]">
              {availableEquipments.map((eq) => (
                <button
                  key={eq.equipment}
                  type="button"
                  onClick={() => {
                    setEquipmentFilter(eq.equipment);
                    setSelectedPointIndex(null);
                  }}
                  className={cn(
                    'px-1.5 py-0.5 rounded font-medium transition-colors cursor-pointer capitalize flex items-center gap-0.5',
                    equipmentFilter === eq.equipment
                      ? 'bg-background text-foreground shadow-2xs font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                  title={`Filtrer par ${eq.equipment}`}
                >
                  <span>{eq.equipment}</span>
                  <span className="text-[9px] opacity-70">({eq.count})</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setEquipmentFilter('all');
                  setSelectedPointIndex(null);
                }}
                className={cn(
                  'px-1.5 py-0.5 rounded font-medium transition-colors cursor-pointer',
                  equipmentFilter === 'all'
                    ? 'bg-background text-foreground shadow-2xs font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                )}
                title="Afficher tous les équipements"
              >
                <span>Tous</span>
              </button>
            </div>
          )}

          {/* Onglets contextuels Lesté vs BW (visibles quand déplié) */}
          {isExpanded && hasBothCategories && (
            <div className="inline-flex rounded-md bg-muted/60 p-0.5 border border-border/40 text-[10px]">
              <button
                type="button"
                onClick={() => {
                  setWeightMode('weighted');
                  setSelectedPointIndex(null);
                }}
                className={cn(
                  'px-1.5 py-0.5 rounded font-medium transition-colors cursor-pointer flex items-center gap-1',
                  weightMode === 'weighted' ? 'bg-background text-foreground shadow-2xs font-semibold' : 'text-muted-foreground hover:text-foreground'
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
                <span>BW ({bwSessionCount})</span>
              </button>
            </div>
          )}

          {/* Bascule Score Levier Normalisé vs Temps brut pour figures statiques au BW (visibles quand déplié) */}
          {isExpanded && isLeverage && weightMode === 'bodyweight' && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <div className="inline-flex rounded-md bg-muted/60 p-0.5 border border-border/40 text-[10px]">
                <button
                  type="button"
                  onClick={() => {
                    setLeverageMetricMode('score');
                    setSelectedPointIndex(null);
                  }}
                  className={cn(
                    'px-1.5 py-0.5 rounded font-medium transition-colors cursor-pointer flex items-center gap-0.5',
                    leverageMetricMode === 'score'
                      ? 'bg-background text-foreground shadow-2xs font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                  title="Afficher l'indice d'effort normalisé qui valorise les leviers plus difficiles"
                >
                  <Zap className="h-2.5 w-2.5 text-amber-500" />
                  <span>Score Levier</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLeverageMetricMode('raw');
                    setSelectedPointIndex(null);
                  }}
                  className={cn(
                    'px-1.5 py-0.5 rounded font-medium transition-colors cursor-pointer',
                    leverageMetricMode === 'raw'
                      ? 'bg-background text-foreground shadow-2xs font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                  title="Afficher les secondes brutes de maintien"
                >
                  Temps (s)
                </button>
              </div>

              {/* Si un palier précis est filtré via l'Échelle de Levier */}
              {selectedLeverageTier !== 'all' && (
                <div className="inline-flex items-center gap-1 text-[10px] bg-primary/10 text-primary border border-primary/20 px-1.5 py-0.5 rounded-md font-semibold">
                  <span className="capitalize">{selectedLeverageTier}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLeverageTier('all');
                      setSelectedPointIndex(null);
                    }}
                    className="ml-0.5 text-[10px] text-muted-foreground hover:text-foreground cursor-pointer font-bold"
                    title="Voir toutes les variantes"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Filtre variation active uniquement pour les exercices standard (visibles quand déplié) */}
          {isExpanded && !isLeverage && hasActiveVariationFilter && matchingVariationSetsCount > 0 && (
            <div className="inline-flex rounded-md bg-muted/60 p-0.5 border border-border/40 text-[10px]">
              <button
                type="button"
                onClick={() => {
                  setVariantFilterMode('variant');
                  setSelectedPointIndex(null);
                }}
                className={cn(
                  'px-1.5 py-0.2 rounded font-medium transition-colors cursor-pointer',
                  isFilteringByVariation ? 'bg-background text-foreground shadow-2xs font-semibold' : 'text-muted-foreground hover:text-foreground'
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
                  !isFilteringByVariation ? 'bg-background text-foreground shadow-2xs font-semibold' : 'text-muted-foreground hover:text-foreground'
                )}
                title="Afficher toutes les variations de cette catégorie"
              >
                Tout ({targetCategorySets.length})
              </button>
            </div>
          )}
        </div>

        {/* Côté droit : Badge Tendance + Bouton Toggle Expand/Collapse */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Badge Tendance ou Level Up */}
          {(() => {
            // Uniquement si la dernière séance constitue un VRAI Level Up par rapport à tout l'historique antérieur
            if (lastPoint.isLevelUp && lastPoint.leverageLevel) {
              return (
                <div
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 bg-purple-500/15 text-purple-600 dark:text-purple-300 border-purple-500/30 shadow-2xs animate-pulse"
                  title={`Level Up ! Nouveau record historique de palier : ${lastPoint.leverageLevel.label}`}
                >
                  <Rocket className="h-3 w-3 text-purple-500 shrink-0" />
                  <span>Level Up ! {lastPoint.leverageLevel.label}</span>
                </div>
              );
            }

            if (previousPoint) {
              return (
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
                      : isLeverage && leverageMetricMode === 'score' && selectedLeverageTier === 'all'
                        ? `${Math.round(diffFromPrevious)} pts`
                        : isTimeBased
                          ? `${Math.round(diffFromPrevious)}s`
                          : `${Math.round(diffFromPrevious)} reps`}
                  </span>
                </div>
              );
            }

            return null;
          })()}

          {/* Bouton pour déplier / replier */}
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground bg-muted/40 hover:bg-muted px-2 py-0.5 rounded-md border border-border/40 transition-colors cursor-pointer"
            title={isExpanded ? 'Réduire le graphique' : 'Afficher le graphique et l’échelle'}
          >
            <span>{isExpanded ? 'Réduire' : 'Graphe'}</span>
            {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        </div>
      </div>

      {/* Contenu déroulant : Graphique SVG + Inspection + Échelle de Levier */}
      {isExpanded && (
        <>
          {/* Graphique SVG Sparkline sans scale CSS (zéro décalage) */}
          <div className="relative w-full h-[46px] my-1 pt-1 border-t border-border/30">
            <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-full overflow-visible" preserveAspectRatio="none">
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Dégradé sous la courbe */}
              {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}

              {/* Ligne de tendance */}
              <path d={linePath} fill="none" className="stroke-primary" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

              {/* Points interactifs */}
              {coords.map((c, i) => {
                const isLast = i === coords.length - 1;
                const isSelected = selectedPointIndex === i;

                return (
                  <g key={c.point.sessionKey} className="cursor-pointer" onClick={() => setSelectedPointIndex(i)}>
                    {/* Zone de clic élargie pour smartphone */}
                    <circle cx={c.x} cy={c.y} r="12" fill="transparent" />

                    {/* Halo Level Up sur les séances avec palier supérieur */}
                    {c.point.isLevelUp && <circle cx={c.x} cy={c.y} r="8" className="fill-purple-500/20 stroke-purple-500/70" strokeWidth="1.5" />}

                    {/* Halo de sélection centré */}
                    {isSelected && <circle cx={c.x} cy={c.y} r="6.5" className="fill-primary/20 stroke-primary/50" strokeWidth="1.5" />}

                    {/* Halo pulsant sur la dernière séance */}
                    {isLast && !isSelected && (
                      <circle
                        cx={c.x}
                        cy={c.y}
                        r={c.point.isLevelUp ? '7.5' : '5.5'}
                        className={cn(
                          'animate-pulse',
                          c.point.isLevelUp ? 'fill-purple-500/20 stroke-purple-500/60' : 'fill-primary/20 stroke-primary/40'
                        )}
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
                        isSelected ? 'fill-primary' : isLast ? 'fill-primary' : 'fill-primary/75 hover:fill-primary'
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
              <span className="text-[11px] text-muted-foreground shrink-0">{activePoint.dateFormatted} :</span>

              {/* Badge de palier de levier mécanique */}
              {activePoint.leverageLevel && (
                <span
                  className={cn(
                    'inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-bold border',
                    activePoint.leverageLevel.badgeBg,
                    activePoint.leverageLevel.badgeText,
                    activePoint.leverageLevel.badgeBorder
                  )}
                >
                  <Rocket className="h-2.5 w-2.5" />
                  <span>
                    Lvl {activePoint.leverageLevel.level} : {activePoint.leverageLevel.label}
                  </span>
                </span>
              )}

              {/* Badge de la variante (si différente du default et pas déjà affichée par le levier) */}
              {activePoint.variants.length > 0 && activePoint.variants[0] !== 'default' && !activePoint.leverageLevel && (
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

              {/* Badge équipement si plusieurs équipements présents dans l'historique ou filtre 'all' */}
              {(availableEquipments.length > 1 || equipmentFilter === 'all') && activePoint.equipment && (
                <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-semibold bg-secondary/80 text-secondary-foreground border border-border/40 capitalize">
                  {activePoint.equipment}
                </span>
              )}

              {/* Performance adaptée (sans mélange lesté / BW) */}
              <span className="font-semibold text-foreground text-xs whitespace-nowrap">{activePoint.displayPerf}</span>

              {/* Volume isométrique cumulé (TUT) si plusieurs séries dans la séance (holds en secondes) */}
              {!activePoint.isMinutes &&
                activePoint.isTimeBased &&
                activePoint.sessionTotalTut !== undefined &&
                activePoint.sessionSetsCount !== undefined &&
                activePoint.sessionSetsCount > 1 && (
                  <span className="text-[10px] text-muted-foreground font-mono bg-muted/60 px-1.5 py-0.2 rounded border border-border/40">
                    TUT {activePoint.sessionTotalTut}s ({activePoint.sessionSetsCount}s)
                  </span>
                )}

              {/* Cumul en minutes si plusieurs séries */}
              {activePoint.isMinutes &&
                activePoint.sessionTotalTut !== undefined &&
                activePoint.sessionSetsCount !== undefined &&
                activePoint.sessionSetsCount > 1 && (
                  <span className="text-[10px] text-muted-foreground font-mono bg-muted/60 px-1.5 py-0.2 rounded border border-border/40">
                    Total {activePoint.sessionTotalTut} min ({activePoint.sessionSetsCount} séries)
                  </span>
                )}

              {/* 1RM estimé si lesté */}
              {weightMode === 'weighted' && activePoint.oneRM > 0 && (
                <span className="text-[10px] text-primary/80 font-mono hidden sm:inline">(~{activePoint.oneRM}kg 1RM)</span>
              )}
            </div>

            {/* Bouton pour appliquer la charge, répétitions, variations et équipement */}
            {onSelectPerf && (
              <button
                type="button"
                onClick={() =>
                  onSelectPerf(
                    activePoint.weight,
                    activePoint.reps,
                    activePoint.variants,
                    activePoint.exoVariant,
                    activePoint.equipment as WorkoutEquipment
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

          {/* Échelle de Levier Mécanique (Ladder) pour figures statiques */}
          {isLeverage && leverageProgress.unlockedCount > 0 && (
            <div className="mt-2 pt-2 border-t border-border/40 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-1 text-muted-foreground font-semibold">
                  <Layers className="h-3 w-3 text-primary" />
                  <span>Échelle de Levier</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground">
                    Max atteint : <strong className="text-foreground">{leverageProgress.currentMaxLevel?.label || 'Tuck'}</strong> (
                    {leverageProgress.unlockedCount}/6)
                  </span>
                  {selectedLeverageTier !== 'all' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLeverageTier('all');
                        setSelectedPointIndex(null);
                      }}
                      className="text-[10px] font-semibold text-primary hover:underline cursor-pointer"
                    >
                      Tout afficher
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-6 gap-1">
                {leverageProgress.tiers.map((tier) => {
                  const isSelectedTier = selectedLeverageTier === tier.level.id;

                  return (
                    <button
                      key={tier.level.id}
                      type="button"
                      onClick={() => {
                        const newTier = selectedLeverageTier === tier.level.id ? 'all' : tier.level.id;
                        setSelectedLeverageTier(newTier);
                        setSelectedPointIndex(null);

                        if (onSelectPerf && tier.bestHoldSeconds > 0) {
                          onSelectPerf(0, tier.bestHoldSeconds, [tier.level.id as WorkoutVariant]);
                        }
                      }}
                      title={`${tier.level.fullName} : ${tier.unlocked ? `Record ${tier.bestHoldSeconds}s (${tier.bestScore} pts)` : 'Non débloqué'} — Cliquez pour filtrer`}
                      className={cn(
                        'flex flex-col items-center justify-center py-1 px-0.5 rounded-md border text-center transition-all cursor-pointer relative',
                        isSelectedTier
                          ? 'bg-primary/20 border-primary ring-2 ring-primary font-bold shadow-xs'
                          : tier.isCurrentTier
                            ? 'bg-primary/10 border-primary/40 font-semibold'
                            : tier.unlocked
                              ? 'bg-muted/40 border-border/50 text-foreground hover:bg-muted/70'
                              : 'bg-muted/10 border-border/20 text-muted-foreground/50 opacity-60'
                      )}
                    >
                      <div className="flex items-center gap-0.5 text-[10px] font-semibold leading-tight">
                        {tier.unlocked ? (
                          <CheckCircle2 className="h-2.5 w-2.5 text-emerald-500 shrink-0" />
                        ) : (
                          <Lock className="h-2 w-2 text-muted-foreground/50 shrink-0" />
                        )}
                        <span className="truncate">{tier.level.shortName}</span>
                      </div>
                      <span className="text-[9px] font-mono mt-0.5">{tier.unlocked ? `${tier.bestHoldSeconds}s` : `—`}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
});
