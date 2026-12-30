import { useEffect, useRef } from 'react';

/**
 * Coordinates an overlay modal with browser History API so pressing Android Back
 * or swiping back on iOS closes the modal FIRST before navigating away.
 */
export function useModalBackHandler(isOpen: boolean, onClose: () => void, modalId: string): void {
  const pushedRef = useRef(false);
  const closedByPopRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    const currentState = (window.history.state && typeof window.history.state === 'object'
      ? window.history.state
      : {}) as Record<string, unknown>;

    const nextDepth = typeof currentState.iqcDepth === 'number' ? currentState.iqcDepth + 1 : 1;
    window.history.pushState(
      { ...currentState, iqcModal: modalId, iqcDepth: nextDepth },
      '',
      window.location.href
    );
    pushedRef.current = true;
    closedByPopRef.current = false;

    const handlePopState = () => {
      if (!pushedRef.current) return;
      pushedRef.current = false;
      closedByPopRef.current = true;
      onCloseRef.current();
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (pushedRef.current && !closedByPopRef.current) {
        pushedRef.current = false;
        const st = window.history.state as Record<string, unknown> | null;
        if (st && st.iqcModal === modalId) {
          window.history.back();
        }
      }
    };
  }, [isOpen, modalId]);
}
