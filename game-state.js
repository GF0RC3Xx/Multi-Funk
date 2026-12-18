import { CANVAS_HEIGHT, CANVAS_WIDTH, OPPONENT_KEYS } from './game-data.js';

export const canvas = document.getElementById('gameCanvas');
export const ctx = canvas.getContext('2d', { alpha: false });
ctx.imageSmoothingQuality = 'low';

// ============================================================================
// 0. AUTO-FIT 16:9 VIEWPORT & FAST TEXT HELPER
// ============================================================================

function fitCanvasToWindow() {
  document.documentElement.style.margin = '0';
  document.documentElement.style.padding = '0';
  document.documentElement.style.width = '100%';
  document.documentElement.style.height = '100%';
  document.documentElement.style.overflow = 'hidden';
  document.documentElement.style.backgroundColor = '#000';

  document.body.style.margin = '0';
  document.body.style.padding = '0';
  document.body.style.width = '100vw';
  document.body.style.height = '100vh';
  document.body.style.overflow = 'hidden';
  document.body.style.display = 'flex';
  document.body.style.alignItems = 'center';
  document.body.style.justifyContent = 'center';
  document.body.style.backgroundColor = '#000';

  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  canvas.style.display = 'block';
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  canvas.style.objectFit = 'contain';
  canvas.style.touchAction = 'none';
}

fitCanvasToWindow();
window.addEventListener('resize', fitCanvasToWindow);

export function drawShadowText(text, x, y, fill = '#FFFFFF', shadowOffset = 2) {
  ctx.fillStyle = '#000000';
  ctx.fillText(text, x + shadowOffset, y + shadowOffset);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

// ============================================================================
// 1. PERSISTENT PREFS & IN-MEMORY CACHED HIGH SCORES
// ============================================================================

export const DEFAULT_KEYBINDS_BY_COUNT = {
  1: ['Space'],
  2: ['KeyA', 'KeyD'],
  3: ['KeyA', 'Space', 'KeyD'],
  4: ['KeyA', 'KeyS', 'KeyW', 'KeyD'],
  5: ['KeyA', 'KeyS', 'Space', 'KeyW', 'KeyD'],
  6: ['KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL'],
  7: ['KeyS', 'KeyD', 'KeyF', 'Space', 'KeyJ', 'KeyK', 'KeyL'],
  8: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyH', 'KeyJ', 'KeyK', 'KeyL'],
  9: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'Space', 'KeyH', 'KeyJ', 'KeyK', 'KeyL'],
};

export function getActiveKeybinds(prefs, keyCountOverride = null) {
  const kc = Math.max(1, Math.min(9, Number(keyCountOverride ?? prefs?.keyCount) || 4));
  if (kc === 4 && Array.isArray(prefs?.keybinds) && prefs.keybinds.length === 4) {
    return prefs.keybinds;
  }
  const map = prefs?.keybindsByCount;
  if (map && Array.isArray(map[kc]) && map[kc].length === kc) {
    return map[kc];
  }
  return [...(DEFAULT_KEYBINDS_BY_COUNT[kc] || DEFAULT_KEYBINDS_BY_COUNT[4])];
}
const VALID_FPS_CAPS = [30, 45, 60, 75, 90, 120, 0];

const DEFAULT_PREFS = {
  layout: 'vslice',
  downscroll: true,
  showOpponentNotes: true,
  ghostTapping: true,
  botplay: false,
  botplayKey: 'F5',
  opponentId: 'auto',
  noteOffset: 0,
  comboOffset: [0, 0, 0, 0],
  keyCount: 4,
  keybindsByCount: JSON.parse(JSON.stringify(DEFAULT_KEYBINDS_BY_COUNT)),
  keybinds: ['KeyA', 'KeyS', 'KeyW', 'KeyD'],
  fpsCap: 60,
  showFps: true,
  potatoMode: false,
  playAs: 'player',
  upsideDown: false,
  noteScale: 1.0,
  squishNotes: false,
  bouncyNotes: false,
  playbackRate: 1.0,
  scrollSpeed: 1.0,
  mirrorMode: false,
  instakill: false,
  practiceMode: false,
  modchart: 'off',
  randomizer: false,
  healthDrain: false,
  hitsounds: false,
  discoNotes: false,
  costumeSkin: 'auto',
  costumePalettes: {},
  noteColorMode: 'simple',
  noteColors: [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ],
  notePartColors: [
    { inner: [194, 75, 153], highlight: [255, 224, 248], outline: [60, 31, 86] },
    { inner: [0, 255, 255], highlight: [224, 255, 255], outline: [21, 66, 183] },
    { inner: [18, 250, 5], highlight: [228, 255, 224], outline: [10, 68, 71] },
    { inner: [249, 57, 63], highlight: [255, 224, 228], outline: [101, 16, 56] },
  ],
};

