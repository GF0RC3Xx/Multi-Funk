function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h *= 60;
  }
  return [h, s, l];
}

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r1 = 0, g1 = 0, b1 = 0;
  if (h < 60) { r1 = c; g1 = x; }
  else if (h < 120) { r1 = x; g1 = c; }
  else if (h < 180) { g1 = c; b1 = x; }
  else if (h < 240) { g1 = x; b1 = c; }
  else if (h < 300) { r1 = x; b1 = c; }
  else { r1 = c; b1 = x; }
  return [
    Math.round((r1 + m) * 255),
    Math.round((g1 + m) * 255),
    Math.round((b1 + m) * 255),
  ];
}

export function tintCanvasHSB(sourceCanvas, hsb = [0, 0, 0], options = {}) {
  if (!sourceCanvas) return null;
  const [hueShift, satShift, briShift] = hsb;
  const desaturatePress = Boolean(options.desaturatePress);
  const isConfirm = Boolean(options.isConfirm);
  if (!desaturatePress && hueShift === 0 && satShift === 0 && briShift === 0) {
    return sourceCanvas;
  }

  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sourceCanvas, 0, 0);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const satMult = (1 + satShift / 100) * (desaturatePress ? 0.28 : 1);
  const briAdd = (briShift / 100) * 0.5 + (desaturatePress ? -0.04 : 0);

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const r0 = data[i], g0 = data[i + 1], b0 = data[i + 2];
    let [hue, sat, lum] = rgbToHsl(r0, g0, b0);
    hue = (hue + hueShift + 360) % 360;
    sat = clamp(sat * satMult, 0, 1);
    if (isConfirm && lum > 0.76 && Math.min(r0, g0, b0) > 105) {
      const coreFade = clamp((lum - 0.76) / 0.14, 0, 1);
      sat *= (1 - coreFade * 0.88);
    }
    lum = clamp(lum + briAdd, 0, 1);
    const [nr, ng, nb] = hslToRgb(hue, sat, lum);
    data[i] = nr;
    data[i + 1] = ng;
    data[i + 2] = nb;
  }

  ctx.putImageData(imgData, 0, 0);
  return out;
}

// Re-colors a note sprite into 3 independent RGB zones using perceptual luma + whiteness:
// 1. Outline: low perceptual luma (properly captures dark blue Down outline too!)
// 2. Highlight: high whiteness (min(R,G,B) high)
// 3. Inner: saturated mid/bright body (and vibrant inner glow on confirm frames)
export function tintCanvasThreePart(sourceCanvas, partCfg, options = {}) {
  if (!sourceCanvas || !partCfg) return sourceCanvas;
  const inner = partCfg.inner || [255, 255, 255];
  const highlight = partCfg.highlight || [255, 255, 255];
  const outline = partCfg.outline || [40, 40, 40];
  const isConfirm = Boolean(options.isConfirm);
  const desaturatePress = Boolean(options.desaturatePress);

  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sourceCanvas, 0, 0);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];

    // Perceptual luminance (Rec.709): dark blue outline (0,55,180) has luma ~0.22,
    // while bright cyan inner (0,255,255) has luma ~0.79!
    const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const minC = Math.min(r, g, b) / 255;

    let wOutline = 0;
    let wHighlight = 0;
    let wInner = 0;

    if (isConfirm) {
      // Confirm hit animation: outer aura uses glowing INNER color, bright core uses HIGHLIGHT (white)
      const coreBoost = clamp((luma - 0.76) / 0.11, 0, 1) * clamp((minC - 0.35) / 0.22, 0, 1);
      wOutline = clamp((0.20 - luma) / 0.12, 0, 1) * 0.45;
      wHighlight = clamp(Math.max((minC - 0.52) / 0.28, coreBoost), 0, 1);
      wInner = clamp(1 - wOutline - wHighlight, 0, 1);
    } else {
      // Standard note / hold / press:
      // Outline sits below perceptual luma 0.35; Highlight has high whiteness (minC > 0.52)
      wOutline = clamp((0.36 - luma) / 0.13, 0, 1);
      wHighlight = clamp((minC - 0.48) / 0.28, 0, 1) * (1 - wOutline);
      wInner = clamp(1 - wOutline - wHighlight, 0, 1);
    }

    const sum = wOutline + wInner + wHighlight || 1;
    wOutline /= sum;
    wInner /= sum;
    wHighlight /= sum;

    const shade = isConfirm
      ? (0.95 + luma * 0.25)
      : (0.85 + clamp((luma - 0.25) * 0.45, 0, 0.28));

    let nr = outline[0] * wOutline + inner[0] * wInner * shade + highlight[0] * wHighlight;
    let ng = outline[1] * wOutline + inner[1] * wInner * shade + highlight[1] * wHighlight;
    let nb = outline[2] * wOutline + inner[2] * wInner * shade + highlight[2] * wHighlight;

    // Desaturate empty-tap press receptor like official FNF
    if (desaturatePress) {
      const gray = 0.2126 * nr + 0.7152 * ng + 0.0722 * nb;
      nr = gray * 0.72 + nr * 0.28;
      ng = gray * 0.72 + ng * 0.28;
      nb = gray * 0.72 + nb * 0.28;
    }

    data[i] = clamp(Math.round(nr), 0, 255);
    data[i + 1] = clamp(Math.round(ng), 0, 255);
    data[i + 2] = clamp(Math.round(nb), 0, 255);
  }

  ctx.putImageData(imgData, 0, 0);
  return out;
}