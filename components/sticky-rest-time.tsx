'use client';

import { CHRONO_STATE_EVENT, ChronoState, getChronoElapsed, readChronoState, type RestAlertState } from '@/lib/chrono';
import { HAPTIC_PATTERNS, vibrate } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { Bed, Check, ChevronUp, Flame, Plus, X } from 'lucide-react';
import React, { memo, useEffect, useRef, useState } from 'react';

function formatDuration(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

function formatRestSeconds(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  if (minutes > 0 && remainingSeconds > 0) {
    return `${minutes}' ${remainingSeconds}''`;
  }
  return minutes > 0 ? `${minutes}'` : `${remainingSeconds}''`;
}

function formatRestSecondsRange(range?: [number, number]): string {
  if (!range) return '';
  const [minSeconds, maxSeconds] = range;
  if (minSeconds === maxSeconds) {
    return formatRestSeconds(minSeconds);
  }
  return `${formatRestSeconds(minSeconds)} - ${formatRestSeconds(maxSeconds)}`;
}

interface StickyRestTimeProps {
  restAlert: RestAlertState | null;
  onDismiss?: () => void;
  onAddSeconds?: (seconds: number) => void;
  className?: string;
}

export const StickyRestTime = memo(function StickyRestTime({ restAlert, onDismiss, onAddSeconds, className }: StickyRestTimeProps) {
  const [chronoElapsed, setChronoElapsed] = useState<number>(0);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isExpandedManually, setIsExpandedManually] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Détection du scroll pour la transition sticky
  useEffect(() => {
    const handleScroll = () => {
      const scrolled = window.scrollY > 35;
      setIsScrolled((prev) => {
        if (prev !== scrolled) {
          if (!scrolled) setIsExpandedManually(false);
          return scrolled;
        }
        return prev;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  // Fermer le mode étendu si on clique en dehors
  useEffect(() => {
    if (!isExpandedManually) return;
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsExpandedManually(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [isExpandedManually]);

  // Synchro du temps écoulé avec l'état global du chrono
  useEffect(() => {
    const updateTime = () => {
      const currentNow = Date.now();
      const currentChrono = readChronoState(currentNow);
      setChronoElapsed(getChronoElapsed(currentChrono, currentNow));
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);

    const handleChronoState = (e: CustomEvent<ChronoState>) => {
      const newState = e.detail;
      setChronoElapsed(getChronoElapsed(newState, Date.now()));
    };

    window.addEventListener(CHRONO_STATE_EVENT as any, handleChronoState);

    return () => {
      clearInterval(interval);
      window.removeEventListener(CHRONO_STATE_EVENT as any, handleChronoState);
    };
  }, []);

  if (!restAlert) return null;

  const restElapsedSeconds = Math.max(0, Math.floor((chronoElapsed - restAlert.startElapsed) / 1000));
  const minSeconds = restAlert.restSecondsRange[0];
  const maxSeconds = restAlert.restSecondsRange[1] || minSeconds;

  const hasReachedMinRest = restElapsedSeconds >= minSeconds;
  const hasReachedMaxRest = restElapsedSeconds >= maxSeconds;

  // En mode sticky : réduit à droite sauf si l'utilisateur clique dessus pour l'ouvrir
  const isCollapsed = isScrolled && !isExpandedManually;

  // Calcul du pourcentage de progression pour le donut (0 à 100%)
  const progressPercent = maxSeconds > 0 ? Math.min(100, Math.max(0, (restElapsedSeconds / maxSeconds) * 100)) : 0;

  // Paramètres SVG pour le donut
  const size = 38;
  const strokeWidth = 3.5;
  const radius = (size - strokeWidth) / 2; // ~17.25
  const circumference = 2 * Math.PI * radius; // ~108.38
  const strokeDashoffset = circumference - (progressPercent / 100) * circumference;

  // Statuts visuels (couleurs et badges)
  let statusColor = 'text-primary';
  let strokeColor = 'stroke-primary';
  let trackColor = 'stroke-primary/20 dark:stroke-primary/10';
  let badgeStyles = 'bg-primary/10 text-primary border-primary/25';
  let statusLabel = 'En cours';
  let CenterIcon = <Bed className="h-4 w-4 text-primary" />;

  if (hasReachedMaxRest) {
    statusColor = 'text-destructive';
    strokeColor = 'stroke-destructive';
    trackColor = 'stroke-destructive/20 dark:stroke-destructive/10';
    badgeStyles = 'bg-destructive/15 text-destructive border-destructive/30';
    statusLabel = 'Dépassé';
    CenterIcon = <Flame className="h-4 w-4 text-destructive animate-pulse" />;
  } else if (hasReachedMinRest) {
    statusColor = 'text-emerald-500';
    strokeColor = 'stroke-emerald-500';
    trackColor = 'stroke-emerald-500/20 dark:stroke-emerald-500/10';
    badgeStyles = 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30';
    statusLabel = 'Prêt !';
    CenterIcon = <Check className="h-4 w-4 text-emerald-500 stroke-[3]" />;
  }

  return (
    <div ref={containerRef} className="sticky top-16 z-30 pointer-events-none w-full my-1.5 transition-all duration-300 ease-in-out">
      <div
        onClick={() => {
          if (isCollapsed) {
            vibrate(HAPTIC_PATTERNS.light);
            setIsExpandedManually(true);
          }
        }}
        className={cn(
          'pointer-events-auto flex items-center border backdrop-blur-md transition-all duration-350 ease-out ml-auto overflow-hidden',
          isCollapsed
            ? 'w-11 max-w-[44px] h-11 p-0.5 rounded-full justify-center shadow-md cursor-pointer hover:scale-105 active:scale-95'
            : 'w-full max-w-full h-11 gap-2 rounded-xl px-2.5 py-1.5 shadow-sm',
          hasReachedMaxRest
            ? 'border-destructive/50 bg-destructive/15 text-destructive ring-1 ring-destructive/30'
            : hasReachedMinRest
              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-500 ring-1 ring-emerald-500/30'
              : 'border-border/60 bg-card/95 text-primary',
          className
        )}
        title={isCollapsed ? `${restAlert.exerciseName} • ${formatDuration(restElapsedSeconds * 1000)} (Cliquer pour ouvrir)` : undefined}
      >
        {/* Indicateur Donut (cercle + icône bed/status) */}
        <div className={cn('relative flex-shrink-0 flex items-center justify-center', hasReachedMaxRest ? 'animate-pulse' : '')}>
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="transform -rotate-90">
            {/* Cercle d'arrière-plan (piste) */}
            <circle cx={size / 2} cy={size / 2} r={radius} className={trackColor} strokeWidth={strokeWidth} fill="transparent" />
            {/* Cercle de progression coloré */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              className={cn('transition-all duration-500 ease-out', strokeColor)}
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
            />
          </svg>

          {/* Icône centrale */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">{CenterIcon}</div>
        </div>

        {/* Détails étendus (nom, temps, actions) - Se réduit et disparaît en mode sticky */}
        <div
          className={cn(
            'flex flex-1 items-center justify-between min-w-0 transition-all duration-300 ease-out',
            isCollapsed ? 'opacity-0 max-w-0 overflow-hidden pointer-events-none' : 'opacity-100 max-w-[500px]'
          )}
        >
          {/* Détails exercice et cible */}
          <div className="flex-1 min-w-0 pr-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-xs font-semibold text-foreground" title={restAlert.exerciseName}>
                {restAlert.exerciseName}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span>Repos : {formatRestSecondsRange(restAlert.restSecondsRange)}</span>
            </div>
          </div>

          {/* Temps écoulé & Badge statut */}
          <div className="flex flex-col items-end flex-shrink-0">
            <span className={cn('font-mono text-base font-bold tabular-nums leading-none', statusColor)}>
              {formatDuration(restElapsedSeconds * 1000)}
            </span>
            <span className={cn('mt-0.5 text-[10px] font-semibold px-1.5 py-0.2 rounded-full border leading-tight', badgeStyles)}>{statusLabel}</span>
          </div>

          {/* Boutons d'actions rapides */}
          <div className="flex items-center gap-1 pl-1.5 border-l border-border/50">
            {onAddSeconds && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  vibrate(HAPTIC_PATTERNS.light);
                  onAddSeconds(30);
                }}
                className="px-1.5 py-1 rounded-md text-[10px] font-mono font-medium text-muted-foreground hover:text-foreground hover:bg-muted/80 border border-border/40 transition-colors cursor-pointer"
                title="Ajouter 30 secondes de repos"
                aria-label="Ajouter 30 secondes de repos"
              >
                +30s
              </button>
            )}
            {onDismiss && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  vibrate(HAPTIC_PATTERNS.light);
                  onDismiss();
                }}
                className="p-1 rounded-md text-muted-foreground hover:text-destructive hover:bg-muted/80 transition-colors cursor-pointer"
                title="Terminer le repos"
                aria-label="Terminer le repos"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            {isScrolled && isExpandedManually && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  vibrate(HAPTIC_PATTERNS.light);
                  setIsExpandedManually(false);
                }}
                className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors cursor-pointer"
                title="Réduire"
                aria-label="Réduire"
              >
                <ChevronUp className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
