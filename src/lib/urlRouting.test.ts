import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { hashToRoute, routeToHash } from './urlRouting';

describe('urlRouting', () => {
  it('encodes and decodes main routes accurately', () => {
    assert.equal(routeToHash({ name: 'home' }), '#/home');
    assert.deepEqual(hashToRoute('#/home'), { name: 'home' });

    assert.equal(routeToHash({ name: 'tools', subTab: 'cost' }), '#/tools/cost');
    assert.deepEqual(hashToRoute('#/tools/cost'), { name: 'tools', subTab: 'cost' });

    assert.equal(routeToHash({ name: 'community', subTab: 'ask' }), '#/community/ask');
    assert.deepEqual(hashToRoute('#/community/ask'), { name: 'community', subTab: 'ask' });

    assert.equal(routeToHash({ name: 'jobs', subTab: 'salaries' }), '#/jobs/salaries');
    assert.deepEqual(hashToRoute('#/jobs/salaries'), { name: 'jobs', subTab: 'salaries' });
  });

  it('encodes and decodes nested entity parameters', () => {
    assert.equal(
      routeToHash({ name: 'roasteries', roasteryId: 'r-tonbon', cropId: 'c-faw' }),
      '#/roasteries/r-tonbon/c-faw'
    );
    assert.deepEqual(hashToRoute('#/roasteries/r-tonbon/c-faw'), {
      name: 'roasteries',
      roasteryId: 'r-tonbon',
      cropId: 'c-faw',
    });

    assert.equal(routeToHash({ name: 'profile', memberId: 'm-1' }), '#/profile/m-1');
    assert.deepEqual(hashToRoute('#/profile/m-1'), { name: 'profile', memberId: 'm-1' });
  });

  it('falls back safely to home on empty or unknown hashes', () => {
    assert.deepEqual(hashToRoute(''), { name: 'home' });
    assert.deepEqual(hashToRoute('#/nonexistent/route'), { name: 'home' });
  });
});
