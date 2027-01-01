import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  computeMemberGrindStats,
  filterAndSortGrinders,
  findDuplicateGrinderByName,
  formatEspressoYieldForInput,
  formatEspressoYieldValue,
  formatGrinderMethodRange,
  generateGrindersCsv,
  GRINDER_CSV_HEADERS,
  GRINDER_STARTING_POINT_NOTICE,
  matchGrinderImageFileToModel,
  parseCsvRows,
  parseEspressoYieldInput,
  previewGrindersCsvImport,
  searchRecipesAndCrops,
} from './grindersLogic';
import {
  ALLOWED_PUBLIC_BLOB_ENTITY_TYPES,
  MAX_GRINDER_IMAGE_BYTES,
} from '../../api/_lib/imageValidation';
import type { Crop, Grinder, Recipe, Roastery } from '../types';

const SAMPLE_GRINDERS: Grinder[] = [
  {
    id: 'g-c40',
    name: 'Comandante C40 MK4',
    brand: 'Comandante',
    type: 'يدوية',
    addedByMemberId: 'u1',
    unit: 'clicks',
    clicksPerRotation: '12',
    ranges: {
      espresso: { min: '8', max: '14' },
      pour_over: { min: '22', max: '28' },
      cold_brew: { min: '35' },
    },
    note: 'مع محور قياسي',
    sourceType: 'المصنع',
    sourceUrl: 'https://comandantegrinder.com',
  },
  {
    id: 'g-legacy',
    name: 'Timemore C2',
    brand: 'Timemore',
    type: 'يدوية',
    addedByMemberId: 'u1',
  },
  {
    id: 'g-ek43',
    name: 'Mahlkönig EK43',
    brand: 'Mahlkönig',
    type: 'تجارية',
    addedByMemberId: 'u2',
  },
];

test('Item 17: GRINDER_CSV_HEADERS matches the exact 22 columns in order', () => {
  assert.deepEqual(
    [...GRINDER_CSV_HEADERS],
    [
      'model',
      'brand',
      'type',
      'unit',
      'clicks_per_rotation',
      'espresso_min',
      'espresso_max',
      'moka_min',
      'moka_max',
      'aeropress_min',
      'aeropress_max',
      'pour_over_min',
      'pour_over_max',
      'chemex_min',
      'chemex_max',
      'french_press_min',
      'french_press_max',
      'cold_brew_min',
      'cold_brew_max',
      'note',
      'source_type',
      'source_url',
    ]
  );
  assert.equal(GRINDER_CSV_HEADERS.length, 22);
});

