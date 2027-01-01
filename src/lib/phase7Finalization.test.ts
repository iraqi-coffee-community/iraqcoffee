import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  PUBLIC_API_CACHE_CONTROL,
  type PublicApiResponse,
} from '../../api/_lib/firestoreRest';
import { createPublicLessonsHandler } from '../../api/public/lessons';
import { createPublicEventsHandler } from '../../api/public/events';
import { createPublicContestsHandler } from '../../api/public/contests';
import { createPublicMarketHandler } from '../../api/public/market';
import {
  formatEventTimeRange,
  formatLessonDuration,
  getContestEntryVotesCount,
  getEventAttendeesCount,
  isEventFull,
  isOvernightEventTime,
  sortLessonsByLevel,
  validateEventTimes,
} from './contentLogic';
import { TRANSLATIONS } from './i18n';

const ROOT = process.cwd();
const readRepoFile = (relPath: string) => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

function createMockRes() {
  const state: {
    statusCode: number;
    body: Record<string, unknown> | null;
    headers: Record<string, string>;
  } = {
    statusCode: 200,
    body: null,
    headers: {},
  };
  const res: PublicApiResponse = {
    setHeader(name: string, value: string) {
      state.headers[name.toLowerCase()] = value;
    },
    status(code: number) {
      state.statusCode = code;
      return res;
    },
    json(data: unknown) {
      state.body = data as Record<string, unknown>;
    },
  };
  return { res, state };
}

/* ================= 1. LESSONS SORTING & ARABIC DURATION ================= */

test('Phase 7: lessons sort strictly مبتدئ -> متمرس -> محترف -> خبير and format Arabic duration', () => {
  const unsorted = [
    { id: '4', level: 'خبير', title: 'ضغط الماء', durationMin: 15 },
    { id: '2', level: 'متمرس', title: 'استخلاص الإسبريسو', durationMin: 6 },
    { id: '1', level: 'مبتدئ', title: 'أساسيات التقطير', durationMin: 1 },
    { id: '3', level: 'محترف', title: 'معايرة الطاحونة', durationMin: 2 },
  ];
  const sorted = sortLessonsByLevel(unsorted);
  assert.deepEqual(
    sorted.map((l) => l.level),
    ['مبتدئ', 'متمرس', 'محترف', 'خبير']
  );

  assert.equal(formatLessonDuration(1, 'ar'), 'دقيقة واحدة');
  assert.equal(formatLessonDuration(2, 'ar'), 'دقيقتان');
  assert.equal(formatLessonDuration(3, 'ar'), '3 دقائق');
  assert.equal(formatLessonDuration(6, 'ar'), '6 دقائق');
  assert.equal(formatLessonDuration(10, 'ar'), '10 دقائق');
  assert.equal(formatLessonDuration(11, 'ar'), '11 دقيقة');
  assert.equal(formatLessonDuration(15, 'ar'), '15 دقيقة');
  assert.equal(formatLessonDuration(6, 'en'), '6 mins');
  assert.equal(formatLessonDuration(6, 'ku'), '6 خولەک');
});

/* ================= 2. OVERNIGHT EVENTS ================= */

test('Phase 7: events support overnight endTime crossing midnight and reject identical start/end', () => {
  assert.equal(isOvernightEventTime('20:00', '00:30'), true);
  assert.equal(isOvernightEventTime('22:00', '01:00'), true);
  assert.equal(isOvernightEventTime('18:00', '21:00'), false);
  assert.equal(isOvernightEventTime('18:00', '18:00'), false);

  const overnight = validateEventTimes('20:00', '00:30');
  assert.equal(overnight.valid, true);
  assert.equal(overnight.isOvernight, true);

  const sameTime = validateEventTimes('20:00', '20:00');
  assert.equal(sameTime.valid, false);

  assert.equal(
    formatEventTimeRange({ startTime: '20:00', endTime: '00:30' }),
    '20:00 – 00:30 (اليوم التالي)'
  );
  assert.equal(
    formatEventTimeRange({ startTime: '20:00', endTime: '00:30' }, 'next day'),
    '20:00 – 00:30 (next day)'
  );
  assert.equal(
    formatEventTimeRange({ startTime: '17:00', endTime: '20:00' }),
    '17:00 – 20:00'
  );
});

/* ================= 3. AGGREGATE COUNTS WITHOUT MEMBER UIDS ================= */