export function isPlayerDownscroll(prefs) {
  return prefs.layout === 'vslice' ? true : Boolean(prefs.downscroll);
}

export function loadPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem('multifunk_prefs'));
    if (!saved) {
      return {
        ...DEFAULT_PREFS,
        comboOffset: [...DEFAULT_PREFS.comboOffset],
        keybinds: [...DEFAULT_PREFS.keybinds],
      };
    }
    const layout = ['vslice', 'middlescroll', 'classic'].includes(saved.layout)
      ? saved.layout
      : 'vslice';
    const validOpps = ['auto', ...OPPONENT_KEYS];
    return {
      layout,
      downscroll: layout === 'vslice' ? true : Boolean(saved.downscroll),
      showOpponentNotes: saved.showOpponentNotes !== undefined ? Boolean(saved.showOpponentNotes) : true,
      ghostTapping: saved.ghostTapping !== undefined ? Boolean(saved.ghostTapping) : true,
      botplay: Boolean(saved.botplay),
      botplayKey: typeof saved.botplayKey === 'string' && /^(Digit[0-9]|Numpad[0-9]|F([1-9]|1[0-2]))$/.test(saved.botplayKey) ? saved.botplayKey : 'F5',
      opponentId: validOpps.includes(saved.opponentId) ? saved.opponentId : 'auto',
      noteOffset: typeof saved.noteOffset === 'number' ? Math.max(-500, Math.min(500, saved.noteOffset)) : 0,
      comboOffset: Array.isArray(saved.comboOffset) && saved.comboOffset.length === 4
        ? saved.comboOffset.map(Number)
        : [0, 0, 0, 0],
      keyCount: Math.max(1, Math.min(9, Number(saved.keyCount) || 4)),
      keybindsByCount: (() => {
        const out = JSON.parse(JSON.stringify(DEFAULT_KEYBINDS_BY_COUNT));
        if (saved.keybindsByCount && typeof saved.keybindsByCount === 'object') {
          for (let k = 1; k <= 9; k++) {
            if (Array.isArray(saved.keybindsByCount[k]) && saved.keybindsByCount[k].length === k) {
              out[k] = [...saved.keybindsByCount[k]];
            }
          }
        }
        if (Array.isArray(saved.keybinds) && saved.keybinds.length === 4) {
          out[4] = [...saved.keybinds];
        }
        return out;
      })(),
      keybinds: Array.isArray(saved.keybinds) && saved.keybinds.length === 4
        ? saved.keybinds
        : [...DEFAULT_PREFS.keybinds],
      fpsCap: VALID_FPS_CAPS.includes(Number(saved.fpsCap)) ? Number(saved.fpsCap) : 60,
      showFps: saved.showFps !== undefined ? Boolean(saved.showFps) : true,
      potatoMode: Boolean(saved.potatoMode),
      playAs: ['player', 'opponent', 'both'].includes(saved.playAs) ? saved.playAs : 'player',
      upsideDown: Boolean(saved.upsideDown),
      noteScale: typeof saved.noteScale === 'number' ? Math.max(0.5, Math.min(1.5, Math.round(saved.noteScale * 4) / 4)) : 1.0,
      squishNotes: Boolean(saved.squishNotes),
      bouncyNotes: Boolean(saved.bouncyNotes),
      playbackRate: typeof saved.playbackRate === 'number' ? Math.max(0.5, Math.min(2.0, Math.round(saved.playbackRate * 20) / 20)) : 1.0,
      scrollSpeed: typeof saved.scrollSpeed === 'number' ? Math.max(0.5, Math.min(3.0, Math.round(saved.scrollSpeed * 10) / 10)) : 1.0,
      mirrorMode: Boolean(saved.mirrorMode),
      instakill: Boolean(saved.instakill),
      practiceMode: Boolean(saved.practiceMode),
      modchart: ['off', 'tipsy', 'drunk', 'beatswap', 'tornado'].includes(saved.modchart) ? saved.modchart : 'off',
      randomizer: Boolean(saved.randomizer),
      healthDrain: Boolean(saved.healthDrain),
      hitsounds: Boolean(saved.hitsounds),
      discoNotes: Boolean(saved.discoNotes),
      costumeSkin: typeof saved.costumeSkin === 'string' ? saved.costumeSkin : 'auto',
      costumePalettes: (saved.costumePalettes && typeof saved.costumePalettes === 'object' && !Array.isArray(saved.costumePalettes)) ? saved.costumePalettes : {},
      noteColorMode: saved.noteColorMode === 'advanced' ? 'advanced' : 'simple',
      notePartColors: Array.isArray(saved.notePartColors) && saved.notePartColors.length === 4
        ? saved.notePartColors.map((p, idx) => {
            const def = [
              { inner: [194, 75, 153], highlight: [255, 224, 248], outline: [60, 31, 86] },
              { inner: [0, 255, 255], highlight: [224, 255, 255], outline: [21, 66, 183] },
              { inner: [18, 250, 5], highlight: [228, 255, 224], outline: [10, 68, 71] },
              { inner: [249, 57, 63], highlight: [255, 224, 228], outline: [101, 16, 56] },
            ][idx];
            const cleanRgb = (arr, fb) => Array.isArray(arr) && arr.length === 3
              ? arr.map((v) => Math.max(0, Math.min(255, Math.round(Number(v) || 0))))
              : [...fb];
            return {
              inner: cleanRgb(p?.inner, def.inner),
              highlight: cleanRgb(p?.highlight, def.highlight),
              outline: cleanRgb(p?.outline, def.outline),
            };
          })
        : [
            { inner: [194, 75, 153], highlight: [255, 224, 248], outline: [60, 31, 86] },
            { inner: [0, 255, 255], highlight: [224, 255, 255], outline: [21, 66, 183] },
            { inner: [18, 250, 5], highlight: [228, 255, 224], outline: [10, 68, 71] },
            { inner: [249, 57, 63], highlight: [255, 224, 228], outline: [101, 16, 56] },
          ],
      noteColors: Array.isArray(saved.noteColors) && saved.noteColors.length === 4
        ? saved.noteColors.map((c) => Array.isArray(c) && c.length === 3
            ? [
                Math.max(-180, Math.min(180, Number(c[0]) || 0)),
                Math.max(-100, Math.min(100, Number(c[1]) || 0)),
                Math.max(-100, Math.min(100, Number(c[2]) || 0)),
              ]
            : [0, 0, 0])
        : [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]],
    };
  } catch {
    return {
      ...DEFAULT_PREFS,
      comboOffset: [...DEFAULT_PREFS.comboOffset],
      keybinds: [...DEFAULT_PREFS.keybinds],
    };
  }
}

