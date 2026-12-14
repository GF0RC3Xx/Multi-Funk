import { drawShadowText } from './game-state.js';
import {
  drawSparrowFrame,
  getAtlasAnimFrames,
  getAtlasAnimFramesMulti,
  getTrimmedFrameCanvas,
} from './asset-loader.js';

// ============================================================================
// 2B. PRE-BAKED ADOBE ANIMATE TEXTUREATLAS RENDERER
// ============================================================================

export class AnimateAtlasRenderer {
  constructor(animJson, spriteJson, spriteImg) {
    this.valid = Boolean(animJson && spriteJson && spriteImg);
    if (!this.valid) return;

    this.spriteImg = spriteImg;
    this.sprites = new Map();
    this.symbols = new Map();
    this.bakedFrames = [];
    this.timelineCache = new Map();

    const spriteList = spriteJson.ATLAS?.SPRITES || [];
    for (const entry of spriteList) {
      const sp = entry.SPRITE || entry;
      if (sp && sp.name) {
        this.sprites.set(sp.name, sp);
      }
    }

    const symDict = animJson.SYMBOL_DICTIONARY?.Symbols || animJson.SD?.S || [];
    for (const sym of symDict) {
      const sName = sym.SYMBOL_name || sym.SN;
      const sTl = sym.TIMELINE || sym.TL;
      if (sName && sTl) this.symbols.set(sName, sTl);
    }

    const animRoot = animJson.ANIMATION || animJson.AN || {};
    this.mainTimeline = animRoot.TIMELINE || animRoot.TL || null;
    this.fps = animJson.metadata?.framerate || animJson.MD?.FRT || 24;
    this.labels = this._extractLabels(this.mainTimeline);
    this._bakeIdleLoop();
  }

  _getLayers(timeline) {
    return timeline?.LAYERS || timeline?.L || [];
  }

  _getFrames(layer) {
    return layer?.Frames || layer?.FR || [];
  }

  _extractLabels(timeline) {
    const map = new Map();
    for (const layer of this._getLayers(timeline)) {
      for (const frame of this._getFrames(layer)) {
        const fname = frame.name || frame.N;
        if (fname) {
          map.set(fname, {
            start: frame.index ?? frame.I ?? 0,
            duration: frame.duration ?? frame.DU ?? 1,
          });
        }
      }
    }
    return map;
  }

  getTotalFrames(timeline = this.mainTimeline) {
    let maxF = 1;
    for (const layer of this._getLayers(timeline)) {
      for (const f of this._getFrames(layer)) {
        const idx = f.index ?? f.I ?? 0;
        const dur = f.duration ?? f.DU ?? 1;
        maxF = Math.max(maxF, idx + dur);
      }
    }
    return maxF;
  }

