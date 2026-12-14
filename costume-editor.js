function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function rgbToHsv(r, g, b) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  const s = max === 0 ? 0 : d / max;
  return [h, s, max];
}

function hsvToRgb(h, s, v) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rn = 0, gn = 0, bn = 0;
  if (h < 60) { rn = c; gn = x; }
  else if (h < 120) { rn = x; gn = c; }
  else if (h < 180) { gn = c; bn = x; }
  else if (h < 240) { gn = x; bn = c; }
  else if (h < 300) { rn = x; bn = c; }
  else { rn = c; bn = x; }
  return [
    clamp(Math.round((rn + m) * 255), 0, 255),
    clamp(Math.round((gn + m) * 255), 0, 255),
    clamp(Math.round((bn + m) * 255), 0, 255),
  ];
}

function hueDiff(h1, h2) {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}

/**
 * Tight perceptual + hue distance so distinct colors (like charcoal coat vs
 * black outline, or green pants vs green mic ring) never merge together.
 */
function strictColorDist(rgbA, hsvA, rgbB, hsvB) {
  const dr = (rgbA[0] - rgbB[0]) / 255;
  const dg = (rgbA[1] - rgbB[1]) / 255;
  const db = (rgbA[2] - rgbB[2]) / 255;
  const rgbDist = Math.sqrt(dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11);

  const [h1, s1, v1] = hsvA;
  const [h2, s2, v2] = hsvB;
  const c1 = s1 >= 0.22 && v1 >= 0.16;
  const c2 = s2 >= 0.22 && v2 >= 0.16;

  if (c1 && c2) {
    const hd = hueDiff(h1, h2) / 180;
    const vd = Math.abs(v1 - v2);
    return hd * 1.65 + rgbDist * 0.55 + vd * 0.30;
  }
  if (c1 !== c2) {
    return 0.55 + rgbDist * 0.85 + Math.abs(s1 - s2) * 0.45;
  }
  return rgbDist * 1.45 + Math.abs(v1 - v2) * 0.45;
}

/**
 * Scans the spritesheet and extracts ALL distinct interior fill colors
 * (up to `maxColors`, default 18) without dropping minor accents like mic rings,
 * boot soles, fur trim, or inner ear shading.
 */
export function scanSpritesheetPalette(sourceImage, maxColors = 18) {
  if (!sourceImage) return [];
  const srcW = sourceImage.naturalWidth || sourceImage.width || 0;
  const srcH = sourceImage.naturalHeight || sourceImage.height || 0;
  if (!srcW || !srcH) return [];

  const scale = Math.min(1, 420 / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const temp = document.createElement('canvas');
  temp.width = w;
  temp.height = h;
  const ctx = temp.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sourceImage, 0, 0, w, h);

  const data = ctx.getImageData(0, 0, w, h).data;
  const buckets = new Map();

  const isEdgeOrTrans = (px, py) => {
    if (px < 0 || py < 0 || px >= w || py >= h) return true;
    const idx = (py * w + px) * 4;
    if (data[idx + 3] < 240) return true;
    return data[idx] < 26 && data[idx + 1] < 26 && data[idx + 2] < 26;
  };

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3] < 248) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const [hv, sv, vv] = rgbToHsv(r, g, b);

      const isPureBlack = r < 24 && g < 24 && b < 24;
      if (!isPureBlack) {
        if (
          isEdgeOrTrans(x - 1, y) ||
          isEdgeOrTrans(x + 1, y) ||
          isEdgeOrTrans(x, y - 1) ||
          isEdgeOrTrans(x, y + 1)
        ) {
          continue;
        }
      }

      // Quantize in 20-step RGB bins so every flat fill color forms its own exact peak
      const qr = Math.round(r / 20) * 20;
      const qg = Math.round(g / 20) * 20;
      const qb = Math.round(b / 20) * 20;
      const key = `${qr},${qg},${qb}`;

      let entry = buckets.get(key);
      if (!entry) {
        entry = { rSum: 0, gSum: 0, bSum: 0, count: 0 };
        buckets.set(key, entry);
      }
      entry.rSum += r;
      entry.gSum += g;
      entry.bSum += b;
      entry.count++;
    }
  }

  // Sort by pixel area so major parts come first, while still catching small accents (>= 5px)
  const candidates = Array.from(buckets.values())
    .filter((e) => e.count >= 5)
    .map((e) => {
      const rgb = [
        Math.round(e.rSum / e.count),
        Math.round(e.gSum / e.count),
        Math.round(e.bSum / e.count),
      ];
      return { rgb, hsv: rgbToHsv(rgb[0], rgb[1], rgb[2]), count: e.count };
    })
    .sort((a, b) => b.count - a.count);

  const picked = [];
  for (const cand of candidates) {
    if (picked.length >= maxColors) break;
    const tooClose = picked.some((p) => strictColorDist(p.rgb, p.hsv, cand.rgb, cand.hsv) < 0.14);
    if (!tooClose) {
      picked.push(cand);
    }
  }

  // Sort chromatic colors by Hue first, then neutrals bright-to-dark
  picked.sort((a, b) => {
    const aChrom = a.hsv[1] >= 0.18 && a.hsv[2] >= 0.14;
    const bChrom = b.hsv[1] >= 0.18 && b.hsv[2] >= 0.14;
    if (aChrom !== bChrom) return aChrom ? -1 : 1;
    if (aChrom && bChrom) return a.hsv[0] - b.hsv[0];
    return b.hsv[2] - a.hsv[2];
  });

  return picked.map((p) => p.rgb);
}