test('Item 17: CSV import supports UTF-8 BOM, text values (9E), 45+ open max, non-destructive empty cells, and preview statuses', () => {
  const bom = '\uFEFF';
  const header = GRINDER_CSV_HEADERS.join(',');
  // Row 1: Update existing Comandante C40 MK4 — empty cells MUST preserve existing note, sourceType, espresso, cold_brew
  const rowUpdate = [
    'Comandante C40 MK4',
    '', // empty brand -> must keep Comandante
    '', // empty type -> must keep يدوية
    '', // empty unit -> must keep clicks
    '', // empty clicks_per_rotation -> must keep 12
    '', '', // empty espresso -> must keep 8–14
    '15', '20', // add moka range
    '', '',
    '', '',
    '', '',
    '', '',
    '', '', // empty cold_brew -> must keep 35+
    '', // empty note -> must keep existing note
    '', // empty source_type -> must keep existing
    '', // empty source_url -> must keep existing
  ].join(',');

  // Row 2: New grinder with alphanumeric value "9E" and open-ended cold_brew "45+"
  const rowNew = [
    'Baratza Vario+',
    'Baratza',
    'كهربائية',
    'macro/micro',
    '',
    '2A', '3E',
    '4A', '5E',
    '5A', '6E',
    '7A', '9E',
    '8A', '9E',
    '9A', '10E',
    '45', '', // empty max -> should format as "45+"
    'ملاحظة تجريبية',
    'دليل المصنع',
    'https://baratza.com/vario-plus',
  ].join(',');

  // Row 3: Error row — new grinder missing brand
  const rowErrorMissingBrand = [
    'Unknown Model X',
    '',
    'يدوية',
    ...Array(19).fill(''),
  ].join(',');

  // Row 4: Error row — invalid non-https source_url
  const rowErrorBadUrl = [
    'Bad URL Grinder',
    'TestBrand',
    'يدوية',
    ...Array(18).fill(''),
    'http://insecure.example.com',
  ].join(',');

  // Row 5: Error row — duplicate model in same CSV
  const rowErrorDup = [
    'Baratza Vario+',
    'Baratza',
    'كهربائية',
    ...Array(19).fill(''),
  ].join(',');

  const csvText = `${bom}${header}\n${rowUpdate}\n${rowNew}\n${rowErrorMissingBrand}\n${rowErrorBadUrl}\n${rowErrorDup}\n`;
  const parsedRows = parseCsvRows(csvText);
  assert.equal(parsedRows[0][0], 'model');

  const preview = previewGrindersCsvImport(csvText, SAMPLE_GRINDERS);
  assert.equal(preview.counts.updateCount, 1);
  assert.equal(preview.counts.newCount, 1);
  assert.equal(preview.counts.errorCount, 3);

  const updated = preview.rows[0];
  assert.equal(updated.status, 'update');
  assert.equal(updated.existingGrinderId, 'g-c40');
  assert.equal(updated.mergedGrinder?.brand, 'Comandante');
  assert.equal(updated.mergedGrinder?.note, 'مع محور قياسي');
  assert.equal(updated.mergedGrinder?.sourceType, 'المصنع');
  assert.equal(updated.mergedGrinder?.sourceUrl, 'https://comandantegrinder.com');
  assert.deepEqual(updated.mergedGrinder?.ranges?.espresso, { min: '8', max: '14' });
  assert.deepEqual(updated.mergedGrinder?.ranges?.moka, { min: '15', max: '20' });
  assert.deepEqual(updated.mergedGrinder?.ranges?.cold_brew, { min: '35' });
  assert.equal(formatGrinderMethodRange(updated.mergedGrinder?.ranges?.cold_brew), '35+');

  const created = preview.rows[1];
  assert.equal(created.status, 'new');
  assert.equal(created.mergedGrinder?.ranges?.pour_over?.max, '9E');
  assert.equal(formatGrinderMethodRange(created.mergedGrinder?.ranges?.pour_over), '7A–9E');
  assert.equal(formatGrinderMethodRange(created.mergedGrinder?.ranges?.cold_brew), '45+');

  assert.equal(preview.rows[2].status, 'error');
  assert.equal(preview.rows[3].status, 'error');
  assert.equal(preview.rows[4].status, 'error');
});

test('Item 17: CSV export starts with UTF-8 BOM and round-trips cleanly', () => {
  const csv = generateGrindersCsv(SAMPLE_GRINDERS);
  assert.ok(csv.startsWith('\uFEFF'), 'Exported CSV must include UTF-8 BOM for Excel Arabic support');
  const preview = previewGrindersCsvImport(csv, SAMPLE_GRINDERS);
  assert.equal(preview.counts.errorCount, 0);
  assert.equal(preview.counts.updateCount, SAMPLE_GRINDERS.length);
  assert.equal(preview.counts.newCount, 0);
});

test('Item 16.ج & و: Bulk photo filename matching, 40KB grinder limit, and duplicate name check', () => {
  assert.ok(ALLOWED_PUBLIC_BLOB_ENTITY_TYPES.has('grinder'));
  assert.equal(MAX_GRINDER_IMAGE_BYTES, 40 * 1024);

  const m1 = matchGrinderImageFileToModel('Comandante_C40_MK4.webp', SAMPLE_GRINDERS);
  assert.equal(m1?.grinder.id, 'g-c40');

  const m2 = matchGrinderImageFileToModel('timemore-c2.jpg', SAMPLE_GRINDERS);
  assert.equal(m2?.grinder.id, 'g-legacy');

  const m3 = matchGrinderImageFileToModel('nonexistent-grinder.png', SAMPLE_GRINDERS);
  assert.equal(m3, null);

  assert.equal(findDuplicateGrinderByName(SAMPLE_GRINDERS, '  comandante   c40 mk4 ')?.id, 'g-c40');
  assert.equal(findDuplicateGrinderByName(SAMPLE_GRINDERS, 'Comandante C40 MK4', 'g-c40'), undefined);
});

