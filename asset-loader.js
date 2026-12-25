// ============================================================================
// 2. ASSET LOADERS, GPU TEXTURE PRE-WARMER & ANIMATE TEXTUREATLAS
// ============================================================================

export async function loadCustomFont(familyName, url) {
try {
const face = new FontFace(familyName, `url(${url})`);
const loaded = await face.load();
document.fonts.add(loaded);
return true;
} catch {
return false;
}
}

export function detectDeviceTier() {
  const ua = navigator.userAgent || '';
  const minScreen = Math.min(window.screen?.width || window.innerWidth, window.screen?.height || window.innerHeight);
  const isMobile =
    /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ||
    (navigator.maxTouchPoints > 1 && minScreen <= 1024);

  if (!isMobile) {
    return { tier: 'desktop', isMobile: false, maxAtlasDim: 4096, stageScale: 1.0, skipGf: false, prebake: true };
  }

  const mem = Number(navigator.deviceMemory || 0);
  const cores = Number(navigator.hardwareConcurrency || 0);
  const dpr = Number(window.devicePixelRatio || 1);
  let maxTex = 4096;
  try {
    const glCanvas = document.createElement('canvas');
    const gl = glCanvas.getContext('webgl') || glCanvas.getContext('experimental-webgl');
    if (gl) maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;
  } catch {}

  const isLow =
    (mem > 0 && mem <= 3) ||
    (cores > 0 && cores <= 4) ||
    maxTex <= 4096 ||
    (mem === 0 && dpr < 2.25);

  if (isLow) {
    return { tier: 'low', isMobile: true, maxAtlasDim: 768, stageScale: 0.4, skipGf: true, prebake: false };
  }

  const isHigh =
    maxTex >= 8192 &&
    (mem >= 8 || (mem === 0 && cores >= 6 && dpr >= 3));

  if (isHigh) {
    return { tier: 'high', isMobile: true, maxAtlasDim: 2048, stageScale: 0.85, skipGf: false, prebake: false };
  }

  return { tier: 'mid', isMobile: true, maxAtlasDim: 1408, stageScale: 0.65, skipGf: false, prebake: false };
}

export const DEVICE_PROFILE = detectDeviceTier();
const isMobileAssetEnv = DEVICE_PROFILE.isMobile;

async function promoteToGpuBitmap(img, skipDownscale = false) {
  try {
    if (typeof img.decode === 'function') await img.decode();
    if (isMobileAssetEnv && !skipDownscale) {
      const maxDim = DEVICE_PROFILE.maxAtlasDim;
  if (img.width > maxDim || img.height > maxDim) {
    const scale = Math.min(maxDim / img.width, maxDim / img.height);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * scale));
    c.height = Math.max(1, Math.round(img.height * scale));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    c._mobileScale = scale;
    img.src = '';
    return c;
  }
  return img;
}
if (typeof createImageBitmap === 'function') {
  return await createImageBitmap(img);
}
} catch {}
return img;
}

export function loadImage(src, fallbackSrc = null, skipDownscale = false) {
return new Promise((resolve, reject) => {
const img = new Image();
img.onload = () => promoteToGpuBitmap(img, skipDownscale).then(resolve);
img.onerror = () => {
  if (fallbackSrc) {
    const fb = new Image();
    fb.onload = () => promoteToGpuBitmap(fb, skipDownscale).then(resolve);
    fb.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    fb.src = fallbackSrc;
  } else {
    reject(new Error(`Failed to load image: ${src}`));
  }
};
img.src = src;
});
}

export function loadOptionalImage(src) {
return loadImage(src).catch(() => null);
}

export async function loadJSON(src) {
const res = await fetch(src);
if (!res.ok) throw new Error(`Failed to load JSON: ${src}`);
return res.json();
}

export async function loadOptionalJSON(src) {
try {
const res = await fetch(src);
if (!res.ok) return null;
const text = await res.text();
return JSON.parse(text.replace(/^\uFEFF/, ''));
} catch {
return null;
}
}

