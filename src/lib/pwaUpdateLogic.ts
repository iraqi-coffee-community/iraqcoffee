/**
 * Pure, testable helpers for 10ب (Legacy PWA update transition & Firestore read failure detection).
 */

export const SW_PROMPT_HANDSHAKE_TYPE = 'IQC_SW_PROMPT_HANDSHAKE';
export const SW_SKIP_WAITING_TYPE = 'SKIP_WAITING';
export const SW_LEGACY_TRANSITION_APPLIED_TYPE = 'IQC_SW_LEGACY_TRANSITION_APPLIED';
export const SW_LEGACY_RELOAD_GUARD_KEY = 'iqc_sw_legacy_reload_once_v1';

export interface SwHandshakeResponse {
  supportsUpdatePrompt?: boolean;
}

/**
 * Rule 10هـ: Ensures each open window client is reloaded at most once after
 * legacy SW activation completes, preventing reload loops.
 */
export function claimLegacyReloadSlot(reloadedClientIds: Set<string>, clientId: string): boolean {
  if (!clientId || reloadedClientIds.has(clientId)) return false;
  reloadedClientIds.add(clientId);
  return true;
}

/**
 * Decides whether a newly installed Service Worker should auto-activate (`skipWaiting` + `clientsClaim`).
 *
 * Rule 10ب.أ:
 * - If there are no open window clients, activating immediately is safe.
 * - If open window clients exist and NONE of them acknowledge update-prompt support
 *   (i.e. they are stuck on an older cached bundle from before `registerType: 'prompt'`),
 *   auto-activate so those legacy users are seamlessly unstuck.
 * - If at least one open window client acknowledges `supportsUpdatePrompt: true`,
 *   keep normal prompt behavior so the user sees the "حدّث الآن" banner.
 */
export function shouldAutoActivateServiceWorker(
  clientCount: number,
  handshakeResponses: SwHandshakeResponse[]
): boolean {
  if (clientCount <= 0) return true;
  const anySupportsPrompt = handshakeResponses.some((r) => r?.supportsUpdatePrompt === true);
  return !anySupportsPrompt;
}

/**
 * Classifies Firestore read / snapshot errors that indicate permission denial
 * (common when an outdated client queries against newly updated Firestore rules)
 * or a hard read rejection.
 */
export function isFirestoreReadRejectionError(err: unknown): boolean {
  if (!err) return false;
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '').toLowerCase()
      : '';
  const message =
    err instanceof Error
      ? err.message.toLowerCase()
      : typeof err === 'string'
      ? err.toLowerCase()
      : '';
  return (
    code.includes('permission-denied') ||
    code.includes('unauthenticated') ||
    code.includes('failed-precondition') ||
    code.includes('unavailable') ||
    message.includes('missing or insufficient permissions') ||
    message.includes('permission-denied') ||
    message.includes('permission_denied')
  );
}

/**
 * Shared runtime hook point so the Firestore error banner can trigger an immediate
 * Service Worker update check + activation + reload.
 */
let activeForceAppUpdateFn: (() => Promise<void>) | null = null;

export function registerForceAppUpdateHandler(fn: (() => Promise<void>) | null): void {
  activeForceAppUpdateFn = fn;
}

export async function triggerForceAppUpdate(): Promise<void> {
  if (activeForceAppUpdateFn) {
    await activeForceAppUpdateFn();
    return;
  }
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const reg of regs) {
        await reg.update().catch(() => {});
        if (reg.waiting) {
          reg.waiting.postMessage({ type: SW_SKIP_WAITING_TYPE });
        }
      }
    } catch {
      // fall through to reload
    }
  }
  if (typeof window !== 'undefined') {
    window.location.reload();
  }
}
