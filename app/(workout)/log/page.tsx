'use client';

import { LogView } from '@/components/log-view';
import { LogViewV2 } from '@/components/log-view-v2';
import { useEffect, useState } from 'react';

export default function LogPage() {
  const [version, setVersion] = useState<'v1' | 'v2'>('v2');
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('tibeeworkout_log_version');
      if (saved === 'v1' || saved === 'v2') {
        setVersion(saved);
      }
    } catch (e) {
      console.error('Failed to read log version:', e);
    }
    setIsLoaded(true);
  }, []);

  const handleSwitchVersion = (nextVersion: 'v1' | 'v2') => {
    setVersion(nextVersion);
    try {
      localStorage.setItem('tibeeworkout_log_version', nextVersion);
    } catch (e) {
      console.error('Failed to save log version:', e);
    }
  };

  if (!isLoaded) {
    return <div className="min-h-[300px]" />;
  }

  if (version === 'v2') {
    return <LogViewV2 onSwitchToV1={() => handleSwitchVersion('v1')} />;
  }

  return <LogView onSwitchToV2={() => handleSwitchVersion('v2')} />;
}
