import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Cafe, CafeTeamMember, Member } from '../types';
import {
  buildCafeTeamAcceptPatch,
  buildCafeTeamDeclinePatch,
  buildCafeTeamDocId,
  buildCafeTeamInvitePayload,
  buildCafeTeamRolePatch,
  CAFE_TEAM_INVITE_INVALID_MESSAGE,
  CAFE_TEAM_MAX_PHOTO_LENGTH,
  getCafeTeamRoleLabel,
  isCafeTeamInviteInvalidError,
  isCafeTeamLeaderForCafe,
  mergeCafeTeamEntries,
  sanitizeCafeTeamMemberPhoto,
  searchMembersForTeamInvite,
  sortCafeTeamMembers,
} from './cafeTeamLogic';

const ROOT = process.cwd();

function makeTeamMember(overrides: Partial<CafeTeamMember> & { id: string }): CafeTeamMember {
  return {
    id: overrides.id,
    cafeId: overrides.cafeId ?? 'cafe-1',
    cafeName: overrides.cafeName ?? 'كافيه بغداد',
    memberUid: overrides.memberUid ?? 'member-1',
    memberName: overrides.memberName ?? 'أحمد علي',
    memberPhoto: overrides.memberPhoto ?? '',
    role: overrides.role ?? 'barista',
    status: overrides.status ?? 'active',
    invitedByUid: overrides.invitedByUid ?? 'owner-1',
    createdAt: overrides.createdAt ?? '2026-06-01T10:00:00.000Z',
    updatedAt: overrides.updatedAt ?? '2026-06-01T10:00:00.000Z',
  };
}

function makeMember(overrides: Partial<Member> & { id: string; fullName: string }): Member {
  return {
    id: overrides.id,
    memberNumber: overrides.memberNumber ?? 'IQC-0001',
    fullName: overrides.fullName,
    phone: overrides.phone ?? '',
    category: overrides.category ?? 'باريستا',
    governorate: overrides.governorate ?? 'بغداد',
    workplace: overrides.workplace ?? '',
    bio: overrides.bio ?? '',
    points: overrides.points ?? 10,
    verified: overrides.verified ?? true,
    lookingForWork: overrides.lookingForWork ?? false,
    gearList: overrides.gearList ?? [],
    portfolioPhotos: overrides.portfolioPhotos ?? [],
    consentTonBonContact: overrides.consentTonBonContact ?? false,
    createdAt: overrides.createdAt ?? '2026-01-01T00:00:00.000Z',
  };
}

