import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  extractYouTubeVideoId,
  formatEventPrice,
  formatEventTimeRange,
  getLessonVideoProvider,
  isContestNotStarted,
  isEventFull,
  isPublishedContent,
  isValidHttpsUrl,
  isValidIsoDate,
  isValidLessonVideoUrl,
  isValidTimeHHMM,
  LESSON_MAX_BODY_BLOCKS,
  parseLessonBodyBlocks,
  splitLessonBodyInput,
  validateContestDates,
  validateEventTimes,
} from './contentLogic';
import { TRANSLATIONS } from './i18n';
import { ALLOWED_PUBLIC_BLOB_ENTITY_TYPES } from '../../api/_lib/imageValidation';
import { authorizeImageUploadViaFirestoreRest } from '../../api/_lib/firebaseAuthRest';

const ROOT = process.cwd();

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

/* ================= 1. LESSONS LOGIC ================= */

test('parseLessonBodyBlocks structures headings, bullets, numbered lists, and paragraphs without HTML evaluation', () => {
  const blocks = parseLessonBodyBlocks([
    '## المقدمة',
    'الاستخلاص يعتمد على الطحنة ودرجة الحرارة.',
    '- ماء بدرجة 93 مئوية',
    '• نسبة 1:15',
    '1. بلّل الفلتر الورقي',
    '٢. ابدأ بالترطيب لمدة 30 ثانية',
    '<script>alert(1)</script> نص عادي',
  ]);

  assert.deepEqual(blocks, [
    { type: 'heading', text: 'المقدمة' },
    { type: 'paragraph', text: 'الاستخلاص يعتمد على الطحنة ودرجة الحرارة.' },
    { type: 'ul', items: ['ماء بدرجة 93 مئوية', 'نسبة 1:15'] },
    { type: 'ol', items: ['بلّل الفلتر الورقي', 'ابدأ بالترطيب لمدة 30 ثانية'] },
    { type: 'paragraph', text: '<script>alert(1)</script> نص عادي' },
  ]);
});

test('splitLessonBodyInput trims blank lines and caps at LESSON_MAX_BODY_BLOCKS (60)', () => {
  const manyLines = Array.from({ length: 80 }, (_, i) => `  سطر ${i + 1}  `).join('\n\n');
  const lines = splitLessonBodyInput(manyLines);
  assert.equal(lines.length, LESSON_MAX_BODY_BLOCKS);
  assert.equal(LESSON_MAX_BODY_BLOCKS, 60);
  assert.equal(lines[0], 'سطر 1');
});

test('isValidLessonVideoUrl allows HTTPS YouTube and Instagram links only', () => {
  assert.equal(isValidLessonVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), true);
  assert.equal(isValidLessonVideoUrl('https://youtu.be/dQw4w9WgXcQ'), true);
  assert.equal(isValidLessonVideoUrl('https://m.youtube.com/shorts/abc123XYZ09'), true);
  assert.equal(isValidLessonVideoUrl('https://www.instagram.com/reel/C8xyz123/'), true);
  assert.equal(isValidLessonVideoUrl('https://instagram.com/p/C8xyz123/'), true);

  assert.equal(getLessonVideoProvider('https://youtu.be/dQw4w9WgXcQ'), 'youtube');
  assert.equal(getLessonVideoProvider('https://www.instagram.com/reel/C8xyz123/'), 'instagram');
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://www.instagram.com/reel/C8xyz123/'), null);

  // Reject non-HTTPS, root URLs without path, other domains, and spoofed hosts
  assert.equal(isValidLessonVideoUrl('http://www.youtube.com/watch?v=dQw4w9WgXcQ'), false);
  assert.equal(isValidLessonVideoUrl('javascript:alert(1)'), false);
  assert.equal(isValidLessonVideoUrl('https://vimeo.com/123456'), false);
  assert.equal(isValidLessonVideoUrl('https://youtube.com.evil.com/watch?v=123'), false);
  assert.equal(isValidLessonVideoUrl('https://www.instagram.com/'), false);
  assert.equal(isValidLessonVideoUrl(''), false);
});

/* ================= 2. EVENTS LOGIC ================= */

