'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const WAKE_LOCK_STORAGE_KEY = 'tibeeworkout_wake_lock_enabled';

interface UseWakeLockReturn {
  /** Le navigateur supporte-t-il l'API Screen Wake Lock ? */
  isSupported: boolean;
  /** Le verrou d'écran est-il actuellement actif ? */
  isActive: boolean;
  /** L'utilisateur a-t-il activé l'option ? */
  isEnabled: boolean;
  /** Bascule l'activation du maintien de l'écran */
  toggle: () => void;
  /** Forcer l'activation */
  request: () => Promise<boolean>;
  /** Forcer la libération */
  release: () => Promise<void>;
}

export function useWakeLock(): UseWakeLockReturn {
  const [isSupported, setIsSupported] = useState(false);
  const [isActive, setIsActive] = useState(false);
  const [isEnabled, setIsEnabled] = useState(true);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  // Vérifier le support et récupérer la préférence sauvegardée
  useEffect(() => {
    const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
    setIsSupported(supported);

    const saved = localStorage.getItem(WAKE_LOCK_STORAGE_KEY);
    // Activé par défaut pour les séances d'entraînement
    if (saved !== null) {
      setIsEnabled(saved === 'true');
    }
  }, []);

  const request = useCallback(async (): Promise<boolean> => {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      return false;
    }

    try {
      if (wakeLockRef.current && !wakeLockRef.current.released) {
        setIsActive(true);
        return true;
      }

      const sentinel = await navigator.wakeLock.request('screen');
      wakeLockRef.current = sentinel;
      setIsActive(true);

      sentinel.addEventListener('release', () => {
        setIsActive(false);
        wakeLockRef.current = null;
      });

      return true;
    } catch (err) {
      // Peut échouer si batterie critique ou onglet en arrière-plan
      console.warn("Échec de l'activation du Screen Wake Lock :", err);
      setIsActive(false);
      wakeLockRef.current = null;
      return false;
    }
  }, []);

  const release = useCallback(async () => {
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release();
      } catch (err) {
        console.warn('Erreur lors de la libération du Wake Lock :', err);
      }
      wakeLockRef.current = null;
    }
    setIsActive(false);
  }, []);

  const toggle = useCallback(() => {
    setIsEnabled((prev) => {
      const next = !prev;
      localStorage.setItem(WAKE_LOCK_STORAGE_KEY, String(next));
      if (!next) {
        release();
      } else {
        request();
      }
      return next;
    });
  }, [release, request]);

  // Gestion du cycle de vie et de la visibilité de l'onglet
  useEffect(() => {
    if (!isSupported || !isEnabled) {
      release();
      return;
    }

    // Activer immédiatement si l'onglet est visible
    if (document.visibilityState === 'visible') {
      request();
    }

    // Ré-acquérir le wake lock lorsque l'utilisateur revient sur l'application
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isEnabled) {
        request();
      } else {
        setIsActive(false);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      release();
    };
  }, [isSupported, isEnabled, request, release]);

  return {
    isSupported,
    isActive,
    isEnabled,
    toggle,
    request,
    release,
  };
}
