import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pathToRoute, routeToPath } from './urlRouting';

describe('urlRouting', () => {
  it('encodes and decodes clean path routes without hash fragments', () => {
    assert.equal(routeToPath({ name: 'home' }), '/');
    assert.deepEqual(pathToRoute('/'), { name: 'home' });

    assert.equal(routeToPath({ name: 'recipes' }), '/recipes');
    assert.deepEqual(pathToRoute('/recipes'), { name: 'recipes', cropId: undefined });

    assert.equal(routeToPath({ name: 'recipes', cropId: 'c-faw' }), '/recipes?crop=c-faw');
    assert.deepEqual(pathToRoute('/recipes', '?crop=c-faw'), { name: 'recipes', cropId: 'c-faw' });

    assert.equal(routeToPath({ name: 'tools', subTab: 'cost' }), '/tools/cost');
    assert.deepEqual(pathToRoute('/tools/cost'), { name: 'tools', subTab: 'cost' });

    assert.equal(routeToPath({ name: 'community', subTab: 'ask' }), '/community/ask');
    assert.deepEqual(pathToRoute('/community/ask'), { name: 'community', subTab: 'ask' });

    assert.equal(routeToPath({ name: 'jobs', subTab: 'salaries' }), '/jobs/salaries');
    assert.deepEqual(pathToRoute('/jobs/salaries'), { name: 'jobs', subTab: 'salaries' });
  });

  it('encodes and decodes nested entity parameters cleanly', () => {
    assert.equal(
      routeToPath({ name: 'roasteries', roasteryId: 'r-tonbon', cropId: 'c-faw' }),
      '/roasteries/r-tonbon/c-faw'
    );
    assert.deepEqual(pathToRoute('/roasteries/r-tonbon/c-faw'), {
      name: 'roasteries',
      roasteryId: 'r-tonbon',
      cropId: 'c-faw',
    });

    assert.equal(routeToPath({ name: 'profile', memberId: 'm-1' }), '/profile/m-1');
    assert.deepEqual(pathToRoute('/profile/m-1'), { name: 'profile', memberId: 'm-1' });

    assert.equal(routeToPath({ name: 'cafes', cafeId: 'cf-1' }), '/cafes/cf-1');
    assert.deepEqual(pathToRoute('/cafes/cf-1'), { name: 'cafes', cafeId: 'cf-1' });
  });

  it('supports legacy #/ hash URLs gracefully and falls back safely to home', () => {
    assert.deepEqual(pathToRoute('/', '', '#/events'), { name: 'events' });
    assert.deepEqual(pathToRoute('/', '', '#/tools/dialin'), { name: 'tools', subTab: 'dialin' });
    assert.deepEqual(pathToRoute(''), { name: 'home' });
    assert.deepEqual(pathToRoute('/nonexistent/route'), { name: 'home' });
  });
});
