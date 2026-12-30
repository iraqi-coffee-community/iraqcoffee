import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getParentRoute, pathToRoute, routeToPath } from './urlRouting';
import { buildPageSeo, CANONICAL_ORIGIN } from './seo';
import { Cafe } from '../types';

describe('urlRouting', () => {
  it('encodes and decodes clean path routes without hash fragments', () => {
    assert.equal(routeToPath({ name: 'home' }), '/');
    assert.deepEqual(pathToRoute('/'), { name: 'home' });

    assert.equal(routeToPath({ name: 'recipes' }), '/recipes');
    assert.deepEqual(pathToRoute('/recipes'), { name: 'recipes', cropId: undefined });

    assert.equal(routeToPath({ name: 'recipes', cropId: 'c-faw' }), '/recipes?crop=c-faw');
    assert.deepEqual(pathToRoute('/recipes', '?crop=c-faw'), { name: 'recipes', cropId: 'c-faw' });

    assert.equal(routeToPath({ name: 'recipes', recipeId: 'rec-1' }), '/recipes/rec-1');
    assert.deepEqual(pathToRoute('/recipes/rec-1'), { name: 'recipes', recipeId: 'rec-1' });

    assert.equal(routeToPath({ name: 'recipes', grinderId: 'g-c40' }), '/recipes/grinders/g-c40');
    assert.deepEqual(pathToRoute('/recipes/grinders/g-c40'), { name: 'recipes', grinderId: 'g-c40' });

    assert.equal(routeToPath({ name: 'tools', subTab: 'cost' }), '/tools/cost');
    assert.deepEqual(pathToRoute('/tools/cost'), { name: 'tools', subTab: 'cost' });

    assert.equal(routeToPath({ name: 'community', subTab: 'ask' }), '/community/ask');
    assert.deepEqual(pathToRoute('/community/ask'), { name: 'community', subTab: 'ask' });

    assert.equal(routeToPath({ name: 'jobs', subTab: 'salaries' }), '/jobs/salaries');
    assert.deepEqual(pathToRoute('/jobs/salaries'), { name: 'jobs', subTab: 'salaries' });
  });

  it('encodes and decodes nested entity parameters cleanly including canonical beans path and legacy fallback', () => {
    assert.equal(
      routeToPath({ name: 'roasteries', roasteryId: 'r-tonbon', cropId: 'c-faw' }),
      '/roasteries/r-tonbon/beans/c-faw'
    );
    assert.deepEqual(pathToRoute('/roasteries/r-tonbon/beans/c-faw'), {
      name: 'roasteries',
      roasteryId: 'r-tonbon',
      cropId: 'c-faw',
    });
    // Legacy link compatibility
    assert.deepEqual(pathToRoute('/roasteries/r-tonbon/c-faw'), {
      name: 'roasteries',
      roasteryId: 'r-tonbon',
      cropId: 'c-faw',
    });

    assert.equal(routeToPath({ name: 'profile', memberId: 'm-1' }), '/profile/m-1');
    assert.deepEqual(pathToRoute('/profile/m-1'), { name: 'profile', memberId: 'm-1' });

    assert.equal(routeToPath({ name: 'cafes', cafeId: 'cf-1' }), '/cafes/cf-1');
    assert.deepEqual(pathToRoute('/cafes/cf-1'), { name: 'cafes', cafeId: 'cf-1' });

    assert.equal(routeToPath({ name: 'suppliers', supplierId: 'sup-1' }), '/suppliers/sup-1');
    assert.deepEqual(pathToRoute('/suppliers/sup-1'), { name: 'suppliers', supplierId: 'sup-1' });
  });

  it('resolves logical parent chain for direct-link Back navigation', () => {
    assert.deepEqual(
      getParentRoute({ name: 'roasteries', roasteryId: 'r-tonbon', cropId: 'c-faw' }),
      { name: 'roasteries', roasteryId: 'r-tonbon' }
    );
    assert.deepEqual(getParentRoute({ name: 'roasteries', roasteryId: 'r-tonbon' }), {
      name: 'roasteries',
    });
    assert.deepEqual(getParentRoute({ name: 'roasteries' }), { name: 'home' });
    assert.deepEqual(getParentRoute({ name: 'cafes', cafeId: 'cf-1' }), { name: 'cafes' });
    assert.deepEqual(getParentRoute({ name: 'suppliers', supplierId: 'sup-1' }), { name: 'suppliers' });
    assert.deepEqual(getParentRoute({ name: 'recipes', recipeId: 'rec-1' }), { name: 'recipes' });
    assert.deepEqual(getParentRoute({ name: 'recipes', grinderId: 'g-1' }), { name: 'recipes' });
    assert.equal(getParentRoute({ name: 'home' }), null);
  });

  it('supports legacy #/ hash URLs and returns not_found for unknown paths', () => {
    assert.deepEqual(pathToRoute('/', '', '#/events'), { name: 'events' });
    assert.deepEqual(pathToRoute('/', '', '#/tools/dialin'), { name: 'tools', subTab: 'dialin' });
    assert.deepEqual(pathToRoute(''), { name: 'home' });
    assert.deepEqual(pathToRoute('/nonexistent/route'), {
      name: 'not_found',
      path: '/nonexistent/route',
    });
  });

  it('builds per-page SEO canonical, title, description, and robots metadata', () => {
    const homeSeo = buildPageSeo({ name: 'home' });
    assert.equal(homeSeo.canonical, `${CANONICAL_ORIGIN}/`);
    assert.equal(homeSeo.robots, 'index, follow');

    const cafesSeo = buildPageSeo({ name: 'cafes' });
    assert.equal(cafesSeo.canonical, `${CANONICAL_ORIGIN}/cafes`);
    assert.equal(cafesSeo.robots, 'index, follow');

    const sampleCafe: Cafe = {
      id: 'cf-basra',
      name: 'مقهى العشار',
      governorate: 'البصرة',
      neighborhood: 'العشار',
      about: 'قهوة مختصة في قلب البصرة',
      specialty: 'V60',
      ratings: [],
      status: 'approved',
    };
    const cafeDetailSeo = buildPageSeo({ name: 'cafes', cafeId: 'cf-basra' }, { cafes: [sampleCafe] });
    assert.ok(cafeDetailSeo.title.includes('مقهى العشار'));
    assert.equal(cafeDetailSeo.canonical, `${CANONICAL_ORIGIN}/cafes/cf-basra`);
    assert.equal(cafeDetailSeo.robots, 'index, follow');

    const notFoundSeo = buildPageSeo({ name: 'not_found', path: '/does-not-exist' });
    assert.equal(notFoundSeo.robots, 'noindex, nofollow');
    assert.ok(notFoundSeo.title.includes('404'));
  });
});
