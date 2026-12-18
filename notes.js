import { loadPrefs } from './game-state.js';
import { tintCanvasHSB, tintCanvasThreePart } from './note-colorizer.js';
import { CANVAS_WIDTH } from './game-data.js';
import {
  drawSparrowFrame,
  getAtlasAnimFrames,
} from './asset-loader.js';

// ============================================================================
// 4. NOTE & HOLD RENDERER (4K + 1K-9K MULTI-KEY)
// ============================================================================

const NOTE_DIRS = ['left', 'down', 'up', 'right'];

export const MULTIKEY_PRESETS = {
  1: { lanes: ['E'], animDirs: [2], labels: ['SPACE'] },
  2: { lanes: ['A', 'D'], animDirs: [0, 3], labels: ['LEFT', 'RIGHT'] },
  3: { lanes: ['A', 'E', 'D'], animDirs: [0, 2, 3], labels: ['LEFT', 'SPACE', 'RIGHT'] },
  4: { lanes: ['left', 'down', 'up', 'right'], animDirs: [0, 1, 2, 3], labels: ['LEFT', 'DOWN', 'UP', 'RIGHT'] },
  5: { lanes: ['A', 'B', 'E', 'C', 'D'], animDirs: [0, 1, 2, 2, 3], labels: ['LEFT', 'DOWN', 'SPACE', 'UP', 'RIGHT'] },
  6: { lanes: ['A', 'C', 'D', 'F', 'G', 'I'], animDirs: [0, 2, 3, 0, 1, 3], labels: ['LEFT 1', 'UP 1', 'RIGHT 1', 'LEFT 2', 'DOWN 2', 'RIGHT 2'] },
  7: { lanes: ['A', 'C', 'D', 'E', 'F', 'G', 'I'], animDirs: [0, 2, 3, 2, 0, 1, 3], labels: ['LEFT 1', 'UP 1', 'RIGHT 1', 'SPACE', 'LEFT 2', 'DOWN 2', 'RIGHT 2'] },
  8: { lanes: ['A', 'B', 'C', 'D', 'F', 'G', 'H', 'I'], animDirs: [0, 1, 2, 3, 0, 1, 2, 3], labels: ['LEFT 1', 'DOWN 1', 'UP 1', 'RIGHT 1', 'LEFT 2', 'DOWN 2', 'UP 2', 'RIGHT 2'] },
  9: { lanes: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'], animDirs: [0, 1, 2, 3, 2, 0, 1, 2, 3], labels: ['LEFT 1', 'DOWN 1', 'UP 1', 'RIGHT 1', 'SPACE', 'LEFT 2', 'DOWN 2', 'UP 2', 'RIGHT 2'] },
};

const MK9_CONFIG = {
  A: { note: 'A', static: 'arrowLEFT', press: 'A press', confirm: 'A confirm', hold: 'A hold', tail: 'A tail', colorIdx: 0 },
  B: { note: 'B', static: 'arrowDOWN', press: 'B press', confirm: 'B confirm', hold: 'B hold', tail: 'B tail', colorIdx: 1 },
  C: { note: 'C', static: 'arrowUP', press: 'C press', confirm: 'C confirm', hold: 'C hold', tail: 'C tail', colorIdx: 2 },
  D: { note: 'D', static: 'arrowRIGHT', press: 'D press', confirm: 'D confirm', hold: 'D hold', tail: 'D tail', colorIdx: 3 },
  E: { note: 'E', static: 'arrowSPACE', press: 'E press', confirm: 'E confirm', hold: 'E hold', tail: 'E tail', colorIdx: 2 },
  F: { note: 'F', static: 'arrowLEFT', press: 'F press', confirm: 'F confirm', hold: 'F hold', tail: 'F tail', colorIdx: 0 },
  G: { note: 'G', static: 'arrowDOWN', press: 'G press', confirm: 'G confirm', hold: 'G hold', tail: 'G tail', colorIdx: 1 },
  H: { note: 'H', static: 'arrowUP', press: 'H press', confirm: 'H confirm', hold: 'H hold', tail: 'H tail', colorIdx: 2 },
  I: { note: 'I', static: 'arrowRIGHT', press: 'I press', confirm: 'I confirm', hold: 'I hold', tail: 'I tail', colorIdx: 3 },
};

const DIR_CONFIG = {
  left: { note: 'purple', static: '10000', press: 'left press', confirm: 'left confirm', hold: 'purple' },
  down: { note: 'blue', static: '20000', press: 'down press', confirm: 'down confirm', hold: 'blue' },
  up: { note: 'green', static: '40000', press: 'up press', confirm: 'up confirm', hold: 'green' },
  right: { note: 'red', static: '30000', press: 'right press', confirm: 'right confirm', hold: 'red' },
};

export class NoteRenderer {
  constructor(noteAtlas, note9kAtlas = null) {
    this.atlas = noteAtlas;
    this.atlas9k = note9kAtlas;
    this.baseNoteFrames = new Map();
    this.baseReceptorSprites = new Map();
    this.baseHoldSprites = new Map();

    this.noteFrames = new Map();
    this.receptorSprites = new Map();
    this.holdSprites = new Map();
    this._laneSigs = ['', '', '', ''];
    this.atlasScaleComp = 1.0;

    this._cacheBaseSprites();
    const p = loadPrefs();
    this.rebuildColoredSprites(p?.noteColors, p?.noteColorMode, p?.notePartColors, false);
  }

  _cacheBaseSprites() {
    for (const dir of NOTE_DIRS) {
      const cfg = DIR_CONFIG[dir];
      const noteFrame = getAtlasAnimFrames(this.atlas, `${cfg.note} instance`)[0];
      const staticFrame = getAtlasAnimFrames(this.atlas, `arrow static instance ${cfg.static}`)[0];
      const pressFrame = getAtlasAnimFrames(this.atlas, cfg.press)[0];
      const confirmFrame = getAtlasAnimFrames(this.atlas, cfg.confirm)[0];

      if (noteFrame) this.baseNoteFrames.set(dir, this._frameToTrimmedCanvas(noteFrame, this.atlas));
      if (staticFrame) this.baseReceptorSprites.set(`${dir}_static`, this._frameToTrimmedCanvas(staticFrame, this.atlas));
      if (pressFrame) this.baseReceptorSprites.set(`${dir}_press`, this._frameToTrimmedCanvas(pressFrame, this.atlas));
      if (confirmFrame) this.baseReceptorSprites.set(`${dir}_confirm`, this._frameToTrimmedCanvas(confirmFrame, this.atlas));

      const color = cfg.hold;
      const piece = getAtlasAnimFrames(this.atlas, `${color} hold piece`)[0];
      const endPrefix = color === 'purple' ? 'pruple end hold' : `${color} hold end`;
      const end = getAtlasAnimFrames(this.atlas, endPrefix)[0];
      if (piece) this.baseHoldSprites.set(`${dir}_piece`, this._frameToTrimmedCanvas(piece, this.atlas));
      if (end) this.baseHoldSprites.set(`${dir}_end`, this._frameToTrimmedCanvas(end, this.atlas));
    }

    if (this.atlas9k) {
      for (const [key, cfg] of Object.entries(MK9_CONFIG)) {
        const noteFrame = getAtlasAnimFrames(this.atlas9k, `${cfg.note}0000`)[0] || getAtlasAnimFrames(this.atlas9k, cfg.note)[0];
        const staticFrame = getAtlasAnimFrames(this.atlas9k, `${cfg.static}0000`)[0] || getAtlasAnimFrames(this.atlas9k, cfg.static)[0];
        const pressFrame = getAtlasAnimFrames(this.atlas9k, cfg.press)[0];
        const confirmFrame = getAtlasAnimFrames(this.atlas9k, cfg.confirm)[0];
        const piece = getAtlasAnimFrames(this.atlas9k, cfg.hold)[0];
        const end = getAtlasAnimFrames(this.atlas9k, cfg.tail)[0];

        if (noteFrame) {
          const c = this._frameToTrimmedCanvas(noteFrame, this.atlas9k);
          this.baseNoteFrames.set(key, c);
          this.noteFrames.set(key, c);
        }
        if (staticFrame) {
          const c = this._frameToTrimmedCanvas(staticFrame, this.atlas9k);
          this.baseReceptorSprites.set(`${key}_static`, c);
          this.receptorSprites.set(`${key}_static`, c);
        }
        if (pressFrame) {
          const c = this._frameToTrimmedCanvas(pressFrame, this.atlas9k);
          this.baseReceptorSprites.set(`${key}_press`, c);
          this.receptorSprites.set(`${key}_press`, c);
        }
        if (confirmFrame) {
          const c = this._frameToTrimmedCanvas(confirmFrame, this.atlas9k);
          this.baseReceptorSprites.set(`${key}_confirm`, c);
          this.receptorSprites.set(`${key}_confirm`, c);
        }
        if (piece) {
          const c = this._frameToTrimmedCanvas(piece, this.atlas9k);
          this.baseHoldSprites.set(`${key}_piece`, c);
          this.holdSprites.set(`${key}_piece`, c);
        }
        if (end) {
          const c = this._frameToTrimmedCanvas(end, this.atlas9k);
          this.baseHoldSprites.set(`${key}_end`, c);
          this.holdSprites.set(`${key}_end`, c);
        }
      }
    }

    const refDown = this.baseNoteFrames.get('down') || this.baseNoteFrames.get('up') || this.baseNoteFrames.get('left');
    if (refDown && refDown.height > 0) {
      const ratio = 157 / refDown.height;
      this.atlasScaleComp = (ratio > 1.08 && ratio < 4.5) ? ratio : 1.0;
    }
  }

  rebuildSingleLane(laneIndex, noteColors, mode, partColors, previewOnly = false, laneDirs = NOTE_DIRS) {
    const i = laneIndex;
    const dir = laneDirs[i];
    if (!dir) return;

    const activeMode = mode || 'simple';
    const hsb = (noteColors && noteColors[i]) || [0, 0, 0];
    const partCfg = (partColors && partColors[i]) || null;

    const sig = activeMode === 'advanced'
      ? `adv:${previewOnly}:${partCfg?.inner}|${partCfg?.highlight}|${partCfg?.outline}`
      : `smp:${previewOnly}:${hsb[0]}|${hsb[1]}|${hsb[2]}`;
    if (!this._laneSigMap) this._laneSigMap = {};
    if (this._laneSigMap[dir] === sig && this.noteFrames.has(dir)) return;
    this._laneSigMap[dir] = sig;

    const tintFn = (canvas, opts = {}) => {
      if (!canvas) return null;
      if (activeMode === 'advanced' && partCfg) {
        return tintCanvasThreePart(canvas, partCfg, opts);
      }
      return tintCanvasHSB(canvas, hsb, opts);
    };

    const baseNote = this.baseNoteFrames.get(dir);
    if (baseNote) this.noteFrames.set(dir, tintFn(baseNote));

    const baseStatic = this.baseReceptorSprites.get(`${dir}_static`);
    if (baseStatic) this.receptorSprites.set(`${dir}_static`, baseStatic);

    if (previewOnly) return;

    const basePress = this.baseReceptorSprites.get(`${dir}_press`);
    const baseConfirm = this.baseReceptorSprites.get(`${dir}_confirm`);
    const basePiece = this.baseHoldSprites.get(`${dir}_piece`);
    const baseEnd = this.baseHoldSprites.get(`${dir}_end`);

    if (basePress) this.receptorSprites.set(`${dir}_press`, tintFn(basePress, { desaturatePress: true }));
    if (baseConfirm) this.receptorSprites.set(`${dir}_confirm`, tintFn(baseConfirm, { isConfirm: true }));
    if (basePiece) this.holdSprites.set(`${dir}_piece`, tintFn(basePiece));
    if (baseEnd) this.holdSprites.set(`${dir}_end`, tintFn(baseEnd));
  }

  rebuildColoredSprites(noteColors = null, mode = null, partColors = null, previewOnly = false, onlyLane = -1, keyCount = null) {
    const needPrefs = !keyCount || !mode || (!noteColors && !partColors);
    const p = needPrefs ? loadPrefs() : null;
    const kc = Math.max(1, Math.min(9, Number(keyCount || p?.keyCount) || 4));
    const preset = MULTIKEY_PRESETS[kc] || MULTIKEY_PRESETS[4];
    const laneDirs = preset.lanes;
    const activeMode = mode || p?.noteColorMode || 'simple';

    const byCountSimple = p?.noteColorsByCount?.[kc];
    const colors = Array.isArray(noteColors) && noteColors.length === kc
      ? noteColors
      : (Array.isArray(byCountSimple) && byCountSimple.length === kc
        ? byCountSimple
        : (kc === 4 && Array.isArray(p?.noteColors) ? p.noteColors : Array.from({ length: kc }, () => [0, 0, 0])));

    const byCountAdv = p?.notePartColorsByCount?.[kc];
    const parts = Array.isArray(partColors) && partColors.length === kc
      ? partColors
      : (Array.isArray(byCountAdv) && byCountAdv.length === kc
        ? byCountAdv
        : (kc === 4 && Array.isArray(p?.notePartColors) ? p.notePartColors : null));

    if (onlyLane >= 0 && onlyLane < kc) {
      this.rebuildSingleLane(onlyLane, colors, activeMode, parts, previewOnly, laneDirs);
      return;
    }

    for (let i = 0; i < kc; i++) {
      this.rebuildSingleLane(i, colors, activeMode, parts, previewOnly, laneDirs);
    }
  }

  _frameToTrimmedCanvas(frame, atlasRef = this.atlas) {
    const canvas = document.createElement('canvas');
    if (frame.rotated) {
      canvas.width = Math.max(1, frame.height);
      canvas.height = Math.max(1, frame.width);
      const c = canvas.getContext('2d');
      c.translate(0, frame.width);
      c.rotate(-Math.PI / 2);
      c.drawImage(atlasRef.image, frame.x, frame.y, frame.width, frame.height, 0, 0, frame.width, frame.height);
    } else {
      canvas.width = Math.max(1, frame.width);
      canvas.height = Math.max(1, frame.height);
      canvas.getContext('2d').drawImage(
        atlasRef.image,
        frame.x,
        frame.y,
        frame.width,
        frame.height,
        0,
        0,
        frame.width,
        frame.height
      );
    }
    return canvas;
  }

  drawReceptor(ctx, dir, state, x, y, baseScale, animScaleMult = 1.0) {
    const sprite = this.receptorSprites.get(`${dir}_${state}`)
      || this.receptorSprites.get(`${dir}_static`);
    if (!sprite) return;

    const comp = NOTE_DIRS.includes(dir) ? this.atlasScaleComp : 1.0;
    const s = baseScale * animScaleMult * comp;
    const w = Math.round(sprite.width * s);
    const h = Math.round(sprite.height * s);
    ctx.drawImage(sprite, Math.round(x - w * 0.5), Math.round(y - h * 0.5), w, h);
  }

  drawNote(ctx, dir, x, y, scale, alpha = 1) {
    const sprite = this.noteFrames.get(dir);
    if (!sprite) return;

    const comp = NOTE_DIRS.includes(dir) ? this.atlasScaleComp : 1.0;
    const effScale = scale * comp;
    const w = Math.round(sprite.width * effScale);
    const h = Math.round(sprite.height * effScale);
    const dx = Math.round(x - w * 0.5);
    const dy = Math.round(y - h * 0.5);
    if (alpha !== 1) {
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, dx, dy, w, h);
      ctx.globalAlpha = 1;
    } else {
      ctx.drawImage(sprite, dx, dy, w, h);
    }
  }

  drawHoldTrail(ctx, dir, x, headY, tailY, scale, downscroll, alpha = 0.88) {
    const pieceCanvas = this.holdSprites.get(`${dir}_piece`);
    const endCanvas = this.holdSprites.get(`${dir}_end`);
    if (!pieceCanvas || !endCanvas) return;

    const totalDist = Math.abs(tailY - headY);
    if (totalDist <= 4) return;

    const comp = NOTE_DIRS.includes(dir) ? this.atlasScaleComp : 1.0;
    const effScale = scale * comp;
    const w = Math.round(pieceCanvas.width * effScale);
    const endH = Math.round(endCanvas.height * effScale);
    const dx = Math.round(x - w * 0.5);

    ctx.globalAlpha = alpha;

    if (!downscroll) {
      const bodyEndY = Math.round(Math.max(headY, tailY - endH * 0.7));
      const hy = Math.round(headY);
      const bodyHeight = bodyEndY - hy;
      if (bodyHeight > 0) ctx.drawImage(pieceCanvas, dx, hy, w, bodyHeight);
      ctx.drawImage(endCanvas, dx, bodyEndY - 1, w, endH);
    } else {
      const bodyStartY = Math.round(Math.min(headY, tailY + endH * 0.7));
      const bodyHeight = Math.round(headY) - bodyStartY;
      if (bodyHeight > 0) ctx.drawImage(pieceCanvas, dx, bodyStartY, w, bodyHeight);
      ctx.save();
      ctx.translate(Math.round(x), bodyStartY + 1);
      ctx.scale(1, -1);
      ctx.drawImage(endCanvas, Math.round(-w * 0.5), 0, w, endH);
      ctx.restore();
    }

    ctx.globalAlpha = 1;
  }
}