  _bakeIdleLoop() {
    if (!this.mainTimeline) return;

    let startFrame = 0;
    let span = Math.min(24, this.getTotalFrames());
    let hasReferenceLabel = false;
    for (const [k, v] of this.labels.entries()) {
      const lower = k.toLowerCase();
      if (lower.includes('idle') || lower.includes('dj')) {
        startFrame = v.start;
        span = Math.min(36, Math.max(1, v.duration));
        hasReferenceLabel = true;
        break;
      }
    }
    if (!hasReferenceLabel) {
      for (const name of ['Hey', 'Cheer']) {
        const label = this.labels.get(name);
        if (!label) continue;
        startFrame = label.start;
        span = Math.min(36, Math.max(1, label.duration));
        break;
      }
    }

    const probeSize = 512;
    const probeScale = 0.25;
    const probe = document.createElement('canvas');
    probe.width = probeSize;
    probe.height = probeSize;
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    pctx.translate(probeSize / 2, probeSize / 2);
    pctx.scale(probeScale, probeScale);
    this._renderTimeline(pctx, this.mainTimeline, startFrame, 0);

    const data = pctx.getImageData(0, 0, probeSize, probeSize).data;
    let minX = probeSize;
    let minY = probeSize;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < probeSize; y += 2) {
      for (let x = 0; x < probeSize; x += 2) {
        if (data[(y * probeSize + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    probe.width = 0;
    probe.height = 0;

    const cx = maxX > minX ? ((minX + maxX) / 2 - probeSize / 2) / probeScale : 0;
    const bottomY = maxY > minY ? (maxY - probeSize / 2) / probeScale : 0;
    const rawW = Math.max(200, (maxX - minX) / probeScale + 40);
    const rawH = Math.max(200, (maxY - minY) / probeScale + 40);
    this.centerOffsetX = cx;
    this.bottomOffsetY = bottomY;
    this.width = rawW;
    this.height = rawH;

    this._idleStartFrame = startFrame;
    this._idleSpan = Math.min(24, Math.max(1, span));
    this._idleOutSize = 360;
    this._idleFitScale = Math.min((this._idleOutSize - 12) / rawW, (this._idleOutSize - 12) / rawH);
    this.bakedFrames = new Array(this._idleSpan).fill(null);
  }

  _getBakedIdleFrame(idx) {
    if (this.bakedFrames[idx]) return this.bakedFrames[idx];
    const outSize = this._idleOutSize;
    const fitScale = this._idleFitScale;
    const frameCanvas = document.createElement('canvas');
    frameCanvas.width = outSize;
    frameCanvas.height = outSize;
    const fctx = frameCanvas.getContext('2d');
    fctx.translate(outSize / 2 - this.centerOffsetX * fitScale, outSize - 6 - this.bottomOffsetY * fitScale);
    fctx.scale(fitScale, fitScale);
    this._renderTimeline(fctx, this.mainTimeline, this._idleStartFrame + idx, 0);
    this.bakedFrames[idx] = frameCanvas;
    return frameCanvas;
  }

  drawAtBottomCenter(ctx, targetCenterX, targetBottomY, desiredHeight, timeSec = 0) {
    if (!this.valid || this.bakedFrames.length === 0) return;
    const idx = Math.floor(timeSec * this.fps) % this.bakedFrames.length;
    const img = this._getBakedIdleFrame(idx);
    const scale = desiredHeight / img.height;
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, targetCenterX - dw / 2, targetBottomY - dh, dw, dh);
  }

  drawTimelineLabel(ctx, labelName, frameOffset, x, bottomY, scale = 1, flipX = false) {
    if (!this.valid || !this.mainTimeline) return;
    const label = this.labels.get(labelName);
    if (!label) return;

    const localFrame = Math.max(0, Math.min(label.duration - 1, Math.floor(frameOffset)));
    const cacheKey = `${labelName}:${localFrame}`;
    let entry = this.timelineCache.get(cacheKey);
    if (!entry) {
      const pad = 40;
      const isMobileRender = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
      const maxCacheDim = isMobileRender ? 512 : 1024;
      const cw = Math.min(maxCacheDim, Math.max(256, Math.ceil((this.width || 512) + pad * 2)));
      const ch = Math.min(maxCacheDim, Math.max(256, Math.ceil((this.height || 512) + pad * 2)));
      const anchorX = cw / 2;
      const anchorY = ch - pad;
      const off = document.createElement('canvas');
      off.width = cw;
      off.height = ch;
      const octx = off.getContext('2d');
      octx.translate(anchorX - this.centerOffsetX, anchorY - this.bottomOffsetY);
      this._renderTimeline(octx, this.mainTimeline, label.start + localFrame, 0);
      entry = { canvas: off, anchorX, anchorY };
      if (this.timelineCache.size >= (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ? 16 : 64)) {
        const oldestKey = this.timelineCache.keys().next().value;
        const oldest = this.timelineCache.get(oldestKey);
        if (oldest?.canvas) { oldest.canvas.width = 0; oldest.canvas.height = 0; }
        this.timelineCache.delete(oldestKey);
      }
      this.timelineCache.set(cacheKey, entry);
    }

    ctx.save();
    ctx.translate(x, bottomY);
    ctx.scale(flipX ? -scale : scale, scale);
    ctx.drawImage(entry.canvas, -entry.anchorX, -entry.anchorY);
    ctx.restore();
  }

  _renderTimeline(ctx, timeline, frameIdx, depth) {
    if (!timeline || depth > 8) return;
    const layers = this._getLayers(timeline);

    for (let l = layers.length - 1; l >= 0; l--) {
      const frames = this._getFrames(layers[l]);
      let activeFrame = null;

      for (const f of frames) {
        const idx = f.index ?? f.I ?? 0;
        const dur = f.duration ?? f.DU ?? 1;
        if (frameIdx >= idx && frameIdx < idx + dur) {
          activeFrame = f;
          break;
        }
      }

      if (!activeFrame) continue;
      const elements = activeFrame.elements || activeFrame.E || [];
      const localOffset = frameIdx - (activeFrame.index ?? activeFrame.I ?? 0);

      for (const el of elements) {
        const asi = el.ATLAS_SPRITE_instance || el.ASI;
        const si = el.SYMBOL_Instance || el.SI;
        if (asi) {
          this._drawSpriteInstance(ctx, asi);
        } else if (si) {
          this._drawSymbolInstance(ctx, si, localOffset, depth);
        }
      }
    }
  }

  _applyMatrix(ctx, m) {
    if (!m) return;
    if (Array.isArray(m)) {
      if (m.length >= 16) ctx.transform(m[0], m[1], m[4], m[5], m[12], m[13]);
      else if (m.length >= 6) ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
    } else if (typeof m.m00 === 'number') {
      ctx.transform(m.m00, m.m01, m.m10, m.m11, m.m30, m.m31);
    } else if (typeof m.a === 'number') {
      ctx.transform(m.a, m.b, m.c, m.d, m.tx, m.ty);
    }
  }

  _drawSpriteInstance(ctx, inst) {
    const spName = inst.name || inst.N;
    const sp = this.sprites.get(spName);
    if (!sp) return;

    ctx.save();
    this._applyMatrix(ctx, inst.Matrix3D || inst.Matrix || inst.M3D || inst.MX);

    if (sp.rotated) {
      ctx.translate(0, sp.w);
      ctx.rotate(-Math.PI / 2);
      ctx.drawImage(this.spriteImg, sp.x, sp.y, sp.w, sp.h, 0, 0, sp.w, sp.h);
    } else {
      ctx.drawImage(this.spriteImg, sp.x, sp.y, sp.w, sp.h, 0, 0, sp.w, sp.h);
    }
    ctx.restore();
  }

  _drawSymbolInstance(ctx, inst, localOffset, depth) {
    const symName = inst.SYMBOL_name || inst.SN;
    const symTimeline = this.symbols.get(symName);
    if (!symTimeline) return;

    const symLen = this.getTotalFrames(symTimeline);
    const firstFrame = inst.firstFrame ?? inst.FF ?? 0;
    const loopType = inst.loop || inst.LP || 'LP';

    let targetFrame = firstFrame;
    if (loopType === 'LP') {
      targetFrame = (firstFrame + localOffset) % Math.max(1, symLen);
    } else if (loopType === 'PO') {
      targetFrame = Math.min(symLen - 1, firstFrame + localOffset);
    }

    ctx.save();
    this._applyMatrix(ctx, inst.Matrix3D || inst.Matrix || inst.M3D || inst.MX);
    const alphaMult = inst.color?.alphaMultiplier ?? inst.C?.AM;
    if (typeof alphaMult === 'number') {
      ctx.globalAlpha *= alphaMult;
    }
    this._renderTimeline(ctx, symTimeline, targetFrame, depth + 1);
    ctx.restore();
  }
}

// ============================================================================
// 2C. FNF BOLD ALPHABET BITMAP RENDERER
// ============================================================================

export class FNFAlphabetRenderer {
  constructor(atlas) {
    this.atlas = atlas;
    this.glyphs = new Map();
    if (atlas) this._indexGlyphs();
  }

  _exactFrames(prefix) {
    if (!this.atlas || !Array.isArray(this.atlas.frames)) return [];
    const target = prefix.trim();
    const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`^${escaped}(?:\\s+instance\\s+1)?\\s*\\d*$`, 'i');
    return this.atlas.frames
      .filter((f) => {
        const name = (f.name || '').trim();
        return name.toLowerCase() === target.toLowerCase() || re.test(name);
      })
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }

  _firstAvailable(prefixes) {
    for (const prefix of prefixes) {
      const frames = this._exactFrames(prefix);
      if (frames.length > 0) return frames;
    }
    return [];
  }

  _indexGlyphs() {
    for (let code = 65; code <= 90; code++) {
      const upper = String.fromCharCode(code);
      const lower = upper.toLowerCase();
      const frames = this._firstAvailable([`${lower} bold`, `${upper} bold`]);
      if (frames.length > 0) this.glyphs.set(upper, frames);
    }
    for (let d = 0; d <= 9; d++) {
      const ch = String(d);
      const frames = this._firstAvailable([`${ch} bold`, ch]);
      if (frames.length > 0) this.glyphs.set(ch, frames);
    }
    const symbolMap = {
      '!': ['exclamation bold', 'exclamation point', '! bold'],
      '?': ['question bold', 'question mark', '? bold'],
      '.': ['period bold', 'period', '. bold'],
      ',': ['comma bold', 'comma', ', bold'],
      "'": ['apostrophe bold', 'apostrophe'],
      '"': ['quote bold', 'start quote bold', 'end quote bold'],
      '-': ['- bold', 'dash bold', '-'],
      '+': ['+ bold', '+'],
      ':': [': bold', ':'],
      ';': ['; bold', ';'],
      '&': ['& bold', 'amp bold', 'amp'],
      '%': ['% bold', '%'],
      '(': ['( bold', '('],
      ')': [') bold', ')'],
      '[': ['[ bold', '['],
      ']': ['] bold', ']'],
      '{': ['{ bold', '{'],
      '}': ['} bold', '}'],
      '<': ['< bold', '<'],
      '>': ['> bold', '>'],
      '@': ['@ bold', '@'],
      '^': ['^ bold', '^'],
      '_': ['_ bold', '_'],
      '*': ['* bold', 'bullet bold', '*'],
      '#': ['# bold', 'hashtag'],
      '$': ['$ bold', 'dollarsign'],
      '/': ['forward slash bold', 'forward slash'],
      '\\': ['back slash bold', 'back slash'],
      '|': ['| bold', '|'],
      '~': ['~ bold', '~'],
    };
    for (const [ch, prefixes] of Object.entries(symbolMap)) {
      const frames = this._firstAvailable(prefixes);
      if (frames.length > 0) this.glyphs.set(ch, frames);
    }
  }

  measureWidth(text, scale = 0.75) {
    if (!this.atlas || this.glyphs.size === 0) return text.length * 34 * scale;
    let total = 0;
    for (const rawCh of text.toUpperCase()) {
      if (rawCh === ' ') {
        total += 28 * scale;
        continue;
      }
      const frames = this.glyphs.get(rawCh);
      total += (frames && frames[0]) ? (frames[0].frameWidth + 2) * scale : 28 * scale;
    }
    return total;
  }

  drawText(ctx, text, x, y, options = {}) {
    const {
      scale = 0.75,
      align = 'left',
      timeNow = 0,
      alpha = 1,
      fallbackFont = 'bold 42px "VCR OSD Mono", "Segoe UI", sans-serif',
      fallbackColor = '#FFFFFF',
    } = options;

    ctx.save();
    if (alpha !== 1) ctx.globalAlpha = alpha;

    const drawCanvasGlyph = (str, gx, gy, textAlign) => {
      ctx.textAlign = textAlign;
      ctx.font = `bold ${Math.round(54 * scale)}px "VCR OSD Mono", "Segoe UI", sans-serif`;
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(4, Math.round(8 * scale));
      ctx.strokeStyle = '#000000';
      ctx.strokeText(str, gx, gy);
      ctx.fillStyle = fallbackColor;
      ctx.fillText(str, gx, gy);
    };

    if (!this.atlas || this.glyphs.size === 0) {
      drawCanvasGlyph(text, x, y + 44 * scale, align);
      ctx.restore();
      return;
    }

    const upper = text.toUpperCase();
    const totalW = this.measureWidth(upper, scale);
    let cursorX = x;
    if (align === 'center') cursorX = x - totalW / 2;
    else if (align === 'right') cursorX = x - totalW;

    const frameStep = Math.floor(timeNow / 80);

    for (let i = 0; i < upper.length; i++) {
      const ch = upper[i];
      if (ch === ' ') {
        cursorX += 28 * scale;
        continue;
      }

      const frames = this.glyphs.get(ch);
      if (frames && frames.length > 0) {
        const frame = frames[(frameStep + i) % frames.length];
        const charH = frame.frameHeight * scale;
        const yOffset = (68 * scale - charH) * 0.5;
        drawSparrowFrame(ctx, this.atlas, frame, cursorX, y + yOffset, { scale });
        cursorX += (frame.frameWidth + 2) * scale;
      } else {
        drawCanvasGlyph(ch, cursorX, y + 46 * scale, 'left');
        cursorX += 26 * scale;
      }
    }

    ctx.restore();
  }
}
export class StageCamera {
  constructor(scrollX, scrollY, zoom) {
    this.verticalBounds = null;
    this.reset(scrollX, scrollY, zoom);
  }

  reset(scrollX, scrollY, zoom) {
    this.scrollX = scrollX;
    this.scrollY = this.clampY(scrollY);
    this.targetScrollX = scrollX;
    this.targetScrollY = this.clampY(scrollY);
    this.zoom = zoom;
    this.targetZoom = zoom;
    this.focusTween = null;
    this.zoomTween = null;
    this.eventFocusActive = false;
    this.bopIntensity = 1;
    this.bopRate = 4;
    this.bopConfigured = false;
    this.bopOffset = 0;
  }

  clampY(y) {
    if (!this.verticalBounds || !Number.isFinite(y)) return y;
    return Math.max(this.verticalBounds.minY, Math.min(this.verticalBounds.maxY, y));
  }

  setVerticalBounds(bounds) {
    const minY = Number(bounds?.minY);
    const maxY = Number(bounds?.maxY);
    this.verticalBounds = Number.isFinite(minY) && Number.isFinite(maxY) && maxY >= minY
      ? { minY, maxY }
      : null;
    this.scrollY = this.clampY(this.scrollY);
    this.targetScrollY = this.clampY(this.targetScrollY);
    if (this.focusTween) {
      this.focusTween.fromY = this.clampY(this.focusTween.fromY);
      this.focusTween.toY = this.clampY(this.focusTween.toY);
    }
  }

  get drawZoom() {
    return this.zoom + this.bopOffset;
  }

  setFocus(x, y, duration = 0) {
    this.eventFocusActive = true;
    this.targetScrollX = x;
    this.targetScrollY = this.clampY(y);
    this.focusTween = duration > 0
      ? {
          fromX: this.scrollX,
          fromY: this.scrollY,
          toX: x,
          toY: this.targetScrollY,
          elapsed: 0,
          duration,
        }
      : null;
    if (!this.focusTween) {
      this.scrollX = x;
      this.scrollY = this.targetScrollY;
    }
  }

  setZoom(zoom, duration = 0) {
    this.targetZoom = zoom;
    this.zoomTween = duration > 0
      ? {
          from: this.zoom,
          to: zoom,
          elapsed: 0,
          duration,
        }
      : null;
    if (!this.zoomTween) this.zoom = zoom;
  }

  setBop(intensity, rate) {
    this.bopIntensity = Number.isFinite(intensity) ? Math.max(0, intensity) : 0;
    this.bopRate = Number.isFinite(rate) ? Math.max(0, Math.round(rate)) : this.bopRate;
    this.bopConfigured = true;
  }

  pulseBop(beat) {
    if (!this.bopConfigured || this.bopRate < 1) return;
    const phase = Math.floor(this.bopRate / 2);
    if (beat % this.bopRate !== phase) return;
    this.bopOffset = this.bopIntensity * 0.015;
  }

  update(dt) {
    const safeDt = Math.max(0, Number(dt) || 0);
    if (this.focusTween) {
      this.focusTween.elapsed += safeDt;
      const progress = Math.min(1, this.focusTween.elapsed / this.focusTween.duration);
      const eased = progress * progress * (3 - 2 * progress);
      this.scrollX = this.focusTween.fromX + (this.focusTween.toX - this.focusTween.fromX) * eased;
      this.scrollY = this.focusTween.fromY + (this.focusTween.toY - this.focusTween.fromY) * eased;
      if (progress === 1) this.focusTween = null;
    } else {
      const follow = 1 - Math.exp(-4.5 * safeDt);
      this.scrollX += (this.targetScrollX - this.scrollX) * follow;
      this.scrollY += (this.targetScrollY - this.scrollY) * follow;
    }
    this.scrollY = this.clampY(this.scrollY);
    this.targetScrollY = this.clampY(this.targetScrollY);

    if (this.zoomTween) {
      this.zoomTween.elapsed += safeDt;
      const progress = Math.min(1, this.zoomTween.elapsed / this.zoomTween.duration);
      const eased = progress * progress * (3 - 2 * progress);
      this.zoom = this.zoomTween.from + (this.zoomTween.to - this.zoomTween.from) * eased;
      if (progress === 1) this.zoomTween = null;
    } else {
      this.zoom += (this.targetZoom - this.zoom) * (1 - Math.exp(-5 * safeDt));
    }

    this.bopOffset *= Math.exp(-8 * safeDt);
  }
}

export class PhillyStreetsRenderer {
  constructor(props) {
    this.props = [...props].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));
    this.hasVisualAssets = this.props.some((prop) => prop.image || prop.atlas);
  }

