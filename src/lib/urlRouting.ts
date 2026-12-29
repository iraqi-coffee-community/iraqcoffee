import { ScreenRoute } from '../types';

/**
 * Clean History API path routing helpers (`/recipes`, `/cafes/id`, etc.)
 * without `#` hashes. Still gracefully parses legacy `#/...` hashes if opened
 * from older shared links.
 */
export function routeToPath(route: ScreenRoute): string {
  switch (route.name) {
    case 'home':
      return '/';
    case 'recipes':
      return route.cropId ? `/recipes?crop=${encodeURIComponent(route.cropId)}` : '/recipes';
    case 'community':
      return route.subTab ? `/community/${encodeURIComponent(route.subTab)}` : '/community';
    case 'jobs':
      return route.subTab ? `/jobs/${encodeURIComponent(route.subTab)}` : '/jobs';
    case 'tools':
      return route.subTab ? `/tools/${encodeURIComponent(route.subTab)}` : '/tools';
    case 'roasteries': {
      const parts = ['/roasteries'];
      if (route.roasteryId) parts.push(encodeURIComponent(route.roasteryId));
      if (route.cropId) parts.push(encodeURIComponent(route.cropId));
      return parts.join('/');
    }
    case 'cafes':
      return route.cafeId ? `/cafes/${encodeURIComponent(route.cafeId)}` : '/cafes';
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
    case 'roasteries':
      return { name: 'roasteries', roasteryId: segments[1], cropId: segments[2] };
    case 'cafes':
      return { name: 'cafes', cafeId: segments[1] };
    case 'profile':
      return { name: 'profile', memberId: segments[1] };
    case 'market':
    case 'suppliers':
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
