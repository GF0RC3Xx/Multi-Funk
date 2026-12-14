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
 * Scans a character spritesheet for clean flat fill colors.
 * Groups slight lighting variations of the same part (like hat red + jacket red)
 * into one swatch while keeping distinct colors (like cyan hair vs blue pants) separate.
 */
export function scanSpritesheetPalette(sourceImage, maxColors = 16) {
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

  // Only sample interior flat-fill pixels so anti-aliased edge pixels don't pollute swatches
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

      const qr = Math.round(r / 16) * 16;
      const qg = Math.round(g / 16) * 16;
      const qb = Math.round(b / 16) * 16;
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
    .filter((e) => e.count >= 6)
    .map((e) => ({
      rgb: [
        Math.round(e.rSum / e.count),
        Math.round(e.gSum / e.count),
        Math.round(e.bSum / e.count),
      ],
      count: e.count,
    }))
    .sort((a, b) => b.count - a.count);

  // Merge shades within 42 RGB units (unifies hat red & jacket red, keeps cyan & blue separate)
  const picked = [];
  for (const cand of candidates) {
    if (picked.length >= maxColors) break;
    const tooClose = picked.some((p) => rgbDist(p.rgb, cand.rgb) < 42);
    if (!tooClose) {
      picked.push(cand);
    }
  }

  // Sort from brightest to darkest so outlines stay at the end
  picked.sort((a, b) => luma(b.rgb) - luma(a.rgb));
  return picked.map((p) => p.rgb);
}

let cachedLutKey = '';
let cachedLut32 = null;

/**
 * Builds a 32x32x32 3D RGB LUT (~0.5ms) using nearest-palette Voronoi mapping
 * + luminance-ratio shading so anti-aliased edges fade smoothly into black outlines
 * with ZERO Scratch-style color halos!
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
  const srcLumas = sourcePalette.slice(0, len).map((c) => Math.max(12, luma(c)));

  for (let r5 = 0; r5 < 32; r5++) {
    const r = (r5 << 3) | (r5 >> 2);
    for (let g5 = 0; g5 < 32; g5++) {
      const g = (g5 << 3) | (g5 >> 2);
      for (let b5 = 0; b5 < 32; b5++) {
        const b = (b5 << 3) | (b5 >> 2);
        const idx = ((r5 << 10) | (g5 << 5) | b5) * 3;
        const px = [r, g, b];

        // Nearest palette swatch across the full palette (including dark outlines)
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let p = 0; p < len; p++) {
          const d = rgbDist(px, sourcePalette[p]);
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

        const dst = targetPalette[bestIdx];
        const pxLum = luma(px);
        const srcLum = srcLumas[bestIdx];

        // Preserve anti-aliasing & shading falloff into outlines (eliminates red fringes!)
        const shadeRatio = clamp(pxLum / srcLum, 0.12, 1.35);

        lut[idx] = clamp(Math.round(dst[0] * shadeRatio), 0, 255);
        lut[idx + 1] = clamp(Math.round(dst[1] * shadeRatio), 0, 255);
        lut[idx + 2] = clamp(Math.round(dst[2] * shadeRatio), 0, 255);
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