describe('Cafe Team (cafe_team) core logic', () => {
  it('buildCafeTeamDocId produces deterministic {cafeId}_{memberUid}', () => {
    assert.equal(buildCafeTeamDocId('cafe-42', 'uid-99'), 'cafe-42_uid-99');
    assert.equal(buildCafeTeamDocId(' cafe-42 ', ' uid-99 '), 'cafe-42_uid-99');
  });

  it('buildCafeTeamInvitePayload matches firestore.rules v9 create schema (no memberName/memberPhoto)', () => {
    const sentinel = { __type: 'serverTimestamp' };
    const payload = buildCafeTeamInvitePayload({
      cafeId: 'cafe-1',
      cafeName: 'The Grinders',
      memberUid: 'uid-barista',
      role: 'head_barista',
      invitedByUid: 'uid-owner',
      timestamp: sentinel,
    });

    assert.deepEqual(
      Object.keys(payload).sort(),
      ['cafeId', 'cafeName', 'createdAt', 'invitedByUid', 'memberUid', 'role', 'status', 'updatedAt']
    );
    assert.equal(payload.status, 'pending');
    assert.equal('memberName' in payload, false);
    assert.equal('memberPhoto' in payload, false);
    assert.strictEqual(payload.createdAt, sentinel);
    assert.strictEqual(payload.updatedAt, sentinel);
  });

  it('buildCafeTeamAcceptPatch, buildCafeTeamDeclinePatch, and buildCafeTeamRolePatch produce exact allowed keys', () => {
    const ts = { __type: 'serverTimestamp' };

    const acceptPatch = buildCafeTeamAcceptPatch({
      memberName: 'علي حسن',
      memberPhoto: 'https://cdn.example.com/avatar.webp',
      timestamp: ts,
    });
    assert.deepEqual(Object.keys(acceptPatch).sort(), [
      'memberName',
      'memberPhoto',
      'status',
      'updatedAt',
    ]);
    assert.equal(acceptPatch.status, 'active');
    assert.equal(acceptPatch.memberName, 'علي حسن');
    assert.equal(acceptPatch.memberPhoto, 'https://cdn.example.com/avatar.webp');

    const declinePatch = buildCafeTeamDeclinePatch(ts);
    assert.deepEqual(Object.keys(declinePatch).sort(), ['status', 'updatedAt']);
    assert.equal(declinePatch.status, 'declined');

    const rolePatch = buildCafeTeamRolePatch('trainee', ts);
    assert.deepEqual(Object.keys(rolePatch).sort(), ['role', 'updatedAt']);
    assert.equal(rolePatch.role, 'trainee');
  });

  it('sanitizeCafeTeamMemberPhoto accepts valid https:// URLs <= 600 chars and strips non-https or oversized values', () => {
    assert.equal(sanitizeCafeTeamMemberPhoto(undefined), '');
    assert.equal(sanitizeCafeTeamMemberPhoto(null), '');
    assert.equal(sanitizeCafeTeamMemberPhoto(''), '');
    assert.equal(sanitizeCafeTeamMemberPhoto('http://insecure.example.com/a.jpg'), '');
    assert.equal(sanitizeCafeTeamMemberPhoto('data:image/png;base64,iVBORw0KGgo='), '');
    assert.equal(sanitizeCafeTeamMemberPhoto('javascript:alert(1)'), '');
    assert.equal(sanitizeCafeTeamMemberPhoto('/images/local.png'), '');

    const validUrl = 'https://blob.vercel-storage.com/members/avatar.webp';
    assert.equal(sanitizeCafeTeamMemberPhoto(validUrl), validUrl);

    const exactLimitUrl = `https://example.com/${'a'.repeat(CAFE_TEAM_MAX_PHOTO_LENGTH - 'https://example.com/'.length)}`;
    assert.equal(exactLimitUrl.length, CAFE_TEAM_MAX_PHOTO_LENGTH);
    assert.equal(sanitizeCafeTeamMemberPhoto(exactLimitUrl), exactLimitUrl);

    const tooLongUrl = `${exactLimitUrl}x`;
    assert.equal(sanitizeCafeTeamMemberPhoto(tooLongUrl), '');

    const acceptWithBadPhoto = buildCafeTeamAcceptPatch({
      memberName: 'سارة',
      memberPhoto: 'http://bad.example.com/pic.jpg',
      timestamp: 'now',
    });
    assert.equal(acceptWithBadPhoto.memberPhoto, '');
  });

  it('sortCafeTeamMembers orders head_barista first, then barista, then trainee', () => {
    const unsorted: CafeTeamMember[] = [
      makeTeamMember({ id: '1', role: 'trainee', memberName: 'أحمد' }),
      makeTeamMember({ id: '2', role: 'barista', memberName: 'زيد' }),
      makeTeamMember({ id: '3', role: 'head_barista', memberName: 'مصطفى' }),
      makeTeamMember({ id: '4', role: 'barista', memberName: 'أمين' }),
    ];

    const sorted = sortCafeTeamMembers(unsorted);
    assert.deepEqual(
      sorted.map((m) => `${m.role}:${m.memberName}`),
      ['head_barista:مصطفى', 'barista:أمين', 'barista:زيد', 'trainee:أحمد']
    );

    assert.equal(getCafeTeamRoleLabel('head_barista'), 'رئيس باريستا');
    assert.equal(getCafeTeamRoleLabel('barista'), 'باريستا');
    assert.equal(getCafeTeamRoleLabel('trainee'), 'متدرب');
  });

  it('isCafeTeamInviteInvalidError detects permission-denied when inviter lost leadership', () => {
    assert.equal(CAFE_TEAM_INVITE_INVALID_MESSAGE, 'هذه الدعوة لم تعد صالحة');
    assert.equal(isCafeTeamInviteInvalidError(new Error('FirebaseError: permission-denied')), true);
    assert.equal(
      isCafeTeamInviteInvalidError(new Error('Missing or insufficient permissions.')),
      true
    );
    assert.equal(isCafeTeamInviteInvalidError(new Error('network timeout')), false);
    assert.equal(isCafeTeamInviteInvalidError(null), false);
  });

  it('isCafeTeamLeaderForCafe checks claimed + approved + owner/manager and is ALWAYS free', () => {
    const claimedApproved: Pick<Cafe, 'ownership' | 'status' | 'ownerMemberId' | 'managers'> = {
      ownership: 'claimed',
      status: 'approved',
      ownerMemberId: 'owner-1',
      managers: ['mgr-1', 'mgr-2'],
    };
    assert.equal(isCafeTeamLeaderForCafe(claimedApproved, 'owner-1'), true);
    assert.equal(isCafeTeamLeaderForCafe(claimedApproved, 'mgr-1'), true);
    assert.equal(isCafeTeamLeaderForCafe(claimedApproved, 'stranger'), false);
    assert.equal(isCafeTeamLeaderForCafe(claimedApproved, null), false);

    assert.equal(
      isCafeTeamLeaderForCafe({ ...claimedApproved, ownership: 'unclaimed' }, 'owner-1'),
      false
    );
    assert.equal(
      isCafeTeamLeaderForCafe({ ...claimedApproved, status: 'pending' }, 'owner-1'),
      false
    );
  });

  it('searchMembersForTeamInvite finds by name or IQC number and excludes existing team members', () => {
    const pool: Member[] = [
      makeMember({ id: 'm1', fullName: 'علي كريم', memberNumber: 'IQC-0101' }),
      makeMember({ id: 'm2', fullName: 'نور الهدى', memberNumber: 'IQC-0202' }),
      makeMember({ id: 'm3', fullName: 'Ali Hassan', memberNumber: 'IQC-0303' }),
    ];

    const byName = searchMembersForTeamInvite(pool, 'علي', new Set(['m2']));
    assert.deepEqual(
      byName.map((m) => m.id),
      ['m1']
    );

    const byNumber = searchMembersForTeamInvite(pool, 'iqc-0303', new Set());
    assert.deepEqual(
      byNumber.map((m) => m.id),
      ['m3']
    );

    const excluded = searchMembersForTeamInvite(pool, 'IQC-0101', new Set(['m1']));
    assert.deepEqual(excluded, []);

    const merged = mergeCafeTeamEntries(
      [makeTeamMember({ id: 'c1_m1', status: 'active', role: 'head_barista' })],
      [
        makeTeamMember({ id: 'c1_m1', status: 'pending', role: 'barista' }),
        makeTeamMember({ id: 'c1_m2', status: 'declined', role: 'trainee' }),
      ]
    );
    assert.equal(merged.length, 2);
    assert.equal(merged.find((e) => e.id === 'c1_m1')?.status, 'active');
  });

  it('firebaseSync cafe_team queries obey the 4 exact rules queries (NO orderBy) and throw on errors', () => {
    const syncSrc = fs.readFileSync(path.join(ROOT, 'src/data/firebaseSync.ts'), 'utf8');
    const startIdx = syncSrc.indexOf('export async function fetchActiveCafeTeamInCloud');
    const endIdx = syncSrc.indexOf('// Events, Contests, Lessons');
    assert.ok(startIdx > 0 && endIdx > startIdx, 'cafe_team section must exist in firebaseSync.ts');
    const teamBlock = syncSrc.slice(startIdx, endIdx);

    assert.ok(teamBlock.includes("collection(db, 'cafe_team')"));
    assert.ok(teamBlock.includes('limit(50)'));
    assert.ok(!teamBlock.includes('orderBy('), 'cafe_team queries must NEVER use orderBy');
    assert.ok(teamBlock.includes('handleFirestoreError('));
    assert.ok(!teamBlock.includes('return []'), 'cafe_team fetch queries must throw instead of returning []');
  });
});