class StrumNote {
  constructor(dir, index) {
    this.dir = dir;
    this.index = index;
    this.x = 0;
    this.y = 0;
    this.state = 'static';
    this.scaleMult = 1.0;
    this.targetScaleMult = 1.0;
    this.holdTimer = 0;
  }

  setState(newState, holdDuration = 0) {
    this.state = newState;
    this.holdTimer = holdDuration;
    if (newState === 'confirm') {
      this.scaleMult = 1.15;
      this.targetScaleMult = 1.0;
    } else if (newState === 'press') {
      this.scaleMult = 0.9;
      this.targetScaleMult = 0.9;
    } else {
      this.targetScaleMult = 1.0;
    }
  }

  update(dt) {
    this.scaleMult += (this.targetScaleMult - this.scaleMult) * Math.min(1, dt * 18);
    if (this.holdTimer > 0) {
      this.holdTimer -= dt;
      if (this.holdTimer <= 0 && this.state === 'confirm') {
        this.setState('static');
      }
    }
  }
}

export class StrumLine {
  constructor(noteRenderer, isPlayer = true, keyCount = 4) {
    this.renderer = noteRenderer;
    this.isPlayer = isPlayer;
    this.keyCount = 4;
    this.scale = 0.7;
    this.spacing = 112;
    this.receptors = NOTE_DIRS.map((dir, index) => new StrumNote(dir, index));
    this.setKeyCount(keyCount);
  }