test('Item 16.ب, د, هـ: Filter/sort grinders, verbatim notice, and member grind stats (>= 3 numeric recipes)', () => {
  assert.equal(GRINDER_STARTING_POINT_NOTICE, 'نقطة بداية فقط، عاير حسب طاحونتك ومحصولك');

  const filtered = filterAndSortGrinders(SAMPLE_GRINDERS, {
    type: 'يدوية',
    sortBy: 'brand',
  });
  assert.deepEqual(
    filtered.map((g) => g.brand),
    ['Comandante', 'Timemore']
  );

  const recipes: Recipe[] = [
    { id: 'r1', authorId: 'u1', title: 'V60 1', method: 'V60', doseGrams: 15, waterMl: 250, tempC: 92, timeDisplay: '2:45', grinderId: 'g-c40', grindSetting: '22 كليك', steps: ['a'], createdAt: '2026-01-01' },
    { id: 'r2', authorId: 'u2', title: 'V60 2', method: 'V60', doseGrams: 15, waterMl: 250, tempC: 92, timeDisplay: '2:45', grinderId: 'g-c40', grindSetting: '26', steps: ['a'], createdAt: '2026-01-02' },
    { id: 'r3', authorId: 'u3', title: 'V60 3', method: 'V60', doseGrams: 15, waterMl: 250, tempC: 92, timeDisplay: '2:45', grinderId: 'g-c40', grindSetting: '٢٤ كليك', steps: ['a'], createdAt: '2026-01-03' },
    // Non-numeric and range settings must be skipped cleanly
    { id: 'r4', authorId: 'u4', title: 'V60 alpha', method: 'V60', doseGrams: 15, waterMl: 250, tempC: 92, timeDisplay: '2:45', grinderId: 'g-c40', grindSetting: '9E', steps: ['a'], createdAt: '2026-01-04' },
    // Only 2 espresso recipes (< 3 threshold) -> must NOT appear
    { id: 'r5', authorId: 'u1', title: 'Esp 1', method: 'Espresso', doseGrams: 18, yieldGrams: 36, waterMl: 36, tempC: 93, timeDisplay: '0:28', grinderId: 'g-c40', grindSetting: '10', steps: ['a'], createdAt: '2026-01-05' },
    { id: 'r6', authorId: 'u2', title: 'Esp 2', method: 'Espresso', doseGrams: 18, yieldGrams: 38, yieldGramsMax: 40, waterMl: 38, tempC: 93, timeDisplay: '0:30', grinderId: 'g-c40', grindSetting: '12', steps: ['a'], createdAt: '2026-01-06' },
  ];

  const stats = computeMemberGrindStats(recipes, 'g-c40', 3);
  assert.equal(stats.length, 1);
  assert.equal(stats[0].method, 'V60');
  assert.equal(stats[0].count, 3);
  assert.equal(stats[0].min, 22);
  assert.equal(stats[0].median, 24);
  assert.equal(stats[0].max, 26);
});

