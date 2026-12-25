// Classic VS Whitty in-engine Sparrow cutscenes (matching PlayState.hx frame triggers)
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
  return atlas.frames
    .filter((f) => f.name.replace(/\d+$/, '').trim().toLowerCase() === target)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

function getFirstMatchingFrames(atlas, prefixes) {
  for (const p of prefixes) {
    const fr = getExactFrames(atlas, p);
    if (fr.length > 0) return fr;
  }
  return atlas ? atlas.frames : [];
}

function drawFrame(ctx, image, f, x, y, scale = 1) {
  if (!image || !f) return;
  ctx.save();
  ctx.translate(x, y);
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

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}

export function playWhittyCutscene(kind, onComplete, options = {}) {
  const allowSkip = options.allowSkip !== false;
  const host = document.fullscreenElement || document.body;

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden;touch-action:manipulation;user-select:none;';

  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  canvas.style.cssText = 'width:100%;height:100%;max-width:100vw;max-height:100vh;object-fit:contain;display:block;';
  overlay.appendChild(canvas);

  const hint = document.createElement('div');
  hint.style.cssText = 'position:fixed;right:18px;bottom:14px;font:700 13px/1 monospace;color:rgba(255,255,255,0.75);text-shadow:0 2px 4px #000;letter-spacing:0.06em;pointer-events:none;opacity:0;transition:opacity 0.25s;';
  hint.textContent = allowSkip ? 'ENTER / ESC / TAP TO SKIP' : '';
  overlay.appendChild(hint);

  let skipBtn = null;
  if (allowSkip) {
    skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.textContent = 'SKIP';
    skipBtn.style.cssText = 'position:fixed;top:14px;right:16px;padding:7px 14px;border:2px solid rgba(255,255,255,0.55);border-radius:6px;background:rgba(0,0,0,0.65);color:#fff;font:700 13px/1 monospace;letter-spacing:0.08em;cursor:pointer;';
    overlay.appendChild(skipBtn);
  }

  host.appendChild(overlay);
  const ctx = canvas.getContext('2d');

  let disposed = false;
  let rafId = null;
  let lastTs = 0;
  let t = 0;
  const startWall = performance.now();
  const guardMs = 700;
  const activeAudios = new Map();
  const firedCues = new Set();

  const playCue = (key, url, vol = 0.85, loop = false) => {
    if (firedCues.has(key)) return;
    firedCues.add(key);
    try {
      const a = new Audio(new URL(url, document.baseURI).href);
      a.volume = Math.max(0, Math.min(1, vol));
      a.loop = loop;
      a.play().catch(() => {});
      activeAudios.set(key, a);
    } catch {}
  };

  const fadeCue = (key, targetVol) => {
    const a = activeAudios.get(key);
    if (!a) return;
    a.volume = Math.max(0, Math.min(1, targetVol));
  };

  function cleanup(triggerComplete = false) {
    if (disposed) return;
    disposed = true;
    if (rafId !== null) cancelAnimationFrame(rafId);
    for (const a of activeAudios.values()) {
      try { a.pause(); a.currentTime = 0; } catch {}
    }
    activeAudios.clear();
    window.removeEventListener('keydown', onKeyDown, true);
    overlay.removeEventListener('pointerdown', onSkipPointer);
    if (skipBtn) skipBtn.removeEventListener('click', onSkipClick);
    overlay.remove();
    if (triggerComplete && typeof onComplete === 'function') onComplete();
  }

  function trySkip() {
    if (disposed || !allowSkip) return;
    if (performance.now() - startWall < guardMs) return;
    cleanup(true);
  }

  function onKeyDown(e) {
    if (disposed || !allowSkip || e.repeat) return;
    if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      e.stopPropagation();
      trySkip();
    }
  }
  function onSkipPointer(e) {
    if (skipBtn && e.target === skipBtn) return;
    trySkip();
  }
  function onSkipClick(e) {
    e.stopPropagation();
    trySkip();
  }

  window.addEventListener('keydown', onKeyDown, true);
  overlay.addEventListener('pointerdown', onSkipPointer);
  if (skipBtn) skipBtn.addEventListener('click', onSkipClick);

  function drawCover(img, frame, shakeX = 0, shakeY = 0) {
    if (!img) return;
    const sw = frame ? (frame.frameWidth || frame.width) : img.width;
    const sh = frame ? (frame.frameHeight || frame.height) : img.height;
    const scale = Math.max(1280 / sw, 720 / sh) * 1.08;
    const dx = (1280 - sw * scale) / 2 + shakeX;
    const dy = (720 - sh * scale) / 2 + shakeY;
    if (frame) drawFrame(ctx, img, frame, dx, dy, scale);
    else ctx.drawImage(img, dx, dy, sw * scale, sh * scale);
  }

  function drawSpriteBottom(atlas, frames, idx, targetH, cx, bottomY, shakeX = 0, shakeY = 0) {
    if (!atlas || !frames || frames.length === 0) return;
    const f = frames[Math.max(0, Math.min(frames.length - 1, idx))];
    const fh = Math.max(1, f.frameHeight || f.height);
    const fw = Math.max(1, f.frameWidth || f.width);
    const scale = targetH / fh;
    drawFrame(ctx, atlas.image, f, cx - (fw * scale) / 2 + shakeX, bottomY - fh * scale + shakeY, scale);
  }

  (async () => {
    const isBallistic = kind === 'ballistic';

    const [
      wBack, wFront, funneEffect,
      bfAtlas, gfAtlas,
      cutAtlas, ballBgAtlas,
    ] = await Promise.all([
      loadRawImage('./stages/alley/whittyBack.png'),
      loadRawImage('./stages/alley/whittyFront.png'),
      isBallistic ? loadRawImage('./stages/alley-ballistic/thefunnyeffect.png') : Promise.resolve(null),
      loadRawSparrow('./characters/boyfriend/BOYFRIEND.xml', './characters/boyfriend/BOYFRIEND.png'),
      isBallistic ? loadRawSparrow('./characters/whitty/gfWhitty.xml', './characters/whitty/gfWhitty.png') : Promise.resolve(null),
      loadRawSparrow(
        isBallistic ? './cutscenes/whitty/cuttinDeezeBalls.xml' : './cutscenes/whitty/whittyCutscene.xml',
        isBallistic ? './cutscenes/whitty/cuttinDeezeBalls.png' : './cutscenes/whitty/whittyCutscene.png'
      ),
      isBallistic ? loadRawSparrow('./stages/alley-ballistic/ballisticBG.xml', './stages/alley-ballistic/ballisticBG.png') : Promise.resolve(null),
    ]);

    if (disposed) return;

    const bfIdle = getFirstMatchingFrames(bfAtlas, ['BF idle dance', 'BF IDLE', 'idle']);
    const gfLeft = getFirstMatchingFrames(gfAtlas, ['Idle Left']);
    const cutFrames = getExactFrames(cutAtlas, isBallistic ? 'Whitty Ballistic Cutscene' : 'Whitty Cutscene Startup');
    const bgStartup = getExactFrames(ballBgAtlas, 'Background Whitty Startup');
    const bgMoving = getExactFrames(ballBgAtlas, 'Background Whitty Moving');

    const totalFrames = Math.max(1, cutFrames.length);
    const fps = 24;

    function tick(ts) {
      if (disposed) return;
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;
      t += dt;

      if (allowSkip && performance.now() - startWall >= guardMs) hint.style.opacity = '1';

      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, 1280, 720);

      if (!isBallistic) {
        // Classic Lo-Fight cutscene (PlayState.hx: rip@34, fire@41, beepboop@147)
        playCue('city', './assets/sounds/whitty/city.ogg', 0.5, true);

        const animStart = 2.0;
        const animElapsed = Math.max(0, t - animStart);
        const frameIdx = Math.min(totalFrames - 1, Math.floor(animElapsed * fps));

        if (t >= animStart) {
          if (frameIdx >= 34) playCue('rip', './assets/sounds/whitty/rip.ogg', 0.85);
          if (frameIdx >= 41) playCue('fire', './assets/sounds/whitty/fire.ogg', 0.8);
          if (frameIdx >= 147) playCue('beep', './assets/sounds/whitty/beepboop.ogg', 0.9);
        }

        const panProgress = frameIdx >= 147 ? clamp01((frameIdx - 147) / 14) : 0;
        const zoom = 1.12 - panProgress * 0.1;
        const panX = 110 - panProgress * 220;

        ctx.save();
        ctx.translate(640 + panX, 360);
        ctx.scale(zoom, zoom);
        ctx.translate(-640, -360);

        drawCover(wBack, null);
        if (wFront) ctx.drawImage(wFront, -120, 520, 1520, Math.round(wFront.height * (1520 / wFront.width)));
        // Classic PlayState hides GF & shifts BF right during Lo-Fight intro
        drawSpriteBottom(bfAtlas, bfIdle, Math.floor(t * 20) % Math.max(1, bfIdle.length), 255, 1085, 650);
        drawSpriteBottom(cutAtlas, cutFrames, frameIdx, 560, 420, 680);
        ctx.restore();

        const animEnd = animStart + totalFrames / fps;
        let blackA = 0;
        if (t < 1.8) blackA = 1 - clamp01((t - 0.3) / 1.5);
        else if (t >= animEnd) blackA = clamp01((t - animEnd) / 0.65);
        if (blackA > 0) {
          ctx.fillStyle = `rgba(0,0,0,${blackA})`;
          ctx.fillRect(0, 0, 1280, 720);
        }

        if (t >= animEnd + 0.7) {
          cleanup(true);
          return;
        }
      } else {
        // Classic Ballistic cutscene (PlayState.hx: 1.5s hold, micBreak@52, slammin@86, micThrow@87, rumb@123, souljaboyCrank+bgSwap@128, ouchMyToe@158)
        playCue('wind', './assets/sounds/whitty/windLmao.ogg', 0.55, true);

        const animStart = 1.5;
        const animElapsed = Math.max(0, t - animStart);
        const frameIdx = Math.min(totalFrames - 1, Math.floor(animElapsed * fps));
        const animEnd = animStart + totalFrames / fps;

        if (t >= animStart) {
          if (frameIdx >= 52) playCue('mBreak', './assets/sounds/whitty/micBreak.ogg', 0.9);
          if (frameIdx >= 86) playCue('mSlam', './assets/sounds/whitty/slammin.ogg', 0.85);
          if (frameIdx >= 87) playCue('mThrow', './assets/sounds/whitty/micThrow.ogg', 0.8);
          if (frameIdx >= 123) playCue('rumb', './assets/sounds/whitty/rumb.ogg', 0.85);
          if (frameIdx >= 128) playCue('crank', './assets/sounds/whitty/souljaboyCrank.ogg', 0.85);
          if (frameIdx >= 158) playCue('toe', './assets/sounds/whitty/ouchMyToe.ogg', 0.9);
        }

        let shakeAmp = 0;
        if (frameIdx >= 158 && t < animEnd + 0.25) shakeAmp = 28;
        else if (frameIdx >= 128 && t < animEnd + 0.25) shakeAmp = 11;
        const sx = shakeAmp ? (Math.random() - 0.5) * shakeAmp : 0;
        const sy = shakeAmp ? (Math.random() - 0.5) * shakeAmp : 0;

        const swappedBg = t >= animStart && frameIdx >= 128;
        if (swappedBg && ballBgAtlas && (bgStartup.length > 0 || bgMoving.length > 0)) {
          const sinceSwap = (frameIdx - 128) / fps;
          const startupDur = bgStartup.length / fps;
          if (bgStartup.length > 0 && sinceSwap < startupDur && t < animEnd + 0.25) {
            const sIdx = Math.min(bgStartup.length - 1, Math.floor(sinceSwap * fps));
            drawCover(ballBgAtlas.image, bgStartup[sIdx], sx, sy);
          } else if (bgMoving.length > 0) {
            const mIdx = Math.floor(t * 16) % bgMoving.length;
            drawCover(ballBgAtlas.image, bgMoving[mIdx], sx, sy);
          }
        } else {
          drawCover(wBack, null, sx, sy);
          if (wFront) ctx.drawImage(wFront, -120 + sx * 1.1, 520 + sy * 1.1, 1520, Math.round(wFront.height * (1520 / wFront.width)));
        }

        drawSpriteBottom(gfAtlas, gfLeft, Math.floor(t * 12) % Math.max(1, gfLeft.length), 335, 760, 610, sx * 0.6, sy * 0.6);
        drawSpriteBottom(bfAtlas, bfIdle, Math.floor(t * 20) % Math.max(1, bfIdle.length), 245, 1020, 650, sx * 0.6, sy * 0.6);

        if (t < animEnd + 0.25) {
          drawSpriteBottom(cutAtlas, cutFrames, frameIdx, 580, 440, 680, sx, sy);
        }

        // Classic white flash transition into Ballistic dialogue
        if (t >= animEnd) {
          const post = t - animEnd;
          let whiteA = 0;
          if (post < 0.25) whiteA = clamp01(post / 0.25);
          else if (post < 0.35) {
            whiteA = 1;
            fadeCue('toe', 0.2);
          } else {
            whiteA = 1 - clamp01((post - 0.35) / 1.0);
            fadeCue('toe', 0.2 * whiteA);
            fadeCue('wind', 0.55 * whiteA);
          }
          if (funneEffect && post >= 0.25) {
            ctx.globalAlpha = 0.55 * (1 - whiteA);
            drawCover(funneEffect, null, 0, 0);
            ctx.globalAlpha = 1;
          }
          if (whiteA > 0) {
            ctx.fillStyle = `rgba(255,255,255,${whiteA})`;
            ctx.fillRect(0, 0, 1280, 720);
          }
          if (post >= 1.4) {
            cleanup(true);
            return;
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
  })();

  return cleanup;
}