export function normalizeVSliceChart(chart) {
if (!chart || typeof chart !== 'object' || Array.isArray(chart)) return null;
const rawEvents = Array.isArray(chart.events) ? chart.events : [];
const events = rawEvents
.map((event) => ({
  time: Number(event?.t),
  name: event?.e,
  value: event?.v,
  triggered: false,
}))
.filter((event) => {
  if (Number.isFinite(event.time)) return true;
  console.warn('Skipping chart event with invalid timestamp:', event);
  return false;
})
.sort((a, b) => a.time - b.time);

return { ...chart, events };
}

export async function loadOptionalChartJSON(src) {
const chart = await loadOptionalJSON(src);
return normalizeVSliceChart(chart);
}

const audioBufferCache = new Map();
const isMobileLoader = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
const MAX_AUDIO_CACHE_ENTRIES = isMobileLoader ? 2 : 3;

export function clearAudioBufferCache(keepUrls = []) {
const keepSet = new Set(keepUrls.filter(Boolean));
for (const key of Array.from(audioBufferCache.keys())) {
if (!keepSet.has(key)) {
  audioBufferCache.delete(key);
}
}
}

function setBoundedAudioCache(src, value) {
if (audioBufferCache.has(src)) audioBufferCache.delete(src);
audioBufferCache.set(src, value);
if (value !== null) {
let nonNullCount = 0;
for (const [k, v] of audioBufferCache.entries()) {
  if (v !== null) nonNullCount++;
  if (nonNullCount > MAX_AUDIO_CACHE_ENTRIES) {
    for (const [oldKey, oldVal] of audioBufferCache.entries()) {
      if (oldVal !== null) {
        audioBufferCache.delete(oldKey);
        break;
      }
    }
    break;
  }
}
}
}

export async function loadAudioBuffer(audioCtx, src) {
if (audioBufferCache.has(src)) {
const cached = audioBufferCache.get(src);
if (cached !== null) {
  audioBufferCache.delete(src);
  audioBufferCache.set(src, cached);
}
return cached;
}
try {
const res = await fetch(src);
if (!res.ok) {
  setBoundedAudioCache(src, null);
  return null;
}
const arrayBuf = await res.arrayBuffer();
if (arrayBuf.byteLength < 64) {
  setBoundedAudioCache(src, null);
  return null;
}
const decoded = await audioCtx.decodeAudioData(arrayBuf);
setBoundedAudioCache(src, decoded);
return decoded;
} catch {
setBoundedAudioCache(src, null);
return null;
}
}

export async function loadFirstAudioBuffer(audioCtx, urls) {
for (const url of urls) {
const buf = await loadAudioBuffer(audioCtx, url);
if (buf) return buf;
}
return null;
}

export function loadSongStem(audioCtx, songId, stemNames) {
  const urls = [];
  for (const stem of stemNames) {
    urls.push(`./songs/${songId}/${stem}.ogg`);
    urls.push(`./songs/${songId}/${stem}.mp3`);
  }
  return loadFirstAudioBuffer(audioCtx, urls);
}

const warmupCanvas = document.createElement('canvas');
warmupCanvas.width = 16;
warmupCanvas.height = 16;
const warmupCtx = warmupCanvas.getContext('2d');

export async function prewarmImages(images) {
  if (isMobileAssetEnv) return;
const seen = new Set();
for (const img of images) {
if (!img || seen.has(img)) continue;
seen.add(img);
if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) continue;
try {
  if (typeof img.decode === 'function') await img.decode();
} catch {
  // Ignore decode rejection if already decoded
}
try {
  warmupCtx.drawImage(img, 0, 0, 4, 4, 0, 0, 4, 4);
} catch {
  // Ignore
}
}
}