test('Item 18.ج: Espresso yield parsing & formatting supports single values, ranges (38–40), and legacy recipes', () => {
  assert.deepEqual(parseEspressoYieldInput('36'), { valid: true, yieldGrams: 36, yieldGramsMax: undefined });
  assert.deepEqual(parseEspressoYieldInput('38–40'), { valid: true, yieldGrams: 38, yieldGramsMax: 40 });
  assert.deepEqual(parseEspressoYieldInput('40 - 38'), { valid: true, yieldGrams: 38, yieldGramsMax: 40 });
  assert.deepEqual(parseEspressoYieldInput('٣٨-٤٠'), { valid: true, yieldGrams: 38, yieldGramsMax: 40 });
  assert.equal(parseEspressoYieldInput('abc').valid, false);

  assert.equal(formatEspressoYieldValue(36, undefined, 'ar'), '36 غرام');
  assert.equal(formatEspressoYieldValue(38, 40, 'ar'), '38–40 غرام');
  assert.equal(formatEspressoYieldValue(38, 40, 'short'), '38–40g ناتج');
  assert.equal(formatEspressoYieldForInput(38, 40), '38–40');
  assert.equal(formatEspressoYieldForInput(36, undefined), '36');
});

test('Item 18ج: Unified search across public recipes & published crops excludes drafts and blocked users', () => {
  const roasteries: Roastery[] = [
    {
      id: 'ro1',
      name: 'محمصة دجلة',
      city: 'بغداد',
      address: 'الكرادة',
      about: '',
      phone: '',
      instagram: '',
      logoText: 'دجلة',
      status: 'approved',
      createdAt: '2026-01-01',
    },
  ];
  const crops: Crop[] = [
    { id: 'c1', roasteryId: 'ro1', name: 'إثيوبيا يورغاتشيف', origin: 'إثيوبيا', process: 'مغسولة', variety: 'هيرلوم', altitude: '1900', roastLevel: 'فاتح', suitableFor: 'فلتر', tastingNotes: ['ياسمين'], available: true, status: 'published' },
    { id: 'c2', roasteryId: 'ro1', name: 'إثيوبيا مسودة', origin: 'إثيوبيا', process: 'مجففة', variety: 'هيرلوم', altitude: '1900', roastLevel: 'فاتح', suitableFor: 'فلتر', tastingNotes: [], available: true, status: 'draft' },
  ];
  const recipes: Recipe[] = [
    { id: 'r1', authorId: 'u1', title: 'وصفة يورغاتشيف V60', cropId: 'c1', method: 'V60', doseGrams: 15, waterMl: 250, tempC: 92, timeDisplay: '2:45', grinderId: 'g-c40', grindSetting: '24', steps: ['صب'], createdAt: '2026-01-01' },
    { id: 'r2', authorId: 'uBlocked', title: 'وصفة إثيوبيا محظورة', cropId: 'c1', method: 'V60', doseGrams: 15, waterMl: 250, tempC: 92, timeDisplay: '2:45', grinderId: '', grindSetting: '24', steps: ['صب'], createdAt: '2026-01-01' },
  ];

  const res = searchRecipesAndCrops('إثيوبيا', { recipes, crops, roasteries, grinders: SAMPLE_GRINDERS }, ['uBlocked']);
  assert.deepEqual(res.crops.map((c) => c.id), ['c1']);
  assert.deepEqual(res.recipes.map((r) => r.id), ['r1']);
});