test('Phase 7: aggregate attendeesCount and votesCount work seamlessly with capacity checks', () => {
  assert.equal(getEventAttendeesCount({ attendeeIds: [], attendeesCount: 12 }), 12);
  assert.equal(getEventAttendeesCount({ attendeeIds: ['u1', 'u2'], attendeesCount: 5 }), 5);
  assert.equal(getEventAttendeesCount({ attendeeIds: ['u1', 'u2'] }), 2);

  assert.equal(isEventFull({ capacity: 10, attendeeIds: [], attendeesCount: 10 }), true);
  assert.equal(isEventFull({ capacity: 10, attendeeIds: [], attendeesCount: 9 }), false);

  assert.equal(getContestEntryVotesCount({ voterIds: [], votesCount: 25 }), 25);
  assert.equal(getContestEntryVotesCount({ voterIds: ['u1', 'u2'] }), 2);
});

/* ================= 4. NEW /api/public/* CACHED ROUTES ================= */

test('Phase 7: /api/public/lessons excludes drafts, sorts by level, and sets CDN Cache-Control', async () => {
  const handler = createPublicLessonsHandler(async (col) => {
    assert.equal(col, 'lessons');
    return [
      {
        id: 'l-expert',
        data: {
          title: 'درس خبير',
          level: 'خبير',
          durationMin: 12,
          body: ['محتوى'],
          status: 'published',
        },
      },
      {
        id: 'l-draft',
        data: {
          title: 'مسودة سرية',
          level: 'مبتدئ',
          durationMin: 5,
          body: ['سري'],
          status: 'draft',
        },
      },
      {
        id: 'l-beginner',
        data: {
          title: 'درس مبتدئ',
          level: 'مبتدئ',
          durationMin: 6,
          body: ['بداية'],
          status: 'published',
        },
      },
    ];
  });

  const { res, state } = createMockRes();
  await handler({ method: 'GET' }, res);
  assert.equal(state.statusCode, 200);
  assert.equal(state.headers['cache-control'], PUBLIC_API_CACHE_CONTROL);
  const items = state.body?.items as Array<Record<string, unknown>>;
  assert.equal(items.length, 2);
  assert.deepEqual(
    items.map((i) => i.id),
    ['l-beginner', 'l-expert']
  );
  assert.equal(JSON.stringify(items).includes('مسودة سرية'), false);
});

test('Phase 7: /api/public/events excludes drafts, never leaks member UIDs, and works both pre- and post-rules-deploy', async () => {
  // Post-deploy scenario: event_rsvps read throws 403 -> uses stored attendeesCount
  {
    const handler = createPublicEventsHandler(async (col) => {
      if (col === 'events') {
        return [
          {
            id: 'ev-pub',
            data: {
              title: 'جلسة تذوق ليلية',
              date: '2026-07-01',
              time: '20:00 – 00:30 (اليوم التالي)',
              startTime: '20:00',
              endTime: '00:30',
              governorate: 'بغداد',
              location: 'الكرادة',
              attendeesCount: 14,
              status: 'published',
            },
          },
          {
            id: 'ev-draft',
            data: {
              title: 'مسودة فعالية',
              date: '2026-07-02',
              time: '18:00',
              governorate: 'بغداد',
              location: 'المنصور',
              status: 'draft',
            },
          },
        ];
      }
      throw new Error('403 PERMISSION_DENIED');
    });

    const { res, state } = createMockRes();
    await handler({ method: 'GET' }, res);
    assert.equal(state.statusCode, 200);
    assert.equal(state.headers['cache-control'], PUBLIC_API_CACHE_CONTROL);
    const items = state.body?.items as Array<Record<string, unknown>>;
    assert.equal(items.length, 1);
    assert.equal(items[0].id, 'ev-pub');
    assert.equal(items[0].attendeesCount, 14);
    assert.deepEqual(items[0].attendeeIds, []);
  }

  // Pre-deploy scenario: event_rsvps still readable -> computes aggregate count WITHOUT exposing UIDs
  {
    const handler = createPublicEventsHandler(async (col) => {
      if (col === 'events') {
        return [
          {
            id: 'ev-legacy',
            data: {
              title: 'فعالية قائمة',
              date: '2026-07-01',
              time: '18:00',
              governorate: 'البصرة',
              location: 'العشار',
              status: 'published',
            },
          },
        ];
      }
      return [
        { id: 'r1', data: { eventId: 'ev-legacy', userUid: 'SECRET_MEMBER_UID_1' } },
        { id: 'r2', data: { eventId: 'ev-legacy', userUid: 'SECRET_MEMBER_UID_2' } },
      ];
    });

    const { res, state } = createMockRes();
    await handler({ method: 'GET' }, res);
    assert.equal(state.statusCode, 200);
    const serialized = JSON.stringify(state.body);
    assert.equal(serialized.includes('SECRET_MEMBER_UID_1'), false);
    assert.equal(serialized.includes('SECRET_MEMBER_UID_2'), false);
    const items = state.body?.items as Array<Record<string, unknown>>;
    assert.equal(items[0].attendeesCount, 2);
    assert.deepEqual(items[0].attendeeIds, []);
  }
});

