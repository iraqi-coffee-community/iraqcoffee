import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatBaghdadDate,
  formatRelativeBaghdadTime,
  getBaghdadDateIso,
  toBaghdadTimestampIso,
} from './dateUtils';

describe('dateUtils (Asia/Baghdad UTC+3)', () => {
  it('computes calendar dates in Asia/Baghdad even across UTC midnight rollover', () => {
    // 22:30 UTC on Dec 29 is 01:30 on Dec 30 in Asia/Baghdad (UTC+3)
    const utcLateEvening = new Date('2026-12-29T22:30:00Z');
    assert.equal(getBaghdadDateIso(utcLateEvening), '2026-12-30');

    // 20:59 UTC on Dec 29 is 23:59 on Dec 29 in Asia/Baghdad
    const baghdadBeforeMidnight = new Date('2026-12-29T20:59:59Z');
    assert.equal(getBaghdadDateIso(baghdadBeforeMidnight), '2026-12-29');
  });

  it('formats Arabic relative time accurately for timestamps and legacy date-only values', () => {
    const now = new Date('2026-12-30T10:00:00+03:00');

    assert.equal(formatRelativeBaghdadTime('2026-12-30T09:59:30+03:00', 'ar', now), 'الآن');
    assert.equal(formatRelativeBaghdadTime('2026-12-30T09:55:00+03:00', 'ar', now), 'قبل 5 دقائق');
    assert.equal(formatRelativeBaghdadTime('2026-12-30T08:00:00+03:00', 'ar', now), 'قبل ساعتين');
    assert.equal(formatRelativeBaghdadTime('2026-12-29T09:00:00+03:00', 'ar', now), 'أمس');
    assert.equal(formatRelativeBaghdadTime('2026-12-27T09:00:00+03:00', 'ar', now), 'قبل 3 أيام');

    // Date-only legacy strings anchored to Asia/Baghdad calendar days
    assert.equal(formatRelativeBaghdadTime('2026-12-30', 'ar', now), 'اليوم');
    assert.equal(formatRelativeBaghdadTime('2026-12-29', 'ar', now), 'أمس');
    assert.equal(formatRelativeBaghdadTime('2026-12-28', 'ar', now), 'قبل يومين');
  });

  it('preserves full ISO timestamps and formats Baghdad dates safely', () => {
    const ts = toBaghdadTimestampIso(new Date('2026-12-30T07:00:00Z'));
    assert.equal(ts, '2026-12-30T07:00:00.000Z');
    assert.equal(toBaghdadTimestampIso('2026-12-30'), '2026-12-30');
    assert.ok(formatBaghdadDate('2026-12-30T07:00:00Z', 'ar').length > 0);
  });
});
