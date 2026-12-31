/// <reference lib="webworker" />
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { ExpirationPlugin } from 'workbox-expiration';
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkOnly } from 'workbox-strategies';
import {
  claimLegacyReloadSlot,
  shouldAutoActivateServiceWorker,
  SW_LEGACY_TRANSITION_APPLIED_TYPE,
  SW_PROMPT_HANDSHAKE_TYPE,
  SW_SKIP_WAITING_TYPE,
  SwHandshakeResponse,
} from './lib/pwaUpdateLogic';

declare let self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null } | string>;
};

let activatedViaLegacyTransition = false;
const legacyReloadedClientIds = new Set<string>();

// Clean stale precaches from earlier releases and precache the current Vite build
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// SPA navigation fallback to /index.html (skip /api and static asset extensions)
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('/index.html'), {
    denylist: [/^\/api\//, /\.[a-zA-Z0-9]+$/],
  })
);

// Cache Google Fonts stylesheets & font files
registerRoute(
  ({ url }) => /^https:\/\/fonts\.googleapis\.com\/.*/i.test(url.href),
  new CacheFirst({
    cacheName: 'google-fonts-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 10,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  })
);

registerRoute(
  ({ url }) => /^https:\/\/fonts\.gstatic\.com\/.*/i.test(url.href),
  new CacheFirst({
    cacheName: 'gstatic-fonts-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 10,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  })
);

// Never cache /api/* responses in the Service Worker (always fetch fresh or via CDN cache)
registerRoute(
  ({ url }) => url.origin === self.location.origin && url.pathname.startsWith('/api/'),
  new NetworkOnly()
);

// Never cache or precache OpenStreetMap map tiles in the Service Worker
registerRoute(
  ({ url }) => /^https:\/\/(?:[a-z0-9-]+\.)?tile\.openstreetmap\.org\/.*/i.test(url.href),
  new NetworkOnly()
);

function probeClientPromptSupport(client: WindowClient, timeoutMs = 600): Promise<SwHandshakeResponse> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res: SwHandshakeResponse) => {
      if (settled) return;
      settled = true;
      resolve(res);
    };
    const timer = setTimeout(() => finish({ supportsUpdatePrompt: false }), timeoutMs);
    try {
      const channel = new MessageChannel();
      channel.port1.onmessage = (event) => {
        clearTimeout(timer);
        const data = (event.data || {}) as SwHandshakeResponse;
        finish({ supportsUpdatePrompt: data.supportsUpdatePrompt === true });
      };
      client.postMessage({ type: SW_PROMPT_HANDSHAKE_TYPE }, [channel.port2]);
    } catch {
      clearTimeout(timer);
      finish({ supportsUpdatePrompt: false });
    }
  });
}

function reloadLegacyWindowClientsOnce(): void {
  self.clients
    .matchAll({ type: 'window', includeUncontrolled: false })
    .then((windowClients) => {
      for (const client of windowClients) {
        if (!claimLegacyReloadSlot(legacyReloadedClientIds, client.id)) {
          continue;
        }
        try {
          client.postMessage({ type: SW_LEGACY_TRANSITION_APPLIED_TYPE });
        } catch {
          // ignore postMessage errors on restricted windows
        }
        try {
          if ('navigate' in client && typeof client.navigate === 'function') {
            // Fire-and-forget strictly outside activate waitUntil (Rule 10هـ)
            void client.navigate(client.url).catch(() => {});
          }
        } catch {
          // ignore navigation errors on unfocused/restricted windows
        }
      }
    })
    .catch(() => {
      // ignore matchAll errors
    });
}

// Rule 10ب.أ: Auto-activate if existing open clients are legacy versions that do NOT support the update prompt;
// otherwise remain waiting for explicit user confirmation ("حدّث الآن" -> SKIP_WAITING).
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      const responses = await Promise.all(
        windowClients.map((client) => probeClientPromptSupport(client))
      );
      if (shouldAutoActivateServiceWorker(windowClients.length, responses)) {
        activatedViaLegacyTransition = windowClients.length > 0;
        await self.skipWaiting();
      }
    })()
  );
});

// Rule 10هـ (CRITICAL): Keep ONLY clients.claim() inside event.waitUntil().
// Never await client.navigate() inside waitUntil (prevents activation deadlock).
self.addEventListener('activate', (event) => {
  const shouldReloadLegacy = activatedViaLegacyTransition;
  activatedViaLegacyTransition = false;

  const claimPromise = self.clients.claim();
  event.waitUntil(claimPromise);

  if (shouldReloadLegacy) {
    claimPromise
      .then(() => {
        setTimeout(() => {
          reloadLegacyWindowClientsOnce();
        }, 0);
      })
      .catch(() => {});
  }
});

// Normal prompt mode: activate immediately when user clicks "حدّث الآن"
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === SW_SKIP_WAITING_TYPE) {
    void self.skipWaiting();
  }
});