export async function loadSparrowAtlas(xmlUrl, imageUrl, fallbackXmlUrl = null, fallbackImageUrl = null, options = {}) {
let usedFallback = false;
let xmlRes = await fetch(xmlUrl);
if (!xmlRes.ok && fallbackXmlUrl) {
xmlRes = await fetch(fallbackXmlUrl);
usedFallback = true;
}
if (!xmlRes.ok) throw new Error(`Failed to load Sparrow XML: ${xmlUrl}`);

const targetImgUrl = usedFallback && fallbackImageUrl ? fallbackImageUrl : imageUrl;
const [xmlText, image] = await Promise.all([
xmlRes.text(),
loadImage(targetImgUrl, fallbackImageUrl),
]);
const uvScale = image && image._mobileScale ? image._mobileScale : 1;

const parser = new DOMParser();
const safeXml = xmlText.replace(/name="<(\d*)"/g, 'name="&lt;$1"');
const xmlDoc = parser.parseFromString(safeXml, 'application/xml');
const subTextures = xmlDoc.querySelectorAll('SubTexture');
if (!subTextures || subTextures.length === 0) {
throw new Error(`No SubTextures found in: ${xmlUrl}`);
}

const frames = [];
subTextures.forEach((node) => {
const name = node.getAttribute('name');
const rawX = parseInt(node.getAttribute('x'), 10);
const rawY = parseInt(node.getAttribute('y'), 10);
const rawW = parseInt(node.getAttribute('width'), 10);
const rawH = parseInt(node.getAttribute('height'), 10);

const frameX = node.hasAttribute('frameX') ? parseInt(node.getAttribute('frameX'), 10) : 0;
const frameY = node.hasAttribute('frameY') ? parseInt(node.getAttribute('frameY'), 10) : 0;
const frameWidth = node.hasAttribute('frameWidth') ? parseInt(node.getAttribute('frameWidth'), 10) : rawW;
const frameHeight = node.hasAttribute('frameHeight') ? parseInt(node.getAttribute('frameHeight'), 10) : rawH;
const rotated = node.getAttribute('rotated') === 'true';

frames.push({
  name,
  x: Math.round(rawX * uvScale),
  y: Math.round(rawY * uvScale),
  width: Math.max(1, Math.round(rawW * uvScale)),
  height: Math.max(1, Math.round(rawH * uvScale)),
  uvScale,
  frameX,
  frameY,
  frameWidth,
  frameHeight,
  rotated,
  baked: null,
});
});

return {
image,
frames,
usedFallback,
cache: new Map(),
useTrimmedCache: false,
};
}

export async function loadPackerAtlas(txtUrl, imageUrl) {
const [txtRes, image] = await Promise.all([
fetch(txtUrl),
loadImage(imageUrl),
]);
if (!txtRes.ok) throw new Error(`Failed to load Packer TXT: ${txtUrl}`);
const uvScale = image && image._mobileScale ? image._mobileScale : 1;
const text = await txtRes.text();
const frames = [];

for (const rawLine of text.split(/\r?\n/)) {
const line = rawLine.trim();
if (!line || !line.includes('=')) continue;
const [rawName, rawRect] = line.split('=');
const name = rawName.trim();
const nums = rawRect.trim().split(/\s+/).map(Number);
if (nums.length >= 4) {
  const [x, y, width, height] = nums;
  const frameX = nums.length >= 6 ? nums[4] : 0;
  const frameY = nums.length >= 6 ? nums[5] : 0;
  const frameWidth = nums.length >= 8 ? nums[6] : width;
  const frameHeight = nums.length >= 8 ? nums[7] : height;
  frames.push({
    name,
    x: Math.round(x * uvScale),
    y: Math.round(y * uvScale),
    width: Math.max(1, Math.round(width * uvScale)),
    height: Math.max(1, Math.round(height * uvScale)),
    uvScale,
    frameX,
    frameY,
    frameWidth,
    frameHeight,
    baked: null,
  });
}
}

return {
image,
frames,
usedFallback: false,
cache: new Map(),
useTrimmedCache: false,
};
}

