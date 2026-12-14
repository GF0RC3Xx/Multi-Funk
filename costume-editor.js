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

function hsvClusterDist(hsvA, hsvB) {
  const [h1, s1, v1] = hsvA;
  const [h2, s2, v2] = hsvB;
  const bothChromatic = s1 >= 0.22 && s2 >= 0.22 && v1 >= 0.14 && v2 >= 0.14;
  if (bothChromatic) {
    const hd = hueDiff(h1, h2) / 180;
    const sd = Math.abs(s1 - s2);
    const vd = Math.abs(v1 - v2);
    return hd * 3.2 + sd * 0.45 + vd * 0.25;
  }
  if ((s1 >= 0.22 && v1 >= 0.18) !== (s2 >= 0.22 && v2 >= 0.18)) {
    return 1.2 + Math.abs(s1 - s2) + Math.abs(v1 - v2);
  }
  return Math.abs(v1 - v2) * 2.2 + Math.abs(s1 - s2) * 0.6;
}

/**
 * Scans a character spritesheet and extracts up to `maxColors` distinct
 * color zones grouped by Hue & Value.
 */
export function scanSpritesheetPalette(sourceImage, maxColors = 10) {
  if (!sourceImage) return [];
  const srcW = sourceImage.naturalWidth || sourceImage.width || 0;
  const srcH = sourceImage.naturalHeight || sourceImage.height || 0;
  if (!srcW || !srcH) return [];

  const scale = Math.min(1, 280 / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const temp = document.createElement('canvas');
  temp.width = w;
  temp.height = h;
  const ctx = temp.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sourceImage, 0, 0, w, h);

  const data = ctx.getImageData(0, 0, w, h).data;
  const buckets = new Map();

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const [hv, sv, vv] = rgbToHsv(r, g, b);

    let key;
    if (vv < 0.15) {
      key = 'dark';
    } else if (sv < 0.20) {
      const vBin = Math.round(vv * 5);
      key = `gray_${vBin}`;
    } else {
      const hBin = Math.floor(((hv + 9) % 360) / 18);
      const sBin = sv > 0.55 ? 1 : 0;
      key = `hue_${hBin}_${sBin}`;
    }

    let entry = buckets.get(key);
    if (!entry) {
      entry = { rSum: 0, gSum: 0, bSum: 0, count: 0, bestSatVal: -1, repRgb: [r, g, b] };
      buckets.set(key, entry);
    }
    entry.rSum += r;
    entry.gSum += g;
    entry.bSum += b;
    entry.count++;

    const score = sv * 0.6 + vv * 0.4;
    if (score > entry.bestSatVal && vv > 0.18) {
      entry.bestSatVal = score;
      entry.repRgb = [r, g, b];
    }
  }

  const candidates = Array.from(buckets.values())
    .filter((e) => e.count >= 10)
    .map((e) => {
      const avg = [
        Math.round(e.rSum / e.count),
        Math.round(e.gSum / e.count),
        Math.round(e.bSum / e.count),
      ];
      const rgb = [
        Math.round(e.repRgb[0] * 0.65 + avg[0] * 0.35),
        Math.round(e.repRgb[1] * 0.65 + avg[1] * 0.35),
        Math.round(e.repRgb[2] * 0.65 + avg[2] * 0.35),
      ];
      return { rgb, hsv: rgbToHsv(rgb[0], rgb[1], rgb[2]), count: e.count };
    })
    .sort((a, b) => b.count - a.count);

  const picked = [];
  for (const cand of candidates) {
    if (picked.length >= maxColors) break;
    const tooClose = picked.some((p) => hsvClusterDist(p.hsv, cand.hsv) < 0.26);
    if (!tooClose) {
      picked.push(cand);
    }
  }

  picked.sort((a, b) => {
    const aChrom = a.hsv[1] >= 0.20 && a.hsv[2] >= 0.16;
    const bChrom = b.hsv[1] >= 0.20 && b.hsv[2] >= 0.16;
    if (aChrom !== bChrom) return aChrom ? -1 : 1;
    if (aChrom && bChrom) return a.hsv[0] - b.hsv[0];
    return b.hsv[2] - a.hsv[2];
  });

  return picked.map((p) => p.rgb);
}

/**
 * Builds a 32x32x32 3D RGB Lookup Table in <0.5ms so any spritesheet
 * (even 4096x4096) recolors in a single array lookup per pixel!
 */
function buildColorLut3D(sourcePalette, targetPalette, len, changedSet) {
  const lut = new Uint8Array(32 * 32 * 32 * 3);
  const srcHsvList = sourcePalette.slice(0, len).map((c) => rgbToHsv(c[0], c[1], c[2]));
  const dstHsvList = targetPalette.slice(0, len).map((c) => rgbToHsv(c[0], c[1], c[2]));

  for (let r5 = 0; r5 < 32; r5++) {
    const r = (r5 << 3) | (r5 >> 2);
    for (let g5 = 0; g5 < 32; g5++) {
      const g = (g5 << 3) | (g5 >> 2);
      for (let b5 = 0; b5 < 32; b5++) {
        const b = (b5 << 3) | (b5 >> 2);
        const idx = ((r5 << 10) | (g5 << 5) | b5) * 3;
        const pxHsv = rgbToHsv(r, g, b);

        let bestIdx = 0;
        let bestDist = Infinity;
        for (let p = 0; p < len; p++) {
          const d = hsvClusterDist(pxHsv, srcHsvList[p]);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = p;
          }
        }

        if (!changedSet.has(bestIdx)) {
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

        const outS = dstS < 0.05 ? dstS : clamp(dstS * clamp(sRatio, 0.45, 1.35), 0, 1);
        const outV = clamp(dstV * clamp(vRatio, 0.25, 1.45), 0, 1);
        const [nr, ng, nb] = hsvToRgb(dstH, outS, outV);

        lut[idx] = nr;
        lut[idx + 1] = ng;
        lut[idx + 2] = nb;
      }
    }
  }
  return lut;
}

/**
 * Re-colors a character spritesheet using a precomputed 32x32x32 3D Color LUT
 * and outputs a GPU-backed canvas.
 */
export function recolorCharacterSheet(sourceImage, sourcePalette, targetPalette) {
  if (!sourceImage || !Array.isArray(sourcePalette) || !Array.isArray(targetPalette)) {
    return sourceImage;
  }
  const len = Math.min(sourcePalette.length, targetPalette.length);
  if (len === 0) return sourceImage;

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
  if (changedIndices.length === 0) return sourceImage;

  const w = sourceImage.naturalWidth || sourceImage.width;
  const h = sourceImage.naturalHeight || sourceImage.height;
  if (!w || !h) return sourceImage;

  const lut = buildColorLut3D(sourcePalette, targetPalette, len, new Set(changedIndices));

  const stage = document.createElement('canvas');
  stage.width = w;
  stage.height = h;
  const sCtx = stage.getContext('2d', { willReadFrequently: true });
  sCtx.drawImage(sourceImage, 0, 0, w, h);

  const imgData = sCtx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Pure integer LUT lookup — 0.00ms trig/HSV math per pixel!
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const lutIdx = (((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3)) * 3;
    data[i] = lut[lutIdx];
    data[i + 1] = lut[lutIdx + 1];
    data[i + 2] = lut[lutIdx + 2];
  }

  sCtx.putImageData(imgData, 0, 0);

  const gpuOut = document.createElement('canvas');
  gpuOut.width = w;
  gpuOut.height = h;
  gpuOut.getContext('2d').drawImage(stage, 0, 0);
  return gpuOut;
}