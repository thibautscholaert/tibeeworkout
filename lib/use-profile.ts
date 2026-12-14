'use client';

import { getProfile } from '@/app/actions';
import { dataCache } from '@/lib/data-cache';
import { useEffect, useState } from 'react';
import type { Profile } from './types';

/**
 * Custom hook to fetch and cache user profile
 */
export function useProfile() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = async (forceRefresh = false) => {
    setIsLoading(true);
    setError(null);
    try {
      if (!forceRefresh) {
        const cached = dataCache.get<Profile>('user-profile');
        if (cached) {
          setProfile(cached);
          setIsLoading(false);
          return;
        }
      }

      const result = await getProfile();
      if (result.success && result.data) {
        setProfile(result.data);
        dataCache.set('user-profile', result.data, 10 * 60 * 1000); // 10 min cache
      } else {
        setError(result.error || 'Failed to fetch profile');
      }
    } catch (err) {
      console.error('Failed to fetch profile:', err);
      setError('Failed to fetch profile');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  return { profile, isLoading, error, fetchProfile };
}