export async function loadOptionalSparrowAtlas(xmlUrl, imageUrl) {
try {
return await loadSparrowAtlas(xmlUrl, imageUrl);
} catch {
return null;
}
}

export function getAtlasAnimFrames(atlas, prefix) {
if (!atlas) return [];
if (!atlas.cache) atlas.cache = new Map();
const key = prefix.toLowerCase();
if (atlas.cache.has(key)) return atlas.cache.get(key);

const matched = atlas.frames
.filter((f) => f.name.toLowerCase().startsWith(key))
.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
atlas.cache.set(key, matched);
return matched;
}

export function getAtlasAnimFramesMulti(atlas, prefixes) {
if (!atlas) return [];
for (const p of prefixes) {
const matched = getAtlasAnimFrames(atlas, p);
if (matched.length > 0) return matched;
}
return [];
}

export function getTrimmedFrameCanvas(atlas, frame) {
if (frame.baked) return frame.baked;
const off = document.createElement('canvas');
if (frame.rotated) {
off.width = Math.max(1, frame.height);
off.height = Math.max(1, frame.width);
const octx = off.getContext('2d');
octx.translate(0, frame.width);
octx.rotate(-Math.PI / 2);
octx.drawImage(atlas.image, frame.x, frame.y, frame.width, frame.height, 0, 0, frame.width, frame.height);
} else {
off.width = Math.max(1, frame.width);
off.height = Math.max(1, frame.height);
const octx = off.getContext('2d');
octx.drawImage(atlas.image, frame.x, frame.y, frame.width, frame.height, 0, 0, frame.width, frame.height);
}
frame.baked = off;
return off;
}

export function drawSparrowFrame(ctx, atlas, frame, x, y, options = {}) {
if (!atlas || !frame) return;
const {
scale = 1,
flipX = false,
center = false,
alpha = 1,
overrideCanvas = null,
pixelArt = false,
} = options;

let srcImg = overrideCanvas;
let sx = 0;
let sy = 0;

const srcW = frame.rotated ? frame.height : frame.width;
const srcH = frame.rotated ? frame.width : frame.height;

if (!srcImg) {
if (atlas.useTrimmedCache || frame.rotated) {
  srcImg = getTrimmedFrameCanvas(atlas, frame);
} else {
  srcImg = atlas.image;
  sx = frame.x;
  sy = frame.y;
}
}

const invUv = frame.uvScale ? (1 / frame.uvScale) : 1;
const drawScale = scale * invUv;
const fullW = frame.frameWidth * scale;
const fullH = frame.frameHeight * scale;
const baseX = center ? x - fullW / 2 : x;
const baseY = center ? y - fullH / 2 : y;

if (!flipX && alpha === 1 && !pixelArt) {
ctx.drawImage(
  srcImg,
  sx,
  sy,
  srcW,
  srcH,
  baseX - frame.frameX * scale,
  baseY - frame.frameY * scale,
  srcW * drawScale,
  srcH * drawScale
);
return;
}

ctx.save();
if (pixelArt) ctx.imageSmoothingEnabled = false;
if (alpha !== 1) ctx.globalAlpha = alpha;

if (flipX) {
ctx.translate(baseX + fullW, baseY);
ctx.scale(-1, 1);
ctx.drawImage(
  srcImg,
  sx,
  sy,
  srcW,
  srcH,
  -frame.frameX * scale,
  -frame.frameY * scale,
  srcW * drawScale,
  srcH * drawScale
);
} else {
ctx.drawImage(
  srcImg,
  sx,
  sy,
  frame.width,
  frame.height,
  baseX - frame.frameX * scale,
  baseY - frame.frameY * scale,
  frame.width * drawScale,
  frame.height * drawScale
);
}

ctx.restore();
}