test('event time HH:MM validation, formatting, pricing (0 = free), capacity, and HTTPS URLs', () => {
  assert.equal(isValidTimeHHMM('09:30'), true);
  assert.equal(isValidTimeHHMM('23:59'), true);
  assert.equal(isValidTimeHHMM('24:00'), false);
  assert.equal(isValidTimeHHMM('9:30'), false);

  assert.equal(validateEventTimes('17:00', '20:00').valid, true);
  assert.equal(validateEventTimes('17:00', '').valid, true);
  assert.equal(validateEventTimes('', '20:00').valid, false);
  assert.equal(validateEventTimes('18:00', '18:00').valid, false);
  assert.equal(validateEventTimes('19:30', '18:00').valid, true);
  assert.equal(validateEventTimes('19:30', '18:00').isOvernight, true);

  assert.equal(formatEventTimeRange({ startTime: '17:00', endTime: '20:30' }), '17:00 – 20:30');
  assert.equal(formatEventTimeRange({ startTime: '17:00' }), '17:00');
  assert.equal(formatEventTimeRange({ time: '18:00' }), '18:00');

  assert.equal(formatEventPrice(0, 'مجاني'), 'مجاني');
  assert.equal(formatEventPrice(0, 'بێبەرامبەر'), 'بێبەرامبەر');
  assert.equal(formatEventPrice(0, 'Free'), 'Free');
  assert.equal(formatEventPrice(15000, 'مجاني'), '15,000 د.ع');
  assert.equal(formatEventPrice(undefined, 'مجاني'), 'مجاني');

  assert.equal(isEventFull({ capacity: 20, attendeeIds: new Array(20).fill('u') }), true);
  assert.equal(isEventFull({ capacity: 20, attendeeIds: new Array(19).fill('u') }), false);
  assert.equal(isEventFull({ capacity: undefined, attendeeIds: new Array(200).fill('u') }), false);

  assert.equal(isValidHttpsUrl('https://forms.gle/abc123'), true);
  assert.equal(isValidHttpsUrl('http://forms.gle/abc123'), false);
  assert.equal(isValidHttpsUrl('javascript:void(0)'), false);
});

/* ================= 3. CONTESTS LOGIC ================= */

test('contest date validation requires deadline strictly after startDate', () => {
  assert.equal(isValidIsoDate('2026-06-01'), true);
  assert.equal(isValidIsoDate('2026-02-30'), false);
  assert.equal(isValidIsoDate('2026-6-1'), false);

  assert.equal(validateContestDates('2026-06-01', '2026-06-15').valid, true);
  assert.equal(validateContestDates('', '2026-06-15').valid, true);
  assert.equal(validateContestDates('2026-06-15', '2026-06-15').valid, false);
  assert.equal(validateContestDates('2026-06-20', '2026-06-15').valid, false);
  assert.equal(validateContestDates('2026-06-01', '').valid, false);

  assert.equal(isContestNotStarted({ startDate: '2026-06-10' }, '2026-06-05'), true);
  assert.equal(isContestNotStarted({ startDate: '2026-06-10' }, '2026-06-10'), false);
  assert.equal(isContestNotStarted({ startDate: undefined }, '2026-06-05'), false);

  assert.equal(isPublishedContent({ status: 'published' }), true);
  assert.equal(isPublishedContent({ status: 'draft' }), false);
  assert.equal(isPublishedContent({}), true);
});

/* ================= 4. I18N & ITEM 24 EMPTY MESSAGES ================= */

test('i18n includes exact Item 24 empty messages and ar/ku/en editorial translations', () => {
  const ar = TRANSLATIONS.ar;
  const ku = TRANSLATIONS.ku;
  const en = TRANSLATIONS.en;

  assert.equal(ar.top10.emptyGovernorate, 'كن أول من يقيّم كافيهات العراق');
  assert.equal(ar.cafeOffers.noOffersYet, 'لا توجد عروض فعّالة حالياً');

  for (const dict of [ar, ku, en]) {
    assert.ok(dict.top10.emptyGovernorate.trim().length > 0);
    assert.ok(dict.cafeOffers.noOffersYet.trim().length > 0);
    assert.ok(dict.events.freeLabel.trim().length > 0);
    assert.ok(dict.events.fullBadge.trim().length > 0);
    assert.ok(dict.events.registrationLink.trim().length > 0);
    assert.ok(dict.contests.rulesTitle.trim().length > 0);
    assert.ok(dict.contests.startDateLabel.trim().length > 0);
    assert.ok(dict.lessons.title.trim().length > 0);
    assert.ok(dict.lessons.watchOnYoutube.trim().length > 0);
    assert.ok(dict.lessons.watchOnInstagram.trim().length > 0);
  }
});

