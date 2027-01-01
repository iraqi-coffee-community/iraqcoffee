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
import {
  applyCommunityLiveUpdate,
  chunkIds,
  executeContestVoteToggle,
  executeEventRsvpToggle,
  extractTrulyDeletedIds,
  type SnapshotChangeMeta,
  type SnapshotDocMeta,
} from './communitySyncLogic';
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

test('Phase 7: /api/public/events excludes drafts, never queries event_rsvps, and relies strictly on attendeesCount', async () => {
  const queriedCollections: string[] = [];
  const handler = createPublicEventsHandler(async (col) => {
    queriedCollections.push(col);
    assert.equal(col, 'events', '/api/public/events must never query event_rsvps');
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
  });

  const { res, state } = createMockRes();
  await handler({ method: 'GET' }, res);
  assert.equal(state.statusCode, 200);
  assert.equal(state.headers['cache-control'], PUBLIC_API_CACHE_CONTROL);
  assert.deepEqual(queriedCollections, ['events']);
  const items = state.body?.items as Array<Record<string, unknown>>;
  assert.equal(items.length, 1);
  assert.equal(items[0].id, 'ev-pub');
  assert.equal(items[0].attendeesCount, 14);
  assert.deepEqual(items[0].attendeeIds, []);
  assert.equal(JSON.stringify(state.body).includes('مسودة فعالية'), false);
});

