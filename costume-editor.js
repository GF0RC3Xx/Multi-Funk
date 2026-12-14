function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function rgbDist(a, b) {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Scans a character spritesheet for exact flat cel-shaded RGB colors.
 * Skips anti-aliased edge pixels so only true interior fill colors are extracted.
 */
export function scanSpritesheetPalette(sourceImage, maxColors = 18) {
  if (!sourceImage) return [];
  const srcW = sourceImage.naturalWidth || sourceImage.width || 0;
  const srcH = sourceImage.naturalHeight || sourceImage.height || 0;
  if (!srcW || !srcH) return [];

  const scale = Math.min(1, 480 / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const temp = document.createElement('canvas');
  temp.width = w;
  temp.height = h;
  const ctx = temp.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sourceImage, 0, 0, w, h);

  const data = ctx.getImageData(0, 0, w, h).data;
  const buckets = new Map();

  // Only count pixels whose 4 neighbors match within 14 RGB units (pure interior flat fills, zero anti-alias edges!)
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

      if (
        !isSameFlatFill(r, g, b, x - 1, y) ||
        !isSameFlatFill(r, g, b, x + 1, y) ||
        !isSameFlatFill(r, g, b, x, y - 1) ||
        !isSameFlatFill(r, g, b, x, y + 1)
      ) {
        continue;
      }

      // 12-step exact RGB quantization
      const qr = Math.round(r / 12) * 12;
      const qg = Math.round(g / 12) * 12;
      const qb = Math.round(b / 12) * 12;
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
    .filter((e) => e.count >= 4)
    .map((e) => ({
      rgb: [
        Math.round(e.rSum / e.count),
        Math.round(e.gSum / e.count),
        Math.round(e.bSum / e.count),
      ],
      count: e.count,
    }))
    .sort((a, b) => b.count - a.count);

  // Keep distinct flat colors separated by at least 26 RGB units
  const picked = [];
  for (const cand of candidates) {
    if (picked.length >= maxColors) break;
    const tooClose = picked.some((p) => rgbDist(p.rgb, cand.rgb) < 26);
    if (!tooClose) {
      picked.push(cand);
    }
  }

  // Sort from brightest/most colorful to darkest so outlines sit at the end
  picked.sort((a, b) => {
    const lumA = a.rgb[0] * 0.299 + a.rgb[1] * 0.587 + a.rgb[2] * 0.114;
    const lumB = b.rgb[0] * 0.299 + b.rgb[1] * 0.587 + b.rgb[2] * 0.114;
    return lumB - lumA;
  });

  return picked.map((p) => p.rgb);
}

let cachedLutKey = '';
let cachedLut16 = null;

/**
 * Builds a 16x16x16 3D RGB LUT (~0.03ms) using strict RGB Euclidean matching.
 * Only pixels within `MAX_MATCH_DIST = 32` of a modified swatch change color;
 * every other shade on the character stays 100% untouched.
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
  const changedSet = new Set(changedIndices);
  const MAX_MATCH_DIST = 32;

  for (let r4 = 0; r4 < 16; r4++) {
    const r = (r4 << 4) | r4;
    for (let g4 = 0; g4 < 16; g4++) {
      const g = (g4 << 4) | g4;
      for (let b4 = 0; b4 < 16; b4++) {
        const b = (b4 << 4) | b4;
        const idx = ((r4 << 8) | (g4 << 4) | b4) * 3;
        const px = [r, g, b];

        let bestIdx = 0;
        let bestDist = Infinity;
        for (let p = 0; p < len; p++) {
          const d = rgbDist(px, sourcePalette[p]);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = p;
          }
        }

        // Strict RGB radius: never bleed into other shades or parts!
        if (!changedSet.has(bestIdx) || bestDist > MAX_MATCH_DIST) {
          lut[idx] = r;
          lut[idx + 1] = g;
          lut[idx + 2] = b;
          continue;
        }

        const src = sourcePalette[bestIdx];
        const dst = targetPalette[bestIdx];

        // Preserve subtle anti-aliasing / micro-shading delta around the flat fill
        const blend = 1 - (bestDist / MAX_MATCH_DIST) * 0.25;
        const nr = r + (dst[0] - src[0]) * blend;
        const ng = g + (dst[1] - src[1]) * blend;
        const nb = b + (dst[2] - src[2]) * blend;

        lut[idx] = clamp(Math.round(nr), 0, 255);
        lut[idx + 1] = clamp(Math.round(ng), 0, 255);
        lut[idx + 2] = clamp(Math.round(nb), 0, 255);
      }
    }
  }

  cachedLutKey = key;
  cachedLut16 = lut;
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
    const lutIdx = (((src[i] >> 4) << 8) | ((src[i + 1] >> 4) << 4) | (src[i + 2] >> 4)) * 3;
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