/* ================= 5. HOME ORDER, EMPTY OFFERS, NO HARDCODED DEFAULTS ================= */

test('HomeScreen places MemberOffersSection (hideWhenEmpty) and Top10CafesSection above Settings card', () => {
  const homeSource = readRepoFile('src/components/screens/HomeScreen.tsx');
  const offersIdx = homeSource.indexOf('<MemberOffersSection hideWhenEmpty');
  const top10Idx = homeSource.indexOf('<Top10CafesSection');
  const settingsIdx = homeSource.indexOf('t.home.settings');

  assert.ok(offersIdx > -1, 'MemberOffersSection with hideWhenEmpty must exist in HomeScreen');
  assert.ok(top10Idx > -1, 'Top10CafesSection must exist in HomeScreen');
  assert.ok(settingsIdx > -1, 'Settings card must exist in HomeScreen');
  assert.ok(offersIdx < settingsIdx, 'MemberOffersSection must appear above Settings card');
  assert.ok(top10Idx < settingsIdx, 'Top10CafesSection must appear above Settings card');
  assert.ok(
    homeSource.includes("c.status !== 'draft'"),
    'HomeScreen activeContest must exclude draft contests'
  );

  const offersComp = readRepoFile('src/components/cafes/MemberOffersSection.tsx');
  assert.ok(
    offersComp.includes('hideWhenEmpty') && offersComp.includes('return null'),
    'MemberOffersSection must support hiding itself when empty'
  );
});

test('Phase 6 removes hardcoded defaults and never uses raw HTML injection for lessons', () => {
  const adminFiles = [
    'src/components/screens/AdminScreen.tsx',
    'src/components/admin/AdminUnifiedCreateModal.tsx',
    'src/components/admin/AdminContentManager.tsx',
    'src/components/admin/EditorialForms.tsx',
  ];
  const forbiddenDefaults = [
    '5:00 مساءً',
    'مقر اللقاء',
    '500,000 د.ع + محاصيل طن بن',
    '2026-05-01',
    'فعالية رسمية بتنظيم',
    'إدارة مجتمع القهوة العراقي',
  ];

  for (const file of adminFiles) {
    const content = readRepoFile(file);
    for (const bad of forbiddenDefaults) {
      assert.equal(content.includes(bad), false, `Hardcoded default "${bad}" should not exist in ${file}`);
    }
    assert.equal(content.includes('dangerouslySetInnerHTML'), false, `No raw HTML in ${file}`);
  }

  const extrasSource = readRepoFile('src/components/screens/ExtrasScreen.tsx');
  assert.equal(extrasSource.includes('dangerouslySetInnerHTML'), false);
  assert.ok(extrasSource.includes('parseLessonBodyBlocks'));
});

/* ================= 6. BLOB UPLOAD AUTHORIZATION ================= */

test('Vercel Blob upload allows lesson, event, and contest for manage_content admins only', async () => {
  assert.equal(ALLOWED_PUBLIC_BLOB_ENTITY_TYPES.has('lesson'), true);
  assert.equal(ALLOWED_PUBLIC_BLOB_ENTITY_TYPES.has('event'), true);
  assert.equal(ALLOWED_PUBLIC_BLOB_ENTITY_TYPES.has('contest'), true);

  const memberUser = {
    uid: 'member_1',
    email: 'member@example.com',
    emailVerified: true,
    signInProvider: 'password',
    isAdminClaim: false,
  };

  for (const entityType of ['lesson', 'event', 'contest'] as const) {
    const contentAdminRes = await authorizeImageUploadViaFirestoreRest(
      memberUser,
      'tok',
      { entityType, entityId: 'item_1' },
      async () => ({ role: 'moderator', permissions: ['manage_content'] })
    );
    assert.equal(contentAdminRes.authorized, true, `manage_content admin should upload ${entityType}`);

    const otherAdminRes = await authorizeImageUploadViaFirestoreRest(
      memberUser,
      'tok',
      { entityType, entityId: 'item_1' },
      async () => ({ role: 'moderator', permissions: ['manage_cafes'] })
    );
    assert.equal(otherAdminRes.authorized, false, `manage_cafes-only admin must NOT upload ${entityType}`);

    const regularMemberRes = await authorizeImageUploadViaFirestoreRest(
      memberUser,
      'tok',
      { entityType, entityId: 'item_1' },
      async () => null
    );
    assert.equal(regularMemberRes.authorized, false, `regular member must NOT upload ${entityType}`);
  }
});

