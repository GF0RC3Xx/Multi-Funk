function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function colorDistSq(a, b) {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  // Perceptual weighting
  return dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11;
}

/**
 * Scans a character spritesheet (HTMLImageElement or HTMLCanvasElement)
 * and extracts up to `maxColors` dominant, visually distinct palette swatches
 * (e.g., hair, hat, shirt, skin, shoes, outline).
 */
export function scanSpritesheetPalette(sourceImage, maxColors = 10) {
  if (!sourceImage) return [];
  const srcW = sourceImage.naturalWidth || sourceImage.width || 0;
  const srcH = sourceImage.naturalHeight || sourceImage.height || 0;
  if (!srcW || !srcH) return [];

  // Downsample for instant <15ms scanning even on 4096x4096 atlases
  const scale = Math.min(1, 320 / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const temp = document.createElement('canvas');
  temp.width = w;
  temp.height = h;
  const ctx = temp.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sourceImage, 0, 0, w, h);

  const data = ctx.getImageData(0, 0, w, h).data;
  const buckets = new Map();

  // Quantize opaque pixels into 24-step RGB bins to find dominant color peaks
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 180) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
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

  const sorted = Array.from(buckets.values())
    .map((e) => ({
      rgb: [
        Math.round(e.rSum / e.count),
        Math.round(e.gSum / e.count),
        Math.round(e.bSum / e.count),
      ],
      count: e.count,
    }))
    .sort((a, b) => b.count - a.count);

  // Pick distinct peaks separated by perceptual distance so similar shading merges cleanly
  const palette = [];
  const minDistSq = 950;
  for (const item of sorted) {
    if (palette.length >= maxColors) break;
    const tooClose = palette.some((existing) => colorDistSq(existing, item.rgb) < minDistSq);
    if (!tooClose) {
      palette.push(item.rgb);
    }
  }

  return palette;
}

/**
 * Re-colors a character spritesheet by mapping each pixel smoothly to the nearest
 * scanned source palette color and shifting it toward the user's target color,
 * preserving original shading and anti-aliased edges.
 */
export function recolorCharacterSheet(sourceImage, sourcePalette, targetPalette) {
  if (!sourceImage || !Array.isArray(sourcePalette) || !Array.isArray(targetPalette)) {
    return sourceImage;
  }
  const len = Math.min(sourcePalette.length, targetPalette.length);
  if (len === 0) return sourceImage;

  // Check if any color actually changed
  let hasChange = false;
  for (let i = 0; i < len; i++) {
    if (
      sourcePalette[i][0] !== targetPalette[i][0] ||
      sourcePalette[i][1] !== targetPalette[i][1] ||
      sourcePalette[i][2] !== targetPalette[i][2]
    ) {
      hasChange = true;
      break;
    }
  }
  if (!hasChange) return sourceImage;

  const w = sourceImage.naturalWidth || sourceImage.width;
  const h = sourceImage.naturalHeight || sourceImage.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sourceImage, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const px = [data[i], data[i + 1], data[i + 2]];

    // Find closest palette color
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let p = 0; p < len; p++) {
      const d = colorDistSq(px, sourcePalette[p]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = p;
      }
    }

    const src = sourcePalette[bestIdx];
    const dst = targetPalette[bestIdx];

    // Preserve relative shading difference from the cluster center
    const srcLuma = (0.299 * src[0] + 0.587 * src[1] + 0.114 * src[2]) || 1;
    const pxLuma = 0.299 * px[0] + 0.587 * px[1] + 0.114 * px[2];
    const ratio = clamp(pxLuma / srcLuma, 0.55, 1.45);

    data[i] = clamp(Math.round(dst[0] * ratio), 0, 255);
    data[i + 1] = clamp(Math.round(dst[1] * ratio), 0, 255);
    data[i + 2] = clamp(Math.round(dst[2] * ratio), 0, 255);
  }

  ctx.putImageData(imgData, 0, 0);
  return out;
}