function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function rgbDist(a, b) {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function luma(rgb) {
  return 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
}

/**
 * Perpendicular distance from pixel `px` to the anti-aliasing line segment [0,0,0] -> `swatch`.
 * An anti-aliased edge pixel between a fill color S and a black outline has the form `t * S` (0 <= t <= 1),
 * giving distance ~0 to that swatch's anti-alias ray!
 */
function aaRayDist(px, swatch) {
  const sLenSq = swatch[0] * swatch[0] + swatch[1] * swatch[1] + swatch[2] * swatch[2];
  if (sLenSq < 900) {
    // Very dark/black swatch: use standard Euclidean distance
    return { dist: rgbDist(px, swatch), t: 1 };
  }
  const dot = px[0] * swatch[0] + px[1] * swatch[1] + px[2] * swatch[2];
  const t = clamp(dot / sLenSq, 0, 1.15);
  const projR = swatch[0] * t;
  const projG = swatch[1] * t;
  const projB = swatch[2] * t;
  const dist = Math.hypot(px[0] - projR, px[1] - projG, px[2] - projB);
  return { dist, t };
}

/**
 * Scans a character spritesheet for clean interior fill colors.
 */
export function scanSpritesheetPalette(sourceImage, maxColors = 24) {
  if (!sourceImage) return [];
  const srcW = sourceImage.naturalWidth || sourceImage.width || 0;
  const srcH = sourceImage.naturalHeight || sourceImage.height || 0;
  if (!srcW || !srcH) return [];

  const scale = Math.min(1, 1024 / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const temp = document.createElement('canvas');
  temp.width = w;
  temp.height = h;
  const ctx = temp.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sourceImage, 0, 0, w, h);

  const data = ctx.getImageData(0, 0, w, h).data;
  const buckets = new Map();

  const isSameFlatFill = (r, g, b, px, py) => {
    const idx = (py * w + px) * 4;
    if (data[idx + 3] < 250) return false;
    return (
      Math.abs(data[idx] - r) <= 14 &&
      Math.abs(data[idx + 1] - g) <= 14 &&
      Math.abs(data[idx + 2] - b) <= 14
    );
  };

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3] < 250) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];

      // Require at least 2 matching cardinal neighbors so thin parts (hat brim, tongue, mic ring) are captured without outline noise
      let flatNeighbors = 0;
      if (isSameFlatFill(r, g, b, x - 1, y)) flatNeighbors++;
      if (isSameFlatFill(r, g, b, x + 1, y)) flatNeighbors++;
      if (isSameFlatFill(r, g, b, x, y - 1)) flatNeighbors++;
      if (isSameFlatFill(r, g, b, x, y + 1)) flatNeighbors++;
      if (flatNeighbors < 2) {
        continue;
      }

      const qr = Math.round(r / 14) * 14;
      const qg = Math.round(g / 14) * 14;
      const qb = Math.round(b / 14) * 14;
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

  const candidates = Array.from(buckets.values())
    .filter((e) => e.count >= 5)
    .map((e) => ({
      rgb: [
        Math.round(e.rSum / e.count),
        Math.round(e.gSum / e.count),
        Math.round(e.bSum / e.count),
      ],
      count: e.count,
    }))
    .sort((a, b) => b.count - a.count);

  const picked = [];
  for (const cand of candidates) {
    if (picked.length >= maxColors) break;
    const tooClose = picked.some((p) => rgbDist(p.rgb, cand.rgb) < 30);
    if (!tooClose) {
      picked.push(cand);
    }
  }

  picked.sort((a, b) => luma(b.rgb) - luma(a.rgb));
  return picked.map((p) => p.rgb);
}

let cachedLutKey = '';
let cachedLut32 = null;

/**
 * Builds a 32x32x32 3D RGB LUT (~0.5ms) using Anti-Aliased Ray Projection.
 * Any pixel blended between a color swatch and black outline (`t * Swatch`)
 * maps smoothly to `t * TargetColor`, eliminating jagged edge fringes!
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
  if (key === cachedLutKey && cachedLut32) return cachedLut32;

  const lut = new Uint8Array(32 * 32 * 32 * 3);
  const changedSet = new Set(changedIndices);

  for (let r5 = 0; r5 < 32; r5++) {
    const r = (r5 << 3) | (r5 >> 2);
    for (let g5 = 0; g5 < 32; g5++) {
      const g = (g5 << 3) | (g5 >> 2);
      for (let b5 = 0; b5 < 32; b5++) {
        const b = (b5 << 3) | (b5 >> 2);
        const idx = ((r5 << 10) | (g5 << 5) | b5) * 3;
        const px = [r, g, b];

        // Pure black outline pixels stay pure black unless the black swatch itself was edited
        const pxMax = Math.max(r, g, b);
        if (pxMax < 18) {
          let blackIdx = -1;
          for (let p = 0; p < len; p++) {
            if (Math.max(sourcePalette[p][0], sourcePalette[p][1], sourcePalette[p][2]) < 28) {
              blackIdx = p;
              break;
            }
          }
          if (blackIdx >= 0 && changedSet.has(blackIdx)) {
            lut[idx] = targetPalette[blackIdx][0];
            lut[idx + 1] = targetPalette[blackIdx][1];
            lut[idx + 2] = targetPalette[blackIdx][2];
          } else {
            lut[idx] = r;
            lut[idx + 1] = g;
            lut[idx + 2] = b;
          }
          continue;
        }

        // Match against each chromatic/light swatch's [Black -> Swatch] anti-alias ray!
        let bestIdx = 0;
        let bestScore = Infinity;
        let bestT = 1;

        for (let p = 0; p < len; p++) {
          const sw = sourcePalette[p];
          if (Math.max(sw[0], sw[1], sw[2]) < 28) continue; // skip pure black outline from ray competition
          const { dist, t } = aaRayDist(px, sw);
          const direct = rgbDist(px, sw);
          // Favor exact flat fill matches while capturing anti-aliased edge pixels along the ray
          const score = dist * 0.78 + direct * 0.22;
          if (score < bestScore) {
            bestScore = score;
            bestIdx = p;
            bestT = t;
          }
        }

        if (!changedSet.has(bestIdx) || bestScore > 46) {
          lut[idx] = r;
          lut[idx + 1] = g;
          lut[idx + 2] = b;
          continue;
        }

        const dst = targetPalette[bestIdx];
        const shade = clamp(bestT, 0.08, 1.25);

        lut[idx] = clamp(Math.round(dst[0] * shade), 0, 255);
        lut[idx + 1] = clamp(Math.round(dst[1] * shade), 0, 255);
        lut[idx + 2] = clamp(Math.round(dst[2] * shade), 0, 255);
      }
    }
  }

  cachedLutKey = key;
  cachedLut32 = lut;
  return lut;
}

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
    const lutIdx = (((src[i] >> 3) << 10) | ((src[i + 1] >> 3) << 5) | (src[i + 2] >> 3)) * 3;
    dst[i] = lut[lutIdx];
    dst[i + 1] = lut[lutIdx + 1];
    dst[i + 2] = lut[lutIdx + 2];
  }
}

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
    const lutIdx = (((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3)) * 3;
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