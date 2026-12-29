import { Member } from '../types';
import { formatIQD, getLevelFromPoints, isMemberPremium } from './coffeeLogic';

/**
 * Generates a deterministic 21x21 QR-style visual matrix for a given string.
 * Includes standard three finder patterns + deterministic data modules.
 */
export function generateQrMatrix(value: string, size = 21): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (rowOffset: number, colOffset: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = rowOffset + r;
        const cc = colOffset + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        reserved[rr][cc] = true;
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          grid[rr][cc] = false;
        } else if (r === 0 || r === 6 || c === 0 || c === 6) {
          grid[rr][cc] = true;
        } else if (r >= 2 && r <= 4 && c >= 2 && c <= 4) {
          grid[rr][cc] = true;
        } else {
          grid[rr][cc] = false;
        }
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    reserved[i][6] = true;
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (reserved[r][c]) continue;
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = ((hash >>> 0) % 100) < 52;
    }
  }

  return grid;
}

/**
 * Wraps raw JPEG bytes into a valid, standards-compliant single-page A4 PDF 1.4 binary.
 * Uses native browser canvas Arabic shaping so Arabic RTL text renders with 100% fidelity.
 */
export function buildPdfFromJpegBytes(
  jpegBytes: Uint8Array,
  imageWidthPx: number,
  imageHeightPx: number
): Uint8Array {
  const encoder = new TextEncoder();
  const pageW = 595.28;
  const pageH = 841.89;

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let currentOffset = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    currentOffset += bytes.length;
  };
  const pushStr = (str: string) => pushBytes(encoder.encode(str));

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  offsets.push(currentOffset);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets.push(currentOffset);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  offsets.push(currentOffset);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] ` +
      `/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  offsets.push(currentOffset);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imageWidthPx} /Height ${imageHeightPx} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  const contentStream = `q\n${pageW.toFixed(2)} 0 0 ${pageH.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
  const contentBytes = encoder.encode(contentStream);
  offsets.push(currentOffset);
  pushStr(`5 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
  pushBytes(contentBytes);
  pushStr('endstream\nendobj\n');

  const xrefOffset = currentOffset;
  pushStr(`xref\n0 ${offsets.length}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

const OFFICIAL_LOGO_SRC =
  '/assets/aistudio/1280B05B-5BD8-4078-9DF8-591BFE4212B0_f00f77f7.png';

let cachedLogoImg: HTMLImageElement | null = null;
if (typeof window !== 'undefined' && typeof Image !== 'undefined') {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = OFFICIAL_LOGO_SRC;
  img.onload = () => {
    cachedLogoImg = img;
  };
}

function drawEmblemOnCanvas(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = Math.max(2.5, radius * 0.06);
  ctx.strokeStyle = '#C49A3F';
  ctx.stroke();

  if (cachedLogoImg && cachedLogoImg.complete && cachedLogoImg.naturalWidth > 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.92, 0, Math.PI * 2);
    ctx.clip();
    const imgSize = radius * 1.72;
    ctx.drawImage(cachedLogoImg, cx - imgSize / 2, cy - imgSize / 2, imgSize, imgSize);
    ctx.restore();
    return;
  }

  // Fallback vector mark if image not loaded yet
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.72, 0, Math.PI * 2);
  ctx.fillStyle = '#6F1414';
  ctx.fill();
  ctx.lineWidth = radius * 0.03;
  ctx.strokeStyle = '#C49A3F';
  ctx.stroke();
  ctx.restore();
}

function drawQrOnCanvas(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  sizePx: number,
  fg = '#2A1A14',
  bg = '#FFFDF9'
) {
  const matrix = generateQrMatrix(value, 21);
  const cell = sizePx / matrix.length;
  ctx.save();
  drawRoundedRect(ctx, x - 8, y - 8, sizePx + 16, sizePx + 16, 12);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = fg;
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix.length; c++) {
      if (matrix[r][c]) {
        ctx.fillRect(x + c * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }
  }
  ctx.restore();
}

export function downloadMembershipCardPng(member: Member): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, 1080, 640);
  grad.addColorStop(0, '#8E1B1B');
  grad.addColorStop(1, '#580E0E');
  drawRoundedRect(ctx, 0, 0, 1080, 640, 36);
  ctx.fillStyle = grad;
  ctx.fill();

  drawRoundedRect(ctx, 22, 22, 1036, 596, 26);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#C49A3F';
  ctx.stroke();

  ctx.fillStyle = 'rgba(196, 154, 63, 0.12)';
  ctx.beginPath();
  ctx.arc(100, 560, 160, 0, Math.PI * 2);
  ctx.fill();

  drawEmblemOnCanvas(ctx, 945, 118, 68);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFDF9';
  ctx.font = '700 38px "El Messiri", "Tajawal", sans-serif';
  ctx.fillText('مجتمع القهوة العراقي', 850, 105);

  ctx.fillStyle = '#E8CFA0';
  ctx.font = '500 22px "Tajawal", sans-serif';
  ctx.fillText('بطاقة العضوية الرقمية · برعاية محمصة طن بن', 850, 148);

  ctx.fillStyle = '#FFFDF9';
  ctx.font = '700 46px "El Messiri", "Tajawal", sans-serif';
  ctx.fillText(member.fullName, 1005, 290);

  ctx.fillStyle = '#F6EDE0';
  ctx.font = '500 28px "Tajawal", sans-serif';
  const badges = [
    member.category,
    member.governorate,
    member.verified ? 'عضو موثّق ✓' : '',
    isMemberPremium(member) ? 'عضوية مميزة ★' : '',
  ]
    .filter(Boolean)
    .join('  ·  ');
  ctx.fillText(badges, 1005, 342);

  if (member.workplace) {
    ctx.fillStyle = '#E6D8C6';
    ctx.font = '400 24px "Tajawal", sans-serif';
    ctx.fillText(`جهة العمل: ${member.workplace}`, 1005, 388);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = '#C49A3F';
  ctx.font = '700 48px monospace';
  ctx.fillText(member.memberNumber, 1005, 515);

  ctx.fillStyle = '#E6D8C6';
  ctx.font = '400 20px "Tajawal", sans-serif';
  ctx.fillText('صالحة للخصومات في محمصة طن بن والكافيهات الشريكة في العراق', 1005, 565);

  drawQrOnCanvas(ctx, `IQC:${member.memberNumber}:${member.id}`, 80, 355, 190);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#E8CFA0';
  ctx.font = '600 18px monospace';
  ctx.fillText('EST. 2026', 175, 582);

  canvas.toBlob((blob) => {
    if (blob) triggerDownload(blob, `${member.memberNumber}-card.png`);
  }, 'image/png');
}

export function downloadBaristaCvPng(member: Member): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 1400;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(0, 0, 1000, 1400);

  ctx.fillStyle = '#8E1B1B';
  ctx.fillRect(0, 0, 1000, 260);
  ctx.fillStyle = '#C49A3F';
  ctx.fillRect(0, 260, 1000, 8);

  drawEmblemOnCanvas(ctx, 125, 130, 68);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFDF9';
  ctx.font = '700 46px "El Messiri", "Tajawal", sans-serif';
  ctx.fillText(member.fullName, 935, 118);

  ctx.fillStyle = '#F6EDE0';
  ctx.font = '500 26px "Tajawal", sans-serif';
  ctx.fillText(`${member.category}  ·  ${member.governorate}`, 935, 168);

  const lvl = getLevelFromPoints(member.points);
  ctx.fillStyle = '#E8CFA0';
  ctx.font = '500 22px "Tajawal", sans-serif';
  ctx.fillText(
    `رقم العضوية: ${member.memberNumber}  ·  المستوى: ${lvl.level}${member.verified ? '  ·  حساب موثّق' : ''}`,
    935,
    218
  );

  let y = 340;
  const drawSectionHeading = (title: string) => {
    ctx.fillStyle = '#8E1B1B';
    ctx.font = '700 28px "El Messiri", "Tajawal", sans-serif';
    ctx.fillText(title, 935, y);
    y += 14;
    ctx.fillStyle = '#E6D8C6';
    ctx.fillRect(65, y, 870, 2);
    y += 42;
  };

  const drawWrappedText = (text: string, maxChars = 64) => {
    ctx.fillStyle = '#2A1A14';
    ctx.font = '400 24px "Tajawal", sans-serif';
    const words = text.split(' ');
    let line = '';
    for (const w of words) {
      if ((line + ' ' + w).length > maxChars) {
        ctx.fillText(line.trim(), 935, y);
        y += 38;
        line = w;
      } else {
        line += ' ' + w;
      }
    }
    if (line.trim()) {
      ctx.fillText(line.trim(), 935, y);
      y += 46;
    }
  };

  drawSectionHeading('نبذة مهنية');
  drawWrappedText(
    member.bio || 'عضو نشط في مجتمع القهوة العراقي متخصص في تحضير القهوة المختصة وتقديم تجربة كوب متوازنة.'
  );

  y += 16;
  drawSectionHeading('الخبرة ومكان العمل الحالي');
  drawWrappedText(member.workplace ? `${member.workplace} — ${member.governorate}` : `متاح للعمل في ${member.governorate}`);

  y += 16;
  drawSectionHeading('المعدات والأدوات التي أتقنها');
  const gearItems =
    member.gearList.length > 0
      ? member.gearList
      : ['ماكينة إسبريسو تجارية', 'أدوات تقطير V60 / Chemex', 'معايرة الطواحين الاحترافية'];
  for (const item of gearItems.slice(0, 8)) {
    ctx.fillStyle = '#2A1A14';
    ctx.font = '500 23px "Tajawal", sans-serif';
    ctx.fillText(`•  ${item}`, 920, y);
    y += 38;
  }

  y += 24;
  drawSectionHeading('الحالة الوظيفية والتوثيق');
  drawWrappedText(
    member.lookingForWork
      ? 'متاح حالياً لفرص العمل والشفتات اليومية — يمكن التواصل عبر منصة مجتمع القهوة العراقي.'
      : 'يعمل حالياً — متاح للتواصل المهني والاستشارات عبر مجتمع القهوة العراقي.'
  );

  ctx.fillStyle = '#F6EDE0';
  ctx.fillRect(0, 1180, 1000, 220);
  drawQrOnCanvas(ctx, `IQC-CV:${member.memberNumber}`, 75, 1210, 150);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#8E1B1B';
  ctx.font = '700 24px "El Messiri", "Tajawal", sans-serif';
  ctx.fillText('سيرة ذاتية صادرة عن مجتمع القهوة العراقي', 935, 1255);
  ctx.fillStyle = '#7A675C';
  ctx.font = '400 20px "Tajawal", sans-serif';
  ctx.fillText('برعاية محمصة طن بن – البصرة · رقم الهاتف محمي وفق سياسة الخصوصية', 935, 1295);
  ctx.fillText(`تاريخ الإصدار: ${new Date().toISOString().slice(0, 10)}`, 935, 1332);

  canvas.toBlob((blob) => {
    if (blob) triggerDownload(blob, `CV-${member.memberNumber}.png`);
  }, 'image/png');
}

export interface BrewRatioPdfPayload {
  methodName: string;
  coffeeGrams: number;
  waterMl: number;
  ratio: number;
  solveFor: 'water' | 'coffee';
  tempC?: number;
  memberName?: string;
  memberNumber?: string;
}

export interface CupCostPdfPayload {
  drinkName: string;
  beanPricePerKgIQD: number;
  doseGrams: number;
  milkCostIQD: number;
  cupPackagingCostIQD: number;
  overheadCostIQD: number;
  targetMarginPct: number;
  coffeeCostIQD: number;
  totalCostIQD: number;
  suggestedPriceIQD: number;
  grossProfitIQD: number;
  memberName?: string;
  memberNumber?: string;
}

function createArabicReportCanvas(
  reportTitle: string,
  reportSubtitle: string,
  memberName?: string,
  memberNumber?: string
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; contentTopY: number } {
  const canvas = document.createElement('canvas');
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const grad = ctx.createLinearGradient(0, 0, canvas.width, 280);
  grad.addColorStop(0, '#8E1B1B');
  grad.addColorStop(1, '#6F1414');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, 270);

  ctx.fillStyle = '#C49A3F';
  ctx.fillRect(0, 270, canvas.width, 10);

  drawEmblemOnCanvas(ctx, 145, 135, 78);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#E8CFA0';
  ctx.font = '600 24px "Tajawal", sans-serif';
  ctx.fillText('مجتمع القهوة العراقي · برعاية محمصة طن بن – البصرة', 1155, 86);

  ctx.fillStyle = '#FFFDF9';
  const titleFontSize = reportTitle.length > 28 ? 38 : 46;
  ctx.font = `700 ${titleFontSize}px "El Messiri", "Tajawal", sans-serif`;
  ctx.fillText(reportTitle, 1155, 158, 880);

  ctx.fillStyle = '#F6EDE0';
  ctx.font = '400 24px "Tajawal", sans-serif';
  ctx.fillText(reportSubtitle, 1155, 212, 880);

  const today = new Date().toLocaleDateString('ar-IQ', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  drawRoundedRect(ctx, 85, 315, 1070, 74, 16);
  ctx.fillStyle = '#F6EDE0';
  ctx.fill();
  ctx.strokeStyle = '#E6D8C6';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#2A1A14';
  ctx.font = '600 22px "Tajawal", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(
    memberName ? `أُعدّ بواسطة: ${memberName} (${memberNumber || 'عضو'})` : 'تقرير أدوات مجتمع القهوة العراقي',
    1125,
    360
  );
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7A675C';
  ctx.fillText(`التاريخ: ${today}`, 115, 360);

  ctx.fillStyle = '#F6EDE0';
  ctx.fillRect(0, 1595, canvas.width, 159);
  ctx.fillStyle = '#E6D8C6';
  ctx.fillRect(0, 1595, canvas.width, 2);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#8E1B1B';
  ctx.font = '700 24px "El Messiri", "Tajawal", sans-serif';
  ctx.fillText('مجتمع القهوة العراقي — IRAQI COFFEE COMMUNITY', 1155, 1655);
  ctx.fillStyle = '#7A675C';
  ctx.font = '400 20px "Tajawal", sans-serif';
  ctx.fillText('تم إنشاء هذا التقرير تلقائياً من أدوات الباريستا · برعاية محمصة طن بن (البصرة)', 1155, 1698);

  drawQrOnCanvas(ctx, `IQC-REPORT:${reportTitle}:${today}`, 90, 1620, 105);

  return { canvas, ctx, contentTopY: 430 };
}

function exportCanvasAsPdf(canvas: HTMLCanvasElement, filename: string) {
  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.94);
  const jpegBytes = dataUrlToBytes(jpegDataUrl);
  const pdfBytes = buildPdfFromJpegBytes(jpegBytes, canvas.width, canvas.height);
  const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
  triggerDownload(blob, filename);
}

export function exportBrewRatioPdf(payload: BrewRatioPdfPayload): void {
  const { canvas, ctx, contentTopY } = createArabicReportCanvas(
    'تقرير حاسبة نسب التحضير',
    'توثيق دقيق لنسبة البن إلى الماء وخطوات التقطير المقترحة',
    payload.memberName,
    payload.memberNumber
  );

  let y = contentTopY;

  drawRoundedRect(ctx, 85, y, 1070, 235, 24);
  ctx.fillStyle = '#8E1B1B';
  ctx.fill();

  const metrics = [
    { label: 'وزن البن المطحون', value: `${payload.coffeeGrams} غرام` },
    { label: 'كمية الماء الكلية', value: `${payload.waterMl} مل` },
    { label: 'نسبة التحضير', value: `1 : ${payload.ratio}` },
  ];

  metrics.forEach((m, idx) => {
    const boxX = 105 + idx * 350;
    drawRoundedRect(ctx, boxX, y + 32, 330, 170, 18);
    ctx.fillStyle = 'rgba(255, 253, 249, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(196, 154, 63, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#E8CFA0';
    ctx.font = '500 22px "Tajawal", sans-serif';
    ctx.fillText(m.label, boxX + 165, y + 84);

    ctx.fillStyle = '#FFFDF9';
    ctx.font = '700 42px "El Messiri", "Tajawal", sans-serif';
    ctx.fillText(m.value, boxX + 165, y + 150);
  });

  y += 285;

  ctx.textAlign = 'right';
  ctx.fillStyle = '#8E1B1B';
  ctx.font = '700 30px "El Messiri", "Tajawal", sans-serif';
  ctx.fillText('جدول تفاصيل التحضير والصبّات المقترحة', 1155, y);
  y += 26;

  const bloomWater = Math.round(payload.coffeeGrams * 2.5);
  const remainingWater = Math.max(0, payload.waterMl - bloomWater);
  const pour1 = Math.round(remainingWater * 0.5);
  const pour2 = Math.max(0, remainingWater - pour1);

  const rows: [string, string][] = [
    ['طريقة التحضير المختارة', payload.methodName || 'تقطير يدوي (V60)'],
    ['وضع الحساب', payload.solveFor === 'water' ? 'حساب الماء من وزن البن' : 'حساب البن من كمية الماء'],
    ['وزن البن الجاف', `${payload.coffeeGrams} غرام`],
    ['إجمالي كمية الماء', `${payload.waterMl} مل`],
    ['درجة حرارة الماء الموصى بها', `${payload.tempC ?? 92}°C`],
    ['الترطيب الأولي (Bloom – 0:00 إلى 0:45)', `${bloomWater} مل (ضعف ونصف وزن البن)`],
    ['الصبّة الثانية (0:45 إلى 1:30)', `${pour1} مل (إجمالي ${bloomWater + pour1} مل)`],
    ['الصبّة النهائية (1:30 إلى 2:45)', `${pour2} مل (إجمالي ${payload.waterMl} مل)`],
  ];

  rows.forEach(([label, val], i) => {
    const rowY = y + i * 74;
    drawRoundedRect(ctx, 85, rowY, 1070, 64, 12);
    ctx.fillStyle = i % 2 === 0 ? '#F6EDE0' : '#FFFDF9';
    ctx.fill();
    ctx.strokeStyle = '#E6D8C6';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#2A1A14';
    ctx.font = '600 23px "Tajawal", sans-serif';
    ctx.fillText(label, 1125, rowY + 41);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8E1B1B';
    ctx.font = '700 23px "Tajawal", sans-serif';
    ctx.fillText(val, 115, rowY + 41);
  });

  y += rows.length * 74 + 45;

  drawRoundedRect(ctx, 85, y, 1070, 170, 18);
  ctx.fillStyle = '#FFFDF9';
  ctx.fill();
  ctx.strokeStyle = '#C49A3F';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.fillStyle = '#8E1B1B';
  ctx.font = '700 25px "El Messiri", "Tajawal", sans-serif';
  ctx.fillText('إرشادات ضبط الطعم للباريستا:', 1125, y + 48);

  ctx.fillStyle = '#2A1A14';
  ctx.font = '400 21px "Tajawal", sans-serif';
  ctx.fillText('• للحصول على كوب أخف وأوضح في الإيحاءات العطرية: جرّب نسبة 1:16 إلى 1:17.', 1125, y + 95);
  ctx.fillText('• للحصول على قوام أثقل وحلاوة مركّزة: جرّب نسبة 1:14 إلى 1:15 مع تصفية ماء متوازن (TDS 80-110).', 1125, y + 135);

  exportCanvasAsPdf(canvas, `brew-ratio-${payload.coffeeGrams}g-1to${payload.ratio}.pdf`);
}

export function exportCupCostPdf(payload: CupCostPdfPayload): void {
  const { canvas, ctx, contentTopY } = createArabicReportCanvas(
    'تقرير تسعير وكلفة الكوب',
    `تحليل مالي مفصّل بالدينار العراقي — ${payload.drinkName || 'مشروب قهوة مختصة'}`,
    payload.memberName,
    payload.memberNumber
  );

  let y = contentTopY;

  drawRoundedRect(ctx, 85, y, 1070, 235, 24);
  ctx.fillStyle = '#8E1B1B';
  ctx.fill();

  const kpis = [
    { label: 'الكلفة الإجمالية للكوب', value: formatIQD(payload.totalCostIQD), highlight: false },
    { label: 'السعر المقترح للبيع', value: formatIQD(payload.suggestedPriceIQD), highlight: true },
    { label: 'صافي الربح للكوب', value: formatIQD(payload.grossProfitIQD), highlight: false },
  ];

  kpis.forEach((k, idx) => {
    const boxX = 105 + idx * 350;
    drawRoundedRect(ctx, boxX, y + 32, 330, 170, 18);
    ctx.fillStyle = k.highlight ? '#C49A3F' : 'rgba(255, 253, 249, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 253, 249, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = k.highlight ? '#2A1A14' : '#E8CFA0';
    ctx.font = '600 22px "Tajawal", sans-serif';
    ctx.fillText(k.label, boxX + 165, y + 84);

    ctx.fillStyle = k.highlight ? '#2A1A14' : '#FFFDF9';
    ctx.font = '700 36px "El Messiri", "Tajawal", sans-serif';
    ctx.fillText(k.value, boxX + 165, y + 148);
  });

  y += 285;

  ctx.textAlign = 'right';
  ctx.fillStyle = '#8E1B1B';
  ctx.font = '700 30px "El Messiri", "Tajawal", sans-serif';
  ctx.fillText('تفاصيل عناصر الكلفة والتسعير', 1155, y);
  y += 26;

  const actualMargin =
    payload.suggestedPriceIQD > 0
      ? Math.round((payload.grossProfitIQD / payload.suggestedPriceIQD) * 100)
      : 0;

  const rows: [string, string][] = [
    ['اسم المشروب', payload.drinkName || 'لاتيه / فلات وايت'],
    ['سعر الكيلو الواحد من البن', formatIQD(payload.beanPricePerKgIQD)],
    ['جرعة البن في الكوب', `${payload.doseGrams} غرام`],
    ['كلفة البن للكوب الواحد', formatIQD(payload.coffeeCostIQD)],
    ['كلفة الحليب أو الإضافات', formatIQD(payload.milkCostIQD)],
    ['كلفة الكوب والغطاء والتغليف', formatIQD(payload.cupPackagingCostIQD)],
    ['المصاريف التشغيلية للكوب (كهرباء، إيجار، رواتب)', formatIQD(payload.overheadCostIQD)],
    ['هامش الربح المستهدف / الفعلي', `${payload.targetMarginPct}% مستهدف  (${actualMargin}% فعلي)`],
    ['الربح المتوقع لبيع 100 كوب يومياً (شهرياً)', formatIQD(payload.grossProfitIQD * 100 * 30)],
  ];

  rows.forEach(([label, val], i) => {
    const rowY = y + i * 70;
    drawRoundedRect(ctx, 85, rowY, 1070, 60, 12);
    ctx.fillStyle = i === rows.length - 1 ? '#FDF4E3' : i % 2 === 0 ? '#F6EDE0' : '#FFFDF9';
    ctx.fill();
    ctx.strokeStyle = i === rows.length - 1 ? '#C49A3F' : '#E6D8C6';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#2A1A14';
    ctx.font = '600 22px "Tajawal", sans-serif';
    ctx.fillText(label, 1125, rowY + 38);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8E1B1B';
    ctx.font = '700 22px "Tajawal", sans-serif';
    ctx.fillText(val, 115, rowY + 38);
  });

  y += rows.length * 70 + 36;

  const totalSafe = Math.max(1, payload.totalCostIQD);
  const segments = [
    { label: 'البن', val: payload.coffeeCostIQD, color: '#8E1B1B' },
    { label: 'الحليب', val: payload.milkCostIQD, color: '#C49A3F' },
    { label: 'الكوب', val: payload.cupPackagingCostIQD, color: '#7A675C' },
    { label: 'التشغيل', val: payload.overheadCostIQD, color: '#2A1A14' },
  ];

  drawRoundedRect(ctx, 85, y, 1070, 125, 16);
  ctx.fillStyle = '#FFFDF9';
  ctx.fill();
  ctx.strokeStyle = '#E6D8C6';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.fillStyle = '#2A1A14';
  ctx.font = '700 22px "El Messiri", "Tajawal", sans-serif';
  ctx.fillText('توزيع نسب الكلفة داخل الكوب:', 1125, y + 38);

  let barX = 115;
  const barW = 1010;
  segments.forEach((seg) => {
    const w = Math.max(4, (seg.val / totalSafe) * barW);
    ctx.fillStyle = seg.color;
    ctx.fillRect(barX, y + 54, w, 24);
    barX += w;
  });

  ctx.textAlign = 'right';
  ctx.font = '500 19px "Tajawal", sans-serif';
  const legendText = segments
    .map((s) => `${s.label}: ${Math.round((s.val / totalSafe) * 100)}%`)
    .join('    |    ');
  ctx.fillStyle = '#7A675C';
  ctx.fillText(legendText, 1125, y + 106);

  exportCanvasAsPdf(canvas, `cup-cost-report-IQD.pdf`);
}

export interface PrintableTemplatePdfPayload {
  id: string;
  title: string;
  subtitle: string;
  items: string[];
  memberName?: string;
  memberNumber?: string;
}

/**
 * Generates a professionally formatted Arabic A4 PDF for any of the 5 printable
 * cafe templates (opening/closing checklists, calibration log, cupping sheet, hygiene log).
 */
export function exportTemplatePdf(payload: PrintableTemplatePdfPayload): void {
  const { canvas, ctx, contentTopY } = createArabicReportCanvas(
    payload.title,
    payload.subtitle,
    payload.memberName,
    payload.memberNumber
  );

  let y = contentTopY;

  ctx.textAlign = 'right';
  ctx.fillStyle = '#8E1B1B';
  ctx.font = '700 30px "El Messiri", "Tajawal", sans-serif';
  ctx.fillText('بنود المتابعة والتوقيع اليومي', 1155, y);
  y += 28;

  // Table header
  drawRoundedRect(ctx, 85, y, 1070, 62, 12);
  ctx.fillStyle = '#8E1B1B';
  ctx.fill();
  ctx.fillStyle = '#FFFDF9';
  ctx.font = '700 22px "Tajawal", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('البند / الإجراء المطلوب', 1125, y + 39);
  ctx.textAlign = 'center';
  ctx.fillText('ملاحظات / قيمة', 300, y + 39);
  ctx.fillText('تم', 142, y + 39);
  y += 74;

  const wrapItemLines = (text: string, maxW: number): string[] => {
    const words = text.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (ctx.measureText(next).width <= maxW || !current) {
        current = next;
      } else {
        lines.push(current);
        current = word;
        if (lines.length === 1) continue;
      }
    }
    if (current) lines.push(current);
    return lines.slice(0, 2);
  };

  const maxRows = Math.min(11, payload.items.length);
  let cursorY = y;
  for (let i = 0; i < maxRows; i++) {
    ctx.font = '600 20px "Tajawal", sans-serif';
    const lines = wrapItemLines(`${i + 1}.  ${payload.items[i]}`, 675);
    const rowH = lines.length > 1 ? 84 : 64;
    if (cursorY + rowH > 1405) break;

    drawRoundedRect(ctx, 85, cursorY, 1070, rowH, 12);
    ctx.fillStyle = i % 2 === 0 ? '#F6EDE0' : '#FFFDF9';
    ctx.fill();
    ctx.strokeStyle = '#E6D8C6';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Item index & wrapped text (never enters notes column)
    ctx.textAlign = 'right';
    ctx.fillStyle = '#2A1A14';
    ctx.font = '600 20px "Tajawal", sans-serif';
    if (lines.length === 1) {
      ctx.fillText(lines[0], 1125, cursorY + 39, 685);
    } else {
      ctx.fillText(lines[0], 1125, cursorY + 33, 685);
      ctx.fillText(lines[1], 1125, cursorY + 65, 685);
    }

    // Notes blank box (x=190..410, leaving 430..1125 = 695px for Arabic text)
    const boxY = cursorY + Math.round((rowH - 40) / 2);
    drawRoundedRect(ctx, 190, boxY, 220, 40, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E6D8C6';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Checkbox square
    const chkY = cursorY + Math.round((rowH - 36) / 2);
    drawRoundedRect(ctx, 124, chkY, 36, 36, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#8E1B1B';
    ctx.lineWidth = 2;
    ctx.stroke();

    cursorY += rowH + 10;
  }

  // Signature strip
  const sigY = Math.min(cursorY + 24, 1430);
  drawRoundedRect(ctx, 85, sigY, 1070, 120, 16);
  ctx.fillStyle = '#FFFDF9';
  ctx.fill();
  ctx.strokeStyle = '#C49A3F';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.fillStyle = '#8E1B1B';
  ctx.font = '700 22px "El Messiri", "Tajawal", sans-serif';
  ctx.fillText('اعتماد وتوقيع الشفت:', 1125, sigY + 42);
  ctx.fillStyle = '#7A675C';
  ctx.font = '500 20px "Tajawal", sans-serif';
  ctx.fillText('اسم الباريستا / المشرف: ...............................     التاريخ: .... / .... / 2026     التوقيع: ......................', 1125, sigY + 90, 1010);

  exportCanvasAsPdf(canvas, `template-${payload.id}.pdf`);
}

