// Reusable classic (:dad:/:bf:) & Psych JSON DOM dialogue overlay for Multi Funk
const FONT_FAMILY = 'MultiFunkDialogueVCR';
let fontInitPromise = null;

function ensureDialogueFont() {
  if (fontInitPromise) return fontInitPromise;
  fontInitPromise = (async () => {
    try {
      const face = new FontFace(FONT_FAMILY, 'url(./assets/fonts/vcr.ttf)');
      const loaded = await face.load();
      document.fonts.add(loaded);
    } catch {
      // Fallback to monospace / already-loaded font
    }
  })();
  return fontInitPromise;
}

function loadRawImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function loadRawSparrow(xmlUrl, imgUrl) {
  try {
    const [res, image] = await Promise.all([fetch(xmlUrl), loadRawImage(imgUrl)]);
    if (!res.ok || !image) return null;
    const text = await res.text();
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    const frames = Array.from(doc.getElementsByTagName('SubTexture')).map((n) => {
      const width = Number(n.getAttribute('width')) || 0;
      const height = Number(n.getAttribute('height')) || 0;
      const rotated = n.getAttribute('rotated') === 'true';
      return {
        name: n.getAttribute('name') || '',
        x: Number(n.getAttribute('x')) || 0,
        y: Number(n.getAttribute('y')) || 0,
        width,
        height,
        frameX: Number(n.getAttribute('frameX')) || 0,
        frameY: Number(n.getAttribute('frameY')) || 0,
        frameWidth: Number(n.getAttribute('frameWidth')) || (rotated ? height : width),
        frameHeight: Number(n.getAttribute('frameHeight')) || (rotated ? width : height),
        rotated,
      };
    });
    return { image, frames };
  } catch {
    return null;
  }
}