/* ================= 7. FIRESTORE RULES AUDIT (EVENTS, CONTESTS, LESSONS) ================= */

test('firestore.rules enforces draft privacy, new Phase 6 fields, and low expression count', () => {
  const rules = readRepoFile('firestore.rules');

  // Draft isolation on get and list for all 3 collections
  for (const col of ['events/{eventId}', 'contests/{contestId}', 'lessons/{lessonId}']) {
    const blockStart = rules.indexOf(`match /${col}`);
    assert.ok(blockStart > -1, `match /${col} must exist`);
    const block = rules.slice(blockStart, blockStart + 600);
    assert.ok(
      block.includes("existing().status == 'published' || hasAdminPerm('manage_content')"),
      `${col} get must block drafts from non-manage_content users`
    );
    assert.ok(
      block.includes("resource.data.status == 'published'") && block.includes("hasAdminPerm('manage_content')"),
      `${col} list must require status == 'published' for visitors`
    );
  }

  // Child collection draft guards
  assert.ok(
    rules.includes("get(/databases/$(database)/documents/events/$(incoming().eventId)).data.status == 'published'"),
    'event_rsvps create must require event status == published'
  );
  assert.ok(
    rules.includes("return c.active == true && c.status == 'published';"),
    'isContestOpen must check both active == true and status == published'
  );

  // Validators include Phase 6 fields and use `let` to keep expression counts lean
  const eventFnStart = rules.indexOf('function isValidEvent(data)');
  const eventFn = rules.slice(eventFnStart, rules.indexOf('function isValidEventRsvp'));
  assert.ok(eventFn.includes("let st = data.get('startTime', '');"));
  assert.ok(eventFn.includes("let et = data.get('endTime', '');"));
  assert.ok(eventFn.includes('et != st'));
  assert.ok(eventFn.includes("'priceIQD', 'capacity', 'attendeesCount', 'registrationUrl'"));
  assert.ok(eventFn.includes("'photo', 'photoThumb'"));

  const contestFnStart = rules.indexOf('function isValidContest(data)');
  const contestFn = rules.slice(contestFnStart, rules.indexOf('function isContestOpen'));
  assert.ok(contestFn.includes("let sd = data.get('startDate', '');"));
  assert.ok(contestFn.includes('data.deadline > sd'));
  assert.ok(contestFn.includes("'rules', 'bannerImage', 'bannerThumb'"));

  const lessonFnStart = rules.indexOf('function isValidLesson(data)');
  const lessonFn = rules.slice(lessonFnStart, rules.indexOf('function isValidPremiumRequest'));
  assert.ok(lessonFn.includes("let vu = data.get('videoUrl', '');"));
  assert.ok(lessonFn.includes('data.body.size() <= 60'));
  assert.ok(lessonFn.includes('youtube\\\\.com|youtu\\\\.be|instagram\\\\.com'));

  // Sanity upper-bound check on operator count inside each validator (each stays << 1000 expressions)
  for (const [name, fnBody] of [
    ['isValidEvent', eventFn],
    ['isValidContest', contestFn],
    ['isValidLesson', lessonFn],
  ] as const) {
    const tokens = fnBody.match(/&&|\|\||==|!=|>=|<=|>|<|\./g) || [];
    assert.ok(
      tokens.length < 80,
      `${name} operator count (${tokens.length}) must remain tiny to stay far below Firestore 1000-expression limit`
    );
  }
});
