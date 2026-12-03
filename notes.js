import { CANVAS_WIDTH } from './game-data.js';
import {
  drawSparrowFrame,
  getAtlasAnimFrames,
  getTrimmedFrameCanvas,
} from './asset-loader.js';

// ============================================================================
// 4. NOTE & HOLD RENDERER
// ============================================================================

const NOTE_DIRS = ['left', 'down', 'up', 'right'];

const DIR_CONFIG = {
  left: { xmlPrefix: 'noteLeft', holdColIndex: 0 },
  down: { xmlPrefix: 'noteDown', holdColIndex: 2 },
  up: { xmlPrefix: 'noteUp', holdColIndex: 4 },
  right: { xmlPrefix: 'noteRight', holdColIndex: 6 },
};

export class NoteRenderer {
  constructor(noteAtlas, holdImage) {
    this.atlas = noteAtlas;
    this.holdImage = holdImage;
    this.noteFrames = new Map();
    this.receptorSprites = new Map();
    this.holdSprites = new Map();

    this._initNoteAndReceptorSprites();
    this._initHoldSprites();
  }

  _initNoteAndReceptorSprites() {
    for (const dir of NOTE_DIRS) {
      const cfg = DIR_CONFIG[dir];
      const matched = getAtlasAnimFrames(this.atlas, cfg.xmlPrefix);
      const frame = matched[0] || this.atlas.frames[0];
      if (!frame) continue;

      this.noteFrames.set(dir, frame);
      this.receptorSprites.set(`${dir}_static`, this._bakeReceptorVariant(frame, 'static'));
      this.receptorSprites.set(`${dir}_press`, this._bakeReceptorVariant(frame, 'press'));
      this.receptorSprites.set(`${dir}_confirm`, this._bakeReceptorVariant(frame, 'confirm'));
    }
  }

  _bakeReceptorVariant(frame, mode) {
    const w = frame.width;
    const h = frame.height;
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');

    octx.drawImage(this.atlas.image, frame.x, frame.y, w, h, 0, 0, w, h);
    const imgData = octx.getImageData(0, 0, w, h);
    const d = imgData.data;

    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a === 0) continue;

      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];

      if (mode === 'static') {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const gray = Math.round(lum * 0.72 + 52);
        d[i] = gray;
        d[i + 1] = gray;
        d[i + 2] = Math.min(255, gray + 8);
        d[i + 3] = Math.round(a * 0.88);
      } else if (mode === 'press') {
        d[i] = Math.round(r * 0.65);
        d[i + 1] = Math.round(g * 0.65);
        d[i + 2] = Math.round(b * 0.65);
      } else if (mode === 'confirm') {
        d[i] = Math.min(255, Math.round(r * 1.15 + 65));
        d[i + 1] = Math.min(255, Math.round(g * 1.15 + 65));
        d[i + 2] = Math.min(255, Math.round(b * 1.15 + 65));
      }
    }

    octx.putImageData(imgData, 0, 0);
    return off;
  }

  _initHoldSprites() {
    if (!this.holdImage) return;

    const imgW = this.holdImage.width;
    const imgH = this.holdImage.height;
    const colW = imgW / 8;

    const extractColumn = (colIdx) => {
      const sx = Math.round(colIdx * colW);
      const sw = Math.max(1, Math.round((colIdx + 1) * colW) - sx);

      const temp = document.createElement('canvas');
      temp.width = sw;
      temp.height = imgH;
      const tctx = temp.getContext('2d');
      tctx.drawImage(this.holdImage, sx, 0, sw, imgH, 0, 0, sw, imgH);

      const data = tctx.getImageData(0, 0, sw, imgH).data;
      let trimH = imgH;
      for (let y = 10; y < imgH; y++) {
        let rowHasOpaque = false;
        for (let x = 0; x < sw; x++) {
          if (data[(y * sw + x) * 4 + 3] > 20) {
            rowHasOpaque = true;
            break;
          }
        }
        if (!rowHasOpaque) {
          trimH = y;
          break;
        }
      }

      const out = document.createElement('canvas');
      out.width = sw;
      out.height = Math.max(1, trimH);
      out.getContext('2d').drawImage(temp, 0, 0, sw, trimH, 0, 0, sw, trimH);
      return out;
    };

    for (const dir of NOTE_DIRS) {
      const baseCol = DIR_CONFIG[dir].holdColIndex;
      this.holdSprites.set(`${dir}_piece`, extractColumn(baseCol));
      this.holdSprites.set(`${dir}_end`, extractColumn(baseCol + 1));
    }
  }

  drawReceptor(ctx, dir, state, x, y, baseScale, animScaleMult = 1.0) {
    const frame = this.noteFrames.get(dir);
    if (!frame) return;

    const sprite = this.receptorSprites.get(`${dir}_${state}`) || this.receptorSprites.get(`${dir}_static`);
    drawSparrowFrame(ctx, this.atlas, frame, x, y, {
      scale: baseScale * animScaleMult,
      center: true,
      overrideCanvas: sprite,
    });
  }

  drawNote(ctx, dir, x, y, scale, alpha = 1) {
    const frame = this.noteFrames.get(dir);
    if (!frame) return;

    drawSparrowFrame(ctx, this.atlas, frame, x, y, {
      scale,
      center: true,
      alpha,
    });
  }

  drawHoldTrail(ctx, dir, x, headY, tailY, scale, downscroll, alpha = 0.88) {
    const pieceCanvas = this.holdSprites.get(`${dir}_piece`);
    const endCanvas = this.holdSprites.get(`${dir}_end`);
    if (!pieceCanvas || !endCanvas) return;

    const totalDist = Math.abs(tailY - headY);
    if (totalDist <= 4) return;

    const w = pieceCanvas.width * scale;
    const endH = endCanvas.height * scale;

    ctx.save();
    ctx.globalAlpha = alpha;

    if (!downscroll) {
      const bodyEndY = Math.max(headY, tailY - endH * 0.7);
      const bodyHeight = bodyEndY - headY;
      if (bodyHeight > 0) ctx.drawImage(pieceCanvas, x - w / 2, headY, w, bodyHeight);
      ctx.drawImage(endCanvas, x - w / 2, bodyEndY - 1, w, endH);
    } else {
      const bodyStartY = Math.min(headY, tailY + endH * 0.7);
      const bodyHeight = headY - bodyStartY;
      if (bodyHeight > 0) ctx.drawImage(pieceCanvas, x - w / 2, bodyStartY, w, bodyHeight);
      ctx.translate(x, bodyStartY + 1);
      ctx.scale(1, -1);
      ctx.drawImage(endCanvas, -w / 2, 0, w, endH);
    }

    ctx.restore();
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
      : [{ t: 0, bpm: (difficulty === 'erect' || difficulty === 'nightmare') ? 200 : 150 }];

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