test('Phase 7: /api/public/contests excludes drafts, never queries contest_votes, and relies strictly on votesCount', async () => {
  const queriedCollections: string[] = [];
  const handler = createPublicContestsHandler(async (col) => {
    queriedCollections.push(col);
    assert.notEqual(col, 'contest_votes', '/api/public/contests must never query contest_votes');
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
    throw new Error(`Unexpected collection query: ${col}`);
  });

  const { res, state } = createMockRes();
  await handler({ method: 'GET' }, res);
  assert.equal(state.statusCode, 200);
  assert.equal(state.headers['cache-control'], PUBLIC_API_CACHE_CONTROL);
  assert.deepEqual(queriedCollections.sort(), ['contest_entries', 'contests']);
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
  const eventsBlock = rules.slice(eventsStart, eventsStart + 2200);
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

/* ================= 9. V7 COMMUNITY SYNC, CHUNKING, DELETION & ATOMIC RSVP/VOTE ================= */

test('Phase 7 v7: 40 posts render strictly newest-first across top-25 live window and Load More', () => {
  const baseMs = Date.parse('2026-08-01T10:00:00.000Z');
  const all40 = Array.from({ length: 40 }, (_, i) => {
    const n = i + 1;
    const id = `post-${String(n).padStart(2, '0')}`;
    const createdAt = new Date(baseMs + n * 60_000).toISOString();
    return {
      id,
      authorId: `u-${n}`,
      content: `منشور رقم ${n}`,
      likes: [] as string[],
      comments: [] as Array<{ id: string; authorId: string; content: string; createdAt: string }>,
      createdAt,
    };
  });

  // Firestore orderBy('createdAt', 'desc'), limit(25) returns post-40 down to post-16
  const newest25 = all40.slice().reverse().slice(0, 25);
  const older15 = all40.slice().reverse().slice(25);

  let state = applyCommunityLiveUpdate([], newest25, []);
  assert.equal(state.length, 25);
  assert.equal(state[0].id, 'post-40');
  assert.equal(state[24].id, 'post-16');

  // After clicking "عرض المزيد", older 15 merge below top-25 in strict newest-first order
  state = applyCommunityLiveUpdate(state, older15, []);
  assert.equal(state.length, 40);
  assert.equal(state[0].id, 'post-40');
  assert.equal(state[24].id, 'post-16');
  assert.equal(state[25].id, 'post-15');
  assert.equal(state[39].id, 'post-01');

  // Verify live query source uses orderBy('createdAt', 'desc') for posts, questions, and member notifications
  const syncSrc = readRepoFile('src/data/firebaseSync.ts');
  const notifFnStart = syncSrc.indexOf('export function subscribeNotificationsLive');
  const commFnStart = syncSrc.indexOf('export function subscribeCommunityLive');
  const notifBlock = syncSrc.slice(notifFnStart, commFnStart);
  assert.ok(notifBlock.includes("where('recipientUid', '==', uid)"));
  assert.ok(notifBlock.includes("orderBy('createdAt', 'desc')"));

  const commBlock = syncSrc.slice(commFnStart, syncSrc.indexOf('listCollectionDocsForImageMigration'));
  assert.ok(commBlock.includes("collection(db, 'posts'), orderBy('createdAt', 'desc')"));
  assert.ok(commBlock.includes("collection(db, 'questions')"));
  assert.ok(commBlock.includes("orderBy('createdAt', 'desc')"));
  assert.equal(commBlock.includes("where('content', '>', '')"), false);
  assert.equal(commBlock.includes("where('title', '>', '')"), false);
});

test('Phase 7 v7: old post beyond top-25 retains its chunk-fetched comments and likes across live updates', () => {
  // Verify chunking splits 65 IDs into Firestore IN-safe chunks of max 30 (30, 30, 5)
  const rawIds = [
    ...Array.from({ length: 65 }, (_, i) => `p-${i + 1}`),
    'p-1',
    '',
  ];
  const chunks = chunkIds(rawIds, 30);
  assert.deepEqual(
    chunks.map((c) => c.length),
    [30, 30, 5]
  );

  // Old post loaded via "عرض المزيد" carries its comments and likes
  const baseMs = Date.parse('2026-08-01T10:00:00.000Z');
  const top25 = Array.from({ length: 25 }, (_, i) => ({
    id: `post-${40 - i}`,
    authorId: 'u-top',
    content: `منشور حديث ${40 - i}`,
    likes: ['u-1'],
    comments: [],
    createdAt: new Date(baseMs + (40 - i) * 60_000).toISOString(),
  }));

  const oldPost = {
    id: 'post-05',
    authorId: 'u-old',
    content: 'منشور قديم مع تعليقات وإعجابات كاملة',
    likes: ['u-1', 'u-2', 'u-3', 'u-4'],
    comments: [
      { id: 'c1', authorId: 'u-2', content: 'أول تعليق', createdAt: new Date(baseMs + 5 * 60_000 + 1000).toISOString() },
      { id: 'c2', authorId: 'u-3', content: 'ثاني تعليق', createdAt: new Date(baseMs + 5 * 60_000 + 2000).toISOString() },
    ],
    createdAt: new Date(baseMs + 5 * 60_000).toISOString(),
  };

  // Merge old post into state, then receive a fresh live top-25 update
  const afterLoadMore = applyCommunityLiveUpdate(top25, [oldPost], []);
  const afterLiveRefresh = applyCommunityLiveUpdate(afterLoadMore, top25, []);

  const preservedOld = afterLiveRefresh.find((p) => p.id === 'post-05');
  assert.ok(preservedOld, 'Old post beyond top-25 must remain in state');
  assert.deepEqual(preservedOld.likes, ['u-1', 'u-2', 'u-3', 'u-4']);
  assert.equal(preservedOld.comments.length, 2);
  assert.equal(preservedOld.comments[0].content, 'أول تعليق');

  // Verify firebaseSync uses scoped IN queries for post_comments, post_likes, and question_answers
  const syncSrc = readRepoFile('src/data/firebaseSync.ts');
  assert.ok(syncSrc.includes("collection(db, 'post_comments'), where('postId', 'in', chunk)"));
  assert.ok(syncSrc.includes("collection(db, 'post_likes'), where('postId', 'in', chunk)"));
  assert.ok(syncSrc.includes("collection(db, 'question_answers'), where('questionId', 'in', chunk)"));

  const morePostsStart = syncSrc.indexOf('export async function fetchMorePostsPage');
  const morePostsBlock = syncSrc.slice(morePostsStart, morePostsStart + 900);
  assert.ok(morePostsBlock.includes('fetchPostInteractionsForIds'));
});

test('Phase 7 v7: deleting a post removes it immediately while window-evicted posts stay in state', () => {
  const baseMs = Date.parse('2026-08-01T10:00:00.000Z');
  const makePost = (n: number) => ({
    id: `post-${String(n).padStart(2, '0')}`,
    createdAtMs: baseMs + n * 60_000,
    createdAt: new Date(baseMs + n * 60_000).toISOString(),
  });

  const all40 = Array.from({ length: 40 }, (_, i) => makePost(40 - i)); // post-40 .. post-01

  // Case 1: Real deletion of post-30 inside top-25 (Firestore backfills post-15)
  {
    const afterDeleteWindow: SnapshotDocMeta[] = [
      ...all40.slice(0, 10), // 40..31
      ...all40.slice(11, 26), // 29..15 (25 docs total)
    ].map(({ id, createdAtMs }) => ({ id, createdAtMs }));

    const changes: SnapshotChangeMeta[] = [
      { type: 'removed', id: 'post-30', createdAtMs: makePost(30).createdAtMs },
      { type: 'added', id: 'post-15', createdAtMs: makePost(15).createdAtMs },
    ];

    const deletedIds = extractTrulyDeletedIds(changes, afterDeleteWindow, 25);
    assert.deepEqual(deletedIds, ['post-30']);

    const nextState = applyCommunityLiveUpdate(
      all40,
      all40.filter((p) => afterDeleteWindow.some((d) => d.id === p.id)),
      deletedIds
    );
    assert.equal(nextState.some((p) => p.id === 'post-30'), false, 'Deleted post must vanish immediately');
    assert.equal(nextState.length, 39);
  }

  // Case 2: Real deletion of tail post-16 (Firestore backfills older post-15)
  {
    const afterTailDeleteWindow: SnapshotDocMeta[] = [
      ...all40.slice(0, 24), // 40..17
      makePost(15), // backfill older than 16
    ].map(({ id, createdAtMs }) => ({ id, createdAtMs }));

    const changes: SnapshotChangeMeta[] = [
      { type: 'removed', id: 'post-16', createdAtMs: makePost(16).createdAtMs },
      { type: 'added', id: 'post-15', createdAtMs: makePost(15).createdAtMs },
    ];

    const deletedIds = extractTrulyDeletedIds(changes, afterTailDeleteWindow, 25);
    assert.deepEqual(deletedIds, ['post-16']);
  }

  // Case 3: Window eviction — brand new post-41 arrives, pushing post-16 out of top-25 window
  {
    const post41 = makePost(41);
    const evictedWindow: SnapshotDocMeta[] = [
      post41,
      ...all40.slice(0, 24), // 40..17 (25 docs total)
    ].map(({ id, createdAtMs }) => ({ id, createdAtMs }));

    const changes: SnapshotChangeMeta[] = [
      { type: 'added', id: 'post-41', createdAtMs: post41.createdAtMs },
      { type: 'removed', id: 'post-16', createdAtMs: makePost(16).createdAtMs },
    ];

    const deletedIds = extractTrulyDeletedIds(changes, evictedWindow, 25);
    assert.deepEqual(deletedIds, [], 'Post sliding out of top-25 window must NOT be treated as deleted');

    const liveItems = [post41, ...all40.slice(0, 24)];
    const nextState = applyCommunityLiveUpdate(all40, liveItems, deletedIds);
    assert.equal(nextState.length, 41);
    assert.equal(nextState[0].id, 'post-41');
    assert.equal(nextState.some((p) => p.id === 'post-16'), true, 'Evicted post-16 must stay in loaded list');
  }

  // Case 4: Pending local serverTimestamp (createdAtMs === 0) on new post-42 evicting post-16
  {
    const evictedWindow: SnapshotDocMeta[] = [
      { id: 'post-42', createdAtMs: 0 },
      ...all40.slice(0, 24).map(({ id, createdAtMs }) => ({ id, createdAtMs })),
    ];
    const changes: SnapshotChangeMeta[] = [
      { type: 'added', id: 'post-42', createdAtMs: 0 },
      { type: 'removed', id: 'post-16', createdAtMs: makePost(16).createdAtMs },
    ];
    assert.deepEqual(extractTrulyDeletedIds(changes, evictedWindow, 25), []);
  }
});

test('Phase 7 v7: full event RSVP & closed contest vote have no counterless fallback, roll back, show clear Arabic error, and refresh', async () => {
  // 1. Source check: no counterless fallback inside setEventRsvpInCloud or setContestVoteInCloud
  const syncSrc = readRepoFile('src/data/firebaseSync.ts');
  const rsvpFnStart = syncSrc.indexOf('export async function setEventRsvpInCloud');
  const rsvpFnEnd = syncSrc.indexOf('export async function createContestInCloud');
  const rsvpFnBlock = syncSrc.slice(rsvpFnStart, rsvpFnEnd);
  assert.ok(rsvpFnBlock.includes('await batch.commit()'));
  assert.equal(rsvpFnBlock.includes('await setDoc('), false, 'setEventRsvpInCloud must not have counterless setDoc fallback');
  assert.equal(rsvpFnBlock.includes('await deleteDoc('), false, 'setEventRsvpInCloud must not have counterless deleteDoc fallback');

  const voteFnStart = syncSrc.indexOf('export async function setContestVoteInCloud');
  const voteFnBlock = syncSrc.slice(voteFnStart, voteFnStart + 1400);
  assert.ok(voteFnBlock.includes('await batch.commit()'));
  assert.equal(voteFnBlock.includes('await setDoc('), false, 'setContestVoteInCloud must not have counterless setDoc fallback');
  assert.equal(voteFnBlock.includes('await deleteDoc('), false, 'setContestVoteInCloud must not have counterless deleteDoc fallback');

  // 2. Full event rejected by Firestore rules -> rolls back state, shows "اكتمل العدد", calls refreshData
  let eventsState = [
    { id: 'ev-full', attendeeIds: [] as string[], attendeesCount: 19, capacity: 20 },
  ];
  const eventErrors: string[] = [];
  let eventRefreshCalls = 0;

  const rsvpOk = await executeEventRsvpToggle({
    eventId: 'ev-full',
    uid: 'u-late',
    target: eventsState[0],
    attending: false,
    applyState: (updater) => {
      eventsState = updater(eventsState);
    },
    commitToCloud: async () => {
      throw new Error(
        JSON.stringify({
          error: 'Missing or insufficient permissions (permission-denied)',
          operationType: 'create',
          path: 'event_rsvps/ev-full_u-late',
        })
      );
    },
    onSuccessMessage: () => {
      assert.fail('Should not fire success toast when rules reject full event');
    },
    onErrorMessage: (msg) => eventErrors.push(msg),
    refreshData: () => {
      eventRefreshCalls += 1;
    },
    formatFallbackError: () => 'خطأ عام',
  });

  assert.equal(rsvpOk, false);
  assert.deepEqual(eventsState[0].attendeeIds, []);
  assert.equal(eventsState[0].attendeesCount, 19);
  assert.deepEqual(eventErrors, ['اكتمل العدد']);
  assert.equal(eventRefreshCalls, 1);

  // 3. Closed contest rejected by Firestore rules -> rolls back state, shows "المسابقة مغلقة", calls refreshData
  let contestsState = [
    {
      id: 'ct-closed',
      entries: [{ id: 'en-1', voterIds: [] as string[], votesCount: 7 }],
    },
  ];
  const contestErrors: string[] = [];
  let contestRefreshCalls = 0;

  const voteOk = await executeContestVoteToggle({
    contestId: 'ct-closed',
    entryId: 'en-1',
    uid: 'u-voter',
    targetEntry: contestsState[0].entries[0],
    voted: false,
    applyState: (updater) => {
      contestsState = updater(contestsState);
    },
    commitToCloud: async () => {
      throw new Error('FirebaseError: Missing or insufficient permissions.');
    },
    onErrorMessage: (msg) => contestErrors.push(msg),
    refreshData: () => {
      contestRefreshCalls += 1;
    },
    formatFallbackError: () => 'خطأ عام',
  });

  assert.equal(voteOk, false);
  assert.deepEqual(contestsState[0].entries[0].voterIds, []);
  assert.equal(contestsState[0].entries[0].votesCount, 7);
  assert.deepEqual(contestErrors, ['المسابقة مغلقة']);
  assert.equal(contestRefreshCalls, 1);
});