test('Phase 5 firestore.rules security, isolation, and 1000-expression budget audit', () => {
  const rulesText = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');

  // 1. Grinders: members restricted to basic 5 fields; admin manage_content allowed full fields + update
  const grindersMatch = rulesText.match(/match \/grinders\/\{grinderId\} \{[\s\S]*?\n    \}/);
  assert.ok(grindersMatch, 'match /grinders/{grinderId} block must exist');
  assert.ok(grindersMatch[0].includes('isValidGrinderBasic(incoming())'), 'Member grinder create must be limited to basic fields');
  assert.ok(grindersMatch[0].includes("hasAdminPerm('manage_content')"), 'Admin grinder create/update must require manage_content');
  assert.ok(grindersMatch[0].includes('allow update:'), 'Admin grinder update rule must exist');

  // 2. Recipes: yieldGramsMax allowed in validator and owner update affectedKeys
  const recipesMatch = rulesText.match(/match \/recipes\/\{recipeId\} \{[\s\S]*?\n    \}/);
  assert.ok(recipesMatch, 'match /recipes/{recipeId} block must exist');
  assert.ok(recipesMatch[0].includes("'yieldGramsMax'"), 'Owner recipe update must allow yieldGramsMax');
  assert.ok(rulesText.includes("isValidOptionalNumber(data, 'yieldGramsMax', 0, 5000)"), 'isValidRecipe must validate yieldGramsMax');

  // 3. Private Recipes ("دفتري"): strictly owner-only — ZERO admin access, ZERO public access
  const privateRecipesMatch = rulesText.match(/match \/private_recipes\/\{recipeId\} \{[\s\S]*?\n    \}/);
  assert.ok(privateRecipesMatch, 'match /private_recipes/{recipeId} block must exist');
  assert.ok(!privateRecipesMatch[0].includes('hasAdminPerm'), 'private_recipes must NOT grant admin access');
  assert.ok(!privateRecipesMatch[0].includes('isAdmin'), 'private_recipes must NOT grant isAdmin access');
  assert.ok(!privateRecipesMatch[0].includes('isSuperAdmin'), 'private_recipes must NOT grant isSuperAdmin access');
  assert.ok(privateRecipesMatch[0].includes('isOwner(existing().ownerUid)'), 'private_recipes get/update/delete must check isOwner');
  assert.ok(privateRecipesMatch[0].includes('resource.data.ownerUid == request.auth.uid'), 'private_recipes list must scope strictly to request.auth.uid');

  // 4. Verify private_recipes is NEVER exposed in /api/public/*
  const firestoreRestText = readFileSync(resolve(process.cwd(), 'api/_lib/firestoreRest.ts'), 'utf8');
  assert.ok(!firestoreRestText.includes('private_recipes'), 'private_recipes must never be queried by public API');

  // 5. Expression budget audit: count operators/calls in isValidGrinder + ranges + match /grinders,
  //    isValidRecipe + match /recipes, isValidPrivateRecipe + match /private_recipes (must stay well below 1000)
  const countExpressions = (snippet: string) =>
    (snippet.match(/&&|\|\||==|!=|>=|<=|>|<|\bin\b|\bis\b|\(/g) || []).length;

  const grinderFns = rulesText.slice(
    rulesText.indexOf('function isValidGrinderRange'),
    rulesText.indexOf('function isValidRecipe')
  );
  const recipeFn = rulesText.slice(
    rulesText.indexOf('function isValidRecipe'),
    rulesText.indexOf('function isValidPrivateRecipe')
  );
  const privateRecipeFn = rulesText.slice(
    rulesText.indexOf('function isValidPrivateRecipe'),
    rulesText.indexOf('function isValidCommunityPost')
  );

  // Full-field grinder update invokes isValidGrinderRange 7 times + isValidGrinder + match update + hasAdminPerm (~40 expr)
  const rangeFnBody = rulesText.slice(
    rulesText.indexOf('function isValidGrinderRange'),
    rulesText.indexOf('function isValidGrinderRangesMap')
  );
  const worstCaseGrinderExpr =
    countExpressions(grinderFns) + 6 * countExpressions(rangeFnBody) + countExpressions(grindersMatch[0]) + 60;
  const worstCaseRecipeExpr = countExpressions(recipeFn) + countExpressions(recipesMatch[0]) + 60;
  const worstCasePrivateRecipeExpr =
    countExpressions(privateRecipeFn) + countExpressions(privateRecipesMatch[0]) + 40;

  assert.ok(
    worstCaseGrinderExpr < 500,
    `Full-field grinder expression budget (${worstCaseGrinderExpr}) must stay well below Firestore 1000-expression limit`
  );
  assert.ok(
    worstCaseRecipeExpr < 400,
    `Full-field recipe expression budget (${worstCaseRecipeExpr}) must stay well below Firestore 1000-expression limit`
  );
  assert.ok(
    worstCasePrivateRecipeExpr < 400,
    `Full-field private_recipe expression budget (${worstCasePrivateRecipeExpr}) must stay well below Firestore 1000-expression limit`
  );
});
