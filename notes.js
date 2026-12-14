import { loadPrefs } from './game-state.js';
import { tintCanvasHSB, tintCanvasThreePart } from './note-colorizer.js';
import { CANVAS_WIDTH } from './game-data.js';
import {
  drawSparrowFrame,
  getAtlasAnimFrames,
} from './asset-loader.js';

// ============================================================================
// 4. NOTE & HOLD RENDERER
// ============================================================================

const NOTE_DIRS = ['left', 'down', 'up', 'right'];

const DIR_CONFIG = {
  left: { note: 'purple', static: '10000', press: 'left press', confirm: 'left confirm', hold: 'purple' },
  down: { note: 'blue', static: '20000', press: 'down press', confirm: 'down confirm', hold: 'blue' },
  up: { note: 'green', static: '40000', press: 'up press', confirm: 'up confirm', hold: 'green' },
  right: { note: 'red', static: '30000', press: 'right press', confirm: 'right confirm', hold: 'red' },
};

export class NoteRenderer {
  constructor(noteAtlas) {
    this.atlas = noteAtlas;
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

      if (noteFrame) this.baseNoteFrames.set(dir, this._frameToTrimmedCanvas(noteFrame));
      if (staticFrame) this.baseReceptorSprites.set(`${dir}_static`, this._frameToTrimmedCanvas(staticFrame));
      if (pressFrame) this.baseReceptorSprites.set(`${dir}_press`, this._frameToTrimmedCanvas(pressFrame));
      if (confirmFrame) this.baseReceptorSprites.set(`${dir}_confirm`, this._frameToTrimmedCanvas(confirmFrame));

      const color = cfg.hold;
      const piece = getAtlasAnimFrames(this.atlas, `${color} hold piece`)[0];
      const endPrefix = color === 'purple' ? 'pruple end hold' : `${color} hold end`;
      const end = getAtlasAnimFrames(this.atlas, endPrefix)[0];
      if (piece) this.baseHoldSprites.set(`${dir}_piece`, this._frameToTrimmedCanvas(piece));
      if (end) this.baseHoldSprites.set(`${dir}_end`, this._frameToTrimmedCanvas(end));
    }
    const refDown = this.baseNoteFrames.get('down') || this.baseNoteFrames.get('up') || this.baseNoteFrames.get('left');
    if (refDown && refDown.height > 0) {
      const ratio = 157 / refDown.height;
      this.atlasScaleComp = (ratio > 1.08 && ratio < 4.5) ? ratio : 1.0;
    }
  }

  rebuildSingleLane(laneIndex, noteColors, mode, partColors, previewOnly = false) {
    const i = laneIndex;
    const dir = NOTE_DIRS[i];
    if (!dir) return;

    const activeMode = mode || 'simple';
    const hsb = (noteColors && noteColors[i]) || [0, 0, 0];
    const partCfg = (partColors && partColors[i]) || null;

    const sig = activeMode === 'advanced'
      ? `adv:${previewOnly}:${partCfg?.inner}|${partCfg?.highlight}|${partCfg?.outline}`
      : `smp:${previewOnly}:${hsb[0]}|${hsb[1]}|${hsb[2]}`;
    if (this._laneSigs[i] === sig && this.noteFrames.has(dir)) return;
    this._laneSigs[i] = sig;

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

    // During live slider/wheel dragging, skip secondary gameplay sprites for 60fps smoothness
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

  rebuildColoredSprites(noteColors = null, mode = null, partColors = null, previewOnly = false, onlyLane = -1) {
    const p = (!mode || !partColors || !noteColors) ? loadPrefs() : null;
    const activeMode = mode || p?.noteColorMode || 'simple';
    const colors = Array.isArray(noteColors) && noteColors.length === 4
      ? noteColors
      : (p?.noteColors || [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]);
    const parts = Array.isArray(partColors) && partColors.length === 4
      ? partColors
      : (p?.notePartColors || null);

    if (onlyLane >= 0 && onlyLane < 4) {
      this.rebuildSingleLane(onlyLane, colors, activeMode, parts, previewOnly);
      return;
    }

    for (let i = 0; i < 4; i++) {
      this.rebuildSingleLane(i, colors, activeMode, parts, previewOnly);
    }
  }


  _frameToTrimmedCanvas(frame) {
    const canvas = document.createElement('canvas');
    if (frame.rotated) {
      canvas.width = Math.max(1, frame.height);
      canvas.height = Math.max(1, frame.width);
      const c = canvas.getContext('2d');
      c.translate(0, frame.width);
      c.rotate(-Math.PI / 2);
      c.drawImage(this.atlas.image, frame.x, frame.y, frame.width, frame.height, 0, 0, frame.width, frame.height);
    } else {
      canvas.width = Math.max(1, frame.width);
      canvas.height = Math.max(1, frame.height);
      canvas.getContext('2d').drawImage(
        this.atlas.image,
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

    const s = baseScale * animScaleMult * this.atlasScaleComp;
    const w = Math.round(sprite.width * s);
    const h = Math.round(sprite.height * s);
    ctx.drawImage(sprite, Math.round(x - w * 0.5), Math.round(y - h * 0.5), w, h);
  }

  drawNote(ctx, dir, x, y, scale, alpha = 1) {
    const sprite = this.noteFrames.get(dir);
    if (!sprite) return;

    const effScale = scale * this.atlasScaleComp;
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

    const effScale = scale * this.atlasScaleComp;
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
  constructor(noteRenderer, isPlayer = true) {
    this.renderer = noteRenderer;
    this.isPlayer = isPlayer;
    this.scale = 0.7;
    this.spacing = 112;
    this.receptors = NOTE_DIRS.map((dir, index) => new StrumNote(dir, index));
  }

  configureLayout(layout, playerDownscroll) {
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
// 5. UNIFIED CHART PARSER (V-SLICE, PICO MIX & PSYCH ENGINE)
// ============================================================================

export function parseAnyChart(rawJson, metadataJson = null, difficulty = 'hard', songTitle = 'Dad Battle', wantsPico = false) {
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

    const parsedNotes = rawList.map((item) => {
      const strumTimeSec = (item.t || 0) / 1000;
      const d = item.d || 0;
      const sustainSec = (item.l || 0) / 1000;
      const isPlayer = d < 4;
      return {
        time: strumTimeSec,
        dir: d % 4,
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
      for (const noteArr of sec.sectionNotes) {
        const strumTimeSec = noteArr[0] / 1000;
        const rawData = noteArr[1];
        const sustainSec = (noteArr[2] || 0) / 1000;
        if (rawData < 0) continue;

        const dir = rawData % 4;
        const isFirstGroup = rawData < 4;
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
    notes: parsedNotes,
    sections,
  };
}