  draw(ctx, cameraX, cameraY, timeSeconds) {
    for (const prop of this.props) {
      const position = Array.isArray(prop.position) ? prop.position : [0, 0];
      const scale = Array.isArray(prop.scale) ? prop.scale : [1, 1];
      const scroll = Array.isArray(prop.scroll) ? prop.scroll : [1, 1];
      const x = position[0] - cameraX * (Number(scroll[0]) || 0);
      const y = position[1] - cameraY * (Number(scroll[1]) || 0);
      const scaleX = Number(scale[0]) || 1;
      const scaleY = Number(scale[1]) || scaleX;
      const alpha = Number.isFinite(Number(prop.alpha)) ? Number(prop.alpha) : 1;
      if (alpha <= 0) continue;

      ctx.save();
      ctx.translate(x, y);
      if (prop.angle) ctx.rotate((Number(prop.angle) * Math.PI) / 180);

      if (typeof prop.assetPath === 'string' && prop.assetPath.startsWith('#')) {
        ctx.globalAlpha *= alpha;
        ctx.fillStyle = prop.assetPath;
        ctx.fillRect(0, 0, scaleX, scaleY);
        ctx.restore();
        continue;
      }

      const animation = Array.isArray(prop.animations) ? prop.animations[0] : null;
      const frames = prop.frames || [];
      const frame = frames.length > 0
        ? frames[Math.floor(timeSeconds * (Number(animation?.frameRate) || 24)) % frames.length]
        : null;
      const flipX = Boolean(prop.flipX || animation?.flipX);

      if (prop.atlas && frame) {
        drawSparrowFrame(ctx, prop.atlas, frame, 0, 0, {
          scale: scaleX,
          flipX,
          alpha,
        });
      } else if (prop.image) {
        ctx.globalAlpha *= alpha;
        if (flipX) {
          ctx.translate(prop.image.width * scaleX, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(prop.image, 0, 0, prop.image.width * scaleX, prop.image.height * scaleY);
      }

      ctx.restore();
    }
  }
}

// ============================================================================
// 3. UNIVERSAL CHARACTER CONTROLLER (PSYCH ENGINE + V-SLICE JSON SUPPORT)
// ============================================================================

export class FNFCharacter {
  constructor(charJson, atlas, stagePosition, options = {}) {
    const {
      isPlayer = true,
      swapLeftRight = false,
      pixelArt = false,
      useRawStagePos = false,
      forceFlipX = null,
      anchorBottomCenter = false,
      groundY = null,
      fallbackAnims = null,
      animationRenderer = null,
    } = options;

    this.data = charJson || {};
    this.atlas = atlas;
    this.isPlayer = isPlayer;
    this.swapLeftRight = swapLeftRight;
    this.pixelArt = pixelArt || Boolean(this.data.no_antialiasing);
    this.scale = this.data.scale || 1;
    this.fallbackAnims = fallbackAnims;
    this.anchorBottomCenter = anchorBottomCenter;
    this.animationRenderer = animationRenderer;

    if (forceFlipX !== null) {
      this.flipX = Boolean(forceFlipX);
    } else {
      const rawFlip = Boolean(this.data.flip_x ?? this.data.flipX);
      this.flipX = isPlayer ? !rawFlip : rawFlip;
    }

    const posArr = Array.isArray(this.data.position)
      ? this.data.position
      : (Array.isArray(this.data.offsets) ? this.data.offsets : [0, 0]);

    if (useRawStagePos) {
      this.x = stagePosition[0];
      this.y = stagePosition[1];
    } else {
      this.x = stagePosition[0] + (posArr[0] || 0);
      this.y = stagePosition[1] + (posArr[1] || 0);
    }

    this.singDuration = this.data.sing_duration || this.data.singTime || 4;
    this.animations = new Map();
    this.currentAnim = null;
    this.frameIndex = 0;
    this.frameTimer = 0;
    this.animFinished = false;
    this.holdTimer = 0;
    this.specialAnim = false;
    this.specialTimer = 0;
    this.danced = false;

    this._buildAnimations();
    if (this.animationRenderer) {
      // Base Sparrow fallback (e.g., regular Pico XML) faces right, whereas V-Slice Animate timelines face left
      if (this.atlas?.usedFallback && this.isPlayer && !this.flipX) {
        for (const anim of this.animations.values()) {
          anim.forceFlipX = true;
        }
        this.swapFallbackLeftRight = true;
      }
      this._addTimelineAnimations();
    }
    this.hasDanceLeftRight = this.animations.has('danceLeft') && this.animations.has('danceRight');
    this.dance(true);

    if (typeof groundY === 'number' && !this.anchorBottomCenter && this.currentAnim && this.currentAnim.frames[0]) {
      const refH = this.currentAnim.frames[0].frameHeight * this.scale;
      this.y = groundY - refH;
    }
  }

  _normalizeAnimList(raw) {
    if (Array.isArray(raw)) return raw;
    if (raw && typeof raw === 'object') {
      return Object.entries(raw).map(([key, val]) => ({
        anim: key,
        ...(typeof val === 'object' && val !== null ? val : { prefix: String(val) }),
      }));
    }
    return [];
  }

  _buildAnimations() {
    let list = this._normalizeAnimList(this.data.animations);
    if (list.length === 0 && Array.isArray(this.fallbackAnims)) {
      list = this.fallbackAnims;
    }

    this._parseAnimEntries(list);

    if (this.animations.size === 0 && Array.isArray(this.fallbackAnims) && list !== this.fallbackAnims) {
      this._parseAnimEntries(this.fallbackAnims);
    }

    if (this.animations.size === 0 && this.atlas && this.atlas.frames.length > 0) {
      const discover = [
        { anim: 'idle', kw: ['idle'] },
        { anim: 'singLEFT', kw: ['left'] },
        { anim: 'singDOWN', kw: ['down'] },
        { anim: 'singUP', kw: ['up'] },
        { anim: 'singRIGHT', kw: ['right'] },
      ];
      for (const item of discover) {
        const matched = this.atlas.frames
          .filter((f) => {
            const lower = f.name.toLowerCase();
            return !lower.includes('miss') && item.kw.some((k) => lower.includes(k));
          })
          .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
        if (matched.length > 0) {
          this.animations.set(item.anim, {
            name: item.anim,
            frames: matched,
            fps: 24,
            loop: false,
            offsets: [0, 0],
          });
        }
      }
    }
  }

  _parseAnimEntries(list) {
    for (const animDef of list) {
      if (!animDef || typeof animDef !== 'object') continue;

      const stateName = animDef.anim || (animDef.prefix ? animDef.name : null);
      const xmlPrefix = animDef.prefix || animDef.name;
      if (!stateName || !xmlPrefix) continue;

      let matched = this.atlas.frames.filter((f) => {
        if (!f.name.startsWith(xmlPrefix)) return false;
        const suffix = f.name.slice(xmlPrefix.length).trim();
        return suffix === '' || /^\d+$/.test(suffix);
      });

      if (matched.length === 0) {
        const lowerPrefix = xmlPrefix.toLowerCase();
        matched = this.atlas.frames.filter((f) => f.name.toLowerCase().startsWith(lowerPrefix));
      }

      matched.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

      const indices = animDef.indices || animDef.frameIndices;
      if (Array.isArray(indices) && indices.length > 0) {
        matched = indices.map((idx) => matched[idx]).filter(Boolean);
      }

      if (matched.length > 0) {
        const fps = animDef.fps || animDef.frameRate || 24;
        const loopFlag = animDef.loop !== undefined ? Boolean(animDef.loop) : Boolean(animDef.looped);
        this.animations.set(stateName, {
          name: stateName,
          frames: matched,
          fps,
          loop: loopFlag,
          offsets: Array.isArray(animDef.offsets) ? animDef.offsets : [0, 0],
        });
      }
    }
  }

  _addTimelineAnimations() {
    for (const animDef of this._normalizeAnimList(this.data.animations)) {
      const animName = animDef.anim || animDef.name;
      const labelName = animDef.prefix || animDef.name;
      if (!animName || !labelName) continue;

      let resolvedLabel = labelName;
      let label = this.animationRenderer.labels.get(labelName);
      if (!label) {
        const match = [...this.animationRenderer.labels.entries()]
          .find(([name]) => name.toLowerCase() === labelName.toLowerCase());
        if (match) {
          [resolvedLabel, label] = match;
        }
      }
      if (!label) continue;

      const frameIndices = animDef.indices || animDef.frameIndices;
      const frameCount = Array.isArray(frameIndices) && frameIndices.length > 0
        ? frameIndices.length
        : label.duration;
      this.animations.set(animName, {
        name: animName,
        frames: Array.from({ length: frameCount }, () => null),
        frameIndices: Array.isArray(frameIndices) ? frameIndices : null,
        fps: animDef.fps || animDef.frameRate || this.animationRenderer.fps,
        loop: animDef.loop !== undefined ? Boolean(animDef.loop) : Boolean(animDef.looped),
        offsets: Array.isArray(animDef.offsets) ? animDef.offsets : [0, 0],
        timelineLabel: resolvedLabel,
      });
    }
  }

  prebakeFrames() {
    if (!this.atlas.useTrimmedCache) return;
    for (const anim of this.animations.values()) {
      for (const frame of anim.frames) {
        if (!frame) continue;
        getTrimmedFrameCanvas(this.atlas, frame);
      }
    }
  }

  _resolveAnimName(animName) {
    if (this.swapLeftRight) {
      if (animName === 'singLEFT') return 'singRIGHT';
      if (animName === 'singRIGHT') return 'singLEFT';
      if (animName === 'singLEFTmiss') return 'singRIGHTmiss';
      if (animName === 'singRIGHTmiss') return 'singLEFTmiss';
    } else if (this.swapFallbackLeftRight) {
      const target = this.animations.get(animName);
      if (target && !target.timelineLabel) {
        if (animName === 'singLEFT') return 'singRIGHT';
        if (animName === 'singRIGHT') return 'singLEFT';
      }
    }
    return animName;
  }

  playAnim(rawAnimName, force = false, isSpecial = false) {
    const animName = this._resolveAnimName(rawAnimName);
    const anim = this.animations.get(animName);
    if (!anim) return;

    if (!force && this.currentAnim && this.currentAnim.name === animName) {
      return;
    }

    this.currentAnim = anim;
    this.frameIndex = 0;
    this.frameTimer = 0;
    this.animFinished = false;
    this.specialAnim = isSpecial;

    if (isSpecial) {
      const animDuration = anim.frames.length / (anim.fps || 24);
      this.specialTimer = Math.max(animDuration, 0.58);
    } else {
      this.specialTimer = 0;
    }

    if (animName.startsWith('sing')) {
      this.holdTimer = 0;
    }
  }

  triggerHey() {
    const heyName = this.animations.has('hey')
      ? 'hey'
      : (this.animations.has('cheer') ? 'cheer' : null);
    if (heyName) this.playAnim(heyName, true, true);
  }

  dance(force = true) {
    if (this.specialAnim && this.specialTimer > 0) return;

    if (
      this.currentAnim &&
      this.currentAnim.name.startsWith('sing') &&
      this.holdTimer < this.singDuration * 0.14
    ) {
      return;
    }

    if (this.hasDanceLeftRight) {
      this.danced = !this.danced;
      this.specialAnim = false;
      this.playAnim(this.danced ? 'danceRight' : 'danceLeft', true);
      return;
    }

    if (this.currentAnim && this.currentAnim.name === 'idle' && !this.animFinished && !force) {
      return;
    }

    this.specialAnim = false;
    this.playAnim('idle', true);
  }

  update(dt, isHoldingKey = false, allowDanceTransitions = true) {
    if (!this.currentAnim) return;

    const frameDuration = 1 / this.currentAnim.fps;
    this.frameTimer += dt;

    while (this.frameTimer >= frameDuration) {
      this.frameTimer -= frameDuration;
      this.frameIndex++;

      if (this.frameIndex >= this.currentAnim.frames.length) {
        this.animFinished = true;
        if (this.currentAnim.loop) {
          this.frameIndex = 0;
        } else {
          this.frameIndex = this.currentAnim.frames.length - 1;
        }
      }
    }

    if (this.specialAnim) {
      this.specialTimer -= dt;
      if (allowDanceTransitions && this.specialTimer <= 0) {
        this.specialAnim = false;
        this.dance(true);
      }
      return;
    }

    if (allowDanceTransitions && this.currentAnim.name.startsWith('sing')) {
      if (isHoldingKey) {
        this.holdTimer = 0;
      } else {
        this.holdTimer += dt;
        const maxHold = this.singDuration * 0.14;
        if (this.holdTimer >= maxHold) {
          this.dance(true);
        }
      }
    }
  }

  draw(ctx, overrideX = null, overrideY = null, overrideScale = null) {
    if (!this.currentAnim) return;
    const s = overrideScale !== null ? overrideScale : this.scale;
    const baseX = overrideX !== null ? overrideX : this.x;
    const baseY = overrideY !== null ? overrideY : this.y;

    if (this.currentAnim.timelineLabel && this.animationRenderer) {
      const [rawOffX, rawOffY] = this.currentAnim.offsets || [0, 0];
      const [baseOffX, baseOffY] = Array.isArray(this.data.offsets) ? this.data.offsets : [0, 0];
      const offX = rawOffX - baseOffX;
      const offY = rawOffY - baseOffY;
      const offsetScale = s / this.scale;
      const signedOffX = this.flipX ? -offX : offX;
      this.animationRenderer.drawTimelineLabel(
        ctx,
        this.currentAnim.timelineLabel,
        this.currentAnim.frameIndices?.[this.frameIndex] ?? this.frameIndex,
        baseX - signedOffX * offsetScale,
        baseY - offY * offsetScale,
        s,
        this.flipX
      );
      return;
    }

    const frame = this.currentAnim.frames[this.frameIndex];
    if (!frame) return;

    const [offX, offY] = this.currentAnim.offsets || [0, 0];
    const effectiveOffX = offX;
    const offsetScale = s / this.scale;

    if (this.anchorBottomCenter) {
      const animFlipX = this.currentAnim.forceFlipX !== undefined ? this.currentAnim.forceFlipX : this.flipX;
      const fullW = frame.frameWidth * s;
      const fullH = frame.frameHeight * s;
      const drawX = baseX - fullW / 2 - effectiveOffX * offsetScale;
      const drawY = baseY - fullH - offY * offsetScale;

      drawSparrowFrame(ctx, this.atlas, frame, drawX, drawY, {
        scale: s,
        flipX: animFlipX,
        center: false,
        pixelArt: this.pixelArt,
      });
      return;
    }

    const drawX = baseX - effectiveOffX * offsetScale;
    const drawY = baseY - offY * offsetScale;

    drawSparrowFrame(ctx, this.atlas, frame, drawX, drawY, {
      scale: s,
      flipX: this.flipX,
      center: false,
      pixelArt: this.pixelArt,
    });
  }
}