test('Phase 7: /api/public/contests excludes drafts, returns votesCount without voter UIDs, and survives locked contest_votes', async () => {
  const handler = createPublicContestsHandler(async (col) => {
    if (col === 'contests') {
      return [
        {
          id: 'ct-1',
          data: {
            title: 'بطولة التقطير',
            category: 'وصفات تقطير',
            prize: 'طاحونة احترافية',
            deadline: '2026-08-01',
            active: true,
            status: 'published',
          },
        },
        {
          id: 'ct-draft',
          data: {
            title: 'مسودة مسابقة',
            category: 'إسبريسو',
            prize: 'جائزة',
            deadline: '2026-08-01',
            active: true,
            status: 'draft',
          },
        },
      ];
    }
    if (col === 'contest_entries') {
      return [
        {
          id: 'en-1',
          data: {
            contestId: 'ct-1',
            memberUid: 'member-1',
            title: 'وصفة إثيوبية',
            votesCount: 9,
          },
        },
      ];
    }
    throw new Error('403 PERMISSION_DENIED');
  });

  const { res, state } = createMockRes();
  await handler({ method: 'GET' }, res);
  assert.equal(state.statusCode, 200);
  assert.equal(state.headers['cache-control'], PUBLIC_API_CACHE_CONTROL);
  const items = state.body?.items as Array<Record<string, unknown>>;
  assert.equal(items.length, 1);
  assert.equal(items[0].id, 'ct-1');
  const entries = items[0].entries as Array<Record<string, unknown>>;
  assert.equal(entries.length, 1);
  assert.equal(entries[0].votesCount, 9);
  assert.deepEqual(entries[0].voterIds, []);
  assert.equal(JSON.stringify(state.body).includes('مسودة مسابقة'), false);
});

test('Phase 7: /api/public/market returns only approved listings and strips private seller contact', async () => {
  const handler = createPublicMarketHandler(async () => [
    {
      id: 'mk-approved',
      data: {
        sellerUid: 'u1',
        title: 'طاحونة مستعملة بحالة ممتازة',
        description: 'استخدام منزلي خفيف',
        priceIQD: 250000,
        governorate: 'بغداد',
        photos: ['https://blob.example.com/1.webp'],
        contact: '07701234567',
        status: 'approved',
      },
    },
    {
      id: 'mk-pending',
      data: {
        sellerUid: 'u2',
        title: 'إعلان قيد المراجعة',
        description: 'لا يجب أن يظهر',
        priceIQD: 100000,
        governorate: 'البصرة',
        contact: '07709999999',
        status: 'pending',
      },
    },
  ]);

  const { res, state } = createMockRes();
  await handler({ method: 'GET' }, res);
  assert.equal(state.statusCode, 200);
  assert.equal(state.headers['cache-control'], PUBLIC_API_CACHE_CONTROL);
  const items = state.body?.items as Array<Record<string, unknown>>;
  assert.equal(items.length, 1);
  assert.equal(items[0].id, 'mk-approved');
  assert.equal(items[0].contact, '');
  assert.equal(JSON.stringify(state.body).includes('07701234567'), false);
  assert.equal(JSON.stringify(state.body).includes('إعلان قيد المراجعة'), false);
});

/* ================= 5. REMOVED UNUSED ONSNAPSHOT & LOADING SKELETONS ================= */

test('Phase 7: unused onSnapshot functions deleted and loading skeletons wired on Lessons/Events/Contests/Market', () => {
  const syncSrc = readRepoFile('src/data/firebaseSync.ts');
  assert.equal(syncSrc.includes('subscribePublicDirectoryLive'), false);
  assert.equal(syncSrc.includes('subscribeAuthenticatedLive'), false);
  assert.ok(syncSrc.includes('fetchMorePostsPage'));
  assert.ok(syncSrc.includes('fetchMoreNotificationsPage'));
  assert.ok(syncSrc.includes('fetchMorePlaceAuditLogsPage'));

  const extrasSrc = readRepoFile('src/components/screens/ExtrasScreen.tsx');
  assert.ok(extrasSrc.includes('publicLoading.events'));
  assert.ok(extrasSrc.includes('publicLoading.contests'));
  assert.ok(extrasSrc.includes('publicLoading.lessons'));
  assert.ok(extrasSrc.includes('sortLessonsByLevel'));
  assert.ok(extrasSrc.includes('formatLessonDuration'));

  const marketSrc = readRepoFile('src/components/screens/MarketScreen.tsx');
  assert.ok(marketSrc.includes('publicLoading.market'));

  const communitySrc = readRepoFile('src/components/screens/CommunityScreen.tsx');
  assert.ok(communitySrc.includes('postsHasMore'));
  assert.ok(communitySrc.includes('loadMorePosts'));
});

