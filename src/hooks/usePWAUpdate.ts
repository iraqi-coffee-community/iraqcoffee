import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import {
  registerForceAppUpdateHandler,
  SW_LEGACY_RELOAD_GUARD_KEY,
  SW_LEGACY_TRANSITION_APPLIED_TYPE,
  SW_PROMPT_HANDSHAKE_TYPE,
  SW_SKIP_WAITING_TYPE,
} from '../lib/pwaUpdateLogic';

/**
 * Registers the PWA Service Worker in prompt mode:
 * - Responds to the SW's `IQC_SW_PROMPT_HANDSHAKE` probe so new builds know this client
 *   supports the "حدّث الآن" banner (whereas older cached builds do not reply and get
 *   auto-upgraded via skipWaiting + clientsClaim per 10ب.أ).
 * - Checks for updates on app open and whenever the user returns to the app
 *   (visibilitychange, focus, pageshow, online) per 10ب.ب.
 */
export function usePWAUpdate() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [updating, setUpdating] = useState(false);
  const updateFnRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);

  const applyUpdate = useCallback(async () => {
    setUpdating(true);
    try {
      const reg = registrationRef.current;
      if (reg && navigator.onLine) {
        await reg.update().catch(() => {});
      }
      if (reg?.waiting) {
        reg.waiting.postMessage({ type: SW_SKIP_WAITING_TYPE });
      }
      if (updateFnRef.current) {
        await updateFnRef.current(true);
      } else {
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    // Reply immediately to the installing SW capability probe (10ب.أ)
    // and guard against duplicate reloads on legacy transition (10هـ)
    const onSwMessage = (event: MessageEvent) => {
      if (event.data?.type === SW_PROMPT_HANDSHAKE_TYPE && event.ports?.[0]) {
        event.ports[0].postMessage({ supportsUpdatePrompt: true });
      } else if (event.data?.type === SW_LEGACY_TRANSITION_APPLIED_TYPE) {
        try {
          if (window.sessionStorage.getItem(SW_LEGACY_RELOAD_GUARD_KEY) === '1') {
            return;
          }
          window.sessionStorage.setItem(SW_LEGACY_RELOAD_GUARD_KEY, '1');
        } catch {
          // ignore storage quota/privacy mode errors
        }
        window.location.reload();
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);

    // Only register SW in production or when HMR/dev-sw is active
    const shouldRegister = import.meta.env.PROD || Boolean(import.meta.hot);
    if (shouldRegister) {
      const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
          setNeedRefresh(true);
          setDismissed(false);
        },
        onRegisteredSW(_swUrl, registration) {
          if (!registration) return;
          registrationRef.current = registration;
          // If an update is already waiting on launch, surface the banner immediately
          if (registration.waiting) {
            setNeedRefresh(true);
            setDismissed(false);
          }
          // Check immediately upon opening the app (10ب.ب)
          if (navigator.onLine) {
            registration.update().catch(() => {});
          }
        },
      });
      updateFnRef.current = updateSW;
    }

    const checkForUpdate = () => {
      const reg = registrationRef.current;
      if (!reg) return;
      if (reg.waiting) {
        setNeedRefresh(true);
        setDismissed(false);
      }
      if (navigator.onLine) {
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
    window.addEventListener('pageshow', checkForUpdate);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      navigator.serviceWorker.removeEventListener('message', onSwMessage);
      window.clearInterval(intervalId);
      window.removeEventListener('online', checkForUpdate);
      window.removeEventListener('focus', checkForUpdate);
      window.removeEventListener('pageshow', checkForUpdate);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    registerForceAppUpdateHandler(applyUpdate);
    return () => registerForceAppUpdateHandler(null);
  }, [applyUpdate]);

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