function getExactFrames(atlas, prefix) {
  if (!atlas || !prefix) return [];
  const target = prefix.replace(/\d+$/, '').trim().toLowerCase();
  const exact = atlas.frames
    .filter((f) => f.name.replace(/\d+$/, '').trim().toLowerCase() === target)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  if (exact.length > 0) return exact;
  const loose = prefix.trim().toLowerCase();
  return atlas.frames
    .filter((f) => f.name.toLowerCase().startsWith(loose))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

function drawFrame(ctx, image, f, x, y, scale = 1, flipX = false) {
  if (!image || !f) return;
  ctx.save();
  ctx.translate(x, y);
  if (flipX) ctx.scale(-1, 1);
  ctx.scale(scale, scale);
  const dx = -(f.frameX || 0);
  const dy = -(f.frameY || 0);
  if (f.rotated) {
    ctx.translate(dx + f.height, dy);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(image, f.x, f.y, f.width, f.height, 0, 0, f.width, f.height);
  } else {
    ctx.drawImage(image, f.x, f.y, f.width, f.height, dx, dy, f.width, f.height);
  }
  ctx.restore();
}

function safePlayAudio(src, volume = 0.85, loop = false) {
  if (!src) return null;
  try {
    const a = new Audio(new URL(src, document.baseURI).href);
    a.volume = Math.max(0, Math.min(1, volume));
    a.loop = loop;
    a.play().catch(() => {});
    return a;
  } catch {
    return null;
  }
}

function stopAudioEl(a) {
  if (!a) return;
  try {
    a.pause();
    a.currentTime = 0;
  } catch {}
}

function parseClassicDialogueTxt(raw, config) {
  const speakerMap = config.speakerMap || { dad: 'whittyPort', bf: 'boyfriendPort' };
  const defaultExpr = config.defaultPortraitExpressions || {};
  const lines = [];
  for (const rawLine of String(raw || '').split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const m = trimmed.match(/^:([^:]+):(.*)$/);
    if (!m) continue;
    const rawSpeaker = m[1].trim();
    const portrait = speakerMap[rawSpeaker] || rawSpeaker;
    lines.push({
      portrait,
      expression: defaultExpr[portrait] || defaultExpr[rawSpeaker] || 'normal',
      boxState: config.angryShake && rawSpeaker === 'dad' ? 'angry' : 'normal',
      speed: Number(config.textSpeed) || 0.04,
      text: m[2].trim(),
    });
  }
  return lines;
}

export function playDialogue(config, onComplete, options = {}) {
  const allowSkip = options.allowSkip !== false;
  const autoAdvance = Boolean(options.autoAdvance);
  const autoAdvanceBaseMs = Number(options.autoAdvanceBaseMs) || 1400;
  const host = document.fullscreenElement || document.body;

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden;touch-action:manipulation;user-select:none;';

  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  canvas.style.cssText = 'width:100%;height:100%;max-width:100vw;max-height:100vh;object-fit:contain;display:block;';
  overlay.appendChild(canvas);

  const hint = document.createElement('div');
  hint.style.cssText = `position:fixed;right:18px;bottom:14px;font:700 13px/1 "${FONT_FAMILY}",monospace;color:rgba(255,255,255,0.75);text-shadow:0 2px 4px #000;letter-spacing:0.06em;pointer-events:none;opacity:0;transition:opacity 0.25s;`;
  hint.textContent = allowSkip ? 'ENTER / TAP: NEXT   •   ESC: SKIP' : '';
  overlay.appendChild(hint);

  let skipBtn = null;
  if (allowSkip) {
    skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.textContent = 'SKIP';
    skipBtn.style.cssText = `position:fixed;top:14px;right:16px;padding:7px 14px;border:2px solid rgba(255,255,255,0.55);border-radius:6px;background:rgba(0,0,0,0.65);color:#fff;font:700 13px/1 "${FONT_FAMILY}",monospace;letter-spacing:0.08em;cursor:pointer;`;
    overlay.appendChild(skipBtn);
  }

  host.appendChild(overlay);
  const ctx = canvas.getContext('2d');

  let disposed = false;
  let ready = false;
  let rafId = null;
  let lastTs = 0;
  let elapsedMs = 0;
  const startWall = performance.now();
  const guardMs = 700;

  let lines = [];
  let lineIdx = 0;
  let charProgress = 0;
  let lineCompleteAtMs = 0;
  let bubbleAtlas = null;
  let bubbleAnim = 'normalOpen';
  let bubbleFrameTimer = 0;
  let bubbleFrameIdx = 0;
  let lastSpeakerSide = '';
  let lastSpeakerKey = '';
  let portraitMap = new Map();
  let bgSprites = [];
  let musicEl = null;
  let voiceEl = null;
  let lastBlipIdx = -1;

  const boxAnims = {
    normal: 'speech bubble normal',
    normalOpen: 'Speech Bubble Normal Open',
    angry: 'AHH speech bubble',
    angryOpen: 'speech bubble loud open',
    'center-normal': 'speech bubble middle',
    'center-normalOpen': 'Speech Bubble Middle Open',
    'center-angry': 'AHH Speech Bubble middle',
    'center-angryOpen': 'speech bubble Middle loud open',
  };

  function cleanup(triggerComplete = false) {
    if (disposed) return;
    disposed = true;
    if (rafId !== null) cancelAnimationFrame(rafId);
    stopAudioEl(voiceEl);
    stopAudioEl(musicEl);
    window.removeEventListener('keydown', onKeyDown, true);
    overlay.removeEventListener('pointerdown', onPointerDown);
    if (skipBtn) skipBtn.removeEventListener('click', onSkipClick);
    overlay.remove();
    if (triggerComplete && typeof onComplete === 'function') onComplete();
  }

  function startLine(idx) {
    lineIdx = idx;
    charProgress = 0;
    lineCompleteAtMs = 0;
    lastBlipIdx = -1;
    const entry = lines[lineIdx];
    if (!entry) {
      safePlayAudio('./assets/dialogue/dialogueClose.ogg', 0.7);
      cleanup(true);
      return;
    }

    const pData = portraitMap.get(entry.portrait);
    const side = pData?.cfg?.dialogue_pos || 'left';
    const boxType = entry.boxState === 'angry' ? 'angry' : 'normal';
    const centerPrefix = side === 'center' ? 'center-' : '';
    const nextKey = entry.portrait + ':' + side;

    if (nextKey !== lastSpeakerKey || side !== lastSpeakerSide || lineIdx === 0) {
      bubbleAnim = centerPrefix + boxType + 'Open';
      bubbleFrameIdx = 0;
      bubbleFrameTimer = 0;
    } else if (boxType === 'angry') {
      bubbleAnim = centerPrefix + 'angryOpen';
      bubbleFrameIdx = 0;
      bubbleFrameTimer = 0;
    } else {
      bubbleAnim = centerPrefix + boxType;
    }
    lastSpeakerSide = side;
    lastSpeakerKey = nextKey;

    if (boxType === 'angry' && config.angrySfx) {
      safePlayAudio(config.angrySfx, 0.7);
    }

    stopAudioEl(voiceEl);
    voiceEl = null;
    if (config.voiceLineBasePath) {
      const ext = config.voiceLineExt || 'mp3';
      voiceEl = safePlayAudio(`${config.voiceLineBasePath}${lineIdx + 1}.${ext}`, config.voiceVolume ?? 0.95, false);
    }
  }

  function advanceInput() {
    if (disposed || !ready) return;
    if (performance.now() - startWall < guardMs) return;
    const entry = lines[lineIdx];
    if (!entry) {
      cleanup(true);
      return;
    }
    const text = String(entry.text || '');
    if (charProgress < text.length) {
      charProgress = text.length;
      lineCompleteAtMs = elapsedMs;
      return;
    }
    safePlayAudio('./assets/dialogue/dialogueClose.ogg', 0.55);
    startLine(lineIdx + 1);
  }

  function onKeyDown(e) {
    if (disposed || !allowSkip || e.repeat) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      safePlayAudio('./assets/dialogue/dialogueClose.ogg', 0.65);
      cleanup(true);
      return;
    }
    if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyZ') {
      e.preventDefault();
      e.stopPropagation();
      advanceInput();
    }
  }

  function onPointerDown(e) {
    if (skipBtn && e.target === skipBtn) return;
    if (!allowSkip) return;
    advanceInput();
  }

  function onSkipClick(e) {
    e.stopPropagation();
    safePlayAudio('./assets/dialogue/dialogueClose.ogg', 0.65);
    cleanup(true);
  }

  window.addEventListener('keydown', onKeyDown, true);
  overlay.addEventListener('pointerdown', onPointerDown);
  if (skipBtn) skipBtn.addEventListener('click', onSkipClick);

  function wrapText(text, maxWidth) {
    const words = text.split(/\s+/);
    const out = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxWidth && cur) {
        out.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) out.push(cur);
    return out;
  }

  function drawBackground() {
    ctx.fillStyle = config.bgColor || '#09090d';
    ctx.fillRect(0, 0, 1280, 720);
    for (const layer of bgSprites) {
      if (!layer.img) continue;
      if (layer.frame) {
        const fw = layer.frame.frameWidth || layer.frame.width;
        const fh = layer.frame.frameHeight || layer.frame.height;
        const s = layer.cover ? Math.max(1280 / fw, 720 / fh) * 1.04 : (layer.scale || 1);
        const dx = layer.cover ? (1280 - fw * s) / 2 : layer.x;
        const dy = layer.cover ? (720 - fh * s) / 2 : layer.y;
        drawFrame(ctx, layer.img, layer.frame, dx, dy, s, false);
      } else {
        const s = layer.cover ? Math.max(1280 / layer.img.width, 720 / layer.img.height) * 1.04 : (layer.scale || 1);
        const w = layer.img.width * s;
        const h = layer.img.height * s;
        const dx = layer.cover ? (1280 - w) / 2 : layer.x;
        const dy = layer.cover ? (720 - h) / 2 : layer.y;
        ctx.drawImage(layer.img, dx, dy, w, h);
      }
    }
    ctx.fillStyle = config.scrim || 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, 1280, 720);
  }

  function drawPortrait(entry) {
    const pData = portraitMap.get(entry.portrait);
    if (!pData || !pData.atlas) return;
    const animName = entry.expression || 'normal';
    const animCfg = (pData.cfg.animations || []).find((a) => a.anim === animName) || (pData.cfg.animations || [])[0];
    const frames = animCfg ? getExactFrames(pData.atlas, animCfg.loop_name || animCfg.idle_name) : pData.atlas.frames;
    if (!frames || frames.length === 0) return;

    const frame = frames[Math.floor((elapsedMs / 1000) * 14) % frames.length];
    const rawH = Math.max(1, frame.frameHeight || frame.height);
    const rawW = Math.max(1, frame.frameWidth || frame.width);
    const side = pData.cfg.dialogue_pos || 'left';
    const targetH = Number(config.portraitTargetHeight) || (side === 'right' ? 235 : 290);
    const scale = (targetH / rawH) * (Number(pData.cfg.scale) || 1);
    const drawW = rawW * scale;
    const drawH = rawH * scale;
    const off = animCfg?.idle_offsets || [0, 0];
    const basePos = pData.cfg.position || [0, 0];

    let px = 140;
    if (side === 'right') px = 1140 - drawW;
    else if (side === 'center') px = 640 - drawW / 2;
    px += (basePos[0] - off[0]) * 0.4;
    const py = 472 - drawH + (basePos[1] - off[1]) * 0.3;
    drawFrame(ctx, pData.atlas.image, frame, px, py, scale, false);
  }

  function getBubbleFrames() {
    let prefix = boxAnims[bubbleAnim] || boxAnims.normal;
    let bFrames = getExactFrames(bubbleAtlas, prefix);
    if (bFrames.length === 0) {
      const fallbackKey = bubbleAnim.endsWith('Open') ? 'normalOpen' : 'normal';
      bFrames = getExactFrames(bubbleAtlas, boxAnims[fallbackKey]);
    }
    return bFrames;
  }

  function renderFrame(ts) {
    if (disposed) return;
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    elapsedMs += dt * 1000;

    if (allowSkip && performance.now() - startWall >= guardMs) hint.style.opacity = '1';

    drawBackground();

    if (ready && lines[lineIdx]) {
      const entry = lines[lineIdx];
      const text = String(entry.text || '');
      const speedSec = Math.max(0.012, Number(entry.speed) || 0.04);
      const prevChars = Math.floor(charProgress);
      if (charProgress < text.length) {
        charProgress = Math.min(text.length, charProgress + dt / speedSec);
        const curChars = Math.floor(charProgress);
        if (!config.voiceLineBasePath && curChars > prevChars && curChars > lastBlipIdx && text[curChars - 1] && text[curChars - 1].trim()) {
          lastBlipIdx = curChars;
          const blip = (config.speakerBlips && config.speakerBlips[entry.portrait]) || './assets/dialogue/dialogue.ogg';
          safePlayAudio(blip, 0.35);
        }
        if (charProgress >= text.length && !lineCompleteAtMs) lineCompleteAtMs = elapsedMs;
      } else if (autoAdvance && lineCompleteAtMs) {
        const waitMs = Math.max(autoAdvanceBaseMs, text.length * 45);
        if (elapsedMs - lineCompleteAtMs >= waitMs) {
          startLine(lineIdx + 1);
          if (disposed) return;
        }
      }

      drawPortrait(entry);

      const isAngry = entry.boxState === 'angry';
      const shakeX = isAngry ? (Math.random() - 0.5) * 9 : 0;
      const shakeY = isAngry ? (Math.random() - 0.5) * 9 : 0;

      const bFrames = getBubbleFrames();
      if (bFrames.length > 0) {
        bubbleFrameTimer += dt;
        const step = 1 / 24;
        if (bubbleFrameTimer >= step) {
          bubbleFrameTimer -= step;
          if (bubbleAnim.endsWith('Open')) {
            if (bubbleFrameIdx < bFrames.length - 1) bubbleFrameIdx++;
            else {
              bubbleAnim = bubbleAnim.slice(0, -4);
              bubbleFrameIdx = 0;
            }
          } else {
            bubbleFrameIdx = (bubbleFrameIdx + 1) % bFrames.length;
          }
        }
        const bf = bFrames[Math.min(bubbleFrameIdx, bFrames.length - 1)];
        const bScale = 0.9;
        const bw = (bf.frameWidth || bf.width) * bScale;
        const bx = (1280 - bw) / 2 + shakeX;
        const by = 415 + shakeY;
        const flipBubble = (portraitMap.get(entry.portrait)?.cfg?.dialogue_pos || 'left') === 'right';
        if (flipBubble && !bubbleAnim.startsWith('center-')) {
          drawFrame(ctx, bubbleAtlas.image, bf, bx + bw, by, bScale, true);
        } else {
          drawFrame(ctx, bubbleAtlas.image, bf, bx, by, bScale, false);
        }
      } else {
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = isAngry ? '#cc0022' : '#000';
        ctx.lineWidth = 8;
        ctx.fillRect(100 + shakeX, 455 + shakeY, 1080, 215);
        ctx.strokeRect(100 + shakeX, 455 + shakeY, 1080, 215);
      }

      const label = (config.speakerLabels && config.speakerLabels[entry.portrait]) || entry.portrait || '';
      if (label) {
        ctx.font = `700 22px "${FONT_FAMILY}", monospace`;
        ctx.fillStyle = isAngry ? '#c20020' : '#111';
        ctx.fillText(label.toUpperCase(), 155 + shakeX, 502 + shakeY);
      }

      const visible = text.slice(0, Math.floor(charProgress));
      ctx.font = `700 32px "${FONT_FAMILY}", monospace`;
      ctx.fillStyle = isAngry ? '#8a0014' : '#000';
      const wrapped = wrapText(visible, 960);
      wrapped.slice(0, 4).forEach((ln, i) => {
        ctx.fillText(ln, 155 + shakeX, 548 + i * 38 + shakeY);
      });
    }

    rafId = requestAnimationFrame(renderFrame);
  }

  (async () => {
    await ensureDialogueFont();
    if (disposed) return;

    const bubbleXml = config.bubbleXml || './assets/dialogue/speech_bubble.xml';
    const bubbleImg = config.bubbleImg || './assets/dialogue/speech_bubble.png';

    const [dlgJson, dlgTxt, sbAtlas] = await Promise.all([
      config.dialogueUrl ? fetch(config.dialogueUrl).then((r) => (r.ok ? r.json() : null)).catch(() => null) : Promise.resolve(null),
      config.dialogueTxtUrl ? fetch(config.dialogueTxtUrl).then((r) => (r.ok ? r.text() : null)).catch(() => null) : Promise.resolve(null),
      loadRawSparrow(bubbleXml, bubbleImg),
    ]);
    if (disposed) return;

    bubbleAtlas = sbAtlas;
    if (Array.isArray(config.lines)) lines = config.lines;
    else if (dlgTxt) lines = parseClassicDialogueTxt(dlgTxt, config);
    else if (Array.isArray(dlgJson?.dialogue)) lines = dlgJson.dialogue;
    else lines = [];

    if (lines.length === 0) {
      cleanup(true);
      return;
    }

    if (Array.isArray(config.backdropLayers)) {
      const loadedBg = await Promise.all(config.backdropLayers.map(async (l) => {
        if (l.xml) {
          const a = await loadRawSparrow(l.xml, l.img);
          if (!a) return null;
          const matchPrefix = l.prefix ? getExactFrames(a, l.prefix) : a.frames;
          return { img: a.image, frame: matchPrefix[0] || a.frames[0], x: l.x || 0, y: l.y || 0, scale: l.scale || 1, cover: Boolean(l.cover) };
        }
        const img = await loadRawImage(l.img);
        return img ? { img, frame: null, x: l.x || 0, y: l.y || 0, scale: l.scale || 1, cover: Boolean(l.cover) } : null;
      }));
      if (disposed) return;
      bgSprites = loadedBg.filter(Boolean);
    }

    const portraitDir = config.portraitDir || './assets/dialogue/whitty';
    const uniquePortraits = Array.from(new Set(lines.map((l) => l.portrait).filter(Boolean)));
    await Promise.all(uniquePortraits.map(async (key) => {
      try {
        const res = await fetch(`${portraitDir}/${key}.json`);
        if (!res.ok) return;
        const cfg = await res.json();
        const sheetName = cfg.image || key;
        const atlas = await loadRawSparrow(`${portraitDir}/${sheetName}.xml`, `${portraitDir}/${sheetName}.png`);
        if (atlas) portraitMap.set(key, { cfg, atlas });
      } catch {}
    }));
    if (disposed) return;

    if (config.musicSrc) {
      musicEl = safePlayAudio(config.musicSrc, config.musicVolume ?? 0.4, true);
    }

    ready = true;
    startLine(0);
    if (!disposed) rafId = requestAnimationFrame(renderFrame);
  })();

  return cleanup;
}
