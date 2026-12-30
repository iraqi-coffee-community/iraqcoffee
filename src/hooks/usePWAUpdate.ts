import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

/**
 * Registers the PWA Service Worker in prompt mode and surfaces `needRefresh`
 * whenever a newer build is waiting so installed users can tap "حدّث الآن".
 */
export function usePWAUpdate() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [updating, setUpdating] = useState(false);
  const updateFnRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedRefresh(true);
        setDismissed(false);
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        registrationRef.current = registration;
      },
    });

    updateFnRef.current = updateSW;

    const checkForUpdate = () => {
      const reg = registrationRef.current;
      if (reg && navigator.onLine) {
        reg.update().catch(() => {
          // ignore transient offline update checks
        });
      }
    };

    const intervalId = window.setInterval(checkForUpdate, 5 * 60 * 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkForUpdate();
    };
    window.addEventListener('online', checkForUpdate);
    window.addEventListener('focus', checkForUpdate);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('online', checkForUpdate);
      window.removeEventListener('focus', checkForUpdate);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const applyUpdate = useCallback(async () => {
    setUpdating(true);
    try {
      if (updateFnRef.current) {
        await updateFnRef.current(true);
      } else {
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  }, []);

  const dismissUpdate = useCallback(() => {
    setDismissed(true);
  }, []);

  return {
    needRefresh: needRefresh && !dismissed,
    updating,
    applyUpdate,
    dismissUpdate,
  };
}