describe('Section 3 Sponsor branding removal verification', () => {
  it('"برعاية محمصة طن بن" does not appear in index.html, seo.ts, canvasExport.ts, ProfileScreen.tsx, or HomeScreen.tsx', () => {
    const targets = [
      'index.html',
      'src/lib/seo.ts',
      'src/lib/canvasExport.ts',
      'src/components/screens/ProfileScreen.tsx',
      'src/components/screens/HomeScreen.tsx',
    ];
    for (const relPath of targets) {
      const content = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
      assert.ok(
        !content.includes('برعاية محمصة طن بن'),
        `${relPath} must not contain "برعاية محمصة طن بن"`
      );
    }
  });

  it('src/lib/i18n.ts contains neither "طن بن" nor "TonBon Roastery"', () => {
    const i18nSrc = fs.readFileSync(path.join(ROOT, 'src/lib/i18n.ts'), 'utf8');
    assert.ok(!i18nSrc.includes('طن بن'), 'src/lib/i18n.ts must not contain "طن بن"');
    assert.ok(!i18nSrc.includes('TonBon Roastery'), 'src/lib/i18n.ts must not contain "TonBon Roastery"');
    assert.ok(!i18nSrc.includes('sponsorLine'), 'sponsorLine key must be removed from i18n.ts');
  });

  it('index.html has no sponsor JSON-LD key and points to og-image-v2.png (old og-image.png removed)', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.ok(!html.includes('"sponsor"'), 'index.html JSON-LD must not contain "sponsor"');
    assert.ok(html.includes('og-image-v2.png'), 'index.html must reference og-image-v2.png');
    assert.ok(!html.includes('og-image.png'), 'index.html must not reference old og-image.png');
    assert.equal(fs.existsSync(path.join(ROOT, 'public/og-image-v2.png')), true);
    assert.equal(fs.existsSync(path.join(ROOT, 'public/og-image.png')), false);
  });
});