  setKeyCount(keyCount = 4) {
    const kc = Math.max(1, Math.min(9, Number(keyCount) || 4));
    const preset = MULTIKEY_PRESETS[kc] || MULTIKEY_PRESETS[4];
    const lanes = (kc !== 4 && this.renderer?.atlas9k) ? preset.lanes : (kc === 4 ? NOTE_DIRS : preset.lanes);
    if (this.keyCount === kc && this.receptors.length === lanes.length && this.receptors[0]?.dir === lanes[0]) {
      return;
    }
    this.keyCount = kc;
    this.receptors = lanes.map((dir, index) => new StrumNote(dir, index));
  }

  configureLayout(layout, playerDownscroll, keyCount = null) {
    if (keyCount !== null) this.setKeyCount(keyCount);
    const n = this.receptors.length;

    if (n === 4) {
      if (this.isPlayer) {
        const effectiveDownscroll = layout === 'vslice' ? true : playerDownscroll;
        if (layout === 'vslice') {
          this.scale = 0.85;
          this.spacing = 225;
          const startX = (CANVAS_WIDTH - this.spacing * 3) / 2;
          this.receptors.forEach((r, i) => {
            r.x = startX + i * this.spacing;
            r.y = 595;
          });
        } else if (layout === 'middlescroll') {
          this.scale = 0.72;
          this.spacing = 116;
          const startX = (CANVAS_WIDTH - this.spacing * 3) / 2;
          const y = effectiveDownscroll ? 585 : 105;
          this.receptors.forEach((r, i) => {
            r.x = startX + i * this.spacing;
            r.y = y;
          });
        } else {
          this.scale = 0.7;
          this.spacing = 112;
          const y = effectiveDownscroll ? 585 : 105;
          this.receptors.forEach((r, i) => {
            r.x = 760 + i * this.spacing;
            r.y = y;
          });
        }
      } else {
        if (layout === 'vslice' || layout === 'middlescroll') {
          this.scale = 0.34;
          this.spacing = 48;
          this.receptors.forEach((r, i) => {
            r.x = 75 + i * this.spacing;
            r.y = 58;
          });
        } else {
          this.scale = 0.7;
          this.spacing = 112;
          this.receptors.forEach((r, i) => {
            r.x = 110 + i * this.spacing;
            r.y = 105;
          });
        }
      }
      return;
    }

    // Dynamic 1K - 9K spacing & scale
    if (this.isPlayer) {
      const effectiveDownscroll = layout === 'vslice' ? true : playerDownscroll;
      if (layout === 'vslice') {
        const maxSpan = 1080;
        this.spacing = n === 1 ? 0 : Math.min(220, Math.floor(maxSpan / (n - 1)));
        this.scale = n <= 4 ? 0.85 : Math.max(0.46, Math.min(0.82, (this.spacing / 145) * 0.82));
        const startX = (CANVAS_WIDTH - this.spacing * (n - 1)) / 2;
        this.receptors.forEach((r, i) => {
          r.x = startX + i * this.spacing;
          r.y = 595;
        });
      } else if (layout === 'middlescroll') {
        const maxSpan = 760;
        this.spacing = n === 1 ? 0 : Math.min(116, Math.floor(maxSpan / (n - 1)));
        this.scale = n <= 4 ? 0.72 : Math.max(0.42, Math.min(0.7, (this.spacing / 116) * 0.72));
        const startX = (CANVAS_WIDTH - this.spacing * (n - 1)) / 2;
        const y = effectiveDownscroll ? 585 : 105;
        this.receptors.forEach((r, i) => {
          r.x = startX + i * this.spacing;
          r.y = y;
        });
      } else {
        const maxSpan = 520;
        this.spacing = n === 1 ? 0 : Math.min(112, Math.floor(maxSpan / (n - 1)));
        this.scale = n <= 4 ? 0.7 : Math.max(0.36, Math.min(0.68, (this.spacing / 112) * 0.7));
        const centerX = 955;
        const startX = centerX - (this.spacing * (n - 1)) / 2;
        const y = effectiveDownscroll ? 585 : 105;
        this.receptors.forEach((r, i) => {
          r.x = startX + i * this.spacing;
          r.y = y;
        });
      }
    } else {
      if (layout === 'vslice' || layout === 'middlescroll') {
        const maxSpan = 260;
        this.spacing = n === 1 ? 0 : Math.min(48, Math.floor(maxSpan / (n - 1)));
        this.scale = n <= 4 ? 0.34 : Math.max(0.2, Math.min(0.32, (this.spacing / 48) * 0.34));
        const startX = 65;
        this.receptors.forEach((r, i) => {
          r.x = startX + i * this.spacing;
          r.y = 58;
        });
      } else {
        const maxSpan = 520;
        this.spacing = n === 1 ? 0 : Math.min(112, Math.floor(maxSpan / (n - 1)));
        this.scale = n <= 4 ? 0.7 : Math.max(0.36, Math.min(0.68, (this.spacing / 112) * 0.7));
        const centerX = 325;
        const startX = centerX - (this.spacing * (n - 1)) / 2;
        this.receptors.forEach((r, i) => {
          r.x = startX + i * this.spacing;
          r.y = 105;
        });
      }
    }
  }