export function savePrefs(prefs) {
  if (prefs.layout === 'vslice') prefs.downscroll = true;
  localStorage.setItem('multifunk_prefs', JSON.stringify(prefs));
}

function readScoresFromDisk() {
  try {
    return JSON.parse(localStorage.getItem('multifunk_scores')) || {};
  } catch {
    return {};
  }
}

export let cachedScores = readScoresFromDisk();

export const activeChartState = {
  events: [],
  nextEventIndex: 0,
};

export function resetActiveChartEvents(events = activeChartState.events) {
  activeChartState.events = Array.isArray(events) ? events : [];
  for (const event of activeChartState.events) {
    event.triggered = false;
  }
  activeChartState.nextEventIndex = 0;
}

export function saveSongScore(songId, diff, score, accuracy, charTag = 'bf') {
  const key = charTag === 'pico' ? `${songId}_${diff}_pico` : `${songId}_${diff}`;
  const prev = cachedScores[key] || { score: 0, accuracy: 0 };
  if (score > prev.score || accuracy > prev.accuracy) {
    cachedScores[key] = {
      score: Math.max(score, prev.score),
      accuracy: Math.max(accuracy, prev.accuracy),
    };
    try {
      localStorage.setItem('multifunk_scores', JSON.stringify(cachedScores));
    } catch {
      // Ignore storage quota errors
    }
  }
}

export function formatKeyCode(code) {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'NUM ' + code.slice(6);
  const map = {
    ArrowLeft: 'LEFT',
    ArrowDown: 'DOWN',
    ArrowUp: 'UP',
    ArrowRight: 'RIGHT',
    Space: 'SPACE',
    ShiftLeft: 'L-SHIFT',
    ShiftRight: 'R-SHIFT',
  };
  return map[code] || code.toUpperCase();
}