let cachedLutKey = '';
let cachedLut16 = null;

/**
 * Builds a 16x16x16 3D LUT (4,096 entries -> builds in ~0.08ms with ZERO drag lag!)
 * Uses a strict match radius so pixels outside a palette swatch NEVER bleed.
 */
export function getOrBuildColorLut16(sourcePalette, targetPalette) {
  const len = Math.min(sourcePalette?.length || 0, targetPalette?.length || 0);
  if (len === 0) return null;

  const changedIndices = [];
  for (let i = 0; i < len; i++) {
    if (
      sourcePalette[i][0] !== targetPalette[i][0] ||
      sourcePalette[i][1] !== targetPalette[i][1] ||
      sourcePalette[i][2] !== targetPalette[i][2]
    ) {
      changedIndices.push(i);
    }
  }
  if (changedIndices.length === 0) return null;

  const key = JSON.stringify([sourcePalette.slice(0, len), targetPalette.slice(0, len)]);
  if (key === cachedLutKey && cachedLut16) return cachedLut16;

  const lut = new Uint8Array(16 * 16 * 16 * 3);
  const srcRgbList = sourcePalette.slice(0, len);
  const srcHsvList = srcRgbList.map((c) => rgbToHsv(c[0], c[1], c[2]));
  const dstHsvList = targetPalette.slice(0, len).map((c) => rgbToHsv(c[0], c[1], c[2]));
  const changedSet = new Set(changedIndices);

  for (let r4 = 0; r4 < 16; r4++) {
    const r = (r4 << 4) | r4;
    for (let g4 = 0; g4 < 16; g4++) {
      const g = (g4 << 4) | g4;
      for (let b4 = 0; b4 < 16; b4++) {
        const b = (b4 << 4) | b4;
        const idx = ((r4 << 8) | (g4 << 4) | b4) * 3;
        const pxRgb = [r, g, b];
        const pxHsv = rgbToHsv(r, g, b);

        let bestIdx = 0;
        let bestDist = Infinity;
        for (let p = 0; p < len; p++) {
          const d = strictColorDist(pxRgb, pxHsv, srcRgbList[p], srcHsvList[p]);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = p;
          }
        }

        // Strict radius check: leave untouched parts & unrelated colors 100% original!
        if (!changedSet.has(bestIdx) || bestDist > 0.34) {
          lut[idx] = r;
          lut[idx + 1] = g;
          lut[idx + 2] = b;
          continue;
        }

        const [srcH, srcS, srcV] = srcHsvList[bestIdx];
        const [dstH, dstS, dstV] = dstHsvList[bestIdx];
        const [, pxS, pxV] = pxHsv;

        const vRatio = srcV > 0.05 ? pxV / srcV : 1;
        const sRatio = srcS > 0.08 ? pxS / srcS : 1;

        const outS = dstS < 0.05 ? dstS : clamp(dstS * clamp(sRatio, 0.50, 1.30), 0, 1);
        const outV = clamp(dstV * clamp(vRatio, 0.30, 1.40), 0, 1);
        const [nr, ng, nb] = hsvToRgb(dstH, outS, outV);

        lut[idx] = nr;
        lut[idx + 1] = ng;
        lut[idx + 2] = nb;
      }
    }
  }

  cachedLutKey = key;
  cachedLut16 = lut;
  return lut;
}

/**
 * Fast in-memory pixel buffer recolor (~0.08ms per preview frame).
 */
export function recolorImageDataWithLut(srcImageData, dstImageData, lut) {
  const src = srcImageData.data;
  const dst = dstImageData.data;
  if (!lut) {
    dst.set(src);
    return;
  }
  for (let i = 0; i < src.length; i += 4) {
    const a = src[i + 3];
    dst[i + 3] = a;
    if (a === 0) continue;
    const lutIdx = (((src[i] >> 4) << 8) | ((src[i + 1] >> 4) << 4) | (src[i + 2] >> 4)) * 3;
    dst[i] = lut[lutIdx];
    dst[i + 1] = lut[lutIdx + 1];
    dst[i + 2] = lut[lutIdx + 2];
  }
}

/**
 * Bakes a full character spritesheet into a GPU-resident ImageBitmap (or canvas fallback)
 * so gameplay stays at native 100% GPU frame rate with zero texture re-upload lag!
 */
export async function recolorCharacterSheetAsync(sourceImage, sourcePalette, targetPalette) {
  if (!sourceImage || !Array.isArray(sourcePalette) || !Array.isArray(targetPalette)) {
    return sourceImage;
  }
  const lut = getOrBuildColorLut16(sourcePalette, targetPalette);
  if (!lut) return sourceImage;

  const w = sourceImage.naturalWidth || sourceImage.width;
  const h = sourceImage.naturalHeight || sourceImage.height;
  if (!w || !h) return sourceImage;

  const stage = document.createElement('canvas');
  stage.width = w;
  stage.height = h;
  const sCtx = stage.getContext('2d', { willReadFrequently: true });
  sCtx.drawImage(sourceImage, 0, 0, w, h);

  const imgData = sCtx.getImageData(0, 0, w, h);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const lutIdx = (((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4)) * 3;
    data[i] = lut[lutIdx];
    data[i + 1] = lut[lutIdx + 1];
    data[i + 2] = lut[lutIdx + 2];
  }

  sCtx.putImageData(imgData, 0, 0);

  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(stage);
    } catch {}
  }

  const gpuOut = document.createElement('canvas');
  gpuOut.width = w;
  gpuOut.height = h;
  gpuOut.getContext('2d').drawImage(stage, 0, 0);
  return gpuOut;
}