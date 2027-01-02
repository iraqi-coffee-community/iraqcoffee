import { ScreenRoute } from '../types';

/**
 * Clean History API path routing helpers (`/roasteries/:id/beans/:beanId`,
 * `/cafes/:id`, `/suppliers/:id`, `/recipes/:id`, etc.) without `#` hashes.
 * Still gracefully parses legacy `#/...` hashes and `/roasteries/:id/:beanId`
 * if opened from older shared links.
 */
export function routeToPath(route: ScreenRoute): string {
  switch (route.name) {
    case 'home':
      return '/';
    case 'recipes':
      if (route.grinderId) return `/recipes/grinders/${encodeURIComponent(route.grinderId)}`;
      if (route.recipeId) return `/recipes/${encodeURIComponent(route.recipeId)}`;
      if (route.subTab === 'notebook') return '/recipes/notebook';
      if (route.subTab === 'grinders') return '/recipes/grinders';
      return route.cropId ? `/recipes?crop=${encodeURIComponent(route.cropId)}` : '/recipes';
    case 'community':
      return route.subTab ? `/community/${encodeURIComponent(route.subTab)}` : '/community';
    case 'jobs':
      return route.subTab ? `/jobs/${encodeURIComponent(route.subTab)}` : '/jobs';
    case 'tools':
      return route.subTab ? `/tools/${encodeURIComponent(route.subTab)}` : '/tools';
    case 'roasteries': {
      if (route.roasteryId && route.cropId) {
        return `/roasteries/${encodeURIComponent(route.roasteryId)}/beans/${encodeURIComponent(route.cropId)}`;
      }
      if (route.roasteryId) {
        return `/roasteries/${encodeURIComponent(route.roasteryId)}`;
      }
      return '/roasteries';
    }
    case 'cafes':
      if (route.cafeId && route.subView === 'menu') {
        return `/cafes/${encodeURIComponent(route.cafeId)}/menu`;
      }
      return route.cafeId ? `/cafes/${encodeURIComponent(route.cafeId)}` : '/cafes';
    case 'favorites':
      return '/favorites';
    case 'suppliers':
      return route.supplierId ? `/suppliers/${encodeURIComponent(route.supplierId)}` : '/suppliers';
    case 'profile':
      return route.memberId ? `/profile/${encodeURIComponent(route.memberId)}` : '/profile';
    case 'not_found':
      return route.path && route.path.startsWith('/') ? route.path : '/404';
    default:
      return `/${route.name}`;
  }
}

export function pathToRoute(pathname: string, search = '', hash = ''): ScreenRoute {
  // Support legacy `#/...` URLs seamlessly if a user opens an old bookmark
  const fromHash = (hash || '').trim().startsWith('#/')
    ? hash.replace(/^#\/?/, '').trim()
    : '';

  const raw = fromHash || `${(pathname || '/').replace(/^\/+/, '')}${search || ''}`;
  if (!raw) return { name: 'home' };

  const [pathPart, queryPart] = raw.split('?');
  const segments = pathPart
    .split('/')
    .filter(Boolean)
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    });
  const params = new URLSearchParams(queryPart || '');
  const first = segments[0];

  if (!first || first === 'home') return { name: 'home' };

  switch (first) {
    case 'recipes':
      if (segments[1] === 'notebook') {
        return { name: 'recipes', subTab: 'notebook' };
      }
      if (segments[1] === 'grinders') {
        return segments[2]
          ? { name: 'recipes', grinderId: segments[2] }
          : { name: 'recipes', subTab: 'grinders' };
      }
      if (segments[1]) {
        return { name: 'recipes', recipeId: segments[1] };
      }
      return { name: 'recipes', cropId: params.get('crop') || undefined };
    case 'community':
      return {
        name: 'community',
        subTab: segments[1] === 'ask' ? 'ask' : segments[1] === 'posts' ? 'posts' : undefined,
      };
    case 'jobs': {
      const valid = ['openings', 'shifts', 'seekers', 'baristas', 'salaries'] as const;
      const sub = valid.find((v) => v === segments[1]);
      return { name: 'jobs', subTab: sub };
    }
    case 'tools': {
      const valid = ['ratio', 'cost', 'timer', 'dialin', 'water', 'mybeans'] as const;
      const sub = valid.find((v) => v === segments[1]);
      return { name: 'tools', subTab: sub };
    }
    case 'roasteries': {
      const roasteryId = segments[1];
      if (!roasteryId) return { name: 'roasteries' };
      // Canonical `/roasteries/:id/beans/:beanId` + legacy `/roasteries/:id/:beanId`
      if (segments[2] === 'beans' && segments[3]) {
        return { name: 'roasteries', roasteryId, cropId: segments[3] };
      }
      if (segments[2] && segments[2] !== 'beans') {
        return { name: 'roasteries', roasteryId, cropId: segments[2] };
      }
      return { name: 'roasteries', roasteryId };
    }
    case 'cafes': {
      const cafeId = segments[1];
      if (!cafeId) return { name: 'cafes' };
      if (segments[2] === 'menu') {
        return { name: 'cafes', cafeId, subView: 'menu' };
      }
      return { name: 'cafes', cafeId };
    }
    case 'favorites':
      return { name: 'favorites' };
    case 'suppliers':
      return { name: 'suppliers', supplierId: segments[1] };
    case 'profile':
      return { name: 'profile', memberId: segments[1] };
    case 'market':
    case 'consultations':
    case 'events':
    case 'contests':
    case 'lessons':
    case 'leaderboard':
    case 'premium':
    case 'passport':
    case 'journal':
    case 'glossary':
    case 'templates':
    case 'invite':
    case 'notifications':
    case 'privacy':
    case 'blocked':
    case 'admin':
      return { name: first };
    default:
      return { name: 'not_found', path: `/${pathPart.replace(/^\/+/, '')}` };
  }
}

/**
 * Returns the logical parent route for direct-link Back navigation:
 * bean -> roastery -> roasteries list -> home
 * cafe -> cafes list -> home
 * supplier -> suppliers list -> home
 * recipe/grinder -> recipes list -> home
 */
export function getParentRoute(route: ScreenRoute): ScreenRoute | null {
  switch (route.name) {
    case 'home':
      return null;
    case 'roasteries':
      if (route.roasteryId && route.cropId) {
        return { name: 'roasteries', roasteryId: route.roasteryId };
      }
      if (route.roasteryId) {
        return { name: 'roasteries' };
      }
      return { name: 'home' };
    case 'cafes':
      if (route.cafeId && route.subView === 'menu') {
        return { name: 'cafes', cafeId: route.cafeId };
      }
      if (route.cafeId) return { name: 'cafes' };
      return { name: 'home' };
    case 'favorites':
      return { name: 'cafes' };
    case 'suppliers':
      if (route.supplierId) return { name: 'suppliers' };
      return { name: 'home' };
    case 'recipes':
      if (route.recipeId || route.grinderId) return { name: 'recipes' };
      return { name: 'home' };
    case 'profile':
      if (route.memberId) return { name: 'home' };
      return { name: 'home' };
    default:
      return { name: 'home' };
  }
}
