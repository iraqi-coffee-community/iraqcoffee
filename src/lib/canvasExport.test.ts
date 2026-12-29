import test from 'node:test';
import assert from 'node:assert/strict';
import { generateQrMatrix, buildPdfFromJpegBytes } from './canvasExport';

test('generateQrMatrix produces deterministic square boolean grid', () => {
  const m1 = generateQrMatrix('IQC-000001');
  const m2 = generateQrMatrix('IQC-000001');
  assert.equal(m1.length, 21);
  assert.equal(m1[0].length, 21);
  assert.deepEqual(m1, m2);
  assert.equal(m1[0][0], true);
});

test('buildPdfFromJpegBytes generates valid PDF 1.4 header, DCTDecode image, and EOF marker', () => {
  const dummyJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
  const pdf = buildPdfFromJpegBytes(dummyJpeg, 1240, 1754);
  const text = new TextDecoder('latin1').decode(pdf);
  assert.ok(text.startsWith('%PDF-1.4\n'));
  assert.ok(text.includes('/Filter /DCTDecode'));
  assert.ok(text.includes('/Width 1240 /Height 1754'));
  assert.ok(text.includes('xref\n0 6'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
});