  setState(dirIndex, state, holdDuration = 0) {
    const rec = this.receptors[dirIndex];
    if (rec) rec.setState(state, holdDuration);
  }

  update(dt) {
    for (const rec of this.receptors) rec.update(dt);
  }

  draw(ctx) {
    for (const rec of this.receptors) {
      this.renderer.drawReceptor(ctx, rec.dir, rec.state, rec.x, rec.y, this.scale, rec.scaleMult);
    }
  }
}

// ============================================================================
// 5. UNIFIED CHART PARSER (V-SLICE, PICO MIX, PSYCH ENGINE & 1K-9K)
// ============================================================================

function remapLaneForKeyCount(origDir4, noteIndex, strumTimeSec, keyCount) {
  if (keyCount === 4) return origDir4 % 4;
  if (keyCount === 1) return 0;
  // Deterministic musical spread across 1..9 lanes based on 4K direction + step
  const stepHash = Math.round(strumTimeSec * 16) + origDir4 * 3 + noteIndex;
  const band = Math.floor((origDir4 / 4) * keyCount);
  const spread = ((stepHash % 2) + 2) % 2;
  return Math.min(keyCount - 1, Math.max(0, (band + (keyCount > 4 ? spread : 0)) % keyCount));
}

export function parseAnyChart(rawJson, metadataJson = null, difficulty = 'hard', songTitle = 'Dad Battle', wantsPico = false, keyCount = null) {
  if (keyCount == null) keyCount = loadPrefs()?.keyCount || 4;
  const kc = Math.max(1, Math.min(9, Number(keyCount) || 4));

  if (rawJson && rawJson.notes && !Array.isArray(rawJson.notes) && typeof rawJson.notes === 'object') {
    const availableDiffs = Object.keys(rawJson.notes);
    let diffKey = difficulty;

    if (wantsPico) {
      const picoCandidates = [`${difficulty}-pico`, 'hard-pico', 'normal-pico', 'easy-pico', 'pico', difficulty, 'hard'];
      diffKey = picoCandidates.find((k) => Array.isArray(rawJson.notes[k])) || availableDiffs[0];
    } else if (!Array.isArray(rawJson.notes[diffKey])) {
      diffKey = rawJson.notes.hard ? 'hard' : (rawJson.notes.erect ? 'erect' : availableDiffs[0]);
    }

    const rawList = rawJson.notes[diffKey] || [];
    const scrollMap = rawJson.scrollSpeed || {};
    const baseSpeed = scrollMap[diffKey] || scrollMap[difficulty] || scrollMap.default || 2.5;

    const timeChanges = Array.isArray(metadataJson?.timeChanges) && metadataJson.timeChanges.length > 0
      ? [...metadataJson.timeChanges].sort((a, b) => (a.t || 0) - (b.t || 0))
      : [{ t: 0, bpm: (difficulty === 'erect' || difficulty === 'nightmare' || difficulty === 'hell') ? 200 : 150 }];

    const initialBpm = timeChanges[0].bpm || 150;
    const chartHasNativeMultiKey = kc > 4 && rawList.some((item) => (item.d || 0) >= 8);

    const parsedNotes = rawList.map((item, idx) => {
      const strumTimeSec = (item.t || 0) / 1000;
      const d = item.d || 0;
      const sustainSec = (item.l || 0) / 1000;
      const isPlayer = chartHasNativeMultiKey ? (d < kc) : (d < 4);
      const mappedDir = chartHasNativeMultiKey
        ? (d % kc)
        : remapLaneForKeyCount(d % 4, idx, strumTimeSec, kc);
      return {
        time: strumTimeSec,
        dir: mappedDir,
        side: isPlayer ? 'player' : 'opponent',
        sustain: sustainSec,
        noteType: item.k || '',
        hit: false,
        missed: false,
        holding: false,
        holdReleased: false,
        oppTriggered: false,
      };
    }).sort((a, b) => a.time - b.time);

    const maxTime = parsedNotes.length > 0 ? parsedNotes[parsedNotes.length - 1].time + 4 : 120;
    const sections = [];
    let t = 0;
    while (t < maxTime) {
      let curBpm = initialBpm;
      for (const tc of timeChanges) {
        if ((tc.t || 0) / 1000 <= t + 0.01) curBpm = tc.bpm;
      }
      const secLen = (60 / curBpm) * 4;
      const slice = parsedNotes.filter((n) => n.time >= t && n.time < t + secLen);
      const playerCount = slice.filter((n) => n.side === 'player').length;
      const oppCount = slice.filter((n) => n.side === 'opponent').length;
      sections.push({
        startTime: t,
        endTime: t + secLen,
        mustHitSection: playerCount >= oppCount,
        bpm: curBpm,
      });
      t += secLen;
    }

    return {
      songName: metadataJson?.songName || songTitle,
      bpm: initialBpm,
      speed: baseSpeed,
      keyCount: kc,
      notes: parsedNotes,
      sections,
    };
  }

  const songData = rawJson.song || rawJson;
  const initialBpm = songData.bpm || 150;
  const scrollSpeed = songData.speed || 2.3;
  const rawSections = songData.notes || [];
  const chartFormat = songData.format || '';
  const isPsychV1 = chartFormat.startsWith('psych_v1');

  const parsedNotes = [];
  const sections = [];
  let curBpm = initialBpm;
  let sectionStartTimeSec = 0;
  let globalNoteIdx = 0;

  for (const sec of rawSections) {
    if (sec.changeBPM && sec.bpm) curBpm = sec.bpm;
    const mustHit = Boolean(sec.mustHitSection);
    const steps = sec.sectionBeats ? sec.sectionBeats * 4 : (sec.sectionSteps || 16);
    const sectionDurationSec = steps * ((60 / curBpm) / 4);

    sections.push({
      startTime: sectionStartTimeSec,
      endTime: sectionStartTimeSec + sectionDurationSec,
      mustHitSection: mustHit,
      bpm: curBpm,
    });

    if (Array.isArray(sec.sectionNotes)) {
      const secHasNativeMK = kc > 4 && (Number(songData.keyCount) === kc || sec.sectionNotes.some((arr) => (arr[1] || 0) >= 8));
      for (const noteArr of sec.sectionNotes) {
        const strumTimeSec = noteArr[0] / 1000;
        const rawData = noteArr[1];
        const sustainSec = (noteArr[2] || 0) / 1000;
        if (rawData < 0) continue;

        const groupSize = secHasNativeMK ? kc : 4;
        const isFirstGroup = rawData < groupSize;
        const dir = secHasNativeMK
          ? (rawData % kc)
          : remapLaneForKeyCount(rawData % 4, globalNoteIdx++, strumTimeSec, kc);
        const side = isPsychV1
          ? (isFirstGroup ? 'player' : 'opponent')
          : (mustHit ? (isFirstGroup ? 'player' : 'opponent') : (isFirstGroup ? 'opponent' : 'player'));

        parsedNotes.push({
          time: strumTimeSec,
          dir,
          side,
          sustain: sustainSec,
          noteType: noteArr[3] || '',
          hit: false,
          missed: false,
          holding: false,
          holdReleased: false,
          oppTriggered: false,
        });
      }
    }
    sectionStartTimeSec += sectionDurationSec;
  }

  parsedNotes.sort((a, b) => a.time - b.time);

  return {
    songName: songData.song || songTitle,
    bpm: initialBpm,
    speed: scrollSpeed,
    keyCount: kc,
    notes: parsedNotes,
    sections,
  };
}