/* ================= 6. FIRESTORE RULES PHASE 7 PRIVACY & PAGINATION ================= */

test('Phase 7: firestore.rules locks event_rsvps & contest_votes reads, supports overnight events, atomic counters, and feed pagination', () => {
  const rules = readRepoFile('firestore.rules');

  const rsvpStart = rules.indexOf('match /event_rsvps/{rsvpId}');
  const rsvpBlock = rules.slice(rsvpStart, rsvpStart + 450);
  assert.ok(
    rsvpBlock.includes("isOwner(existing().userUid) || hasAdminPerm('manage_content')"),
    'event_rsvps get must be owner or manage_content admin only'
  );
  assert.ok(
    rsvpBlock.includes("resource.data.userUid == request.auth.uid || hasAdminPerm('manage_content')"),
    'event_rsvps list must be owner or manage_content admin only'
  );

  const voteStart = rules.indexOf('match /contest_votes/{voteId}');
  const voteBlock = rules.slice(voteStart, voteStart + 450);
  assert.ok(
    voteBlock.includes("isOwner(existing().voterUid) || hasAdminPerm('manage_content')"),
    'contest_votes get must be owner or manage_content admin only'
  );
  assert.ok(
    voteBlock.includes("resource.data.voterUid == request.auth.uid || hasAdminPerm('manage_content')"),
    'contest_votes list must be owner or manage_content admin only'
  );

  const eventsStart = rules.indexOf('match /events/{eventId}');
  const eventsBlock = rules.slice(eventsStart, eventsStart + 1400);
  assert.ok(eventsBlock.includes("affectedKeys().hasOnly(['attendeesCount'])"));
  assert.ok(eventsBlock.includes('existsAfter(/databases/$(database)/documents/event_rsvps/'));

  const entriesStart = rules.indexOf('match /contest_entries/{entryId}');
  const entriesBlock = rules.slice(entriesStart, entriesStart + 2000);
  assert.ok(entriesBlock.includes("affectedKeys().hasOnly(['votesCount'])"));
  assert.ok(entriesBlock.includes('existsAfter(/databases/$(database)/documents/contest_votes/'));

  const postsStart = rules.indexOf('match /posts/{postId}');
  const postsBlock = rules.slice(postsStart, postsStart + 200);
  assert.ok(postsBlock.includes('allow list: if isVerifiedUser();'));

  const commentsStart = rules.indexOf('match /post_comments/{commentId}');
  const commentsBlock = rules.slice(commentsStart, commentsStart + 200);
  assert.ok(commentsBlock.includes('allow list: if isVerifiedUser();'));
});

/* ================= 7. I18N KEY PARITY (AR / KU / EN) ================= */

test('Phase 7: TRANSLATIONS has identical nested key structure across ar, ku, and en with non-empty strings', () => {
  const collectKeys = (obj: Record<string, unknown>, prefix = ''): string[] => {
    const keys: string[] = [];
    for (const [k, v] of Object.entries(obj)) {
      const full = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        keys.push(...collectKeys(v as Record<string, unknown>, full));
      } else {
        assert.equal(typeof v, 'string', `Expected string at ${full}`);
        assert.ok((v as string).trim().length > 0, `Empty translation at ${full}`);
        keys.push(full);
      }
    }
    return keys.sort();
  };

  const arKeys = collectKeys(TRANSLATIONS.ar as unknown as Record<string, unknown>);
  const kuKeys = collectKeys(TRANSLATIONS.ku as unknown as Record<string, unknown>);
  const enKeys = collectKeys(TRANSLATIONS.en as unknown as Record<string, unknown>);

  assert.deepEqual(kuKeys, arKeys, 'Kurdish (ku) keys must match Arabic (ar) keys exactly');
  assert.deepEqual(enKeys, arKeys, 'English (en) keys must match Arabic (ar) keys exactly');
});

/* ================= 8. PUBLIC ASSETS PRIVACY CHECK ================= */

test('Phase 7: public/assets/aistudio must not exist', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'public/assets/aistudio')), false);
});
