/* __BOF_RAF_SINGLETON_GUARD__ */
(() => {
  if (window.__bofRafGuardInstalled) return;
  window.__bofRafGuardInstalled = true;
  const origRaf = window.requestAnimationFrame.bind(window);
  const activeLabels = new Map();
  window.requestAnimationFrame = function(cb) {
    if (typeof cb === 'function' && cb.name && cb.name.includes('bof')) {
      const prev = activeLabels.get(cb.name);
      if (prev) cancelAnimationFrame(prev);
      const id = origRaf(cb);
      activeLabels.set(cb.name, id);
      return id;
    }
    return origRaf(cb);
  };
})();
import { scanSpritesheetPalette, recolorCharacterSheetAsync, getOrBuildColorLut16, recolorImageDataWithLut } from './costume-editor.js';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CHARACTER_REGISTRY,
  OPPONENT_KEYS,
  PATHS,
  SONG_CATALOG,
  STORY_WEEKS,
} from './game-data.js';
import { playDialogue } from './dialogue-system.js';
import { playWhittyCutscene } from './whitty-cutscenes.js';
import {
  cachedScores,
  activeChartState,
  canvas,
  ctx,
  drawShadowText,
  formatKeyCode,
  getActiveKeybinds,
  DEFAULT_KEYBINDS_BY_COUNT,
  isPlayerDownscroll,
  loadPrefs,
  savePrefs,
  saveSongScore,
  resetActiveChartEvents,
} from './game-state.js';
import {
  DEVICE_PROFILE,
  clearAudioBufferCache,
  drawSparrowFrame,
  getAtlasAnimFrames,
  getAtlasAnimFramesMulti,
  loadAudioBuffer,
  loadCustomFont,
  loadFirstAudioBuffer,
  loadImage,
  loadJSON,
  loadOptionalImage,
  loadOptionalChartJSON,
  loadOptionalJSON,
  loadOptionalSparrowAtlas,
  loadPackerAtlas,
  loadSparrowAtlas,
  loadSongStem,
  prewarmImages,
} from './asset-loader.js';
import {
  AnimateAtlasRenderer,
  FNFAlphabetRenderer,
  FNFCharacter,
  PhillyStreetsRenderer,
  StageCamera,
} from './renderers.js';
import {
  NoteRenderer,
  MULTIKEY_PRESETS,
  StrumLine,
  parseAnyChart,
} from './notes.js';

// ============================================================================
// 6. MAIN APPLICATION
// ============================================================================

export async function init() {
  const prefs = loadPrefs();
  const isMobileDevice = DEVICE_PROFILE.isMobile;
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

  const [
    ,
    ,
    ,
    ,
    ,
    ,
    ,
    stageData,
    bfData,
    bfAtlas,
    noteAtlas,
    note9kAtlas,
    stageBack,
    stageFront,
    stageCurtains,
    stageLight,
    alphabetAtlas,
    sickImg,
    goodImg,
    badImg,
    shitImg,
    readyImg,
    setImg,
    goImg,
    logoAtlas,
    gfTitleAtlas,
    titleEnterAtlas,
    menuStoryAtlas,
    menuFreeplayAtlas,
    menuOptionsAtlas,
    menuOnlineAtlas,
    menuBgImg,
    menuBgMagentaImg,
    menuDesatImg,
    storyUiAtlas,
    storyCharsAtlas,
    week1Img,
    week2Img,
    week3Img,
    week4Img,
    week5Img,
    week6Img,
    week7Img,
    weekend1Img,
    wiik1Img,
    wiik2Img,
    wiikzImg,
    fpBgBfImg,
    fpBgPicoImg,
    fpTopLoopImg,
    fpMiddleLoopImg,
    fpLowerLoopImg,
    fpClearBoxImg,
    fpSelectorAtlas,
    fpSelectorPicoAtlas,
    fpHighscoreAtlas,
    fpBigNumsAtlas,
    fpMiniArrowImg,
    fpCapsuleAtlas,
    fpCapsulePicoAtlas,
    fpStarsImg,
    fpLetterAtlas,
    fpRankBadgesAtlas,
    fpDjAnimJson,
    fpDjSpriteJson,
    fpDjSpriteImg,
    diffEasyImg,
    diffNormalImg,
    diffHardImg,
    diffHellImg,
    diffHellAtlas,
    storyDiffEasyImg,
    storyDiffNormalImg,
    storyDiffHardImg,
    storyDiffHellImg,
    diffErectImg,
    diffNightmareImg,
    diffNightmareAtlas,
    diffFlameImg,
    diffFlameAtlas,
    albumVol1Img,
    albumVol2Img,
    checkboxAtlas,
    ...numImgs
  ] = await Promise.all([
    loadCustomFont('VCR OSD Mono', PATHS.fontVcr),
    loadCustomFont('VCR OSD Mono Bold', PATHS.fontVcrBold),
    loadCustomFont('5by7', PATHS.font5by7),
    loadCustomFont('5by7 Bold', PATHS.font5by7Bold),
    loadCustomFont("You're Gone", PATHS.fontYoureGone),
    loadCustomFont('DS-Digital', PATHS.fontDsDigital),
    loadCustomFont('Quantico', PATHS.fontQuantico),
    loadJSON(PATHS.stageJson),
    loadJSON(CHARACTER_REGISTRY.boyfriend.json),
    loadSparrowAtlas(CHARACTER_REGISTRY.boyfriend.xml, CHARACTER_REGISTRY.boyfriend.img),
    loadSparrowAtlas(PATHS.noteXml, PATHS.noteImg, null, null, { skipDownscale: true }),
    loadOptionalSparrowAtlas(PATHS.note9kXml, PATHS.note9kImg, null, null, { skipDownscale: true }),
    loadImage(PATHS.stageBack),
    loadImage(PATHS.stageFront),
    loadImage(PATHS.stageCurtains),
    loadImage(PATHS.stageLight),
    loadOptionalSparrowAtlas(PATHS.alphabetXml, PATHS.alphabetImg),
    loadOptionalImage(PATHS.uiSick),
    loadOptionalImage(PATHS.uiGood),
    loadOptionalImage(PATHS.uiBad),
    loadOptionalImage(PATHS.uiShit),
    loadOptionalImage(PATHS.uiReady),
    loadOptionalImage(PATHS.uiSet),
    loadOptionalImage(PATHS.uiGo),
    loadOptionalSparrowAtlas(PATHS.logoXml, PATHS.logoImg),
    loadOptionalSparrowAtlas(PATHS.gfTitleXml, PATHS.gfTitleImg),
    Promise.resolve(null),
    loadOptionalSparrowAtlas('./assets/mainmenu/storymode.xml', './assets/mainmenu/storymode.png')
      .then((a) => a || loadOptionalSparrowAtlas('./assets/mainmenu/menu_story_mode.xml', './assets/mainmenu/menu_story_mode.png')),
    loadOptionalSparrowAtlas('./assets/mainmenu/freeplay.xml', './assets/mainmenu/freeplay.png')
      .then((a) => a || loadOptionalSparrowAtlas('./assets/mainmenu/menu_freeplay.xml', './assets/mainmenu/menu_freeplay.png')),
    loadOptionalSparrowAtlas('./assets/mainmenu/options.xml', './assets/mainmenu/options.png')
      .then((a) => a || loadOptionalSparrowAtlas('./assets/mainmenu/optionsButton.xml', './assets/mainmenu/optionsButton.png'))
      .then((a) => a || loadOptionalSparrowAtlas('./assets/mainmenu/menu_options.xml', './assets/mainmenu/menu_options.png')),
    loadOptionalSparrowAtlas(PATHS.menuOnlineXml, PATHS.menuOnlineImg),
    loadOptionalImage(PATHS.menuBg),
    loadOptionalImage(PATHS.menuBgMagenta),
    loadOptionalImage(PATHS.menuDesat),
    Promise.resolve(null),
    Promise.resolve(null),
    loadOptionalImage('./assets/storymenu/week1.png'),
    loadOptionalImage('./assets/storymenu/week2.png'),
    loadOptionalImage('./assets/storymenu/week3.png'),
    loadOptionalImage('./assets/storymenu/week4.png'),
    loadOptionalImage('./assets/storymenu/week5.png'),
    loadOptionalImage('./assets/storymenu/week6.png'),
    loadOptionalImage('./assets/storymenu/week7.png'),
    loadOptionalImage('./assets/storymenu/weekend1.png'),
    loadOptionalImage('./assets/storymenu/wiik1.png'),
    loadOptionalImage('./assets/storymenu/wiik2.png'),
    loadOptionalImage('./assets/storymenu/wiikz.png'),
    loadOptionalImage(PATHS.fpBgBf),
    loadOptionalImage(PATHS.fpBgPico),
    loadOptionalImage(PATHS.fpTopLoop),
    loadOptionalImage(PATHS.fpMiddleLoop),
    loadOptionalImage(PATHS.fpLowerLoop),
    loadOptionalImage(PATHS.fpClearBox),
    loadOptionalSparrowAtlas(PATHS.fpSelectorXml, PATHS.fpSelectorImg),
    loadOptionalSparrowAtlas(PATHS.fpSelectorPicoXml, PATHS.fpSelectorPicoImg),
    loadOptionalSparrowAtlas(PATHS.fpHighscoreXml, PATHS.fpHighscoreImg),
    loadOptionalSparrowAtlas(PATHS.fpBigNumsXml, PATHS.fpBigNumsImg),
    loadOptionalImage(PATHS.fpMiniArrow),
    loadOptionalSparrowAtlas(PATHS.fpCapsuleXml, PATHS.fpCapsuleImg),
    loadOptionalSparrowAtlas(PATHS.fpCapsulePicoXml, PATHS.fpCapsulePicoImg),
    loadOptionalImage(PATHS.fpStarsImg),
    loadOptionalSparrowAtlas(PATHS.fpLetterXml, PATHS.fpLetterImg),
    loadOptionalSparrowAtlas('./assets/freeplay/rankbadges.xml', './assets/freeplay/rankbadges.png'),
    loadOptionalJSON(PATHS.fpDjAnimJson),
    loadOptionalJSON(PATHS.fpDjSpriteJson),
    loadOptionalImage(PATHS.fpDjSpriteImg),
    loadOptionalImage(PATHS.diffEasy),
    loadOptionalImage(PATHS.diffNormal),
    loadOptionalImage(PATHS.diffHard),
    loadOptionalImage(PATHS.diffHellImg),
    loadOptionalSparrowAtlas(PATHS.diffHellXml, PATHS.diffHellImg),
    loadOptionalImage('./assets/menudifficulties/easy.png'),
    loadOptionalImage('./assets/menudifficulties/normal.png'),
    loadOptionalImage('./assets/menudifficulties/hard.png'),
    loadOptionalImage('./assets/menudifficulties/hell.png'),
    loadOptionalImage(PATHS.diffErect),
    loadOptionalImage(PATHS.diffNightmareImg),
    loadOptionalSparrowAtlas(PATHS.diffNightmareXml, PATHS.diffNightmareImg),
    loadOptionalImage(PATHS.diffFlameImg),
    loadOptionalSparrowAtlas(PATHS.diffFlameXml, PATHS.diffFlameImg),
    loadOptionalImage(PATHS.albumVol1),
    loadOptionalImage(PATHS.albumVol2),
    loadOptionalSparrowAtlas('./assets/options/checkboxanim.xml', './assets/options/checkboxanim.png'),
    ...Array.from({ length: 10 }, (_, d) => loadOptionalImage(`./assets/ui/num${d}.png`)),
  ]);

  const loadGoAudio = (url) => (isMobileDevice ? Promise.resolve(null) : loadAudioBuffer(audioCtx, url));
  const [
    menuMusicBuffer,
    intro3Buf,
    intro2Buf,
    intro1Buf,
    introGoBuf,
    lossSfxBuf,
    lossSfxPicoBuf,
    lossSfxPixelBuf,
    lossSfxPixelPicoBuf,
    gameOverBuf,
    gameOverPicoBuf,
    gameOverPixelBuf,
    gameOverPixelPicoBuf,
    gameOverEndBuf,
    gameOverEndPicoBuf,
    gameOverEndPixelBuf,
    gameOverEndPixelPicoBuf,
  ] = await Promise.all([
    loadAudioBuffer(audioCtx, PATHS.menuMusic),
    loadAudioBuffer(audioCtx, PATHS.sfxIntro3),
    loadAudioBuffer(audioCtx, PATHS.sfxIntro2),
    loadAudioBuffer(audioCtx, PATHS.sfxIntro1),
    loadAudioBuffer(audioCtx, PATHS.sfxIntroGo),
    loadGoAudio(PATHS.sfxLoss),
    loadGoAudio(PATHS.sfxLossPico),
    loadGoAudio(PATHS.sfxLossPixel),
    loadGoAudio(PATHS.sfxLossPixelPico),
    loadGoAudio(PATHS.musicGameOver),
    loadGoAudio(PATHS.musicGameOverPico),
    loadGoAudio(PATHS.musicGameOverPixel),
    loadGoAudio(PATHS.musicGameOverPixelPico),
    loadGoAudio(PATHS.musicGameOverEnd),
    loadGoAudio(PATHS.musicGameOverEndPico),
    loadGoAudio(PATHS.musicGameOverEndPixel),
    loadGoAudio(PATHS.musicGameOverEndPixelPico),
  ]);

  const gameOverAudio = {
    bf: { loss: lossSfxBuf, loop: gameOverBuf, confirm: gameOverEndBuf },
    pico: { loss: lossSfxPicoBuf, loop: gameOverPicoBuf, confirm: gameOverEndPicoBuf },
    pixel: { loss: lossSfxPixelBuf, loop: gameOverPixelBuf, confirm: gameOverEndPixelBuf },
    'pixel-pico': { loss: lossSfxPixelPicoBuf, loop: gameOverPixelPicoBuf, confirm: gameOverEndPixelPicoBuf },
  };

  function playCountdownCue(stepIdx) {
    const buffers = [intro3Buf, intro2Buf, intro1Buf, introGoBuf];
    const buf = buffers[stepIdx];
    if (buf) {
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(audioCtx.destination);
      src.start(audioCtx.currentTime);
      return;
    }

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const freqs = [440, 440, 440, 880];
    osc.type = stepIdx === 3 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freqs[stepIdx] || 440, now);
    if (stepIdx === 3) {
      osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.14);
    }
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (stepIdx === 3 ? 0.32 : 0.16));
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + (stepIdx === 3 ? 0.34 : 0.18));
  }

  function playGameOverSfx(variant) {
    const buf = gameOverAudio[variant]?.loss || gameOverAudio.bf.loss;
    if (buf) {
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(audioCtx.destination);
      src.start(audioCtx.currentTime);
      return;
    }

    // Synthesized descending loss chime fallback
    const now = audioCtx.currentTime;
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.18, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.28);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.3);
    });
  }

  function playGameOverConfirmSfx(variant) {
    const buf = gameOverAudio[variant]?.confirm || gameOverAudio.bf.confirm;
    if (buf) {
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(audioCtx.destination);
      src.start(audioCtx.currentTime);
      return;
    }

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.25);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  function bakeFreeplayBackingCard(bgImg, baseYellow) {
    const off = document.createElement('canvas');
    off.width = CANVAS_WIDTH;
    off.height = CANVAS_HEIGHT;
    const octx = off.getContext('2d');
    octx.fillStyle = baseYellow;
    octx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    octx.save();
    octx.beginPath();
    octx.moveTo(475, 0);
    octx.lineTo(CANVAS_WIDTH, 0);
    octx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT);
    octx.lineTo(355, CANVAS_HEIGHT);
    octx.closePath();
    octx.clip();

    if (bgImg) {
      octx.drawImage(bgImg, 345, 0, CANVAS_WIDTH - 345, CANVAS_HEIGHT);
      octx.fillStyle = 'rgba(18, 16, 32, 0.25)';
      octx.fillRect(345, 0, CANVAS_WIDTH - 345, CANVAS_HEIGHT);
    } else {
      octx.fillStyle = '#1E1B2E';
      octx.fillRect(345, 0, CANVAS_WIDTH - 345, CANVAS_HEIGHT);
    }
    octx.restore();
    return off;
  }

  const fpCardCanvasBf = bakeFreeplayBackingCard(fpBgBfImg, '#FFD838');
  const fpCardCanvasPico = bakeFreeplayBackingCard(fpBgPicoImg || fpBgBfImg, '#A3E635');

  const iconImages = {};
  await Promise.all(
    Object.entries(CHARACTER_REGISTRY).map(async ([key, cfg]) => {
      if (cfg.icon) iconImages[key] = await loadOptionalImage(cfg.icon);
    })
  );

  const loadedCharCache = new Map();
  const originalCharImages = new Map();

  function captureOriginalCharImage(charKey, entry) {
    if (!entry || originalCharImages.has(charKey)) return;
    originalCharImages.set(charKey, {
      atlasImg: entry.atlas?.image || null,
      animImg: entry.animationRenderer?.spriteImg || null,
    });
  }

  let costumeBakeToken = 0;

  function crunchifyCharacterSheet(img) {
    if (!img || !img.width || !img.height || !prefs.potatoMode) return img;
    if (img._crunchedForPotato) return img;
    const factor = 0.24;
    const sw = Math.max(1, Math.round(img.width * factor));
    const sh = Math.max(1, Math.round(img.height * factor));
    const small = document.createElement('canvas');
    small.width = sw;
    small.height = sh;
    const sctx = small.getContext('2d');
    sctx.imageSmoothingEnabled = false;
    sctx.drawImage(img, 0, 0, sw, sh);

    const out = document.createElement('canvas');
    out.width = img.width;
    out.height = img.height;
    const octx = out.getContext('2d');
    octx.imageSmoothingEnabled = false;
    octx.drawImage(small, 0, 0, img.width, img.height);
    small.width = 0;
    small.height = 0;
    out._crunchedForPotato = true;
    return out;
  }

  async function applyCostumePaletteToEntry(charKey, entry) {
    if (!entry) return;
    captureOriginalCharImage(charKey, entry);
    const orig = originalCharImages.get(charKey);
    if (!orig) return;
    const savedPal = prefs.costumePalettes?.[charKey];
    const hasChanges = Boolean(
      savedPal &&
      Array.isArray(savedPal.src) &&
      Array.isArray(savedPal.dst) &&
      savedPal.src.length > 0 &&
      savedPal.src.some((c, idx) =>
        savedPal.dst[idx] &&
        (c[0] !== savedPal.dst[idx][0] || c[1] !== savedPal.dst[idx][1] || c[2] !== savedPal.dst[idx][2])
      )
    );

    if (hasChanges) {
      const token = ++costumeBakeToken;
      if (orig.atlasImg && entry.atlas) {
        const baked = await recolorCharacterSheetAsync(orig.atlasImg, savedPal.src, savedPal.dst);
        if (token === costumeBakeToken) {
          entry.atlas.image = prefs.potatoMode ? crunchifyCharacterSheet(baked) : baked;
        }
      }
      if (orig.animImg && entry.animationRenderer) {
        const bakedAnim = await recolorCharacterSheetAsync(orig.animImg, savedPal.src, savedPal.dst);
        if (token === costumeBakeToken) {
          entry.animationRenderer.spriteImg = prefs.potatoMode ? crunchifyCharacterSheet(bakedAnim) : bakedAnim;
        }
      }
    } else {
      if (orig.atlasImg && entry.atlas) {
        entry.atlas.image = prefs.potatoMode ? crunchifyCharacterSheet(orig.atlasImg) : orig.atlasImg;
      }
      if (orig.animImg && entry.animationRenderer) {
        entry.animationRenderer.spriteImg = prefs.potatoMode ? crunchifyCharacterSheet(orig.animImg) : orig.animImg;
      }
    }
  }

  const initBfEntry = { json: bfData, atlas: bfAtlas, pixel: false, cfg: CHARACTER_REGISTRY.boyfriend };
  loadedCharCache.set('boyfriend', initBfEntry);
  captureOriginalCharImage('boyfriend', initBfEntry);
  applyCostumePaletteToEntry('boyfriend', initBfEntry);

  async function ensureCharacterLoaded(charKey) {
    if (loadedCharCache.has(charKey)) {
      const cached = loadedCharCache.get(charKey);
      const img = cached?.atlas?.image;
      const isDetached = img && typeof img.width === 'number' && img.width === 0;
      if (!isDetached) {
        await applyCostumePaletteToEntry(charKey, cached);
        return cached;
      }
      loadedCharCache.delete(charKey);
      originalCharImages.delete(charKey);
    }
    const cfg = CHARACTER_REGISTRY[charKey];
    if (!cfg) return null;
    try {
      let json = await loadOptionalJSON(cfg.json);
      if (!json && cfg.defaultJson) json = cfg.defaultJson;
      if (!json) throw new Error(`Missing character JSON for ${charKey}`);

      let atlas = null;
      if (cfg.txt) {
        try {
          atlas = await loadPackerAtlas(cfg.txt, cfg.img);
        } catch {
          if (cfg.fallbackXml) atlas = await loadSparrowAtlas(cfg.fallbackXml, cfg.img);
        }
      } else if (cfg.xml || cfg.fallbackXml) {
        atlas = await loadSparrowAtlas(cfg.xml, cfg.img, cfg.fallbackXml || null, cfg.fallbackImg || null);
      }

      let animationRenderer = null;
      let spriteImg = null;
      if (cfg.animationJson && cfg.spriteJson && cfg.spriteImg) {
        const [animationJson, spriteJson, loadedSpriteImg] = await Promise.all([
          loadJSON(cfg.animationJson),
          loadJSON(cfg.spriteJson),
          loadImage(cfg.spriteImg),
        ]);
        spriteImg = loadedSpriteImg;
        animationRenderer = new AnimateAtlasRenderer(animationJson, spriteJson, loadedSpriteImg);
      }
      if (!atlas && animationRenderer && spriteImg) {
        atlas = { image: spriteImg, frames: [], cache: new Map(), useTrimmedCache: false };
      }
      if (!atlas) throw new Error(`Missing atlas for ${charKey}`);

      const entry = { json, atlas, pixel: Boolean(cfg.pixel), cfg, animationRenderer };
      loadedCharCache.set(charKey, entry);
      await applyCostumePaletteToEntry(charKey, entry);
      return entry;
    } catch (err) {
      if (cfg.fallback) {
        console.warn(`Unable to load ${charKey}; using ${cfg.fallback}.`, err);
        const fb = await ensureCharacterLoaded(cfg.fallback);
        if (fb) {
          const merged = { ...fb, cfg };
          loadedCharCache.set(charKey, merged);
          return merged;
        }
      }
      console.error(`Unable to load character ${charKey}.`, err);
      return null;
    }
  }

  if (!isMobileDevice) {
    await Promise.all([ensureCharacterLoaded('gf'), ensureCharacterLoaded('dad'), ensureCharacterLoaded('pico')]);
  }

  const loadedStages = new Map();
  let activeStageId = 'stage';
  const getEffectiveStageScale = () => (prefs.potatoMode ? 0.22 : DEVICE_PROFILE.stageScale);

  // --- Mobile-only CSS controls & Unfullscreen Auto-Pause ---
  let pendingMobileRefullscreen = false;
  function syncMobileCssButtons() {
    const selectors = '.mobile-controls, .mobile-btn, .touch-controls, #mobile-controls, #fullscreen-btn, #pause-btn';
    document.querySelectorAll(selectors).forEach((el) => {
      el.style.display = isMobileDevice ? '' : 'none';
    });
  }
  syncMobileCssButtons();

  function handleMobileFullscreenChange() {
    syncMobileCssButtons();
    if (!isMobileDevice) return;
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    if (!isFs && (gameState === 'playing' || gameState === 'countdown')) {
      pendingMobileRefullscreen = true;
      if (typeof pauseGameplay === 'function') {
        pauseGameplay();
      } else {
        gameState = 'paused';
      }
      showStatusBanner('PAUSED - TAP TO RE-ENTER FULLSCREEN', '#FFD838', 3.0);
    }
  }
  document.addEventListener('fullscreenchange', handleMobileFullscreenChange);
  document.addEventListener('webkitfullscreenchange', handleMobileFullscreenChange);

  window.addEventListener('pointerdown', () => {
    if (isMobileDevice && pendingMobileRefullscreen) {
      pendingMobileRefullscreen = false;
      const el = document.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) req.call(el).catch(() => {});
    }
  }, { passive: true });
  let stageBakeScale = getEffectiveStageScale();

  function bakeStageComposite(layers, width = 2600, height = 1400) {
    const scale = getEffectiveStageScale();
    stageBakeScale = scale;
    const off = document.createElement('canvas');
    off.width = Math.max(1, Math.round(width * scale));
    off.height = Math.max(1, Math.round(height * scale));
    const octx = off.getContext('2d');
    if (prefs.potatoMode) octx.imageSmoothingEnabled = false;
    octx.scale(scale, scale);
    for (const l of layers) {
      if (!l || !l.img) continue;
      octx.save();
      if (l.pixel || prefs.potatoMode) octx.imageSmoothingEnabled = false;
      if (l.filter && !isMobileDevice && !prefs.potatoMode) octx.filter = l.filter;
      const w = l.img.width * (l.sx || 1);
      const h = l.img.height * (l.sy || l.sx || 1);
      octx.drawImage(l.img, l.x + 600, l.y + 350, w, h);
      octx.restore();
    }
    off._bakeScale = scale;
    return off;
  }

  async function loadStageBundle(stageId) {
    if (loadedStages.has(stageId)) return loadedStages.get(stageId);
    const bundle = { id: stageId, composite: null };

    if (stageId === 'halloween') {
      const bg = (await loadOptionalImage('./stages/spooky/halloween_bg.png')) || (await loadOptionalImage('./stages/halloween/halloween_bg.png'));
      if (bg) bundle.composite = bakeStageComposite([{ img: bg, x: -200, y: -150, sx: 1.25 }]);
    } else if (stageId === 'phillyStreets' || stageId === 'phillyStreetsErect') {
      const erect = stageId === 'phillyStreetsErect';
      const stageDefinition = await loadOptionalJSON(
        erect ? PATHS.phillyStreetsErectJson : PATHS.phillyStreetsJson,
      );
      if (stageDefinition) {
        const rawChars = stageDefinition.characters || {};
        const adjustedChars = JSON.parse(JSON.stringify(rawChars));
        if (adjustedChars.bf && Array.isArray(adjustedChars.bf.position)) {
          adjustedChars.bf.position[0] -= 155;
        }
        bundle.characters = adjustedChars;
        bundle.defaultZoom = Number(stageDefinition.cameraZoom) || 0.77;
        bundle.cameraBounds = stageDefinition.cameraBounds || null;
      }
      if (stageDefinition && Array.isArray(stageDefinition.props)) {
        const props = await Promise.all(stageDefinition.props.map(async (prop) => {
          if (typeof prop.assetPath !== 'string' || prop.assetPath.startsWith('#')) return prop;
          const assetPath = prop.assetPath.replace(/^phillyStreets\//, '');
          const imageUrl = `./stages/${assetPath}.png`;
          const atlas = Array.isArray(prop.animations) && prop.animations.length > 0
            ? await loadOptionalSparrowAtlas(`./stages/${assetPath}.xml`, imageUrl)
            : null;
          const image = atlas ? atlas.image : await loadOptionalImage(imageUrl);
          if (!image) return null;

          const animation = Array.isArray(prop.animations) ? prop.animations[0] : null;
          const frames = atlas
            ? (animation?.prefix || animation?.name
              ? getAtlasAnimFrames(atlas, animation.prefix || animation.name)
              : atlas.frames)
            : [];
          return {
            ...prop,
            atlas,
            image,
            frames: frames.length > 0 ? frames : (atlas ? atlas.frames : []),
          };
        }));
        bundle.stageRenderer = new PhillyStreetsRenderer(props.filter(Boolean));
      }

      if (!bundle.stageRenderer?.hasVisualAssets) {
        const [sky, city, win, behind, street] = await Promise.all([
          loadOptionalImage('./stages/philly/sky.png'),
          loadOptionalImage('./stages/philly/city.png'),
          loadOptionalImage('./stages/philly/win0.png'),
          loadOptionalImage('./stages/philly/behindTrain.png'),
          loadOptionalImage('./stages/philly/street.png'),
        ]);
        if (sky) {
          bundle.composite = bakeStageComposite([
            { img: sky, x: -180, y: -120, sx: 1.3 },
            { img: city, x: -180, y: -100, sx: 1.3 },
            { img: win, x: -180, y: -100, sx: 1.3 },
            { img: behind, x: -180, y: -100, sx: 1.3 },
            { img: street, x: -180, y: -100, sx: 1.3 },
          ]);
        }
      }
    } else if (stageId === 'philly') {
      const stageDefinition = await loadOptionalJSON('./stages/philly/philly.json');
      bundle.defaultZoom = Number(stageDefinition?.defaultZoom) || 1.02;
      const bfPos = Array.isArray(stageDefinition?.boyfriend) ? [...stageDefinition.boyfriend] : [770, 100];
      const gfPos = Array.isArray(stageDefinition?.girlfriend) ? [...stageDefinition.girlfriend] : [400, 130];
      const dadPos = Array.isArray(stageDefinition?.opponent) ? [...stageDefinition.opponent] : [100, 100];
      dadPos[1] = Math.max(dadPos[1], 165);
      bundle.characters = {
        bf: { position: bfPos, cameraOffsets: stageDefinition?.camera_boyfriend || [-60, -20] },
        gf: { position: gfPos, cameraOffsets: stageDefinition?.camera_girlfriend || [0, 0] },
        dad: { position: dadPos, cameraOffsets: stageDefinition?.camera_opponent || [80, -30] },
      };

      const [sky, city, win, behind, street] = await Promise.all([
        loadOptionalImage('./stages/philly/sky.png'),
        loadOptionalImage('./stages/philly/city.png'),
        loadOptionalImage('./stages/philly/win0.png'),
        loadOptionalImage('./stages/philly/behindTrain.png'),
        loadOptionalImage('./stages/philly/street.png'),
      ]);
      if (sky) {
        bundle.composite = bakeStageComposite([
          { img: sky, x: -180, y: -120, sx: 1.3 },
          { img: city, x: -180, y: -100, sx: 1.3 },
          { img: win, x: -180, y: -100, sx: 1.3 },
          { img: behind, x: -180, y: -100, sx: 1.3 },
          { img: street, x: -180, y: -100, sx: 1.3 },
        ]);
      }
    } else if (stageId === 'limo') {
      const [sunset, bgLimo, limoDrive] = await Promise.all([
        loadOptionalImage('./stages/limo/limoSunset.png'),
        loadOptionalImage('./stages/limo/bgLimo.png'),
        loadOptionalImage('./stages/limo/limoDrive.png'),
      ]);
      if (sunset) {
        bundle.composite = bakeStageComposite([
          { img: sunset, x: -360, y: -320, sx: 1.55 },
          { img: bgLimo, x: -240, y: 170, sx: 1.25 },
          { img: limoDrive, x: -440, y: 465, sx: 1.48 },
        ]);
      }
    } else if (stageId === 'mall') {
      const [walls, esc, tree, snow] = await Promise.all([
        loadOptionalImage('./stages/mall/bgWalls.png'),
        loadOptionalImage('./stages/mall/bgEscalator.png'),
        loadOptionalImage('./stages/mall/christmasTree.png'),
        loadOptionalImage('./stages/mall/fgSnow.png'),
      ]);
      if (walls) {
        bundle.composite = bakeStageComposite([
          { img: walls, x: -650, y: -340, sx: 0.92 },
          { img: esc, x: -650, y: -340, sx: 0.92 },
          { img: tree, x: 310, y: -195, sx: 0.92 },
          { img: snow, x: -580, y: 690, sx: 1.1 },
        ]);
      }
    } else if (stageId === 'mallEvil') {
      const [walls, tree, snow] = await Promise.all([
        loadOptionalImage('./stages/mallEvil/evilWalls.png'),
        loadOptionalImage('./stages/mallEvil/evilTree.png'),
        loadOptionalImage('./stages/mallEvil/evilSnow.png'),
      ]);
      if (walls) {
        bundle.composite = bakeStageComposite([
          { img: walls, x: -650, y: -340, sx: 0.92 },
          { img: tree, x: 310, y: -195, sx: 0.92 },
          { img: snow, x: -580, y: 690, sx: 1.1 },
        ]);
      }
    } else if (stageId === 'school' || stageId === 'schoolEvil') {
      bundle.defaultZoom = 1.05;
      bundle.characters = {
        bf: { position: [970, 320], cameraOffsets: [-120, -70] },
        gf: { position: [580, 190], cameraOffsets: [0, 0] },
        dad: {
          position: stageId === 'schoolEvil' ? [220, 295] : [220, 220],
          cameraOffsets: stageId === 'schoolEvil' ? [130, -20] : [140, 35],
        },
      };
      const evilSchool = stageId === 'schoolEvil'
        ? await loadOptionalImage('./stages/schoolEvil/evilSchool.png')
        : null;
      const [sky, school, street, treesBack, trees] = await Promise.all([
        loadOptionalImage('./stages/school/weebSky.png'),
        evilSchool ? Promise.resolve(evilSchool) : loadOptionalImage('./stages/school/weebSchool.png'),
        loadOptionalImage('./stages/school/weebStreet.png'),
        loadOptionalImage('./stages/school/weebTreesBack.png'),
        loadOptionalImage('./stages/school/weebTrees.png'),
      ]);
      const evilFilter = (stageId === 'schoolEvil' && !evilSchool)
        ? 'hue-rotate(300deg) saturate(1.9) brightness(0.65)'
        : null;
      if (sky || school) {
        bundle.composite = bakeStageComposite([
          { img: sky, x: -280, y: -160, sx: 7.2, sy: 7.2, pixel: true, filter: evilFilter },
          { img: school, x: -280, y: -160, sx: 7.2, sy: 7.2, pixel: true, filter: evilFilter },
          { img: street, x: -280, y: -160, sx: 7.2, sy: 7.2, pixel: true, filter: evilFilter },
          { img: treesBack, x: -280, y: -160, sx: 7.2, sy: 7.2, pixel: true, filter: evilFilter },
          { img: trees, x: -280, y: -160, sx: 7.2, sy: 7.2, pixel: true, filter: evilFilter },
        ]);
      }
    } else if (stageId === 'tank') {
      const [sky, clouds, mountains, buildings, ruins, ground] = await Promise.all([
        loadOptionalImage('./stages/tank/tankSky.png'),
        loadOptionalImage('./stages/tank/tankClouds.png'),
        loadOptionalImage('./stages/tank/tankMountains.png'),
        loadOptionalImage('./stages/tank/tankBuildings.png'),
        loadOptionalImage('./stages/tank/tankRuins.png'),
        loadOptionalImage('./stages/tank/tankGround.png'),
      ]);
      if (sky) {
        bundle.composite = bakeStageComposite([
          { img: sky, x: -350, y: -280, sx: 1.3 },
          { img: clouds, x: -350, y: -200, sx: 1.3 },
          { img: mountains, x: -350, y: -150, sx: 1.3 },
          { img: buildings, x: -350, y: -130, sx: 1.3 },
          { img: ruins, x: -350, y: -130, sx: 1.3 },
          { img: ground, x: -380, y: -150, sx: 1.3 },
        ]);
      }
    } else if (stageId === 'unknownnew') {
      const stageDefinition = await loadOptionalJSON('./stages/unknownnew/unknownnew.json');
      if (stageDefinition) {
        bundle.defaultZoom = Number(stageDefinition.defaultZoom) || 0.85;
        bundle.characters = {
          bf: { position: stageDefinition.boyfriend, cameraOffsets: stageDefinition.camera_boyfriend },
          gf: { position: stageDefinition.girlfriend, cameraOffsets: stageDefinition.camera_girlfriend },
          dad: { position: stageDefinition.opponent, cameraOffsets: stageDefinition.camera_opponent },
        };
      }
      const [bg, layer4, layer5, split8, platform] = await Promise.all([
        loadOptionalImage('./stages/unknownnew/unknownBG.png'),
        loadOptionalImage('./stages/unknownnew/4.png'),
        loadOptionalImage('./stages/unknownnew/5.png'),
        loadOptionalImage('./stages/unknownnew/8split.png'),
        loadOptionalImage('./stages/unknownnew/platform.png'),
      ]);
      if (bg || platform) {
        bundle.composite = bakeStageComposite([
          { img: bg, x: -450, y: -100, sx: 2.0 },
          { img: layer4, x: 23, y: 150, sx: 2.0 },
          { img: layer5, x: -458, y: 254, sx: 2.4 },
          { img: platform, x: 215, y: 695, sx: 1.0 },
          { img: platform, x: 1365, y: 695, sx: 1.0 },
          { img: split8, x: 0, y: -500, sx: 2.4 },
        ], 3400, 1800);
      }
    } else if (stageId === 'arena') {
      const stageDefinition = await loadOptionalJSON('./stages/arena/arenanew.json');
      if (stageDefinition) {
        bundle.defaultZoom = Number(stageDefinition.defaultZoom) || 0.7;
        bundle.characters = {
          bf: { position: stageDefinition.boyfriend, cameraOffsets: stageDefinition.camera_boyfriend },
          gf: { position: stageDefinition.girlfriend, cameraOffsets: stageDefinition.camera_girlfriend },
          dad: { position: stageDefinition.opponent, cameraOffsets: stageDefinition.camera_opponent },
        };
      }
      const [sky, stands, railing, ground] = await Promise.all([
        loadOptionalImage('./stages/arena/skyBG.png'),
        loadOptionalImage('./stages/arena/standsBG.png'),
        loadOptionalImage('./stages/arena/railingBG.png'),
        loadOptionalImage('./stages/arena/groundBG.png'),
      ]);
      if (sky || ground) {
        bundle.composite = bakeStageComposite([
          { img: sky, x: -450, y: -175, sx: 0.9 },
          { img: stands, x: -450, y: -225, sx: 0.9 },
          { img: railing, x: -450, y: -200, sx: 0.9 },
          { img: ground, x: -450, y: -100, sx: 0.9 },
        ]);
      }
    } else if (stageId === 'boxingnight') {
      const stageDefinition = await loadOptionalJSON('./stages/boxingnight/boxingnightnew.json');
      if (stageDefinition) {
        bundle.defaultZoom = Number(stageDefinition.defaultZoom) || 0.7;
        bundle.characters = {
          bf: { position: stageDefinition.boyfriend, cameraOffsets: stageDefinition.camera_boyfriend },
          gf: { position: stageDefinition.girlfriend, cameraOffsets: stageDefinition.camera_girlfriend },
          dad: { position: stageDefinition.opponent, cameraOffsets: stageDefinition.camera_opponent },
        };
      }
      const [bg, crowd1, crowd2, crowd3, ring] = await Promise.all([
        loadOptionalImage('./stages/boxingnight/bg.png'),
        loadOptionalImage('./stages/boxingnight/crowd1.png'),
        loadOptionalImage('./stages/boxingnight/crowd2.png'),
        loadOptionalImage('./stages/boxingnight/crowd3.png'),
        loadOptionalImage('./stages/boxingnight/ring.png'),
      ]);
      if (bg || ring) {
        bundle.composite = bakeStageComposite([
          { img: bg, x: -500, y: -125, sx: 1.8 },
          { img: crowd1, x: -500, y: 35, sx: 1.8 },
          { img: crowd2, x: -500, y: 252, sx: 1.8 },
          { img: crowd3, x: -500, y: 366, sx: 1.8 },
          { img: ring, x: -600, y: 136, sx: 0.9 },
        ]);
      }
    } else if (stageId === 'alley') {
      bundle.defaultZoom = 0.9;
      bundle.characters = {
        bf: { position: [770, 100], cameraOffsets: [0, 0] },
        gf: { position: [400, 130], cameraOffsets: [-20, 80] },
        dad: { position: [100, 100], cameraOffsets: [-70, -45] },
      };
      const [bg, front] = await Promise.all([
        loadOptionalImage('./stages/alley/whittyBack.png'),
        loadOptionalImage('./stages/alley/whittyFront.png'),
      ]);
      if (bg) {
        bundle.composite = bakeStageComposite([
          { img: bg, x: -500, y: -300, sx: 1 },
          { img: front, x: -650, y: 600, sx: 1.1 },
        ], 2800, 1600);
      }
    } else if (stageId === 'alley-ballistic') {
      bundle.defaultZoom = 0.9;
      bundle.characters = {
        bf: { position: [770, 100], cameraOffsets: [0, 0] },
        gf: { position: [400, 130], cameraOffsets: [-20, 80] },
        dad: { position: [100, 100], cameraOffsets: [-70, -45] },
      };
      const grabSparrowFrame = async (xmlUrl, imgUrl, preferredPrefix) => {
        try {
          const xmlRes = await fetch(xmlUrl);
          if (!xmlRes.ok) return null;
          const xmlText = await xmlRes.text();
          const img = await new Promise((res) => {
            const el = new Image();
            el.onload = () => res(el);
            el.onerror = () => res(null);
            el.src = imgUrl;
          });
          if (!img) return null;
          const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
          const nodes = Array.from(doc.getElementsByTagName('SubTexture'));
          const pref = String(preferredPrefix || '').toLowerCase();
          const node = (pref && nodes.find((n) => (n.getAttribute('name') || '').toLowerCase().startsWith(pref))) || nodes[0];
          if (!node) return img;
          const x = Number(node.getAttribute('x')) || 0;
          const y = Number(node.getAttribute('y')) || 0;
          const width = Number(node.getAttribute('width')) || 1;
          const height = Number(node.getAttribute('height')) || 1;
          const rotated = node.getAttribute('rotated') === 'true';
          const fx = Number(node.getAttribute('frameX')) || 0;
          const fy = Number(node.getAttribute('frameY')) || 0;
          const fw = Math.max(1, Number(node.getAttribute('frameWidth')) || (rotated ? height : width));
          const fh = Math.max(1, Number(node.getAttribute('frameHeight')) || (rotated ? width : height));
          const c = document.createElement('canvas');
          c.width = fw;
          c.height = fh;
          const cx = c.getContext('2d');
          if (rotated) {
            cx.translate(-fx + height, -fy);
            cx.rotate(Math.PI / 2);
            cx.drawImage(img, x, y, width, height, 0, 0, width, height);
          } else {
            cx.drawImage(img, x, y, width, height, -fx, -fy, width, height);
          }
          return c;
        } catch {
          return null;
        }
      };
      const bg0 = await grabSparrowFrame(
        './stages/alley-ballistic/ballisticBG.xml',
        './stages/alley-ballistic/ballisticBG.png',
        'Background Whitty Moving'
      );
      if (bg0) {
        bundle.composite = bakeStageComposite([
          { img: bg0, x: -600, y: -200, sx: 1 },
        ], 2800, 1600);
      }
    } else if (stageId === 'room') {
      bundle.defaultZoom = 0.8;
      bundle.characters = {
        bf: { position: [1100, 100], cameraOffsets: [0, 0] },
        gf: { position: [400, 130], cameraOffsets: [0, 0] },
        dad: { position: [100, 200], cameraOffsets: [0, 0] },
      };
      const [outside, roomBg] = await Promise.all([
        loadOptionalImage('./stages/nonsense/Outside.png'),
        loadOptionalImage('./stages/nonsense/BACKGROUND.png'),
      ]);
      if (outside || roomBg) {
        bundle.composite = bakeStageComposite([
          { img: outside, x: -600, y: 40, sx: 0.8 },
          { img: roomBg, x: -800, y: -370, sx: 0.9 },
        ], 2700, 1500);
      }
    } else if (stageId === 'room-space') {
      bundle.defaultZoom = 0.8;
      bundle.characters = {
        bf: { position: [1100, 100], cameraOffsets: [0, 0] },
        gf: { position: [400, 130], cameraOffsets: [0, 0] },
        dad: { position: [-100, -50], cameraOffsets: [0, 0] },
      };
      const [spaceOut, spaceRoomFrame] = await Promise.all([
        loadOptionalImage('./stages/nonsense/Outside_Space.png'),
        loadOptionalImage('./stages/nonsense/BACKGROUND_space_frame0.png'),
      ]);
      if (spaceOut || spaceRoomFrame) {
        bundle.composite = bakeStageComposite([
          { img: spaceOut, x: -800, y: -370, sx: 0.8 },
          { img: spaceRoomFrame, x: -800, y: -370, sx: 0.9 },
        ], 2700, 1500);
      }
    }

    loadedStages.set(stageId, bundle);
    return bundle;
  }

  const fullCoverScale = Math.max(1.35, (CANVAS_WIDTH * 2.3) / Math.max(1, stageBack.width));
  const baseStageComposite = (() => {
    const backScaleX = fullCoverScale;
    const backScaleY = Math.max(1.15, fullCoverScale * 0.85);
    const backW = stageBack.width * backScaleX;
    const backX = CANVAS_WIDTH / 2 - backW / 2 + 120;

    const frontScaleX = fullCoverScale * 1.05;
    const frontScaleY = 1.25;
    const frontW = stageFront.width * frontScaleX;
    const frontX = CANVAS_WIDTH / 2 - frontW / 2 + 120;

    return bakeStageComposite([
      { img: stageBack, x: backX, y: -280, sx: backScaleX, sy: backScaleY },
      { img: stageFront, x: frontX, y: 585, sx: frontScaleX, sy: frontScaleY },
    ]);
  })();

  const djAnimateRenderer = new AnimateAtlasRenderer(fpDjAnimJson, fpDjSpriteJson, fpDjSpriteImg);
  const alphabetRenderer = new FNFAlphabetRenderer(alphabetAtlas);
  noteAtlas.useTrimmedCache = true;
  if (note9kAtlas) note9kAtlas.useTrimmedCache = true;
  const noteRenderer = new NoteRenderer(noteAtlas, note9kAtlas);
  const ratingImages = {
    'SICK!!': sickImg,
    'GOOD!': goodImg,
    'BAD': badImg,
    'SHIT': shitImg,
  };

  const weekImages = {
    week1: week1Img,
    week2: week2Img,
    week3: week3Img,
    week4: week4Img,
    week5: week5Img,
    week6: week6Img,
    week7: week7Img,
    weekend1: weekend1Img,
    wiik1: wiik1Img,
    wiik2: wiik2Img,
    wiikz: wiikzImg,
  };

  function splitMenuButtonFrames(atlas) {
    if (!atlas || !atlas.frames.length) return { idle: [], selected: [] };
    const selected = atlas.frames
      .filter((f) => /selected|white/i.test(f.name))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const idle = atlas.frames
      .filter((f) => !/selected|white/i.test(f.name))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    return {
      idle: idle.length > 0 ? idle : atlas.frames,
      selected: selected.length > 0 ? selected : (idle.length > 0 ? idle : atlas.frames),
    };
  }

  const menuButtonSets = [
    { ...splitMenuButtonFrames(menuStoryAtlas), atlas: menuStoryAtlas, label: 'STORY MODE' },
    { ...splitMenuButtonFrames(menuFreeplayAtlas), atlas: menuFreeplayAtlas, label: 'FREEPLAY' },
    { ...splitMenuButtonFrames(menuOptionsAtlas), atlas: menuOptionsAtlas, label: 'OPTIONS' },
    {
      ...splitMenuButtonFrames(menuOnlineAtlas),
      atlas: menuOnlineAtlas,
      label: 'ONLINE',
      idleScale: 0.60,
      selectedScale: .65,
    },
  ];

  const bigNumberFrames = new Map();
  if (fpBigNumsAtlas) {
    const numNames = ['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE'];
    for (let d = 0; d < 10; d++) {
      const f = getAtlasAnimFramesMulti(fpBigNumsAtlas, [numNames[d], String(d)]);
      if (f.length > 0) bigNumberFrames.set(String(d), f[0]);
    }
  }

  const fpCapsuleFramesBf = fpCapsuleAtlas
    ? fpCapsuleAtlas.frames.filter((f) => f.name.toLowerCase().includes('capsule')).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    : [];
  const fpCapsuleFramesPico = fpCapsulePicoAtlas
    ? fpCapsulePicoAtlas.frames.filter((f) => f.name.toLowerCase().includes('capsule')).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    : [];

  let boyfriend = new FNFCharacter(bfData, bfAtlas, stageData.boyfriend, {
    isPlayer: true,
    swapLeftRight: false,
  });
  let activePlayerId = 'boyfriend';
  let superBfSwapped = false;
  let superBfBrightness = 1;
  let superBfSwapHelper = null;

  function getOppTagTeamMode(noteTimeSec) {
    const barSec = (4 * 60) / Math.max(1, activeChart?.bpm || 165);
    const bar = Math.floor((Number(noteTimeSec || 0) + 0.02) / barSec);
    if (activeSongMeta?.oppPartner === 'keith' && String(activeSongMeta?.id || '').includes('out_funked')) {
      // Both sing on climax duet bars, pre-drop riser hit, and final ending bars
      if ((bar >= 88 && bar <= 95) || bar >= 110 || (bar >= 76 && bar <= 77) || (bar >= 58 && bar <= 59)) return 'both';
      // Keith takes alternating phrases & the higher-octave Verse 2 bars
      if (
        bar === 12 || bar === 13 || bar === 20 || bar === 21 ||
        bar === 26 || bar === 30 ||
        (bar >= 32 && bar < 48 && bar % 4 === 2) ||
        bar === 50 || bar === 51 || bar === 56 || bar === 57 ||
        bar === 68 || bar === 69 ||
        bar === 82 || bar === 86 ||
        bar === 98 || bar === 99 ||
        bar === 106 || bar === 107
      ) return 'keith';
      return 'bof';
    }
    return (Math.floor(bar / 2) % 2 === 0) ? 'bof' : 'keith';
  }
  let girlfriend = null;
  let boyfriendPartner = null;
  let opponentChar = null;
  let opponentPartner = null;
  let activeOpponentId = 'dad';
  let gfActsAsOpponent = false;
  let activeSongMeta = SONG_CATALOG[0];
  const skySkinKeys = ['sky_classic', 'sky_redux', 'sky_manifest'];
    const boyfriendSkinKeys = ['boyfriend', 'bf26', 'bf-christmas', 'bf-car', 'bf-pixel', 'bfmii', 'boxing_bf', 'sky_classic', 'sky_redux', 'sky_manifest', ...Object.keys(CHARACTER_REGISTRY).filter((k) => CHARACTER_REGISTRY[k]?.isBobfriendClone)];

  async function setStageCast(bfKey, gfKey, oppKey, hideSeparateOpponent = false, bfPartnerKey = null, oppPartnerKey = null) {
    if (
      prefs.costumeSkin &&
      prefs.costumeSkin !== 'auto' &&
      boyfriendSkinKeys.includes(prefs.costumeSkin) &&
      boyfriendSkinKeys.includes(bfKey)
    ) {
      bfKey = prefs.costumeSkin;
    }
    const isBlazinBrawl = Boolean(activeSongMeta?.blazin);
    const stageCharacters = loadedStages.get(activeStageId)?.characters || {};
    const stageBfPos = stageCharacters.bf?.position;
    const stageGfPos = stageCharacters.gf?.position;
    const stageOppPos = stageCharacters.dad?.position;
    const bfStagePos = Array.isArray(stageBfPos)
      ? stageBfPos
      : (Array.isArray(stageData.boyfriend) ? stageData.boyfriend : [770, 100]);
    const gfStagePos = Array.isArray(stageGfPos)
      ? stageGfPos
      : (Array.isArray(stageData.girlfriend) ? stageData.girlfriend : [400, 130]);
    const oppStagePos = Array.isArray(stageOppPos)
      ? stageOppPos
      : (Array.isArray(stageData.opponent) ? stageData.opponent : [100, 100]);

    gfActsAsOpponent = hideSeparateOpponent;

    const [baseBfEntry, pEntry, p2Entry, gfEntry, oppEntry, opp2Entry] = await Promise.all([
      ensureCharacterLoaded('boyfriend'),
      ensureCharacterLoaded(bfKey),
      bfPartnerKey ? ensureCharacterLoaded(bfPartnerKey) : Promise.resolve(null),
      ensureCharacterLoaded(gfKey),
      hideSeparateOpponent ? Promise.resolve(null) : ensureCharacterLoaded(oppKey),
      (!hideSeparateOpponent && oppPartnerKey) ? ensureCharacterLoaded(oppPartnerKey) : Promise.resolve(null),
    ]);

    const isVSliceStage = activeStageId === 'phillyStreets' || activeStageId === 'phillyStreetsErect';
    const nativeOppId = activeSongMeta?.opp || 'dad';
    const nativeOppEntry = (!hideSeparateOpponent && nativeOppId && nativeOppId !== 'boyfriend')
      ? await ensureCharacterLoaded(nativeOppId)
      : null;

    const getEntryMetrics = (entry, fallbackW = 350, fallbackH = 412) => {
      const pos = Array.isArray(entry?.json?.position) ? entry.json.position : [0, 350];
      const anims = Array.isArray(entry?.json?.animations) ? entry.json.animations : [];
      const idle = anims.find((a) => a.anim === 'idle' || a.anim === 'danceLeft') || anims[0];
      const frame = idle && entry?.atlas ? getAtlasAnimFrames(entry.atlas, idle.prefix || idle.name)?.[0] : null;
      const scale = Number(entry?.json?.scale) || 1;
      const w = Number(frame?.frameWidth || frame?.w || fallbackW) * scale;
      const h = Number(frame?.frameHeight || frame?.h || fallbackH) * scale;
      return { posX: Number(pos[0]) || 0, posY: Number(pos[1]) || 0, w, h };
    };

    const getCharVisualSize = (charObj, fallbackW = 350, fallbackH = 412) => {
      const f = charObj?.currentAnim?.frames?.[0];
      const scale = Number(charObj?.scale) || 1;
      return {
        w: Number(f?.frameWidth || f?.w || fallbackW) * scale,
        h: Number(f?.frameHeight || f?.h || fallbackH) * scale,
      };
    };

    const alignCharacterToNativeFloor = (charObj, skinId, nativeId, baseStagePos, vSliceFloorY = null) => {
      if (!charObj || !skinId) return;
      const isBottomCenter = Boolean(charObj.anchorBottomCenter || charObj.animationRenderer);

      // V-Slice stages store exact bottom-center feet coordinates in stageCharacters.*.position
      if (isVSliceStage && typeof vSliceFloorY === 'number') {
        const { h: curH } = getCharVisualSize(charObj, 350, 412);
        charObj.y = isBottomCenter ? vSliceFloorY : (vSliceFloorY - curH);
        return;
      }

      // Psych / Base stages: compute native character's feet Y & center X, then align active character to that floor
      if (skinId === nativeId && !isBottomCenter) return;
      const refEntry = (nativeId === 'boyfriend' ? baseBfEntry : nativeOppEntry) || baseBfEntry;
      if (!refEntry) return;

      const ref = getEntryMetrics(refEntry, 350, 412);
      const { h: curH } = getCharVisualSize(charObj, ref.w, ref.h);
      const targetFloorY = (Number(baseStagePos?.[1]) || 100) + ref.posY + ref.h;

      charObj.y = isBottomCenter ? targetFloorY : (targetFloorY - curH);
      if (isBottomCenter) {
        charObj.x = (Number(baseStagePos?.[0]) || 100) + ref.posX + ref.w / 2;
      }
    };
    const alignBfSkinFloor = (charObj, skinId, baseStagePos) => alignCharacterToNativeFloor(
      charObj,
      skinId,
      activeSongMeta?.bf || 'boyfriend',
      baseStagePos,
      isVSliceStage && Array.isArray(stageBfPos) ? stageBfPos[1] : null
    );

    if (typeof window.__syncBobfriendSideOffsets === 'function') {
      window.__syncBobfriendSideOffsets(bfKey, oppKey, oppPartnerKey);
    }

    if (pEntry) {
      const cfg = pEntry.cfg || CHARACTER_REGISTRY[bfKey] || {};
      const pPos = isBlazinBrawl
        ? [1585, 1260]
        : (Array.isArray(stageBfPos) ? stageBfPos : (cfg.stagePosOverride || bfStagePos));
      const isPicoFallback = bfKey === 'pico-playable' && !pEntry.animationRenderer && Boolean(pEntry.atlas?.usedFallback);
      const needsPicoMirror = (bfKey === 'pico-playable' && isPicoFallback) || bfKey === 'pico';
      const resolvedFlipX = cfg.forceFlipX !== undefined ? cfg.forceFlipX : (needsPicoMirror ? true : null);
      const resolvedSwapLR = bfKey === 'pico-playable'
        ? isPicoFallback
        : (bfKey === 'pico' || skySkinKeys.includes(bfKey));

      boyfriend = new FNFCharacter(pEntry.json, pEntry.atlas, pPos, {
        isPlayer: true,
        swapLeftRight: resolvedSwapLR,
        pixelArt: pEntry.pixel,
        useRawStagePos: isBlazinBrawl || (!Array.isArray(stageBfPos) && Boolean(cfg.stagePosOverride)),
        forceFlipX: resolvedFlipX,
        anchorBottomCenter: Boolean(cfg.anchorBottomCenter) || skySkinKeys.includes(bfKey),
        groundY: cfg.groundY ?? null,
        fallbackAnims: cfg.defaultJson?.animations || null,
        animationRenderer: pEntry.animationRenderer || null,
      });
      activePlayerId = bfKey;
      if (!isBlazinBrawl) alignBfSkinFloor(boyfriend, bfKey, bfStagePos);
      superBfSwapped = false;
      superBfBrightness = 1;
      superBfSwapHelper = (targetKey) => {
        const nextEntry = loadedCharCache.get(targetKey);
        if (!nextEntry || !boyfriend) return false;
        const nextCfg = nextEntry.cfg || CHARACTER_REGISTRY[targetKey] || {};
        const nextPos = Array.isArray(stageBfPos) ? stageBfPos : (nextCfg.stagePosOverride || bfStagePos);
        const prevAnim = (typeof boyfriend.curAnim === 'string')
          ? boyfriend.curAnim
          : (typeof boyfriend.currentAnim === 'string' ? boyfriend.currentAnim : null);
        boyfriend = new FNFCharacter(nextEntry.json, nextEntry.atlas, nextPos, {
          isPlayer: true,
          swapLeftRight: false,
          pixelArt: nextEntry.pixel,
          useRawStagePos: !Array.isArray(stageBfPos) && Boolean(nextCfg.stagePosOverride),
          forceFlipX: nextCfg.forceFlipX !== undefined ? nextCfg.forceFlipX : null,
          anchorBottomCenter: Boolean(nextCfg.anchorBottomCenter) || skySkinKeys.includes(targetKey),
          groundY: nextCfg.groundY ?? null,
          fallbackAnims: nextCfg.defaultJson?.animations || null,
          animationRenderer: nextEntry.animationRenderer || null,
        });
        activePlayerId = targetKey;
        if (boyfriend.atlas) boyfriend.atlas.useTrimmedCache = true;
        if (typeof boyfriend.prebakeFrames === 'function' && !(targetKey === 'super-bf' && window.__superBfWarmAtlas === boyfriend.atlas)) {
          boyfriend.prebakeFrames();
        }
        if (!isBlazinBrawl) alignBfSkinFloor(boyfriend, targetKey, bfStagePos);
        if (typeof boyfriend.dance === 'function') boyfriend.dance(true);
        if (prevAnim && prevAnim.startsWith('sing')) {
          boyfriend.playAnim(prevAnim, true, false);
        }
        return true;
      };
    }

    if (!gfKey || activeStageId === 'unknownnew') {
      girlfriend = null;
    } else if (gfEntry) {
      const cfg = gfEntry.cfg || CHARACTER_REGISTRY[gfKey] || {};
      const gPos = Array.isArray(stageGfPos) ? stageGfPos : (cfg.stagePosOverride || gfStagePos);
      girlfriend = new FNFCharacter(gfEntry.json, gfEntry.atlas, gPos, {
        isPlayer: false,
        swapLeftRight: false,
        pixelArt: gfEntry.pixel,
        useRawStagePos: isBlazinBrawl || (!Array.isArray(stageGfPos) && Boolean(cfg.stagePosOverride)),
        forceFlipX: cfg.forceFlipX !== undefined ? cfg.forceFlipX : null,
        anchorBottomCenter: Boolean(cfg.anchorBottomCenter),
        groundY: cfg.groundY ?? null,
        fallbackAnims: cfg.defaultJson?.animations || null,
        animationRenderer: gfEntry.animationRenderer || null,
      });
    }

    if (hideSeparateOpponent) {
      opponentChar = null;
      activeOpponentId = 'gf';
    } else if (oppEntry) {
      const cfg = oppEntry.cfg || CHARACTER_REGISTRY[oppKey] || {};
      const opponentIsBoyfriendSkin = boyfriendSkinKeys.includes(oppKey);
      const oPos = isBlazinBrawl
        ? [1335, 1260]
        : (Array.isArray(stageOppPos)
          ? stageOppPos
          : (opponentIsBoyfriendSkin ? oppStagePos : (cfg.stagePosOverride || oppStagePos)));
      opponentChar = new FNFCharacter(oppEntry.json, oppEntry.atlas, oPos, {
        isPlayer: false,
        swapLeftRight: opponentIsBoyfriendSkin && !skySkinKeys.includes(oppKey),
        pixelArt: oppEntry.pixel,
        useRawStagePos: isBlazinBrawl ||
          (!Array.isArray(stageOppPos) && !opponentIsBoyfriendSkin && Boolean(cfg.stagePosOverride)),
        forceFlipX: cfg.forceFlipX !== undefined ? cfg.forceFlipX : null,
        anchorBottomCenter: Boolean(cfg.anchorBottomCenter) || skySkinKeys.includes(oppKey),
        groundY: opponentIsBoyfriendSkin ? null : (cfg.groundY ?? null),
        fallbackAnims: cfg.defaultJson?.animations || null,
        animationRenderer: oppEntry.animationRenderer || null,
      });
      activeOpponentId = oppKey;
      if (!isBlazinBrawl) {
        alignCharacterToNativeFloor(
          opponentChar,
          oppKey,
          activeSongMeta?.opp || 'dad',
          oppStagePos,
          isVSliceStage && Array.isArray(stageOppPos) ? stageOppPos[1] : null
        );
      }
    }

    if (p2Entry && !isBlazinBrawl) {
      const cfg2 = p2Entry.cfg || CHARACTER_REGISTRY[bfPartnerKey] || {};
      const basePPos = Array.isArray(stageBfPos) ? stageBfPos : (cfg2.stagePosOverride || bfStagePos);
      const p2Pos = [basePPos[0] + 155, basePPos[1] - 25];
      boyfriendPartner = new FNFCharacter(p2Entry.json, p2Entry.atlas, p2Pos, {
        isPlayer: true,
        swapLeftRight: bfPartnerKey === 'pico' || (bfPartnerKey === 'pico-playable' && !p2Entry.animationRenderer),
        pixelArt: p2Entry.pixel,
        useRawStagePos: !Array.isArray(stageBfPos) && Boolean(cfg2.stagePosOverride),
        forceFlipX: cfg2.forceFlipX !== undefined ? cfg2.forceFlipX : null,
        anchorBottomCenter: Boolean(cfg2.anchorBottomCenter),
        groundY: cfg2.groundY ?? null,
        fallbackAnims: cfg2.defaultJson?.animations || null,
        animationRenderer: p2Entry.animationRenderer || null,
      });
      alignBfSkinFloor(boyfriendPartner, bfPartnerKey, [bfStagePos[0] + 155, bfStagePos[1] - 25]);
    } else {
      boyfriendPartner = null;
    }

    if (opp2Entry && !hideSeparateOpponent && !isBlazinBrawl) {
      const cfgO2 = opp2Entry.cfg || CHARACTER_REGISTRY[oppPartnerKey] || {};
      const opp2IsBf = boyfriendSkinKeys.includes(oppPartnerKey);
      const baseOPos = Array.isArray(stageOppPos)
        ? stageOppPos
        : (opp2IsBf ? oppStagePos : (cfgO2.stagePosOverride || oppStagePos));
      const o2Pos = [baseOPos[0] - 155, baseOPos[1] - 25];
      opponentPartner = new FNFCharacter(opp2Entry.json, opp2Entry.atlas, o2Pos, {
        isPlayer: false,
        swapLeftRight: opp2IsBf,
        pixelArt: opp2Entry.pixel,
        useRawStagePos: !Array.isArray(stageOppPos) && !opp2IsBf && Boolean(cfgO2.stagePosOverride),
        forceFlipX: cfgO2.forceFlipX !== undefined ? cfgO2.forceFlipX : null,
        anchorBottomCenter: Boolean(cfgO2.anchorBottomCenter),
        groundY: opp2IsBf ? null : (cfgO2.groundY ?? null),
        fallbackAnims: cfgO2.defaultJson?.animations || null,
        animationRenderer: opp2Entry.animationRenderer || null,
      });
      alignBfSkinFloor(opponentPartner, oppPartnerKey, [oppStagePos[0] - 155, oppStagePos[1] - 25]);
      if (opponentChar && !isBlazinBrawl) {
        opponentChar.y -= 60;
        opponentPartner.y = opponentChar.y + 45;
      }
    } else {
      opponentPartner = null;
    }
  }

  await setStageCast('boyfriend', 'gf', prefs.opponentId === 'auto' ? 'dad' : prefs.opponentId, false);

  const opponentStrums = new StrumLine(noteRenderer, false);
  const playerStrums = new StrumLine(noteRenderer, true);

  const camera = new StageCamera(120, 130, stageData.defaultZoom || 0.9);

  let gameState = 'title';
  let titleEntered = false;
  let titleFlashAlpha = 0;
  let menuSelection = 0;
  let menuBgScrollY = 0;
  let menuConfirmTimer = 0;
  let optionSelection = 0;
  let optionsReturnState = 'menu';
  let rebindingDir = -1;
  let rebindingBotplayKey = false;
  const optionCheckboxStates = new Map();

  function drawOptionCheckbox(key, checked, cx, cy, dt) {
    if (typeof checkboxAtlas === 'undefined' || !checkboxAtlas || !checkboxAtlas.frames || checkboxAtlas.frames.length === 0) {
      alphabetRenderer.drawText(ctx, checked ? 'ON' : 'OFF', cx, cy - 22, {
        scale: 0.56,
        align: 'right',
        fallbackColor: checked ? '#12FA05' : '#F9393F',
      });
      return;
    }

    let st = optionCheckboxStates.get(key);
    if (!st) {
      st = { checked, timer: 99 };
      optionCheckboxStates.set(key, st);
    } else if (st.checked !== checked) {
      st.checked = checked;
      st.timer = 0;
    } else {
      st.timer += dt;
    }

    const animFrames = checkboxAtlas.frames.filter((f) => f.name.startsWith('checkbox anim0'));
    const revFrames = checkboxAtlas.frames.filter((f) => f.name.startsWith('checkbox anim reverse0'));
    const finishFrame = checkboxAtlas.frames.find((f) => f.name.startsWith('checkbox finish')) || animFrames[animFrames.length - 1];
    const idleFrame = checkboxAtlas.frames.find((f) => f.name === 'checkbox0000') || checkboxAtlas.frames[0];

    let frame = checked ? finishFrame : idleFrame;
    const fps = 24;
    if (st.checked && animFrames.length > 0) {
      const idx = Math.floor(st.timer * fps);
      frame = idx < animFrames.length ? animFrames[idx] : finishFrame;
    } else if (!st.checked && revFrames.length > 0) {
      const idx = Math.floor(st.timer * fps);
      frame = idx < revFrames.length ? revFrames[idx] : idleFrame;
    }

    if (frame) {
      drawSparrowFrame(ctx, checkboxAtlas, frame, cx, cy, { scale: 0.52, center: true });
    }
  }
  let hoverBoxes = [];
  let statusBanner = { text: '', timer: 0, color: '#FFFFFF' };

  const onlinePanel = document.getElementById('online-panel');
  const onlineBrowse = document.getElementById('online-browse');
  const onlineActiveLobby = document.getElementById('online-active-lobby');
  const onlineUsername = document.getElementById('online-username');
  const onlineSkin = document.getElementById('online-skin');
  const onlineModeSelect = document.getElementById('online-mode');
  const onlineSongSelection = document.getElementById('online-song-selection');
  const onlineChooseSongButton = document.getElementById('online-choose-song');
  const onlineLobbyCodeInput = document.getElementById('online-lobby-code-input');
  const onlineLobbyList = document.getElementById('online-lobby-list');
  const onlinePlayerList = document.getElementById('online-player-list');
  const onlineStatus = document.getElementById('online-status');
  const onlineCreateButton = document.getElementById('online-create');
  const onlineJoinButton = document.getElementById('online-join');
  const onlineRefreshButton = document.getElementById('online-refresh');
  const onlineLeaveButton = document.getElementById('online-leave');
  const onlineStartButton = document.getElementById('online-start');
  const onlineChangeSongButton = document.getElementById('online-change-song');
  const onlineReadyButton = document.getElementById('online-ready');
  const onlineSwitchSlotButton = document.getElementById('online-switch-slot');
  const onlineProfileStorageKey = 'multifunk_online_profile';
  let onlineSession = null;
  let onlineLobbyData = null;
  let onlineStageSyncKey = '';
  let onlineLobbyBeatTimer = 0;
  let onlineLobbyUnsubscribe = null;
  const onlineNotesUnsubscribers = new Map();
  let onlineModulePromise = null;
  let onlineStartHandled = false;
  let onlineSchedulePending = false;
  let onlinePreparedPkg = null;
  let onlineScheduledStartAt = null;
  let onlineStartTimeOffset = null;
  let onlineCountdownStarted = false;
  let leavingOnlineLobby = false;
  let onlineSelectedSongId = SONG_CATALOG[0].id;
  let onlineSelectedDiff = 'hard';
  let onlineSongPickMode = false;

  function getOnlineSongTitle(songId) {
    return SONG_CATALOG.find((song) => song.id === songId)?.title || SONG_CATALOG[0].title;
  }

  function getOnlineSongLabel(songId, diffName) {
    return `${getOnlineSongTitle(songId)} - ${String(diffName || 'hard').toUpperCase()}`;
  }

  function updateOnlineSongSelection() {
    onlineSongSelection.textContent = `Selected for your lobby: ${getOnlineSongLabel(onlineSelectedSongId, onlineSelectedDiff)}`;
  }

  function getOnlineModule() {
    if (!onlineModulePromise) onlineModulePromise = import('./firebase-online.js');
    return onlineModulePromise;
  }

  function setOnlineStatus(message) {
    onlineStatus.textContent = message;
  }

  function getOnlineSkin(player) {
    return boyfriendSkinKeys.includes(player?.skin) ? player.skin : 'boyfriend';
  }

  function readOnlineProfile() {
    return {
      username: onlineUsername.value.trim(),
      skin: onlineSkin.value,
    };
  }

  function saveOnlineProfile() {
    try {
      localStorage.setItem(onlineProfileStorageKey, JSON.stringify(readOnlineProfile()));
    } catch (error) {
      setOnlineStatus(`Could not save your profile on this device: ${error.message}`);
    }
  }

  try {
    const savedProfile = JSON.parse(localStorage.getItem(onlineProfileStorageKey));
    if (savedProfile && typeof savedProfile.username === 'string') {
      onlineUsername.value = savedProfile.username.slice(0, 20);
    }
    if (savedProfile && ['boyfriend', 'bf26', 'bf-christmas', 'bf-car', 'bf-pixel', 'bfmii', 'boxing_bf', 'sky_classic', 'sky_redux', 'sky_manifest'].includes(savedProfile.skin)) {
      onlineSkin.value = savedProfile.skin;
    }
  } catch {
    onlineUsername.value = 'Player';
  }

  const onlineSkinLabels = {
    boyfriend: 'BF',
    bf26: 'BF 2026',
    'bf-christmas': 'BF Xmas',
    'bf-car': 'BF Car',
    'bf-pixel': 'BF Pixel',
        bfmii: 'BF (Mii)',
        boxing_bf: 'BF (Boxing)',
        sky_classic: 'Sky (Classic)',
        sky_redux: 'Sky (Redux)',
        sky_manifest: 'Sky (Manifest)',
  };

  function getNormalizedOnlinePlayers(lobby) {
    if (!lobby?.players) return [];
    const hostSide = lobby.hostSide === 'opponent' ? 'opponent' : 'player';
    const entries = Object.entries(lobby.players).sort(
      ([, a], [, b]) => (Number(a?.joinedAt) || 0) - (Number(b?.joinedAt) || 0),
    );
    const counts = { opponent: 0, player: 0 };
    return entries.map(([uid, raw]) => {
      const side = raw?.side === 'opponent' || raw?.side === 'player'
        ? raw.side
        : (uid === lobby.hostUid ? hostSide : (hostSide === 'player' ? 'opponent' : 'player'));
      const slot = Number.isInteger(raw?.slot) ? Math.min(1, Math.max(0, raw.slot)) : counts[side];
      counts[side] = Math.max(counts[side], slot + 1);
      return { ...raw, uid, side, slot };
    });
  }

  async function syncOnlineStagePreview(force = false) {
    const songId = onlineLobbyData?.songId || onlineSelectedSongId;
    const songMeta = SONG_CATALOG.find((s) => s.id === songId) || SONG_CATALOG[0];
    const stageId = songMeta.stage || 'stage';
    const norm = getNormalizedOnlinePlayers(onlineLobbyData);
    let left0 = songMeta.opp || 'dad';
    let left1 = null;
    let right0 = getOnlineSkin({ skin: onlineSkin.value });
    let right1 = null;

    if (onlineSession && onlineLobbyData) {
      const l0 = norm.find((p) => p.side === 'opponent' && p.slot === 0);
      const l1 = norm.find((p) => p.side === 'opponent' && p.slot === 1);
      const r0 = norm.find((p) => p.side === 'player' && p.slot === 0);
      const r1 = norm.find((p) => p.side === 'player' && p.slot === 1);
      left0 = l0 ? getOnlineSkin(l0) : (songMeta.opp || 'dad');
      left1 = l1 ? getOnlineSkin(l1) : null;
      right0 = r0 ? getOnlineSkin(r0) : 'boyfriend';
      right1 = r1 ? getOnlineSkin(r1) : null;
    }

    const syncKey = `${stageId}|${songMeta.gf || 'gf'}|${left0}|${left1 || ''}|${right0}|${right1 || ''}|${norm.length}`;
    if (!force && syncKey === onlineStageSyncKey) return;
    onlineStageSyncKey = syncKey;

    activeStageId = stageId;
    await loadStageBundle(stageId);
    const stg = loadedStages.get(stageId);
    camera.setVerticalBounds(stg?.cameraBounds || null);
    await setStageCast(right0, songMeta.gf || 'gf', left0, false, right1, left1);
    camera.reset(120, 130, stg?.defaultZoom || stageData.defaultZoom || 0.9);
  }

  async function switchOnlineTeam() {
    if (!onlineSession || !onlineLobbyData) return;
    onlineSwitchSlotButton.disabled = true;
    try {
      const { switchLobbyTeamSlot } = await getOnlineModule();
      const next = await switchLobbyTeamSlot(onlineSession);
      setOnlineStatus(`Switched to ${next.side === 'opponent' ? 'Left' : 'Right'} Slot ${next.slot + 1}.`);
    } catch (error) {
      setOnlineStatus(error.message);
    } finally {
      onlineSwitchSlotButton.disabled = false;
    }
  }

  async function toggleOnlineReady() {
    if (!onlineSession || !onlineLobbyData) return;
    const currentlyReady = Boolean(onlineLobbyData.players?.[onlineSession.uid]?.lobbyReady);
    onlineReadyButton.disabled = true;
    try {
      const { setLobbyPlayerReady } = await getOnlineModule();
      await setLobbyPlayerReady(onlineSession, !currentlyReady);
    } catch (error) {
      setOnlineStatus(`Could not update ready status: ${error.message}`);
    } finally {
      onlineReadyButton.disabled = false;
    }
  }

  function showOnlineBrowse() {
    onlineLobbyData = null;
    onlinePanel.classList.remove('in-lobby');
    onlineBrowse.hidden = false;
    onlineActiveLobby.hidden = true;
    syncOnlineStagePreview(true);
  }

  async function openOnlineSongPicker() {
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    onlineSongPickMode = true;
    onlinePanel.hidden = true;
    fpPlayableChar = 'bf';
    fpCategoryIdx = 0;
    const selectedIndex = FREEPLAY_ITEMS.findIndex((item) => item.id === onlineSelectedSongId);
    fpSelected = selectedIndex >= 0 ? selectedIndex : 1;
    fpSelectedFloat = fpSelected;
    const diffIndex = FREEPLAY_DIFFS.indexOf(onlineSelectedDiff);
    fpDiffIdx = diffIndex >= 0 ? diffIndex : FREEPLAY_DIFFS.indexOf('hard');
    gameState = 'freeplay';
    updateFreeplayPreview();
  }

  function exitFreeplayScreen() {
    closeBofCharSelectMenu();
    if (!onlineSongPickMode) {
      enterMainMenu();
      return;
    }

    stopAllAudio();
    onlineSongPickMode = false;
    disableBotplayForOnline();
    gameState = 'online';
    onlinePanel.hidden = false;
    if (onlineSession && onlineLobbyData) {
      onlinePanel.classList.add('in-lobby');
      onlineBrowse.hidden = true;
      onlineActiveLobby.hidden = false;
    } else {
      showOnlineBrowse();
    }
  }

  function renderOnlinePlayers(lobby) {
    onlineLobbyData = lobby;
    syncOnlineStagePreview();
    onlinePlayerList.replaceChildren();
    const mode = lobby.mode || '1v1';
    const expectedTotal = mode === '2v2' ? 4 : (mode === '1v2' || mode === '2v1') ? 3 : 2;
    const players = getNormalizedOnlinePlayers(lobby);
    const me = onlineSession ? players.find((p) => p.uid === onlineSession.uid) : null;
    if (me && onlineSession) {
      onlineSession.side = me.side;
      onlineSession.slot = me.slot;
    }
    const readyCount = players.filter((player) => player.ready === true).length;
    document.getElementById('online-player-count').textContent =
      `${mode.toUpperCase()} - ${players.length}/${expectedTotal} players`;
    onlineStartButton.disabled = players.length < expectedTotal || Boolean(lobby.startRequested);
    onlineStartButton.textContent = lobby.startRequested
      ? 'Preparing song-'
      : players.length < expectedTotal
        ? `Waiting (${players.length}/${expectedTotal})-`
        : 'Start song';

    if (fpReturnMode === 'online' && gameState === 'loading' && lobby.startRequested) {
      loadState.stepText = lobby.startAt
        ? 'START TIME SYNCED...'
        : `WAITING FOR PLAYERS... (${readyCount}/${expectedTotal} READY)`;
    }

    for (const player of players) {
      const item = document.createElement('li');
      const skinLabels = {
        boyfriend: 'BF',
        bf26: 'BF (2026 Remaster)',
        'bf-christmas': 'BF Xmas',
        'bf-car': 'BF Car',
        'bf-pixel': 'BF Pixel',
        bfmii: 'BF (Mii)',
        boxing_bf: 'BF (Boxing)',
        sky_classic: 'Sky (Classic)',
        sky_redux: 'Sky (Redux)',
        sky_manifest: 'Sky (Manifest)',
      };
      const readyText = player.ready ? ' - Ready' : '';
      item.textContent = `${player.username} - ${skinLabels[player.skin] || 'BF'}${readyText}`;
      onlinePlayerList.appendChild(item);
    }
  }

  function watchCurrentLobby(session) {
    onlineLobbyUnsubscribe = null;
    getOnlineModule()
      .then(({ watchLobby, watchLobbyNotes, watchLobbyEmote, scheduleLobbyStart }) => {
        if (onlineSession !== session) return;
        onlineLobbyUnsubscribe = watchLobby(
          session.lobbyId,
          (lobby) => {
            if (!lobby) {
              const wasInOnlineMatch = fpReturnMode === 'online' && gameState !== 'online';
              if (onlineLobbyUnsubscribe) onlineLobbyUnsubscribe();
              for (const unsub of onlineNotesUnsubscribers.values()) unsub();
              onlineNotesUnsubscribers.clear();
              clearAllOnlineEmoteState();
              onlineLobbyUnsubscribe = null;
              onlineSession = null;
              onlineStartHandled = false;
              if (wasInOnlineMatch) {
                stopAllAudio();
                countdownState.active = false;
                disableBotplayForOnline();
    gameState = 'online';
                onlinePanel.hidden = false;
              }
              showOnlineBrowse();
              setOnlineStatus(leavingOnlineLobby
                ? 'You left the lobby.'
                : 'The host closed this lobby.');
              if (!onlinePanel.hidden && !leavingOnlineLobby) refreshOnlineLobbyList();
              return;
            }
            renderOnlinePlayers(lobby);
            const normPlayers = getNormalizedOnlinePlayers(lobby);
            const activePeerUids = new Set(
              normPlayers.filter((p) => p.uid !== session.uid).map((p) => p.uid),
            );
            const oppSideCount = normPlayers.filter((p) => p.side === 'opponent').length;
            const playerSideCount = normPlayers.filter((p) => p.side === 'player').length;

            if ((oppSideCount === 0 || playerSideCount === 0) && fpReturnMode === 'online' && (gameState === 'playing' || gameState === 'paused' || gameState === 'loading' || gameState === 'countdown')) {
              returnFromGameplay(true, 'Opposing team left the match. Returned to Online menu.');
              return;
            }

            for (const [uid, unsub] of onlineNotesUnsubscribers.entries()) {
              if (!activePeerUids.has(uid)) {
                unsub();
                onlineNotesUnsubscribers.delete(uid);
              }
            }
            const activeEmotePeerSet = new Set(activePeerUids);
            for (const [trackedUid, emUnsub] of onlineEmoteUnsubscribers.entries()) {
              if (!activeEmotePeerSet.has(trackedUid)) {
                emUnsub();
                onlineEmoteUnsubscribers.delete(trackedUid);
              }
            }
            for (const peerUid of activePeerUids) {
              if (!onlineNotesUnsubscribers.has(peerUid)) {
                const unsub = watchLobbyNotes(
                  session.lobbyId,
                  peerUid,
                  (ev) => handleRemoteLobbyNote(ev, peerUid),
                  (error) => setOnlineStatus(`Note connection error: ${error.message}`),
                );
                onlineNotesUnsubscribers.set(peerUid, unsub);
              }
              if (!onlineEmoteUnsubscribers.has(peerUid)) {
                const emUnsub = watchLobbyEmote(
                  session.lobbyId,
                  peerUid,
                  (ev) => handleRemoteLobbyEmote(ev, peerUid),
                  (error) => setOnlineStatus(`Emote connection error: ${error.message}`),
                );
                onlineEmoteUnsubscribers.set(peerUid, emUnsub);
              }
            }

            if (lobby.startRequested && !onlineStartHandled) {
              onlineStartHandled = true;
              onlinePanel.hidden = true;
              const p0 = normPlayers.find((p) => p.side === 'player' && p.slot === 0);
              const p1 = normPlayers.find((p) => p.side === 'player' && p.slot === 1);
              const o0 = normPlayers.find((p) => p.side === 'opponent' && p.slot === 0);
              const o1 = normPlayers.find((p) => p.side === 'opponent' && p.slot === 1);
              const onlineSkins = {
                player: getOnlineSkin(p0),
                playerPartner: p1 ? getOnlineSkin(p1) : null,
                opponent: getOnlineSkin(o0),
                opponentPartner: o1 ? getOnlineSkin(o1) : null,
              };
              startSong({
                songId: lobby.songId,
                diffName: lobby.diffName || 'hard',
                charVariation: 'bf',
                returnMode: 'online',
                waitForOnlineStart: true,
                onlineSkins,
              });
            }

            if (lobby.startAt) {
              const startAt = Number(lobby.startAt);
              if (!Number.isFinite(startAt)) {
                setOnlineStatus('Firebase returned an invalid synchronized start time.');
              } else if (onlineScheduledStartAt !== startAt) {
                onlineScheduledStartAt = startAt;
                onlineStartTimeOffset = startAt - Date.now();
                maybeLaunchPreparedOnlineMatch();
              }
            }

            const players = Object.values(lobby.players || {});
            if (
              session.isHost &&
              lobby.startRequested &&
              !lobby.startAt &&
              players.length >= 2 &&
              players.every((player) => player.ready === true) &&
              !onlineSchedulePending
            ) {
              onlineSchedulePending = true;
              scheduleLobbyStart(session)
                .then((scheduled) => {
                  if (scheduled) return;
                  const message = 'Host could not schedule the song; waiting for both players to be ready.';
                  setOnlineStatus(message);
                  if (gameState === 'loading') {
                    loadState.stepText = 'START NOT SCHEDULED - CHECK PLAYER READY STATUS';
                    showStatusBanner(message, '#F9393F', 8.0);
                  }
                })
                .catch((error) => {
                  console.error('Could not schedule the online start:', error);
                  setOnlineStatus(`Could not schedule the start: ${error.message}`);
                  if (gameState === 'loading') {
                    loadState.stepText = 'START SYNC FAILED - CHECK CONSOLE';
                    showStatusBanner('Online start sync failed. Check the console for details.', '#F9393F', 8.0);
                  }
                })
                .finally(() => {
                  onlineSchedulePending = false;
                });
            }
          },
          (error) => setOnlineStatus(`Lobby connection error: ${error.message}`),
        );
      })
      .catch((error) => {
        setOnlineStatus(`Could not watch this lobby: ${error.message}`);
      });
  }

  function beginOnlineSession(session) {
    if (onlineLobbyUnsubscribe) onlineLobbyUnsubscribe();
    for (const unsub of onlineNotesUnsubscribers.values()) unsub();
    onlineNotesUnsubscribers.clear();
    onlineSession = session;
    onlineStartHandled = false;
    onlineSchedulePending = false;
    onlinePreparedPkg = null;
    onlineScheduledStartAt = null;
    onlineStartTimeOffset = null;
    onlineCountdownStarted = false;
    onlinePanel.classList.add('in-lobby');
    onlineBrowse.hidden = true;
    onlineActiveLobby.hidden = false;
    onlineStartButton.hidden = !session.isHost;
    if (onlineChangeSongButton) onlineChangeSongButton.hidden = !session.isHost;
    document.getElementById('online-lobby-code').textContent = session.lobbyId;
    document.getElementById('online-lobby-song').textContent =
      `Song: ${getOnlineSongLabel(session.songId, session.diffName)}`;
    document.getElementById('online-host-note').textContent = session.isHost
      ? `You are the host (${session.side} side). Closing this page will close the whole lobby.`
      : `You joined on the ${session.side} side. Leaving removes only your player entry.`;
    setOnlineStatus('Lobby connected. Share the code with the other player.');
    watchCurrentLobby(session);
  }

  async function startOnlineSong() {
    if (!onlineSession || !onlineSession.isHost) return;
    onlineStartButton.disabled = true;
    setOnlineStatus('Waiting for both players to load the song-');
    try {
      const { requestLobbyStart } = await getOnlineModule();
      await requestLobbyStart(onlineSession);
    } catch (error) {
      onlineStartButton.disabled = false;
      setOnlineStatus(`Could not start the song: ${error.message}`);
    }
  }

  let mfDevUnlocked = false;

  async function forceDeleteLobby(lobbyId) {
    if (!mfDevUnlocked) return;
    setOnlineStatus(`Deleting lobby ${lobbyId}...`);
    try {
      const { adminDeleteLobby } = await getOnlineModule();
      await adminDeleteLobby(lobbyId);
      setOnlineStatus(`Lobby ${lobbyId} deleted.`);
      await refreshOnlineLobbyList();
    } catch (error) {
      setOnlineStatus(`Failed to delete ${lobbyId}: ${error.message}`);
    }
  }

  window.dev = function dev(passArg) {
    const entered = passArg !== undefined ? String(passArg).trim() : window.prompt('Enter MF Engine Dev Password:');
    if (entered === '955513') {
      mfDevUnlocked = true;
      console.log('%c[MF ENGINE] Dev Mode UNLOCKED. Lobby deletion enabled.', 'color: #4ADE80; font-weight: bold;');
      if (typeof refreshOnlineLobbyList === 'function') refreshOnlineLobbyList();
      return 'Dev Mode Unlocked';
    }
    console.warn('[MF ENGINE] Incorrect dev password.');
    return 'Access Denied';
  };

  function showModToast(message, accentColor = '#A855F7') {
    if (typeof showStatusBanner === 'function') showStatusBanner(message, accentColor, 3.2);
    const existing = document.getElementById('mf-secret-mod-toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.id = 'mf-secret-mod-toast'; toast.textContent = message;
    Object.assign(toast.style, {
      position: 'fixed', top: '22px', right: '24px', zIndex: '99999',
      padding: '12px 20px', borderRadius: '10px', background: 'rgba(15, 23, 42, 0.94)',
      color: '#F8FAFC', border: `2px solid ${accentColor}`, boxShadow: '0 10px 28px rgba(0, 0, 0, 0.55)',
      fontFamily: '"Fredoka", "Segoe UI", system-ui, sans-serif', fontWeight: '700', fontSize: '15px',
      letterSpacing: '0.4px', opacity: '0', transform: 'translateY(-12px)',
      transition: 'opacity 0.22s ease, transform 0.22s ease', pointerEvents: 'none',
    });
    document.body.appendChild(toast);
    requestAnimationFrame(() => { toast.style.opacity = '1'; toast.style.transform = 'translateY(0)'; });
    setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateY(-12px)'; setTimeout(() => toast.remove(), 260); }, 3400);
  }

  window.secretM0d = async function secretM0d(modName = 'Bobfriend') {
    const cleanModName = String(modName || 'Bobfriend').trim() || 'Bobfriend';
    const modSlug = cleanModName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'bobfriend';
    const charKey = `secret_${modSlug}`;

    window.__secretModMasterAudio = window.__secretModMasterAudio || new Map();
    window.__secretModMasterAudio.clear();
    if (window.__bobfriendChromaticCache) window.__bobfriendChromaticCache.clear();

    const baseBf = await ensureCharacterLoaded('boyfriend');
    const origBfImg = originalCharImages.get('boyfriend')?.atlasImg || baseBf?.atlas?.image;

    const buildPurpleSheet = (srcImg) => {
      if (!srcImg) return null;
      const w = srcImg.naturalWidth || srcImg.width || 0; const h = srcImg.naturalHeight || srcImg.height || 0;
      if (!w || !h) return srcImg;
      const out = document.createElement('canvas'); out.width = w; out.height = h;
      const octx = out.getContext('2d', { willReadFrequently: true }); octx.imageSmoothingEnabled = true; octx.drawImage(srcImg, 0, 0, w, h);
      const stripH = 512; const hSector = 266 / 60; const satMult = 1.18;
      for (let y0 = 0; y0 < h; y0 += stripH) {
        const curH = Math.min(stripH, h - y0); const imgData = octx.getImageData(0, y0, w, curH); const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] === 0) continue;
          const r = d[i], g = d[i + 1], b = d[i + 2];
          if (b > r + 16 && b >= g - 28 && b > 50) {
            const rn = r / 255, gn = g / 255, bn = b / 255;
            const lum = (Math.max(rn, gn, bn) + Math.min(rn, gn, bn)) * 0.5;
            const delta = Math.max(rn, gn, bn) - Math.min(rn, gn, bn);
            const sat = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lum - 1));
            const newSat = Math.min(1, sat * satMult); const c = (1 - Math.abs(2 * lum - 1)) * newSat;
            const x = c * (1 - Math.abs((hSector % 2) - 1)); const m = lum - c * 0.5;
            let r1 = 0, g1 = 0, b1 = 0;
            if (hSector < 1) { r1 = c; g1 = x; } else if (hSector < 2) { r1 = x; g1 = c; }
            else if (hSector < 3) { g1 = c; b1 = x; } else if (hSector < 4) { g1 = x; b1 = c; }
            else if (hSector < 5) { r1 = x; b1 = c; } else { r1 = c; b1 = x; }
            d[i] = Math.max(0, Math.min(255, Math.round((r1 + m) * 255)));
            d[i + 1] = Math.max(0, Math.min(255, Math.round((g1 + m) * 255)));
            d[i + 2] = Math.max(0, Math.min(255, Math.round((b1 + m) * 255)));
          }
        }
        octx.putImageData(imgData, 0, y0);
      }
      return out;
    };

    const loadModImage = (src) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

    const [customBofSheet, customBofIcon] = await Promise.all([
      loadModImage('./characters/bof/BOF.png'),
      loadModImage('./assets/icons/icon-bof.png'),
    ]);

    const purpleSheet = customBofSheet || buildPurpleSheet(origBfImg);
    if (customBofIcon) iconImages[charKey] = customBofIcon;
    else if (iconImages.boyfriend) iconImages[charKey] = buildPurpleSheet(iconImages.boyfriend) || iconImages.boyfriend;

    // 1. Register Bobfriend (inherits standard BF offsets for player side)
    CHARACTER_REGISTRY[charKey] = { ...CHARACTER_REGISTRY.boyfriend, label: cleanModName, color: 'rgb(168, 85, 247)', isBobfriendClone: true }; if (!boyfriendSkinKeys.includes(charKey)) boyfriendSkinKeys.push(charKey);
    const clonedJson = JSON.parse(JSON.stringify(baseBf.json));
    loadedCharCache.set(charKey, {
      json: clonedJson,
      atlas: { frames: (baseBf.atlas.frames || []).map((f) => ({ ...f, baked: null })), image: purpleSheet, cache: new Map(), trimmedCache: new Map(), useTrimmedCache: false },
      pixel: false, cfg: CHARACTER_REGISTRY[charKey], animationRenderer: null,
    });
    originalCharImages.set(charKey, { atlasImg: purpleSheet, animImg: null });

    // 1b. Register Keith (uses pre-recolored KEITH.png + icon-keith.png, inherits BF offsets)
    const keithKey = 'keith';
    CHARACTER_REGISTRY[keithKey] = {
      ...CHARACTER_REGISTRY.boyfriend,
      label: 'Keith',
      color: 'rgb(34, 197, 94)',
      isBobfriendClone: true,
    };
    CHARACTER_REGISTRY['super-keith'] = {
      ...CHARACTER_REGISTRY.boyfriend,
      label: 'Super Keith',
      color: 'rgb(74, 222, 128)',
      xml: './characters/super-keith/SUPER_KEITH.xml',
      img: './characters/super-keith/SUPER_KEITH.png',
      icon: './assets/icons/icon-super-keith.png',
      isBobfriendClone: true,
    };
    if (!boyfriendSkinKeys.includes(keithKey)) boyfriendSkinKeys.push(keithKey);
    const superKeithIcon = await loadModImage('./assets/icons/icon-super-keith.png');
    if (superKeithIcon) iconImages['super-keith'] = superKeithIcon;
    else if (iconImages[keithKey]) iconImages['super-keith'] = iconImages[keithKey];
    const keithImg = new Image();
    keithImg.onload = () => {
      const ke = loadedCharCache.get(keithKey);
      if (ke?.atlas && keithImg.naturalWidth > 0) {
        if (Array.isArray(ke.atlas.frames)) {
          for (const f of ke.atlas.frames) { if (f && f.baked) f.baked = null; }
        }
        ke.atlas.useTrimmedCache = true;
      }
    };
    keithImg.src = 'characters/keith/KEITH.png';
    const keithIconImg = new Image();
    keithIconImg.src = 'assets/icons/icon-keith.png';
    keithIconImg.onload = () => { iconImages[keithKey] = keithIconImg; };
    const keithJson = JSON.parse(JSON.stringify(baseBf.json));
    loadedCharCache.set(keithKey, {
      json: keithJson,
      atlas: {
        frames: (baseBf.atlas.frames || []).map((f) => ({ ...f, baked: null })),
        image: keithImg,
        cache: new Map(),
        trimmedCache: new Map(),
        useTrimmedCache: false,
      },
      pixel: false,
      cfg: CHARACTER_REGISTRY[keithKey],
      animationRenderer: null,
    });
    originalCharImages.set(keithKey, { atlasImg: keithImg, animImg: null });
    await ensureCharacterLoaded('super-keith');

    

    // 2. Dynamic Opponent/Player Offset & Left/Right Synchronizer (immutable base values)
    const applyBfSideOffsets = (charEntry, isOpponentSlot, swapLeftRight = false) => {
      if (!charEntry || !charEntry.json || !Array.isArray(charEntry.json.animations)) return;
      const frames = charEntry.atlas?.frames || [];
      const getFrameW = (prefix) => {
        if (!prefix) return null;
        for (const f of frames) {
          const fn = f.name || f.filename || '';
          if (fn.startsWith(prefix)) {
            return Number(f.frameWidth ?? f.sourceSize?.w ?? f.w ?? f.width ?? 0) || null;
          }
        }
        return null;
      };

      const anims = charEntry.json.animations;
      for (const anim of anims) {
        if (!Array.isArray(anim._baseOffsets) && Array.isArray(anim.offsets)) {
          anim._baseOffsets = [...anim.offsets];
        }
        if (typeof anim._baseName !== 'string' && typeof anim.name === 'string') {
          anim._baseName = anim.name;
        }
      }

      // Always reset cleanly to immutable player-side base first
      const effectiveBaseOffsets = new Map();
      for (const anim of anims) {
        if (typeof anim._baseName === 'string') anim.name = anim._baseName;
        if (Array.isArray(anim._baseOffsets)) {
          effectiveBaseOffsets.set(anim, [...anim._baseOffsets]);
        }
      }

      // Swap LEFT and RIGHT (both prefix name and base offset) ONLY when in opponent slot
      if (isOpponentSlot && swapLeftRight) {
        const swapPair = (keyA, keyB) => {
          const a = anims.find((x) => (x.anim || x.name) === keyA);
          const b = anims.find((x) => (x.anim || x.name) === keyB);
          if (!a || !b) return;
          const tmpName = a.name; a.name = b.name; b.name = tmpName;
          const tmpOff = effectiveBaseOffsets.get(a);
          effectiveBaseOffsets.set(a, effectiveBaseOffsets.get(b));
          effectiveBaseOffsets.set(b, tmpOff);
        };
        swapPair('singLEFT', 'singRIGHT');
        swapPair('singLEFTmiss', 'singRIGHTmiss');
      }

      const idleAnim = anims.find((a) => (a.anim || a.name) === 'idle') || anims[0];
      const idleBase = effectiveBaseOffsets.get(idleAnim) || [-5, 0];
      const idleOrigX = idleBase[0];
      const idleW = getFrameW(idleAnim?.name) || 411;

      for (const anim of anims) {
        const base = effectiveBaseOffsets.get(anim);
        if (!Array.isArray(base) || base.length < 2) continue;
        if (!isOpponentSlot) {
          anim.offsets[0] = base[0];
          anim.offsets[1] = base[1];
        } else {
          const animW = getFrameW(anim.name) || idleW;
          anim.offsets[0] = Math.round(idleOrigX + (animW - idleW) - (base[0] - idleOrigX));
          anim.offsets[1] = base[1];
        }
      }
    };

    const syncAllBobfriendSideOffsets = (p1Id, p2Id, p2PartnerId = '') => {
      const bfEntry = loadedCharCache.get('boyfriend');
      if (bfEntry) applyBfSideOffsets(bfEntry, p2Id === 'boyfriend', false);
      const bobEntry = loadedCharCache.get(charKey);
      if (bobEntry) applyBfSideOffsets(bobEntry, p2Id === charKey, false);
      const keithEntry = loadedCharCache.get(keithKey);
      if (keithEntry) applyBfSideOffsets(keithEntry, p2Id === keithKey || p2PartnerId === keithKey, false);
      const superBfEntry = window.__superBfCloneEntry || loadedCharCache.get('super-bf');
      if (superBfEntry) applyBfSideOffsets(superBfEntry, p2Id === 'super-bf', false);
    };
    window.__syncBobfriendSideOffsets = syncAllBobfriendSideOffsets;

    // Initialize clones cleanly on player-side base offsets
    applyBfSideOffsets(loadedCharCache.get(charKey), false, false);
    applyBfSideOffsets(loadedCharCache.get(keithKey), false, false);
    applyBfSideOffsets(loadedCharCache.get('super-bf'), false, false);

    if (typeof ensureCharacterLoaded === 'function') {
      const baseEnsureCharacterLoaded = window.__origEnsureCharacterLoaded || ensureCharacterLoaded;
      window.__origEnsureCharacterLoaded = baseEnsureCharacterLoaded;
      ensureCharacterLoaded = async function patchedEnsureCharacterLoaded(charId, ...rest) {
        
        const entry = await baseEnsureCharacterLoaded.call(this, charId, ...rest);
        if ((charId === 'boyfriend' || charId === charKey || charId === keithKey || charId === 'super-bf') && entry) {
          const p2 = (typeof activeSongMeta !== 'undefined' && activeSongMeta?.opp)
            || (typeof currentChart !== 'undefined' && currentChart?.player2)
            || '';
          const p2Partner = (typeof activeSongMeta !== 'undefined' && activeSongMeta?.oppPartner) || '';
          const p1 = (typeof activeSongMeta !== 'undefined' && activeSongMeta?.bf)
            || (typeof currentChart !== 'undefined' && currentChart?.player1)
            || '';
          syncAllBobfriendSideOffsets(p1, p2, p2Partner);
        }
        return entry;
      };
    }
    window.__syncBobfriendSideOffsets = syncAllBobfriendSideOffsets;
// =========================================================================
    // BOBFRIEND VOCAL SHAPER + PHASE-LOCKED WSOLA PITCH SHIFTER (ZERO ROBOT BUZZ)
    // =========================================================================
    const applyBiquad = (data, sr, type, freq, Q, gainDb) => {
      const w0 = (2 * Math.PI * freq) / sr;
      const cosW = Math.cos(w0);
      const sinW = Math.sin(w0);
      const alpha = sinW / (2 * Q);
      const A = Math.pow(10, gainDb / 40);
      let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;

      if (type === 'peaking') {
        b0 = 1 + alpha * A; b1 = -2 * cosW; b2 = 1 - alpha * A;
        a0 = 1 + alpha / A; a1 = -2 * cosW; a2 = 1 - alpha / A;
      } else if (type === 'lowpass') {
        b0 = (1 - cosW) / 2; b1 = 1 - cosW; b2 = (1 - cosW) / 2;
        a0 = 1 + alpha; a1 = -2 * cosW; a2 = 1 - alpha;
      } else if (type === 'highpass') {
        b0 = (1 + cosW) / 2; b1 = -(1 + cosW); b2 = (1 + cosW) / 2;
        a0 = 1 + alpha; a1 = -2 * cosW; a2 = 1 - alpha;
      }

      b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < data.length; i++) {
        const x0 = data[i];
        const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1; x1 = x0; y2 = y1; y1 = y0;
        data[i] = y0;
      }
    };

    const processBobfriendSignal = (samples, sr) => {
      applyBiquad(samples, sr, 'highpass', 110, 0.75, 0);
      applyBiquad(samples, sr, 'peaking', 295, 1.25, 4.2);  // Warm chest body
      applyBiquad(samples, sr, 'peaking', 630, 1.35, -4.5); // Cut boxy nasal mud
      applyBiquad(samples, sr, 'peaking', 1850, 1.3, 4.8);  // Crisp syllable bite
      applyBiquad(samples, sr, 'peaking', 3400, 1.1, 3.0);  // Presence sheen
      applyBiquad(samples, sr, 'lowpass', 8200, 0.75, 0);

      for (let i = 0; i < samples.length; i++) {
        const x = samples[i];
        samples[i] = Math.tanh((x + 0.12 * x * x) * 1.24) * 0.96;
      }
      return samples;
    };

    const buildCustomBobfriendChromatic = (bfBuf) => {
      if (!bfBuf) return null;
      const src = bfBuf.getChannelData(0);
      const sr = bfBuf.sampleRate;
      const outBuf = audioCtx.createBuffer(1, src.length, sr);
      const dst = outBuf.getChannelData(0);
      dst.set(src);
      processBobfriendSignal(dst, sr);
      return outBuf;
    };

    // Phase-locked WSOLA pitch shifter: locks every grain's pitch cycle to prevent robotic phase cancellation!
    const renderBobfriendFromRealBfStem = (realBfBuf, srcStartSec, durSec, semitoneShift = 0) => {
      const sr = realBfBuf.sampleRate;
      const src = realBfBuf.getChannelData(0);
      const outLen = Math.max(1, Math.floor(durSec * sr));
      const slice = new Float32Array(outLen);
      const srcStartIdx = Math.max(0, Math.floor(srcStartSec * sr));

      if (Math.abs(semitoneShift) < 0.01) {
        const copyLen = Math.min(outLen, Math.max(0, src.length - srcStartIdx));
        for (let i = 0; i < copyLen; i++) {
          slice[i] = src[srcStartIdx + i];
        }
      } else {
        const ratio = Math.pow(2, semitoneShift / 12);
        const norm = new Float32Array(outLen);
        const winSize = Math.max(512, Math.round(0.036 * sr));
        const hopSize = Math.floor(winSize / 2);
        const searchRad = Math.round(0.007 * sr);
        const hann = new Float32Array(winSize);
        for (let k = 0; k < winSize; k++) hann[k] = 0.5 * (1 - Math.cos((2 * Math.PI * k) / (winSize - 1)));
        const sampleAt = (pos) => {
          if (pos < 0 || pos >= src.length - 1) return 0;
          const idx0 = Math.floor(pos);
          return src[idx0] * (1 - (pos - idx0)) + src[idx0 + 1] * (pos - idx0);
        };
        for (let outPos = 0; outPos < outLen; outPos += hopSize) {
          const nominalOrigin = srcStartIdx + outPos;
          let bestDelta = 0;
          if (outPos > 0) {
            const cmpLen = Math.min(hopSize, outLen - outPos);
            let bestScore = -1e9;
            for (let delta = -searchRad; delta <= searchRad; delta += 2) {
              const candOrigin = nominalOrigin + delta;
              if (candOrigin < 0 || candOrigin + cmpLen * ratio >= src.length - 1) continue;
              let dot = 0, energyCand = 1e-9, energyTail = 1e-9;
              for (let k = 0; k < cmpLen; k += 2) {
                const tailVal = slice[outPos + k];
                const candVal = sampleAt(candOrigin + k * ratio);
                dot += tailVal * candVal; energyCand += candVal * candVal; energyTail += tailVal * tailVal;
              }
              const score = dot / Math.sqrt(energyCand * energyTail);
              if (score > bestScore) { bestScore = score; bestDelta = delta; }
            }
          }
          const alignedOrigin = nominalOrigin + bestDelta;
          for (let k = 0; k < winSize; k++) {
            const dstIdx = outPos + k;
            if (dstIdx >= outLen) break;
            slice[dstIdx] += sampleAt(alignedOrigin + k * ratio) * hann[k];
            norm[dstIdx] += hann[k];
          }
        }
        for (let i = 0; i < outLen; i++) if (norm[i] > 1e-4) slice[i] /= norm[i];
      }

      const fadeSamples = Math.min(Math.floor(0.012 * sr), Math.floor(outLen * 0.25));
      for (let i = 0; i < fadeSamples; i++) {
        slice[i] *= i / fadeSamples;
        slice[outLen - 1 - i] *= i / fadeSamples;
      }

      return processBobfriendSignal(slice, sr);
    };

    const loadDadChromaticScale = async () => {
      if (window.__dadChromaticLoaded && window.__dadChromaticCache?.size > 0) return;
      if (window.__dadChromaticPromise) return window.__dadChromaticPromise;
      window.__dadChromaticLoaded = true;
      window.__dadChromaticCache = new Map();
      window.__dadChromaticPromise = (async () => {

      const candidates = [
        { url: './sounds/chromatics/dad/DAD (EXTENDED) CHROMATIC SCALE.mp3', fallbackStartMidi: 36 },
        { url: './sounds/chromatics/dad/DAD CHROMATIC SCALE.mp3', fallbackStartMidi: 48 },
      ];

      for (const cand of candidates) {
        try {
          const res = await fetch(cand.url);
          if (!res.ok) continue;
          const decoded = await audioCtx.decodeAudioData(await res.arrayBuffer());
          const ch = decoded.getChannelData(0);
          const sr = decoded.sampleRate;

          // Compute 10ms RMS envelope so MP3 background noise doesn't merge notes together
          const win = Math.max(1, Math.floor(0.01 * sr));
          const numFrames = Math.floor(ch.length / win);
          const env = new Float32Array(numFrames);
          let maxRms = 0;
          for (let f = 0; f < numFrames; f++) {
            let sum = 0;
            const off = f * win;
            for (let k = 0; k < win; k++) {
              const v = ch[off + k];
              sum += v * v;
            }
            const rms = Math.sqrt(sum / win);
            env[f] = rms;
            if (rms > maxRms) maxRms = rms;
          }

          if (maxRms < 0.001) continue;

          // Adaptive threshold at 12% of the file's peak RMS
          const thresh = maxRms * 0.12;
          const minSilenceFrames = 5; // 50ms gap
          const minNoteFrames = 8;    // 80ms minimum note
          const segments = [];
          let inNote = false;
          let startFrame = 0;
          let silenceFrames = 0;

          for (let f = 0; f < numFrames; f++) {
            if (env[f] >= thresh) {
              if (!inNote) {
                inNote = true;
                startFrame = Math.max(0, f - 1);
              }
              silenceFrames = 0;
            } else if (inNote) {
              silenceFrames++;
              if (silenceFrames >= minSilenceFrames) {
                const endFrame = f - silenceFrames + 1;
                if (endFrame - startFrame >= minNoteFrames) {
                  segments.push([startFrame * win, Math.min(ch.length, endFrame * win)]);
                }
                inNote = false;
                silenceFrames = 0;
              }
            }
          }
          if (inNote && numFrames - startFrame >= minNoteFrames) {
            segments.push([startFrame * win, ch.length]);
          }

          const baseMidi = segments.length >= 30 ? 36 : cand.fallbackStartMidi;
          segments.forEach(([s, e], idx) => {
            const len = e - s;
            let peak = 0;
            for (let k = 0; k < len; k++) {
              const a = Math.abs(ch[s + k]);
              if (a > peak) peak = a;
            }
            // Normalize every Dad chromatic note to 0.95 peak so it matches BF_*.wav loudness!
            const normGain = peak > 0.001 ? Math.min(8.0, 0.62 / peak) : 1.0;
            const noteBuf = audioCtx.createBuffer(1, len, sr);
            const out = noteBuf.getChannelData(0);
            for (let k = 0; k < len; k++) {
              out[k] = Math.max(-0.98, Math.min(0.98, ch[s + k] * normGain));
            }
            window.__dadChromaticCache.set(baseMidi + idx, noteBuf);
          });

          if (window.__dadChromaticCache.size > 0) {
            console.log(`[BoF Mod] Loaded Dad chromatic scale (${window.__dadChromaticCache.size} normalized notes from ${cand.url})`);
            break;
          }
        } catch {}
      }
      })().finally(() => { window.__dadChromaticPromise = null; });
      return window.__dadChromaticPromise;
    };

    const loadSpookyChromaticScale = async () => {
      if (window.__spookyChromaticLoaded && window.__spookyChromaticCache?.size > 0) return;
      if (window.__spookyChromaticPromise) return window.__spookyChromaticPromise;
      window.__spookyChromaticLoaded = true;
      window.__spookyChromaticCache = new Map();
      window.__spookyChromaticPromise = (async () => {

      const candidates = [
        { url: './sounds/chromatics/Spooky Kids.wav', fallbackStartMidi: 48 },
        { url: 'sounds/chromatics/Spooky Kids.wav', fallbackStartMidi: 48 },
        { url: './sounds/chromatics/spooky/Spooky Kids.wav', fallbackStartMidi: 48 },
      ];

      for (const cand of candidates) {
        try {
          const res = await fetch(cand.url);
          if (!res.ok) continue;
          const decoded = await audioCtx.decodeAudioData(await res.arrayBuffer());
          const ch = decoded.getChannelData(0);
          const sr = decoded.sampleRate;

          const win = Math.max(1, Math.floor(0.01 * sr));
          const numFrames = Math.floor(ch.length / win);
          const env = new Float32Array(numFrames);
          let maxRms = 0;
          for (let f = 0; f < numFrames; f++) {
            let sum = 0;
            const off = f * win;
            for (let k = 0; k < win; k++) {
              const v = ch[off + k];
              sum += v * v;
            }
            const rms = Math.sqrt(sum / win);
            env[f] = rms;
            if (rms > maxRms) maxRms = rms;
          }

          if (maxRms < 0.001) continue;

          const thresh = maxRms * 0.11;
          const minSilenceFrames = 4; // 40ms gap
          const minNoteFrames = 7;    // 70ms minimum note
          const segments = [];
          let inNote = false;
          let startFrame = 0;
          let silenceFrames = 0;

          for (let f = 0; f < numFrames; f++) {
            if (env[f] >= thresh) {
              if (!inNote) {
                inNote = true;
                startFrame = Math.max(0, f - 1);
              }
              silenceFrames = 0;
            } else if (inNote) {
              silenceFrames++;
              if (silenceFrames >= minSilenceFrames) {
                const endFrame = f - silenceFrames + 1;
                if (endFrame - startFrame >= minNoteFrames) {
                  segments.push([startFrame * win, Math.min(ch.length, endFrame * win)]);
                }
                inNote = false;
                silenceFrames = 0;
              }
            }
          }
          if (inNote && (numFrames - startFrame >= minNoteFrames)) {
            segments.push([startFrame * win, ch.length]);
          }

          const baseMidi = segments.length >= 30 ? 48 : cand.fallbackStartMidi;
          segments.forEach(([s, e], idx) => {
            const len = Math.max(1, e - s);
            const noteBuf = audioCtx.createBuffer(1, len, sr);
            const dst = noteBuf.getChannelData(0);
            let peak = 0;
            for (let k = 0; k < len; k++) {
              const a = Math.abs(ch[s + k]);
              if (a > peak) peak = a;
            }
            const normGain = peak > 0.001 ? Math.min(2.6, 0.85 / peak) : 1.0;
            for (let k = 0; k < len; k++) {
              dst[k] = Math.max(-0.98, Math.min(0.98, ch[s + k] * normGain));
            }
            window.__spookyChromaticCache.set(baseMidi + idx, noteBuf);
          });

          if (window.__spookyChromaticCache.size > 0) {
            console.log(`[BoF Mod] Loaded Spooky Kids chromatic scale (${window.__spookyChromaticCache.size} notes from ${cand.url})`);
            break;
          }
        } catch {}
      }
      })().finally(() => { window.__spookyChromaticPromise = null; });
      return window.__spookyChromaticPromise;
    };

    const loadChromaticMidis = async (midis) => {
      window.__bfChromaticCache = window.__bfChromaticCache || new Map();
      window.__bobfriendChromaticCache = window.__bobfriendChromaticCache || new Map();
      await loadDadChromaticScale();
      await loadSpookyChromaticScale();
      await Promise.all(midis.map(async (midi) => {
        if (!window.__bfChromaticCache.has(midi)) {
          try {
            const res = await fetch(`./sounds/chromatics/bf/BF_${midi}_${midi}_${midi}.wav`);
            if (!res.ok) throw new Error();
            const decoded = await audioCtx.decodeAudioData(await res.arrayBuffer());
            window.__bfChromaticCache.set(midi, decoded);
          } catch {
            window.__bfChromaticCache.set(midi, null);
          }
        }
        const bfSample = window.__bfChromaticCache.get(midi);
        if (bfSample && !window.__bobfriendChromaticCache.has(midi)) {
          window.__bobfriendChromaticCache.set(midi, buildCustomBobfriendChromatic(bfSample));
        }
      }));
    };

    const stampChromaticSamples = (events, outArr, sampleRate, totalSamples, options = {}) => { /* __BOF_MONO_CHOKE_PATCHED__ */
      if (Array.isArray(events) && events.length > 1) {
        const sortedEvs = [...events].sort((a, b) => Number(a.time || 0) - Number(b.time || 0));
        events = sortedEvs.map((ev, idx) => {
          const next = sortedEvs[idx + 1];
          if (!next) return ev;
          const t0 = Number(ev.time || 0);
          const t1 = Number(next.time || 0);
          const maxDur = Math.max(0.028, t1 - t0);
          const curDur = Number(ev.dur || 0.14);
          return curDur > maxDur ? { ...ev, dur: maxDur } : ev;
        });
      }
      const { voiceType = 'bf', basePitchJitter = 1.0 } = options;
      const isBob = voiceType === 'bobfriend';
      const isDad = voiceType === 'dad';
      const isSpooky = voiceType === 'spooky';
      const cache = (isBob && window.__bobfriendChromaticCache?.size)
        ? window.__bobfriendChromaticCache
        : ((isSpooky && window.__spookyChromaticCache?.size)
          ? window.__spookyChromaticCache
          : ((isDad && window.__dadChromaticCache?.size)
            ? window.__dadChromaticCache
            : window.__bfChromaticCache));

      if (!cache || !cache.size) return;
      const laneVowelOffsetsMs = [0, 14, 28, 8];
      const lanePitchNudge = [0.996, 0.992, 1.005, 1.002];

      for (let idx = 0; idx < events.length; idx++) {
        const ev = events[idx];
        let sampleBuf = cache.get(ev.midi);
        let finalJitter = basePitchJitter;
        if (!sampleBuf) {
          let nearest = -1; let minDist = 999;
          for (const [loadedMidi, buf] of cache.entries()) {
            if (buf && Math.abs(loadedMidi - ev.midi) < minDist) { minDist = Math.abs(loadedMidi - ev.midi); nearest = loadedMidi; }
          }
          if (nearest !== -1) {
            sampleBuf = cache.get(nearest);
            finalJitter = basePitchJitter * Math.pow(2, (ev.midi - nearest) / 12);
          } else continue;
        }
        const srcData = sampleBuf.getChannelData(0); const srcRate = sampleBuf.sampleRate;
        const startSample = Math.max(0, Math.floor(ev.time * sampleRate));
        const noteDur = Math.max(ev.dur + 0.05, 0.145);
        const len = Math.min(totalSamples - startSample, Math.floor(noteDur * sampleRate));
        const laneIdx = (ev.lane ?? (idx % 4)) & 3;
        const baseRatio = (srcRate / sampleRate) * finalJitter * (isBob ? lanePitchNudge[laneIdx] : 1.0);

        let trimOffset = 0;
        while (trimOffset < srcData.length - 1 && Math.abs(srcData[trimOffset]) < 0.008) trimOffset++;
        if (isBob) {
          const extraOffset = Math.floor((laneVowelOffsetsMs[laneIdx] / 1000) * srcRate);
          if (trimOffset + extraOffset < srcData.length * 0.45) trimOffset += extraOffset;
        }

        const gain = ev.gain ?? 0.95;
        const hasVibrato = noteDur >= 0.21;

        let srcCursor = trimOffset;
        for (let s = 0; s < len; s++) {
          const tLocal = s / sampleRate;
          const attackMod = isBob
            ? (tLocal < 0.015 ? (1.024 - 0.024 * (tLocal / 0.015)) : 1.0)
            : (tLocal < 0.016 ? (1.018 - 0.018 * (tLocal / 0.016)) : 1.0);
          const vibMod = (hasVibrato && tLocal > 0.065)
            ? (1.0 + (isBob ? 0.0068 : 0.0065) * Math.sin(2 * Math.PI * (isBob ? 5.8 : 6.1) * (tLocal - 0.065)))
            : 1.0;

          const idx0 = Math.floor(srcCursor);
          if (idx0 >= srcData.length - 1) break;
          const sampleVal = srcData[idx0] * (1 - (srcCursor - idx0)) + srcData[idx0 + 1] * (srcCursor - idx0);
          const attack = Math.min(1, s / (sampleRate * 0.004));
          const release = Math.min(1, (len - s) / (sampleRate * 0.022));
          const envVal = sampleVal * gain * attack * release;

          const outIdx = startSample + s;
          const mixed = outArr[outIdx] + envVal;
          outArr[outIdx] = Math.abs(mixed) <= 0.82
            ? mixed
            : Math.sign(mixed) * (0.82 + 0.16 * Math.tanh((Math.abs(mixed) - 0.82) / 0.16));

          srcCursor += baseRatio * attackMod * vibMod;
        }
      }
    };

    const getDiff = (args) => {
      const match = args.find(a => typeof a === 'string' && /easy|normal|hard|erect|nightmare/i.test(a));
      return (match || 'hard').toLowerCase();
    };

    const buildDifficultyNotes = (masterNotes, stepSec, diff) => {
      if (diff === 'hard' || masterNotes.length === 0) {
        return masterNotes.map(n => [...n]);
      }

      const stepMs = stepSec * 1000;
      const result = [];
      let prevLane = -1;
      let lastEndTime = -9999;

      for (let i = 0; i < masterNotes.length; i++) {
        const [timeMs, rawLane, rawSustainMs] = masterNotes[i];
        const stepInBar = Math.round(timeMs / stepMs) % 16;

        if (timeMs < lastEndTime - stepMs * 0.25) continue;

        if (diff === 'normal') {
          const isAllowedStep = (stepInBar % 2 === 0) || (stepInBar === 7) || (stepInBar === 15);
          if (!isAllowedStep) continue;
        } else {
          const isAllowedStep = (stepInBar % 4 === 0) || (stepInBar === 10 && masterNotes.length >= 10);
          if (!isAllowedStep) continue;
        }

        const nextNote = masterNotes[i + 1];
        const nextGap = nextNote ? (nextNote[0] - timeMs) : 9999;
        const hasFastBurst = nextGap <= stepMs * 1.15;
        const hasImmediateJack = nextNote && nextNote[1] === rawLane && nextGap <= stepMs * 2.1;

        let lane = rawLane;
        if (lane === prevLane) {
          lane = (lane + (lane <= 1 ? 1 : -1) + 4) % 4;
        }

        let sustainMs = 0;
        if (rawSustainMs > 0) {
          sustainMs = Math.min(rawSustainMs, stepMs * 3);
        } else if ((hasFastBurst || hasImmediateJack) && stepInBar % 4 === 0) {
          sustainMs = stepMs * 2;
        }

        result.push([timeMs, lane, sustainMs, '']);
        prevLane = lane;
        lastEndTime = timeMs + sustainMs + stepMs * 0.5;
      }

      return result;
    };

    const ALL_CHRO_MIDIS = [48, 50, 52, 53, 55, 56, 57, 58, 59, 60, 62, 63, 64, 65, 67, 68, 69, 70, 71, 72, 74, 75, 76, 77, 79];

    // =========================================================================
    // SONG 1: "8-Bit" (160 BPM NES Arcade Battle)
    // =========================================================================
    const generate8BitSongPackage = async (...args) => {
      const diff = getDiff(args);
      if (diff === 'erect' || diff === 'nightmare') {
        return generate8BitErectSongPackage(...args);
      }

      const bpm = 160; const stepSec = 60 / bpm / 4; const stepMs = stepSec * 1000;
      const totalSections = 56;
      const totalDuration = totalSections * 16 * stepSec + 2.2;

      const bob8BitMelodies = [
        [48, 48, 51, 53, 55, 53, 51, 48, 51, 53, 55, 58, 55, 53, 51, 48],
        [56, 55, 51, 48, 56, 58, 60, 58, 56, 55, 51, 53, 55, 53, 51, 48],
        [58, 55, 53, 50, 58, 60, 62, 60, 58, 55, 58, 62, 60, 58, 55, 53],
        [55, 53, 50, 47, 55, 59, 62, 59, 55, 59, 62, 65, 62, 59, 55, 50],
      ];
      const bf8BitMelodies = [
        [67, 67, 70, 72, 75, 72, 70, 67, 70, 72, 75, 79, 75, 72, 70, 67],
        [68, 67, 63, 60, 68, 70, 72, 70, 68, 67, 63, 65, 67, 65, 63, 60],
        [70, 67, 65, 62, 70, 72, 74, 72, 70, 67, 70, 74, 72, 70, 67, 65],
        [67, 65, 62, 59, 67, 71, 74, 71, 67, 71, 74, 77, 74, 71, 67, 62],
      ];

      const laneTemplates = [
        [0, 1, 2, 3, 2, 1, 0, 2, 1, 3, 2, 0, 1, 2, 3, 1],
        [3, 2, 1, 0, 1, 2, 3, 1, 2, 0, 1, 3, 2, 1, 0, 2],
        [0, 2, 1, 3, 0, 2, 3, 1, 2, 0, 3, 1, 2, 3, 1, 0],
        [1, 3, 2, 0, 2, 3, 1, 0, 3, 1, 2, 0, 1, 0, 2, 3],
      ];

      const rawSections = [];
      const masterOppEvents = []; const masterBfEvents = [];

      for (let sec = 0; sec < totalSections; sec++) {
        const isDuetBridge = sec >= 32 && sec < 40;
        const isClimax = sec >= 40 && sec < 52;
        const mustHit = isClimax ? (sec % 2 === 0) : (sec % 2 === 1);
        const masterSectionNotes = []; const baseStep = sec * 16;
        const chordIdx = Math.floor(sec / 2) % 4;
        const pat = laneTemplates[(sec + chordIdx) % laneTemplates.length];

        for (let s = 0; s < 16; s++) {
          const timeSec = (baseStep + s) * stepSec; const timeMs = timeSec * 1000;
          const isActiveStep = !(s >= 14 && sec % 4 !== 3 && sec < 44) &&
            (((sec >= 12 && sec < 24 && sec % 2 === 1) || isClimax) || !(s % 2 === 1 && s !== 7 && s !== 11));
          if (!isActiveStep) continue;

          const lane = pat[s % 16];
          const hardSustain = (s === 12 && sec % 2 === 0 && sec < 48) ? 3 : 0;
          const durSec = Math.max(0.09, hardSustain * stepSec);

          if (mustHit) {
            masterBfEvents.push({ time: timeSec, dur: durSec, midi: bf8BitMelodies[chordIdx][s], lane, gain: 0.92 });
            if (isDuetBridge && s % 4 === 0) {
              masterOppEvents.push({ time: timeSec, dur: stepSec * 2, midi: bob8BitMelodies[chordIdx][s], lane, gain: 0.65 });
            }
          } else {
            masterOppEvents.push({ time: timeSec, dur: durSec, midi: bob8BitMelodies[chordIdx][s], lane, gain: 0.96 });
          }

          masterSectionNotes.push([timeMs, lane, hardSustain * stepMs, '']);
          if (hardSustain > 0) s += hardSustain;
        }
        rawSections.push({ mustHitSection: mustHit, sectionBeats: 4, sectionNotes: buildDifficultyNotes(masterSectionNotes, stepSec, diff) });
      }

      const chart = parseAnyChart({ song: { song: '8-Bit', bpm, speed: diff === 'hard' ? 2.85 : (diff === 'normal' ? 2.45 : 2.05), notes: rawSections }, events: [] }, null, diff, '8-Bit', false);
      chart.events = [];

      let stems = window.__secretModMasterAudio.get('8bit');
      if (!stems) stems = await __bofTryLoadLocalFiles('8-bit', 'opp');
      if (!stems) {
        await loadChromaticMidis(ALL_CHRO_MIDIS);
        const sampleRate = 22050; const totalSamples = Math.ceil(totalDuration * sampleRate);
        const instBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const pVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const oVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const instData = instBuf.getChannelData(0);

        const nesRoots = [130.81, 103.83, 116.54, 98.00];
        const nesArps = [
          [523.25, 622.25, 783.99, 1046.50, 783.99, 622.25, 698.46, 783.99],
          [415.30, 523.25, 622.25, 830.61, 622.25, 523.25, 587.33, 622.25],
          [466.16, 587.33, 698.46, 932.33, 698.46, 587.33, 622.25, 698.46],
          [392.00, 493.88, 587.33, 783.99, 587.33, 493.88, 523.25, 587.33],
        ];

        for (let i = 0; i < totalSamples; i++) {
          const t = i / sampleRate; const stepFloat = t / stepSec;
          const stepIdx = Math.floor(stepFloat); const stepFrac = stepFloat - stepIdx;
          const curSec = Math.floor(stepIdx / 16); const barStep = stepIdx % 16;
          const chordIdx = Math.floor(curSec / 2) % 4;
          const isIntro = curSec < 4; const isBridge = curSec >= 32 && curSec < 40;

          const root = nesRoots[chordIdx];
          const bMult = (barStep % 4 === 2 || barStep === 14) ? 1.5 : ((barStep === 7 || barStep === 15) ? 2.0 : 1.0);
          const bPhase = (root * bMult * t) % 1;
          const triBass = (4 * Math.abs(bPhase - 0.5) - 1) * (isIntro ? 0.08 : 0.17) * Math.max(0.2, 1 - stepFrac * 0.45);

          const aFreq = nesArps[chordIdx][stepIdx % 8] * (curSec >= 40 ? 2.0 : 1.0);
          const pulseLead = (((aFreq * t) % 1) < 0.25 ? 1 : -1) * 0.068 * Math.max(0, 1 - stepFrac * 1.35);

          let drum = 0;
          if (!isIntro && !isBridge) {
            if (barStep % 4 === 0 && stepFrac < 0.65) {
              drum += Math.sin(2 * Math.PI * (145 * Math.exp(-stepFrac * 15) + 40) * stepFrac * stepSec) * 0.30 * Math.exp(-stepFrac * 7.5);
            }
            if ((barStep === 4 || barStep === 12) && stepFrac < 0.75) {
              drum += (((Math.sin(i * 12.9898) * 43758.5453) % 1) * 2 - 1) * 0.20 * Math.exp(-stepFrac * 9);
            }
            if (barStep % 2 === 1) {
              drum += (((Math.sin(i * 78.233) * 29413.123) % 1) * 2 - 1) * 0.045 * Math.exp(-stepFrac * 24);
            }
          }
          instData[i] = Math.max(-0.95, Math.min(0.95, triBass + pulseLead + drum));
        }

        stampChromaticSamples(masterBfEvents, pVoxBuf.getChannelData(0), sampleRate, totalSamples, { voiceType: 'bf' });
        stampChromaticSamples(masterOppEvents, oVoxBuf.getChannelData(0), sampleRate, totalSamples, { voiceType: 'bobfriend' });
        stems = { instBuf, pVoxBuf, oVoxBuf };
        window.__secretModMasterAudio.set('8bit', stems);
      }

      return { chart, instBuf: stems.instBuf, pVoxBuf: stems.pVoxBuf, oVoxBuf: stems.oVoxBuf, effectiveDiff: diff };
    };

    // =========================================================================
    // SONG 1B: "8-Bit (Erect)" (176 BPM High-Voltage Erect Remix + BF Solos)
    // =========================================================================
    const generate8BitErectSongPackage = async (...args) => {
      const requestedDiff = getDiff(args);
      const diff = requestedDiff === 'nightmare' ? 'nightmare' : 'erect';
      const bpm = 176; const stepSec = 60 / bpm / 4; const stepMs = stepSec * 1000;
      const totalSections = 64;
      const totalDuration = totalSections * 16 * stepSec + 2.4;

      const oppHooks = [
        [48, 48, 51, 53, 55, 53, 51, 48, 51, 53, 55, 58, 55, 53, 51, 48],
        [56, 60, 63, 65, 68, 67, 63, 60, 56, 58, 60, 63, 65, 63, 60, 58],
        [58, 62, 65, 67, 70, 67, 65, 62, 58, 62, 65, 70, 69, 67, 65, 62],
        [55, 59, 62, 65, 67, 65, 62, 59, 62, 65, 67, 71, 67, 65, 62, 59],
      ];
      const bfHooks = [
        [67, 67, 70, 72, 75, 72, 70, 67, 70, 72, 75, 79, 75, 72, 70, 67],
        [68, 72, 75, 77, 79, 77, 75, 72, 68, 70, 72, 75, 77, 75, 72, 70],
        [70, 74, 77, 79, 82, 79, 77, 74, 70, 74, 77, 82, 81, 79, 77, 74],
        [67, 71, 74, 77, 79, 77, 74, 71, 74, 77, 79, 83, 79, 77, 74, 71],
      ];
      const bfSoloLicks = [
        [72, 75, 77, 79, 82, 79, 77, 75, 72, 74, 75, 79, 82, 84, 82, 79],
        [75, 74, 72, 70, 72, 75, 79, 77, 75, 77, 79, 82, 79, 75, 72, 70],
        [67, 70, 72, 75, 77, 79, 82, 84, 82, 79, 77, 75, 79, 77, 75, 72],
        [72, 75, 79, 82, 84, 82, 79, 82, 84, 82, 79, 77, 75, 74, 72, 75],
      ];

      const erectPatterns = [
        [0, 2, 1, 3, 2, 0, 3, 1, 0, 1, 2, 3, 2, 1, 0, 2],
        [0, 0, 2, 3, 1, 1, 3, 2, 0, 2, 1, 3, 3, 2, 1, 0],
        [3, 1, 2, 0, 3, 2, 1, 0, 1, 3, 0, 2, 1, 2, 3, 0],
        [0, 3, 1, 2, 0, 2, 1, 3, 2, 0, 3, 1, 0, 1, 2, 3],
      ];
      const bfSoloPatterns = [
        [0, 1, 2, 3, 2, 3, 1, 2, 0, 2, 3, 1, 3, 2, 1, 0],
        [3, 2, 1, 0, 1, 2, 3, 2, 3, 1, 2, 0, 1, 3, 2, 3],
        [0, 2, 3, 1, 0, 2, 3, 1, 2, 3, 1, 0, 2, 1, 3, 2],
        [1, 3, 2, 0, 3, 1, 2, 0, 1, 2, 3, 2, 3, 1, 0, 3],
      ];

      const rawSections = [];
      const masterOppEvents = []; const masterBfEvents = [];

      for (let sec = 0; sec < totalSections; sec++) {
        const isIntro = sec < 4;
        const isBfSolo1 = sec >= 24 && sec < 28;
        const isBfSolo2 = sec >= 52 && sec < 60;
        const isAnyBfSolo = isBfSolo1 || isBfSolo2;
        const isErectDrop = (sec >= 28 && sec < 44) || isBfSolo2;
        const isRapidTrade = (sec >= 44 && sec < 52);
        const isOutro = sec >= 60;

        const baseMustHit = isAnyBfSolo ? true : (sec % 2 === 1);
        const sectionNotes = []; const baseStep = sec * 16;
        const chordIdx = Math.floor(sec / 2) % 4;
        const oppMelody = oppHooks[chordIdx];
        const bfMelody = isAnyBfSolo ? bfSoloLicks[sec % 4] : bfHooks[chordIdx];
        const pat = isAnyBfSolo ? bfSoloPatterns[sec % 4] : erectPatterns[(sec + Math.floor(sec / 4)) % 4];

        for (let s = 0; s < 16; s++) {
          const mustHit = isAnyBfSolo ? true : (isRapidTrade ? ((s < 8) ? !baseMustHit : baseMustHit) : baseMustHit);
          const timeSec = (baseStep + s) * stepSec; const timeMs = timeSec * 1000;

          let playStep = false;
          if (isIntro) playStep = (s % 2 === 0 && s < 14) || (sec % 2 === 1 && (s === 7 || s === 11));
          else if (isBfSolo1) playStep = (s % 2 === 0) || (s === 3 || s === 5 || s === 11 || (sec === 27 && s >= 8 && s < 15));
          else if (isBfSolo2) playStep = (s !== 15) || (sec === 55 || sec === 59);
          else if (isErectDrop) playStep = (s !== 15) || (sec % 2 === 1);
          else if (isOutro) playStep = (s % 2 === 0 && sec < 62) || (sec === 62 && s === 0);
          else playStep = (s % 2 === 0) || (s === 3 || s === 7 || s === 11 || (sec % 2 === 1 && s >= 12));

          if (!playStep) continue;

          const isErectAllowed = (diff === 'nightmare') || (s % 2 === 0) || (s === 3 || s === 7 || s === 11) || ((isErectDrop || isBfSolo1) && (s === 1 || s === 5 || s === 9 || s === 13));
          const lane = pat[s % 16];
          const addChordAccent = (isErectDrop || isBfSolo2) && (s === 0 || s === 8) && (sec % 2 === 1);
          const accentLane = (lane + 2) % 4;

          let sustainSteps = 0;
          if (isBfSolo1 && s === 12 && sec % 2 === 0) sustainSteps = 3;
          else if (isBfSolo2 && s === 12 && sec === 55) sustainSteps = 3;
          else if (!isErectDrop && !isAnyBfSolo && s === 12 && sec % 2 === 0) sustainSteps = 3;
          else if (sec === 62 && s === 0) sustainSteps = 8;

          const durSec = Math.max(0.08, sustainSteps * stepSec);
          if (mustHit) {
            const noteMidi = bfMelody[s % 16];
            masterBfEvents.push({ time: timeSec, dur: durSec, midi: noteMidi, lane, gain: isAnyBfSolo ? 0.95 : 0.90 });
            if (addChordAccent) masterBfEvents.push({ time: timeSec, dur: 0.09, midi: noteMidi - 5, lane: accentLane, gain: 0.50 });
          } else {
            const noteMidi = oppMelody[s % 16];
            masterOppEvents.push({ time: timeSec, dur: durSec, midi: noteMidi, lane, gain: 0.96 });
            if (addChordAccent) masterOppEvents.push({ time: timeSec, dur: 0.09, midi: noteMidi - 5, lane: accentLane, gain: 0.52 });
          }

          if (isErectAllowed) {
            sectionNotes.push([timeMs, lane, sustainSteps * stepMs, '']);
            if (addChordAccent && (diff === 'nightmare' || sec % 4 === 3)) sectionNotes.push([timeMs, accentLane, 0, '']);
          }
          if (sustainSteps > 0) s += sustainSteps;
        }
        rawSections.push({ mustHitSection: baseMustHit, sectionBeats: 4, sectionNotes });
      }

      const chart = parseAnyChart({ song: { song: '8-Bit (Erect)', bpm, speed: diff === 'nightmare' ? 3.45 : 3.15, notes: rawSections }, events: [] }, null, diff, '8-Bit (Erect)', true);
      chart.events = [];

      let stems = window.__secretModMasterAudio.get('8bit_erect');
      if (!stems) stems = await __bofTryLoadLocalFiles('8-bit-erect', 'opp');
      if (!stems) {
        await loadChromaticMidis(ALL_CHRO_MIDIS);
        const sampleRate = 22050; const totalSamples = Math.ceil(totalDuration * sampleRate);
        const instBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const pVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const oVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const instData = instBuf.getChannelData(0);

        const chordRoots = [65.41, 51.91, 58.27, 49.00];
        const leadMelodyHz = [
          [523.25, 0, 622.25, 698.46, 783.99, 0, 698.46, 622.25, 698.46, 783.99, 932.33, 0, 783.99, 698.46, 622.25, 587.33],
          [415.30, 0, 523.25, 622.25, 830.61, 0, 783.99, 622.25, 523.25, 587.33, 622.25, 0, 698.46, 622.25, 523.25, 466.16],
          [466.16, 0, 587.33, 698.46, 932.33, 0, 783.99, 698.46, 587.33, 698.46, 932.33, 0, 880.00, 783.99, 698.46, 587.33],
          [392.00, 0, 493.88, 587.33, 783.99, 0, 698.46, 587.33, 587.33, 698.46, 783.99, 0, 987.77, 783.99, 698.46, 587.33],
        ];
        const erectArps = [
          [523.25, 622.25, 783.99, 1046.50, 783.99, 622.25, 698.46, 783.99],
          [415.30, 523.25, 622.25, 830.61, 1046.50, 830.61, 622.25, 523.25],
          [466.16, 587.33, 698.46, 932.33, 1174.66, 932.33, 698.46, 587.33],
          [392.00, 493.88, 587.33, 783.99, 987.77, 783.99, 587.33, 493.88],
        ];

        for (let i = 0; i < totalSamples; i++) {
          const t = i / sampleRate; const stepFloat = t / stepSec;
          const stepIdx = Math.floor(stepFloat); const stepFrac = stepFloat - stepIdx;
          const curSec = Math.floor(stepIdx / 16); const barStep = stepIdx % 16;
          const chordIdx = Math.floor(curSec / 2) % 4;

          const isIntro = curSec < 4;
          const isBfSolo1 = curSec >= 24 && curSec < 28;
          const isBfSolo2 = curSec >= 52 && curSec < 60;
          const isErectDrop = (curSec >= 28 && curSec < 44) || isBfSolo2;
          const isRapidTrade = curSec >= 44 && curSec < 52;
          const isOutro = curSec >= 60;

          const rootFreq = chordRoots[chordIdx];
          const octaveJump = (!isBfSolo1 && (barStep % 4 === 2 || barStep === 7 || barStep === 15)) ? 2.0 : 1.0;
          const bassFreq = rootFreq * octaveJump;
          const bassEnv = Math.max(0, 1 - stepFrac * (isBfSolo1 ? 0.45 : 0.65));
          const rawSquare = Math.sin(2 * Math.PI * bassFreq * t) >= 0 ? 1 : -1;
          const subSine = Math.sin(2 * Math.PI * rootFreq * t);
          const bassGain = isIntro ? 0.065 : (isBfSolo1 ? 0.11 : (isErectDrop ? 0.17 : 0.14));
          const bassWave = (rawSquare * (isBfSolo1 ? 0.30 : 0.55) + subSine * 0.70) * bassGain * bassEnv * (isOutro ? Math.max(0, 1 - (curSec - 60) * 0.35) : 1);

          const leadHz = leadMelodyHz[chordIdx][barStep];
          let leadWave = 0;
          if (leadHz > 0 && !isBfSolo1 && !isOutro) {
            const vibrato = 1 + 0.004 * Math.sin(2 * Math.PI * 6.5 * t);
            const duty = 0.25 + 0.15 * Math.sin(2 * Math.PI * 2.0 * t);
            const pulse = (((leadHz * vibrato * t) % 1) < duty) ? 1 : -1;
            leadWave = pulse * (isErectDrop ? 0.072 : 0.052) * Math.max(0, 1 - stepFrac * 0.75);
          }

          const arpSpeed = (isErectDrop || isRapidTrade) ? 2 : 1;
          const arpIdx = Math.floor(stepFloat * arpSpeed) % 8;
          const arpLocal = (stepFloat * arpSpeed) - Math.floor(stepFloat * arpSpeed);
          const arpFreq = erectArps[chordIdx][arpIdx] * (isBfSolo2 ? 2.0 : 1.0);
          const arpWave = Math.sin(2 * Math.PI * arpFreq * t) * (isBfSolo1 ? 0.042 : 0.052) * Math.max(0, 1 - arpLocal * 1.35);

          let fxWave = 0;
          if (curSec >= 26 && curSec < 28) {
            const riseProgress = ((curSec - 26) * 16 + barStep + stepFrac) / 32;
            fxWave = Math.sin(2 * Math.PI * (220 + Math.pow(riseProgress, 2.2) * 1650) * t) * 0.085 * riseProgress;
          }

          let drum = 0;
          if ((!isIntro || curSec === 3) && !isOutro) {
            const isKick = isBfSolo1 ? (barStep === 0 || barStep === 10) : ((barStep % 4 === 0) || ((isErectDrop || isRapidTrade) && (barStep === 10 || barStep === 14)));
            if (isKick && stepFrac < 0.7) {
              const kTime = stepFrac * stepSec;
              drum += Math.tanh(Math.sin(2 * Math.PI * (165 * Math.exp(-kTime * 36) + 42) * kTime) * 2.2) * 0.34 * Math.exp(-kTime * 11);
            }
            const isSnare = isBfSolo1 ? (barStep === 8 || (curSec === 27 && barStep >= 12 && barStep % 2 === 0)) : ((barStep === 4 || barStep === 12) || ((curSec === 3 || curSec === 27) && barStep >= 8 && barStep % 2 === 0) || ((curSec === 3 || curSec === 27) && barStep >= 12));
            if (isSnare && stepFrac < 0.8) {
              const noise = ((Math.sin(i * 12.9898 + stepIdx) * 43758.5453) % 1) * 2 - 1;
              drum += (noise * 0.75 + Math.sin(2 * Math.PI * 195 * stepFrac * stepSec) * 0.35) * 0.25 * Math.exp(-stepFrac * 8.5);
            }
            const hatAccent = isBfSolo1 ? 0.03 : ((barStep % 2 === 1) ? 0.075 : 0.035);
            drum += (((Math.sin(i * 78.233) * 29413.123) % 1) * 2 - 1) * hatAccent * Math.exp(-stepFrac * 22);
          }

          instData[i] = Math.max(-0.95, Math.min(0.95, bassWave + leadWave + arpWave + fxWave + drum));
        }

        stampChromaticSamples(masterBfEvents, pVoxBuf.getChannelData(0), sampleRate, totalSamples, { voiceType: 'bf' });
        stampChromaticSamples(masterOppEvents, oVoxBuf.getChannelData(0), sampleRate, totalSamples, { voiceType: 'bobfriend' });
        stems = { instBuf, pVoxBuf, oVoxBuf };
        window.__secretModMasterAudio.set('8bit_erect', stems);
      }

      return { chart, instBuf: stems.instBuf, pVoxBuf: stems.pVoxBuf, oVoxBuf: stems.oVoxBuf, effectiveDiff: diff };
    };

    // =========================================================================
    // SONG 2: "HD" (164 BPM Smooth Future-Bass / Synthpop + Erect Routing)
    // =========================================================================
    const generateHdSongPackage = async (...args) => {
      const diff = getDiff(args);
      if (diff === 'erect' || diff === 'nightmare') {
        return generateHdErectSongPackage(...args);
      }

      const bpm = 164; const stepSec = 60 / bpm / 4; const stepMs = stepSec * 1000;
      const totalSections = 64;
      const totalDuration = totalSections * 16 * stepSec + 2.4;

      const bobHdMelodies = [
        [50, 53, 57, 60, 62, 60, 57, 53, 50, 52, 53, 57, 60, 57, 53, 50],
        [46, 50, 53, 57, 58, 57, 53, 50, 53, 57, 58, 62, 60, 57, 53, 50],
        [53, 57, 60, 64, 65, 64, 60, 57, 53, 55, 57, 60, 62, 60, 57, 53],
        [48, 53, 55, 60, 62, 60, 55, 53, 55, 57, 60, 64, 62, 60, 57, 55],
      ];
      const bfHdMelodies = [
        [62, 65, 69, 72, 74, 72, 69, 65, 62, 64, 65, 69, 72, 69, 65, 62],
        [58, 62, 65, 69, 70, 69, 65, 62, 65, 69, 70, 74, 72, 69, 65, 62],
        [65, 69, 72, 76, 77, 76, 72, 69, 65, 67, 69, 72, 74, 72, 69, 65],
        [60, 65, 67, 72, 74, 72, 67, 65, 67, 69, 72, 76, 74, 72, 69, 67],
      ];

      const hdPatterns = [
        [0, 1, 3, 2, 0, 2, 1, 3, 2, 0, 3, 1, 0, 1, 2, 3],
        [3, 2, 0, 1, 3, 1, 2, 0, 1, 3, 0, 2, 3, 2, 1, 0],
        [0, 3, 2, 1, 0, 1, 2, 3, 1, 2, 0, 3, 2, 0, 1, 3],
        [2, 0, 1, 3, 2, 3, 1, 0, 3, 1, 0, 2, 1, 3, 2, 0],
      ];

      const rawSections = [];
      const masterOppEvents = []; const masterBfEvents = [];

      for (let sec = 0; sec < totalSections; sec++) {
        const isBridge = sec >= 40 && sec < 48;
        const isFinale = sec >= 48 && sec < 60;
        const mustHit = isFinale ? (sec % 2 === 0) : (sec % 2 === 1);
        const masterSectionNotes = []; const baseStep = sec * 16;
        const chordIdx = Math.floor(sec / 2) % 4;
        const pat = hdPatterns[(sec + chordIdx) % hdPatterns.length];

        for (let s = 0; s < 16; s++) {
          const timeSec = (baseStep + s) * stepSec; const timeMs = timeSec * 1000;
          const isActiveStep = !(s >= 14 && sec % 4 !== 3) &&
            ((sec >= 8 && (sec % 4 === 2 || sec % 4 === 3)) || isFinale || !(s % 2 === 1 && s !== 7 && s !== 11));
          if (!isActiveStep) continue;

          const lane = pat[s % 16];
          const hardSustain = (s === 12 && sec % 2 === 0) ? 3 : ((isBridge && s === 6) ? 2 : 0);
          const durSec = Math.max(0.10, hardSustain * stepSec);

          if (mustHit) {
            masterBfEvents.push({ time: timeSec, dur: durSec, midi: bfHdMelodies[chordIdx][s], lane, gain: 0.92 });
            if (isFinale && s % 8 === 0) {
              masterOppEvents.push({ time: timeSec, dur: stepSec * 3, midi: bobHdMelodies[chordIdx][s], lane, gain: 0.62 });
            }
          } else {
            masterOppEvents.push({ time: timeSec, dur: durSec, midi: bobHdMelodies[chordIdx][s], lane, gain: 0.96 });
          }

          masterSectionNotes.push([timeMs, lane, hardSustain * stepMs, '']);
          if (hardSustain > 0) s += hardSustain;
        }
        rawSections.push({ mustHitSection: mustHit, sectionBeats: 4, sectionNotes: buildDifficultyNotes(masterSectionNotes, stepSec, diff) });
      }

      const chart = parseAnyChart({ song: { song: 'HD', bpm, speed: diff === 'hard' ? 2.95 : (diff === 'normal' ? 2.55 : 2.15), notes: rawSections }, events: [] }, null, diff, 'HD', false);
      chart.events = [];

      let stems = window.__secretModMasterAudio.get('hd');
      if (!stems) stems = await __bofTryLoadLocalFiles('hd', 'opp');
      if (!stems) {
        await loadChromaticMidis(ALL_CHRO_MIDIS);
        const sampleRate = 22050; const totalSamples = Math.ceil(totalDuration * sampleRate);
        const instBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const pVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const oVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const instData = instBuf.getChannelData(0);

        const subRoots = [73.42, 58.27, 87.31, 65.41];
        const chordTriads = [
          [293.66, 349.23, 440.00, 523.25],
          [233.08, 293.66, 349.23, 440.00],
          [349.23, 440.00, 523.25, 659.25],
          [261.63, 349.23, 392.00, 523.25],
        ];
        const bellArps = [
          [587.33, 698.46, 880.00, 1046.50, 880.00, 698.46, 659.25, 880.00],
          [466.16, 587.33, 698.46, 880.00, 698.46, 587.33, 523.25, 698.46],
          [698.46, 880.00, 1046.50, 1318.51, 1046.50, 880.00, 783.99, 1046.50],
          [523.25, 698.46, 783.99, 1046.50, 783.99, 698.46, 659.25, 783.99],
        ];

        for (let i = 0; i < totalSamples; i++) {
          const t = i / sampleRate; const stepFloat = t / stepSec;
          const stepIdx = Math.floor(stepFloat); const stepFrac = stepFloat - stepIdx;
          const curSec = Math.floor(stepIdx / 16); const barStep = stepIdx % 16;
          const chordIdx = Math.floor(curSec / 2) % 4;
          const isIntro = curSec < 8; const isBridge = curSec >= 40 && curSec < 48;

          const subRoot = subRoots[chordIdx];
          const slideMult = (barStep === 14 || barStep === 15) ? (1.0 + 0.5 * stepFrac) : 1.0;
          const subEnv = isIntro ? 0.06 : (isBridge ? 0.10 : 0.20);
          const subWave = Math.tanh(Math.sin(2 * Math.PI * subRoot * slideMult * t) * 1.6) * subEnv * Math.max(0.25, 1 - (barStep % 4) * 0.14);

          const beatFrac = (stepFloat % 4) / 4;
          const sidechainPump = isBridge ? 0.85 : (0.28 + 0.72 * Math.min(1, beatFrac * 1.8));
          const notes = chordTriads[chordIdx];
          let padSum = 0;
          for (let n = 0; n < notes.length; n++) {
            const f = notes[n];
            const sawA = 2 * ((f * 0.996 * t) - Math.floor(0.5 + f * 0.996 * t));
            const sawB = 2 * ((f * 1.004 * t) - Math.floor(0.5 + f * 1.004 * t));
            padSum += (sawA + sawB) * 0.5;
          }
          const padWave = (padSum / notes.length) * (isIntro ? 0.045 : 0.075) * sidechainPump;

          const bFreq = bellArps[chordIdx][stepIdx % 8];
          const bellEnv = Math.exp(-stepFrac * 3.2);
          const bellWave = (Math.sin(2 * Math.PI * bFreq * t) + 0.35 * Math.sin(2 * Math.PI * bFreq * 2 * t)) * 0.052 * bellEnv;

          let drum = 0;
          if (!isIntro && !isBridge) {
            const isKick = (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 14);
            if (isKick && stepFrac < 0.75) {
              const kTime = stepFrac * stepSec;
              drum += Math.sin(2 * Math.PI * (150 * Math.exp(-kTime * 34) + 44) * kTime) * 0.34 * Math.exp(-kTime * 10);
            }
            if ((barStep === 4 || barStep === 12) && stepFrac < 0.8) {
              const snapNoise = (((Math.sin(i * 12.9898) * 43758.5453) % 1) * 2 - 1) * 0.7;
              const snapClick = Math.sin(2 * Math.PI * 240 * stepFrac * stepSec) * 0.5;
              drum += (snapNoise + snapClick) * 0.22 * Math.exp(-stepFrac * 9.5);
            }
            const isHat = (barStep % 2 === 0) || (barStep === 15);
            if (isHat) {
              drum += (((Math.sin(i * 78.233) * 29413.123) % 1) * 2 - 1) * 0.055 * Math.exp(-stepFrac * 24);
            }
          }

          instData[i] = Math.max(-0.95, Math.min(0.95, subWave + padWave + bellWave + drum));
        }

        stampChromaticSamples(masterBfEvents, pVoxBuf.getChannelData(0), sampleRate, totalSamples, { voiceType: 'bf' });
        stampChromaticSamples(masterOppEvents, oVoxBuf.getChannelData(0), sampleRate, totalSamples, { voiceType: 'bobfriend' });
        stems = { instBuf, pVoxBuf, oVoxBuf };
        window.__secretModMasterAudio.set('hd', stems);
      }

      return { chart, instBuf: stems.instBuf, pVoxBuf: stems.pVoxBuf, oVoxBuf: stems.oVoxBuf, effectiveDiff: diff };
    };

    // =========================================================================
    // SONG 2B: "HD (Erect)" (178 BPM Liquid DnB / Future-Bass Erect Remix)
    // =========================================================================
    const generateHdErectSongPackage = async (...args) => {
      const requestedDiff = getDiff(args);
      const diff = requestedDiff === 'nightmare' ? 'nightmare' : 'erect';
      const bpm = 178; const stepSec = 60 / bpm / 4; const stepMs = stepSec * 1000;
      const totalSections = 68;
      const totalDuration = totalSections * 16 * stepSec + 2.4;

      const bobHdErect = [
        [50, 53, 57, 60, 62, 65, 62, 60, 57, 53, 57, 60, 62, 60, 57, 53],
        [46, 50, 53, 57, 58, 62, 58, 57, 53, 50, 53, 58, 62, 60, 57, 53],
        [53, 57, 60, 64, 65, 69, 65, 64, 60, 57, 60, 64, 65, 64, 60, 57],
        [48, 53, 55, 60, 62, 67, 64, 62, 60, 57, 60, 64, 67, 64, 62, 57],
      ];
      const bfHdErect = [
        [62, 65, 69, 72, 74, 77, 74, 72, 69, 65, 69, 72, 74, 72, 69, 65],
        [58, 62, 65, 69, 70, 74, 70, 69, 65, 62, 65, 70, 74, 72, 69, 65],
        [65, 69, 72, 76, 77, 81, 77, 76, 72, 69, 72, 76, 77, 76, 72, 69],
        [60, 65, 67, 72, 74, 79, 76, 74, 72, 69, 72, 76, 79, 76, 74, 69],
      ];

      const erectPatterns = [
        [0, 2, 3, 1, 0, 2, 1, 3, 2, 0, 1, 3, 2, 1, 0, 2],
        [3, 1, 0, 2, 3, 1, 2, 0, 1, 3, 2, 0, 1, 2, 3, 1],
        [0, 3, 1, 2, 3, 0, 2, 1, 0, 2, 3, 1, 2, 3, 1, 0],
        [1, 0, 2, 3, 2, 1, 3, 0, 3, 2, 0, 1, 0, 1, 2, 3],
      ];

      const rawSections = [];
      const masterOppEvents = []; const masterBfEvents = [];

      for (let sec = 0; sec < totalSections; sec++) {
        const isBfSolo = (sec >= 28 && sec < 32) || (sec >= 56 && sec < 64);
        const isDnbDrop = (sec >= 32 && sec < 56) || (sec >= 56 && sec < 64);
        const isOutro = sec >= 64;
        const mustHit = isBfSolo ? true : (sec % 2 === 1);
        const sectionNotes = []; const baseStep = sec * 16;
        const chordIdx = Math.floor(sec / 2) % 4;
        const pat = erectPatterns[(sec + chordIdx) % erectPatterns.length];

        for (let s = 0; s < 16; s++) {
          const timeSec = (baseStep + s) * stepSec; const timeMs = timeSec * 1000;
          const playStep = isOutro ? (s % 4 === 0 && sec < 66) : (isDnbDrop ? (s !== 15 || sec % 2 === 1) : (s % 2 === 0 || s === 3 || s === 7 || s === 11));
          if (!playStep) continue;

          const isErectAllowed = (diff === 'nightmare') || (s % 2 === 0) || (s === 3 || s === 7 || s === 11) || (isDnbDrop && (s === 5 || s === 13));
          const lane = pat[s % 16];
          const sustainSteps = (!isDnbDrop && s === 12 && sec % 2 === 0) ? 3 : 0;
          const durSec = Math.max(0.09, sustainSteps * stepSec);

          if (mustHit) {
            masterBfEvents.push({ time: timeSec, dur: durSec, midi: bfHdErect[chordIdx][s], lane, gain: 0.93 });
          } else {
            masterOppEvents.push({ time: timeSec, dur: durSec, midi: bobHdErect[chordIdx][s], lane, gain: 0.96 });
          }

          if (isErectAllowed) {
            sectionNotes.push([timeMs, lane, sustainSteps * stepMs, '']);
          }
          if (sustainSteps > 0) s += sustainSteps;
        }
        rawSections.push({ mustHitSection: mustHit, sectionBeats: 4, sectionNotes });
      }

      const chart = parseAnyChart({ song: { song: 'HD (Erect)', bpm, speed: diff === 'nightmare' ? 3.5 : 3.2, notes: rawSections }, events: [] }, null, diff, 'HD (Erect)', true);
      chart.events = [];

      let stems = window.__secretModMasterAudio.get('hd_erect');
      if (!stems) stems = await __bofTryLoadLocalFiles('hd-erect', 'opp');
      if (!stems) {
        await loadChromaticMidis(ALL_CHRO_MIDIS);
        const sampleRate = 22050; const totalSamples = Math.ceil(totalDuration * sampleRate);
        const instBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const pVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const oVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const instData = instBuf.getChannelData(0);

        const subRoots = [73.42, 58.27, 87.31, 65.41];
        const chordTriads = [
          [293.66, 349.23, 440.00, 523.25],
          [233.08, 293.66, 349.23, 440.00],
          [349.23, 440.00, 523.25, 659.25],
          [261.63, 349.23, 392.00, 523.25],
        ];
        const bellArps = [
          [587.33, 698.46, 880.00, 1046.50, 880.00, 698.46, 659.25, 880.00],
          [466.16, 587.33, 698.46, 880.00, 698.46, 587.33, 523.25, 698.46],
          [698.46, 880.00, 1046.50, 1318.51, 1046.50, 880.00, 783.99, 1046.50],
          [523.25, 698.46, 783.99, 1046.50, 783.99, 698.46, 659.25, 783.99],
        ];

        for (let i = 0; i < totalSamples; i++) {
          const t = i / sampleRate; const stepFloat = t / stepSec;
          const stepIdx = Math.floor(stepFloat); const stepFrac = stepFloat - stepIdx;
          const curSec = Math.floor(stepIdx / 16); const barStep = stepIdx % 16;
          const chordIdx = Math.floor(curSec / 2) % 4;
          const isDnbDrop = (curSec >= 32 && curSec < 64);
          const isOutro = curSec >= 64;

          const subRoot = subRoots[chordIdx];
          const reeseA = 2 * ((subRoot * 0.995 * t) - Math.floor(0.5 + subRoot * 0.995 * t));
          const reeseB = 2 * ((subRoot * 1.005 * t) - Math.floor(0.5 + subRoot * 1.005 * t));
          const subSine = Math.sin(2 * Math.PI * subRoot * t);
          const bassWave = (subSine * 0.72 + (reeseA + reeseB) * 0.14) * (isOutro ? 0.08 : 0.21);

          const beatFrac = (stepFloat % 4) / 4;
          const pump = 0.25 + 0.75 * Math.min(1, beatFrac * 2.0);
          const notes = chordTriads[chordIdx];
          let padSum = 0;
          for (let n = 0; n < notes.length; n++) {
            const f = notes[n];
            padSum += (2 * ((f * 0.995 * t) - Math.floor(0.5 + f * 0.995 * t)) + 2 * ((f * 1.005 * t) - Math.floor(0.5 + f * 1.005 * t))) * 0.5;
          }
          const padWave = (padSum / notes.length) * (isDnbDrop ? 0.085 : 0.055) * pump;

          const arpSpeed = isDnbDrop ? 2 : 1;
          const bFreq = bellArps[chordIdx][Math.floor(stepFloat * arpSpeed) % 8];
          const bLocal = (stepFloat * arpSpeed) - Math.floor(stepFloat * arpSpeed);
          const bellWave = Math.sin(2 * Math.PI * bFreq * t) * 0.055 * Math.exp(-bLocal * 2.8);

          let drum = 0;
          if (!isOutro) {
            const isKick = isDnbDrop ? (barStep === 0 || barStep === 10) : (barStep === 0 || barStep === 8);
            if (isKick && stepFrac < 0.7) {
              const kTime = stepFrac * stepSec;
              drum += Math.sin(2 * Math.PI * (165 * Math.exp(-kTime * 38) + 45) * kTime) * 0.36 * Math.exp(-kTime * 11);
            }
            if ((barStep === 4 || barStep === 12) && stepFrac < 0.8) {
              const noise = (((Math.sin(i * 12.9898) * 43758.5453) % 1) * 2 - 1) * 0.72;
              const punch = Math.sin(2 * Math.PI * 210 * stepFrac * stepSec) * 0.45;
              drum += (noise + punch) * 0.26 * Math.exp(-stepFrac * 8.5);
            }
            const hatGain = (barStep % 2 === 1) ? 0.068 : 0.032;
            drum += (((Math.sin(i * 78.233) * 29413.123) % 1) * 2 - 1) * hatGain * Math.exp(-stepFrac * 22);
          }

          instData[i] = Math.max(-0.95, Math.min(0.95, bassWave + padWave + bellWave + drum));
        }

        stampChromaticSamples(masterBfEvents, pVoxBuf.getChannelData(0), sampleRate, totalSamples, { voiceType: 'bf' });
        stampChromaticSamples(masterOppEvents, oVoxBuf.getChannelData(0), sampleRate, totalSamples, { voiceType: 'bobfriend' });
        stems = { instBuf, pVoxBuf, oVoxBuf };
        window.__secretModMasterAudio.set('hd_erect', stems);
      }

      return { chart, instBuf: stems.instBuf, pVoxBuf: stems.pVoxBuf, oVoxBuf: stems.oVoxBuf, effectiveDiff: diff };
    };

    // =========================================================================
    // SONG 3: "4K" (200 BPM Hardcore Rave / Acid Trance Showdown)
    // =========================================================================
    const generate4kSongPackage = async (...args) => {
      const diff = getDiff(args);
      const bpm = 200; const stepSec = 60 / bpm / 4; const stepMs = stepSec * 1000;
      const totalSections = 96;
      const totalDuration = totalSections * 16 * stepSec + 2.4;

      const bob4kMelodies = [
        [48, 51, 55, 51, 48, 53, 55, 58, 55, 53, 51, 48, 55, 53, 51, 48],
        [49, 53, 56, 53, 49, 55, 56, 60, 56, 55, 53, 49, 56, 55, 53, 49],
        [46, 49, 53, 49, 46, 51, 53, 56, 53, 51, 49, 46, 53, 51, 49, 46],
        [47, 50, 55, 50, 47, 53, 55, 59, 55, 53, 50, 47, 59, 55, 53, 50],
      ];
      const bf4kMelodies = [
        [67, 70, 75, 70, 67, 72, 75, 79, 75, 72, 70, 67, 75, 72, 70, 67],
        [68, 72, 77, 72, 68, 73, 77, 80, 77, 73, 72, 68, 77, 73, 72, 68],
        [65, 68, 73, 68, 65, 70, 73, 77, 73, 70, 68, 65, 73, 70, 68, 65],
        [67, 71, 74, 71, 67, 74, 77, 83, 79, 77, 74, 71, 83, 79, 77, 74],
      ];

      const rawSections = [];
      const masterOppEvents = []; const masterBfEvents = [];

      for (let sec = 0; sec < totalSections; sec++) {
        const isDrop = (sec >= 32 && sec < 64) || (sec >= 80 && sec < 96);
        const isBreak = sec >= 64 && sec < 80;
        const mustHit = sec % 2 === 1;
        const masterSectionNotes = []; const baseStep = sec * 16;
        const chordIdx = Math.floor(sec / 4) % 4;

        for (let s = 0; s < 16; s++) {
          const timeSec = (baseStep + s) * stepSec; const timeMs = timeSec * 1000;
          const isActiveStep = isBreak
            ? (s % 4 === 0 || s === 10 || s === 14)
            : (isDrop || !(s % 2 === 1 && s !== 7 && s !== 15));
          if (!isActiveStep) continue;

          let lane = (s * 7 + sec * 5 + Math.floor(s / 2)) % 4;
          if (s % 4 === 0) lane = (sec + Math.floor(s / 4)) % 4;

          const hardSustain = (isBreak && s % 8 === 0) ? 4 : ((s === 12 && sec % 4 === 0 && !isDrop) ? 3 : 0);
          const durSec = Math.max(0.08, hardSustain * stepSec);

          if (mustHit) {
            masterBfEvents.push({ time: timeSec, dur: durSec, midi: bf4kMelodies[chordIdx][s], lane, gain: 0.92 });
            if (isBreak && s === 0) {
              masterOppEvents.push({ time: timeSec, dur: stepSec * 4, midi: bob4kMelodies[chordIdx][0], lane, gain: 0.68 });
            }
          } else {
            masterOppEvents.push({ time: timeSec, dur: durSec, midi: bob4kMelodies[chordIdx][s], lane, gain: 0.96 });
          }

          masterSectionNotes.push([timeMs, lane, hardSustain * stepMs, '']);
          if (hardSustain > 0) s += hardSustain;
        }
        rawSections.push({ mustHitSection: mustHit, sectionBeats: 4, sectionNotes: buildDifficultyNotes(masterSectionNotes, stepSec, diff) });
      }

      const chart = parseAnyChart({ song: { song: '4K', bpm, speed: diff === 'hard' ? 3.05 : (diff === 'normal' ? 2.65 : 2.25), notes: rawSections }, events: [] }, null, diff, '4K', false);
      chart.events = [];

      let stems = window.__secretModMasterAudio.get('4k');
      if (!stems) stems = await __bofTryLoadLocalFiles('4k', 'opp');
      if (!stems) {
        await loadChromaticMidis(ALL_CHRO_MIDIS);
        const sampleRate = 22050; const totalSamples = Math.ceil(totalDuration * sampleRate);
        const instBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const pVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const oVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const instData = instBuf.getChannelData(0);

        const acidChords = [
          [130.81, 155.56, 196.00, 261.63, 311.13, 392.00],
          [138.59, 174.61, 207.65, 277.18, 349.23, 415.30],
          [116.54, 138.59, 174.61, 233.08, 277.18, 349.23],
          [123.47, 146.83, 196.00, 246.94, 293.66, 392.00],
        ];

        for (let i = 0; i < totalSamples; i++) {
          const t = i / sampleRate; const stepFloat = t / stepSec;
          const stepIdx = Math.floor(stepFloat); const stepFrac = stepFloat - stepIdx;
          const curSec = Math.floor(stepIdx / 16); const barStep = stepIdx % 16;
          const chordIdx = Math.floor(curSec / 4) % 4;

          const isDrop = (curSec >= 32 && curSec < 64) || (curSec >= 80 && curSec < 96);
          const isBreak = curSec >= 64 && curSec < 80;
          const isIntro = curSec < 16;

          let drum = 0;
          if (!isIntro && !isBreak) {
            if (barStep % 4 === 0) {
              const kLocal = stepFrac * stepSec;
              drum += Math.tanh(Math.sin(2 * Math.PI * (230 * Math.exp(-kLocal * 44) + 46) * kLocal) * Math.exp(-kLocal * 14) * 4.8) * 0.42;
            }
            if (barStep % 4 === 2) {
              drum += (((Math.sin(i * 78.233) * 29413.123) % 1) * 2 - 1) * 0.14 * Math.exp(-stepFrac * 12);
            }
            if (isDrop && (barStep === 4 || barStep === 12) && stepFrac < 0.8) {
              drum += (((Math.sin(i * 12.9898) * 43758.5453) % 1) * 2 - 1) * 0.24 * Math.exp(-stepFrac * 9);
            }
          }

          const arpSpeed = isDrop ? 2 : 1;
          const arpStep = Math.floor(stepFloat * arpSpeed);
          const aFreq = acidChords[chordIdx][(arpStep * 3 + curSec) % 6];
          const aLocal = (stepFloat * arpSpeed) - arpStep;
          const saw = 2 * ((aFreq * t) - Math.floor(0.5 + aFreq * t));
          const resFilter = Math.sin(2 * Math.PI * aFreq * 3 * t) * Math.exp(-aLocal * 4);
          const acidWave = Math.tanh((saw + resFilter * 0.65) * 1.8) * Math.max(0, 1 - aLocal * 2.1) * (isDrop ? 0.11 : (isBreak ? 0.045 : 0.075));

          let stabWave = 0;
          if (isDrop && (barStep === 0 || barStep === 6 || barStep === 12)) {
            const stabRoot = acidChords[chordIdx][3];
            const stabEnv = Math.exp(-stepFrac * 5.5);
            stabWave = (Math.sin(2 * Math.PI * stabRoot * t) + Math.sin(2 * Math.PI * stabRoot * 1.5 * t)) * 0.06 * stabEnv;
          }

          instData[i] = Math.max(-0.95, Math.min(0.95, drum + acidWave + stabWave));
        }

        stampChromaticSamples(masterBfEvents, pVoxBuf.getChannelData(0), sampleRate, totalSamples, { voiceType: 'bf' });
        stampChromaticSamples(masterOppEvents, oVoxBuf.getChannelData(0), sampleRate, totalSamples, { voiceType: 'bobfriend' });
        stems = { instBuf, pVoxBuf, oVoxBuf };
        window.__secretModMasterAudio.set('4k', stems);
      }

      return { chart, instBuf: stems.instBuf, pVoxBuf: stems.pVoxBuf, oVoxBuf: stems.oVoxBuf, effectiveDiff: diff };
    };

    // =========================================================================
    // SONG 4: "Bopeebo (BoF Mix)"
    // Opponent = boyfriend (native left/right + foot-anchored opponent offsets!)
    // Player   = Bobfriend (WSOLA phase-locked natural vocal shift + BoF Mix riffs!)
    // =========================================================================
    const generateBopeeboBofSongPackage = async (...args) => {
      const diff = getDiff(args);
      const bpm = 100;
      const barMs = 2400; // 4 beats at 100 BPM
      const totalSections = 32;
      const selectedDiffKey = diff === 'easy' ? 'easy' : (diff === 'normal' ? 'normal' : 'hard');

      const RAW_BOPEEBO_NOTES = {
        easy: [
          [0,6,0],[600,7,1125],[2400,2,0],[3000,3,1125],
          [4800,5,412.5],[5400,4,375],[6000,7,525],[7200,1,412.5],[7800,0,375],[8400,3,525],
          [9600,5,637.5],[10500,4,0],[10800,5,525],[12000,1,637.5],[12900,0,0],[13200,1,525],
          [14400,7,487.5],[15300,4,0],[15600,6,525],[16800,3,487.5],[17700,0,0],[18000,2,525],
          [19200,4,450],[19800,5,825],[21600,0,450],[22200,1,825],
          [24000,5,450],[24600,4,825],[26400,1,450],[27000,0,825],
          [28800,6,412.5],[29400,4,1125],[31200,2,412.5],[31800,0,1125],
          [33300,6,0],[33600,4,450],[34500,6,0],[34800,5,675],[35700,2,0],[36000,0,450],[36900,2,0],[37200,1,675],
          [38400,6,525],[39000,7,412.5],[39600,4,525],[40800,2,525],[41400,3,412.5],[42000,0,525],
          [43200,5,0],[43800,6,0],[44400,5,375],[45000,6,0],[45600,1,0],[46200,2,0],[46800,1,375],[47400,2,0],
          [48000,6,525],[48600,7,412.5],[49200,4,525],[50400,2,525],[51000,3,412.5],[51600,0,525],
          [52800,7,1875],[55200,3,1875],
          [57600,6,412.5],[58200,4,1125],[60000,2,412.5],[60600,0,1125],
          [62400,4,450],[63300,6,0],[63600,5,675],[64800,0,450],[65700,2,0],[66000,1,675],
          [67200,6,412.5],[67800,4,450],[68400,5,525],[69600,2,412.5],[70200,0,450],[70800,1,525],
          [71700,6,0],[72000,4,450],[72900,6,0],[73200,5,675],[74100,2,0],[74400,0,450],[75300,2,0],[75600,1,675],
        ],
        normal: [
          [0,6,0],[600,7,525],[1200,7,525],[2400,2,0],[3000,3,525],[3600,3,525],
          [4800,5,412.5],[5400,4,375],[6000,7,525],[7200,1,412.5],[7800,0,375],[8400,3,525],
          [9600,5,637.5],[10500,4,0],[10800,5,525],[12000,1,637.5],[12900,0,0],[13200,1,525],
          [14400,7,0],[14700,5,0],[15300,4,0],[15600,6,525],[16800,3,0],[17100,1,0],[17700,0,0],[18000,2,525],
          [19200,4,450],[19800,5,825],[21600,0,450],[22200,1,825],
          [24000,5,0],[24300,7,0],[24600,4,825],[26400,1,0],[26700,3,0],[27000,0,825],
          [28800,6,412.5],[29400,4,1125],[31200,2,412.5],[31800,0,1125],
          [33300,6,0],[33600,4,450],[34500,6,0],[34800,5,675],[35700,2,0],[36000,0,450],[36900,2,0],[37200,1,675],
          [38400,6,525],[39000,7,412.5],[39600,4,525],[40800,2,525],[41400,3,412.5],[42000,0,525],
          [43200,5,0],[43800,6,0],[44400,5,0],[44700,5,0],[45000,6,0],[45600,1,0],[46200,2,0],[46800,1,0],[47100,1,0],[47400,2,0],
          [48000,6,525],[48600,7,412.5],[49200,4,525],[50400,2,525],[51000,3,412.5],[51600,0,525],
          [52800,7,1875],[55200,3,1875],
          [57600,6,0],[57900,7,0],[58200,4,1125],[60000,2,0],[60300,3,0],[60600,0,1125],
          [62100,6,0],[62400,4,450],[63300,6,0],[63600,5,675],[64500,2,0],[64800,0,450],[65700,2,0],[66000,1,675],
          [67200,6,412.5],[67800,4,0],[68100,7,0],[68400,5,525],[69600,2,412.5],[70200,0,0],[70500,3,0],[70800,1,525],
          [71700,6,0],[72000,4,450],[72900,6,0],[73200,5,675],[74100,2,0],[74400,0,450],[75300,2,0],[75600,1,675],
        ],
        hard: [
          [0,6,0],[600,7,525],[1200,7,525],[2400,2,0],[3000,3,525],[3600,3,525],
          [4800,5,412.5],[5400,4,375],[6000,7,525],[7200,1,412.5],[7800,0,375],[8400,3,525],
          [9600,5,262.5],[10200,7,0],[10500,4,0],[10800,5,525],[12000,1,262.5],[12600,3,0],[12900,0,0],[13200,1,525],
          [14400,7,0],[14700,5,0],[15300,4,0],[15600,6,525],[16800,3,0],[17100,1,0],[17700,0,0],[18000,2,525],
          [19200,4,0],[19500,7,0],[19800,5,825],[21600,0,0],[21900,3,0],[22200,1,825],
          [24000,5,0],[24300,7,0],[24600,4,825],[26400,1,0],[26700,3,0],[27000,0,825],
          [28800,6,0],[29100,7,0],[29400,4,1125],[31200,2,0],[31500,3,0],[31800,0,1125],
          [33300,6,0],[33600,4,0],[33900,7,0],[34500,6,0],[34575,4,0],[34800,5,675],
          [35700,2,0],[36000,0,0],[36300,3,0],[36900,2,0],[36975,0,0],[37200,1,675],
          [38400,6,525],[39000,7,412.5],[39600,4,525],[40800,2,525],[41400,3,412.5],[42000,0,525],
          [43200,5,0],[43800,6,0],[44400,5,0],[44550,5,0],[44700,5,0],[45000,6,0],
          [45600,1,0],[46200,2,0],[46800,1,0],[46950,1,0],[47100,1,0],[47400,2,0],
          [48000,6,525],[48600,7,412.5],[49200,4,525],[50400,2,525],[51000,3,412.5],[51600,0,525],
          [52800,7,1875],[55200,3,1875],
          [57600,6,0],[57900,7,0],[58200,4,1125],[60000,2,0],[60300,3,0],[60600,0,1125],
          [62100,6,0],[62400,4,0],[62700,7,0],[63300,6,0],[63375,4,0],[63600,5,675],
          [64500,2,0],[64800,0,0],[65100,3,0],[65700,2,0],[65775,0,0],[66000,1,675],
          [67200,6,0],[67500,7,0],[67800,4,0],[68100,6,0],[68400,5,525],
          [69600,2,0],[69900,3,0],[70200,0,0],[70500,2,0],[70800,1,525],
          [71700,6,0],[72000,4,0],[72300,7,0],[72900,6,0],[72975,4,0],[73200,5,675],
          [74100,2,0],[74400,0,0],[74700,3,0],[75300,2,0],[75375,0,0],[75600,1,675],
        ],
      };

      const BOF_PITCH_TABLE = [
        [55, 58, 62, 65], [55, 58, 60, 62], [55, 58, 60, 63], [57, 60, 62, 65],
        [55, 58, 62, 65], [55, 58, 62, 67], [57, 60, 62, 65], [55, 58, 60, 62],
        [55, 58, 62, 65], [55, 58, 60, 63], [55, 58, 62, 65], [58, 60, 62, 65],
        [55, 58, 62, 65], [55, 58, 60, 63], [57, 60, 62, 65], [55, 58, 62, 65],
      ];

      const BOF_REMIX_BARS = {
        9: [
          { t: 21600, dir: 2, l: 0, midi: 62 },
          { t: 21900, dir: 3, l: 0, midi: 65 },
          { t: 22200, dir: 1, l: 300, midi: 58 },
          { t: 22800, dir: 0, l: 0, midi: 55 },
          { t: 23100, dir: 2, l: 0, midi: 62 },
          { t: 23400, dir: 3, l: 375, midi: 65 },
        ],
        15: [
          { t: 35700, dir: 2, l: 0, midi: 62 },
          { t: 36000, dir: 3, l: 0, midi: 65 },
          { t: 36300, dir: 1, l: 0, midi: 58 },
          { t: 36600, dir: 2, l: 0, midi: 60 },
          { t: 36900, dir: 0, l: 0, midi: 55 },
          { t: 37050, dir: 2, l: 0, midi: 62 },
          { t: 37200, dir: 3, l: 675, midi: 65 },
        ],
        19: [
          { t: 45600, dir: 1, l: 0, midi: 58 },
          { t: 45900, dir: 2, l: 0, midi: 60 },
          { t: 46200, dir: 3, l: 0, midi: 63 },
          { t: 46500, dir: 2, l: 0, midi: 60 },
          { t: 46800, dir: 1, l: 0, midi: 58 },
          { t: 46950, dir: 2, l: 0, midi: 60 },
          { t: 47100, dir: 3, l: 0, midi: 63 },
          { t: 47400, dir: 2, l: 375, midi: 62 },
        ],
        25: [
          { t: 60000, dir: 2, l: 0, midi: 62 },
          { t: 60300, dir: 3, l: 0, midi: 65 },
          { t: 60600, dir: 1, l: 450, midi: 58 },
          { t: 61200, dir: 0, l: 0, midi: 55 },
          { t: 61500, dir: 2, l: 0, midi: 62 },
          { t: 61800, dir: 3, l: 450, midi: 65 },
        ],
        29: [
          { t: 69600, dir: 2, l: 0, midi: 62 },
          { t: 69900, dir: 3, l: 0, midi: 65 },
          { t: 70200, dir: 1, l: 0, midi: 60 },
          { t: 70500, dir: 2, l: 0, midi: 62 },
          { t: 70800, dir: 0, l: 0, midi: 57 },
          { t: 71100, dir: 2, l: 0, midi: 62 },
          { t: 71400, dir: 3, l: 450, midi: 67 },
        ],
      };

      const HARMONY_ALONGSIDE_BF_BARS = new Set([6, 12, 16, 20, 22, 26, 30]);

      const buildChartAndBobfriendEvents = (diffKey) => {
        const noteList = RAW_BOPEEBO_NOTES[diffKey];
        const sections = [];
        const bobRemixEvents = [];
        const allBobFallbackEvents = [];
        const fallbackBfEvents = [];

        for (let sec = 0; sec < totalSections; sec++) {
          const secStart = sec * barMs;
          const secEnd = secStart + barMs;
          const isHarmonyBar = HARMONY_ALONGSIDE_BF_BARS.has(sec);
          const mustHit = (sec % 2 === 1) || isHarmonyBar;
          const pairIdx = Math.floor(sec / 2) % BOF_PITCH_TABLE.length;
          const secNotes = [];

          if (sec % 2 === 0) {
            for (const [origTMs, dRaw, lMs] of noteList) {
              if (dRaw >= 4) continue;
              const tMs = origTMs - barMs;
              if (tMs < secStart || tMs >= secEnd) continue;

              const bfDir = dRaw;
              const oppChartLane = mustHit ? (bfDir + 4) : bfDir;
              secNotes.push([tMs, oppChartLane, lMs, '']);

              const timeSec = tMs / 1000;
              const durSec = Math.max(0.11, lMs > 0 ? lMs / 1000 : 0.14);
              const baseMidi = BOF_PITCH_TABLE[pairIdx][bfDir];
              fallbackBfEvents.push({ time: timeSec, dur: durSec, midi: baseMidi + 12, lane: bfDir, gain: 0.92 });

              if (isHarmonyBar) {
                const playerChartLane = mustHit ? bfDir : (bfDir + 4);
                secNotes.push([tMs, playerChartLane, lMs, '']);
                allBobFallbackEvents.push({ time: timeSec, dur: durSec, midi: baseMidi, lane: bfDir, gain: 0.95 });
              }
            }
          }

          if (sec % 2 === 1) {
            const remixRiff = BOF_REMIX_BARS[sec];
            if (remixRiff && diffKey !== 'easy') {
              const stepFilter = diffKey === 'normal'
                ? remixRiff.filter((_, idx) => idx % 2 === 0 || idx === remixRiff.length - 1)
                : remixRiff;
              for (const rn of stepFilter) {
                const playerChartLane = mustHit ? rn.dir : (rn.dir + 4);
                secNotes.push([rn.t, playerChartLane, rn.l, '']);
                const ev = {
                  time: rn.t / 1000,
                  dur: Math.max(0.11, rn.l > 0 ? rn.l / 1000 : 0.14),
                  midi: rn.midi,
                  lane: rn.dir,
                  gain: 0.98,
                };
                bobRemixEvents.push(ev);
                allBobFallbackEvents.push(ev);
              }
            } else {
              for (const [origTMs, dRaw, lMs] of noteList) {
                if (dRaw < 4) continue;
                const tMs = origTMs + barMs;
                if (tMs < secStart || tMs >= secEnd) continue;

                const dir = dRaw % 4;
                const playerChartLane = mustHit ? dir : (dir + 4);
                secNotes.push([tMs, playerChartLane, lMs, '']);
                allBobFallbackEvents.push({
                  time: tMs / 1000,
                  dur: Math.max(0.11, lMs > 0 ? lMs / 1000 : 0.14),
                  midi: BOF_PITCH_TABLE[pairIdx][dir],
                  lane: dir,
                  gain: 0.98,
                });
              }
            }
          }

          secNotes.sort((a, b) => a[0] - b[0]);
          sections.push({
            mustHitSection: mustHit,
            sectionBeats: 4,
            sectionNotes: secNotes,
          });
        }

        return { sections, bobRemixEvents, allBobFallbackEvents, fallbackBfEvents };
      };

      const { sections: activeSections } = buildChartAndBobfriendEvents(selectedDiffKey);
      const { bobRemixEvents: masterBobRemixEvents, allBobFallbackEvents, fallbackBfEvents: masterFallbackBfEvents } = buildChartAndBobfriendEvents('hard');

      // Apply opponent offsets immediately to cached boyfriend entry before chart load
      const cachedBf = loadedCharCache.get('boyfriend');
      if (cachedBf) applyBfSideOffsets(cachedBf, true);

      const speedMap = { easy: 1.35, normal: 1.55, hard: 1.8 };
      const chart = parseAnyChart({
        song: {
          song: 'Bopeebo',
          bpm,
          speed: speedMap[selectedDiffKey] || 1.8,
          player1: charKey,
          player2: 'dad',
          gfVersion: 'gf',
          notes: activeSections,
        },
        events: [],
      }, null, selectedDiffKey, 'Bopeebo (BoF Mix)', false);
      chart.player1 = charKey;
      chart.player2 = 'dad';

      const heyTimes = [1800, 4200, 6600, 9000, 11400, 13800, 16200, 18600, 21000, 23400, 25800, 26100, 28200, 30600, 33000, 35400, 37800, 40200, 42600, 49800, 52200, 54600, 57000, 59400, 61800, 64200, 64500, 66600, 69000, 71400, 73800, 76200];
      chart.events = heyTimes.flatMap((t) => [
        { time: t, name: 'Play Animation', val1: 'hey', val2: 'bf' },
        { time: t, name: 'Play Animation', val1: 'hey', val2: 'dad' },
      ]);

      let stems = window.__secretModMasterAudio.get('bopeebo_bof');
      if (!stems) stems = await __bofTryLoadLocalFiles('bopeebo-bof', 'opp');
      if (!stems) {
        await loadChromaticMidis(ALL_CHRO_MIDIS);

        const fetchAudio = async (paths) => {
          for (const p of paths) {
            try {
              const res = await fetch(p);
              if (res.ok) return await audioCtx.decodeAudioData(await res.arrayBuffer());
            } catch {}
          }
          return null;
        };

        const realBfVox = await fetchAudio(['./songs/bopeebo/Voices-bf.ogg', 'songs/bopeebo/Voices-bf.ogg']);
        const realDadVox = await fetchAudio(['./songs/bopeebo/Voices-dad.ogg', 'songs/bopeebo/Voices-dad.ogg']);

        const sampleRate = realBfVox?.sampleRate || realDadVox?.sampleRate || 44100;
        const durationSec = Math.max(78.5, realBfVox?.duration || 78.5, realDadVox?.duration || 78.5);
        const totalSamples = Math.ceil(durationSec * sampleRate);

        const instBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const pVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const oVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);

        const instData = instBuf.getChannelData(0);
        const pVoxData = pVoxBuf.getChannelData(0);
        const oVoxData = oVoxBuf.getChannelData(0);

        const stepSec = 60 / bpm / 4;
        const bassRoots = [116.54, 116.54, 155.56, 174.61, 98.00, 155.56, 174.61, 116.54];
        const rhodesChords = [
          [233.08, 293.66, 349.23, 440.00],
          [233.08, 293.66, 349.23, 440.00],
          [311.13, 392.00, 466.16, 587.33],
          [349.23, 440.00, 523.25, 622.25],
          [196.00, 233.08, 293.66, 349.23],
          [311.13, 392.00, 466.16, 587.33],
          [349.23, 440.00, 523.25, 622.25],
          [233.08, 293.66, 349.23, 440.00],
        ];

        for (let i = 0; i < totalSamples; i++) {
          const t = i / sampleRate;
          const stepFloat = t / stepSec;
          const stepIdx = Math.floor(stepFloat);
          const stepFrac = stepFloat - stepIdx;
          const curBar = Math.floor(stepIdx / 16);
          const barStep = stepIdx % 16;
          const chordIdx = Math.floor(curBar / 2) % 8;

          const root = bassRoots[chordIdx];
          const isBassHit = (barStep === 0 || barStep === 3 || barStep === 6 || barStep === 8 || barStep === 10 || barStep === 14 || barStep === 15);
          const bMult = (barStep === 14 || barStep === 15) ? 2.0 : ((barStep === 6 || barStep === 10) ? 1.5 : 1.0);
          const bassEnv = isBassHit ? Math.exp(-stepFrac * 2.1) : 0.14;
          const bassWave = Math.tanh((Math.sin(2 * Math.PI * root * bMult * t) * 1.4 + Math.sin(2 * Math.PI * root * bMult * 2 * t) * 0.35)) * 0.22 * bassEnv;

          const chord = rhodesChords[chordIdx];
          const isStab = (barStep === 0 || barStep === 6 || barStep === 12);
          const stabAge = barStep < 6 ? (barStep + stepFrac) : (barStep < 12 ? (barStep - 6 + stepFrac) : (barStep - 12 + stepFrac));
          const chordEnv = Math.exp(-stabAge * 0.42) * (isStab ? 1.0 : 0.78);
          let epSum = 0;
          for (let c = 0; c < chord.length; c++) {
            const f = chord[c];
            epSum += Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(2 * Math.PI * f * 2 * t);
          }
          const epWave = (epSum / chord.length) * 0.082 * chordEnv;

          let drum = 0;
          if (barStep === 0 || barStep === 7 || barStep === 10) {
            const kt = stepFrac * stepSec;
            drum += Math.sin(2 * Math.PI * (142 * Math.exp(-kt * 32) + 46) * kt) * 0.36 * Math.exp(-kt * 8.5);
          }
          if ((barStep === 4 || barStep === 12) && stepFrac < 0.85) {
            const snareNoise = (((Math.sin(i * 12.9898) * 43758.5453) % 1) * 2 - 1) * 0.72;
            const snareBody = Math.sin(2 * Math.PI * 190 * stepFrac * stepSec) * 0.42;
            drum += (snareNoise + snareBody) * 0.23 * Math.exp(-stepFrac * 8.0);
          }
          const isRemixBar = Boolean(BOF_REMIX_BARS[curBar]);
          const hatGain = isRemixBar ? (barStep % 2 === 1 ? 0.068 : 0.04) : (barStep % 2 === 0 ? 0.052 : 0.028);
          drum += (((Math.sin(i * 78.233) * 29413.123) % 1) * 2 - 1) * hatGain * Math.exp(-stepFrac * 21);

          instData[i] = Math.max(-0.95, Math.min(0.95, bassWave + epWave + drum));
        }

        if (realDadVox) {
          // 1. Opponent Daddy Dearest: Voices-dad.ogg already leads on bar 0 (0:00), so copy with 0s shift
          const dSrc = realDadVox.getChannelData(0);
          const copyLen = Math.min(totalSamples, dSrc.length);
          for (let i = 0; i < copyLen; i++) {
            oVoxData[i] = dSrc[i];
          }
        } else if (realBfVox) {
          const src = realBfVox.getChannelData(0);
          const shiftSamples = Math.round(2.4 * sampleRate);
          const copyLen = Math.min(totalSamples, Math.max(0, src.length - shiftSamples));
          for (let i = 0; i < copyLen; i++) {
            oVoxData[i] = src[i + shiftSamples];
          }
        }

        if (realBfVox) {

          // 2. Player Bobfriend: 100% unpitched native Voices-bf.ogg + BoF EQ on standard bars
          const barSec = barMs / 1000;
          const mixSliceIntoPlayer = (destStartSec, sliceData, gain = 1.0) => {
            const destIdx = Math.floor(destStartSec * sampleRate);
            const len = Math.min(totalSamples - destIdx, sliceData.length);
            for (let i = 0; i < len; i++) {
              pVoxData[destIdx + i] = Math.max(-0.96, Math.min(0.96, pVoxData[destIdx + i] + sliceData[i] * gain));
            }
          };

          for (let sec = 0; sec < totalSections; sec++) {
            const destTimeSec = sec * barSec;
            if (sec % 2 === 1 && !BOF_REMIX_BARS[sec]) {
              mixSliceIntoPlayer(destTimeSec, renderBobfriendFromRealBfStem(realBfVox, sec * barSec, barSec + 0.15, 0), 1.0);
            }
            if (HARMONY_ALONGSIDE_BF_BARS.has(sec)) {
              mixSliceIntoPlayer(destTimeSec, renderBobfriendFromRealBfStem(realBfVox, (sec + 1) * barSec, barSec + 0.15, 0), 0.96);
            }
          }

          // 3. Stamp Bobfriend's custom BoF Mix remix riffs (bars 9, 15, 19, 25, 29) using his standard BF_*.wav chromatics
          stampChromaticSamples(masterBobRemixEvents, pVoxData, sampleRate, totalSamples, { voiceType: 'bobfriend' });
        } else {
          stampChromaticSamples(masterFallbackBfEvents, oVoxData, sampleRate, totalSamples, { voiceType: 'bf' });
          stampChromaticSamples(allBobFallbackEvents, pVoxData, sampleRate, totalSamples, { voiceType: 'bobfriend' });
        }

        stems = { instBuf, pVoxBuf, oVoxBuf };
        window.__secretModMasterAudio.set('bopeebo_bof', stems);
      }

      return { chart, instBuf: stems.instBuf, pVoxBuf: stems.pVoxBuf, oVoxBuf: stems.oVoxBuf, effectiveDiff: selectedDiffKey };
    };

    // =========================================================================
    // Fresh (BoF Mix) - 120 BPM (Week 1 Track 2)
    // Opponent = Daddy Dearest (real Voices-dad.ogg + Inst.ogg beatbox intro)
    // Player   = Bobfriend (real Inst.ogg beatboxing + BoF Mix beat & solo riffs!)
    // =========================================================================
    const generateFreshBofSongPackage = async (...args) => {
      const diff = getDiff(args);
      const bpm = 120;
      const barMs = 2000; // 4 beats at 120 BPM
      const totalSections = 40; // 80.0s full track
      const selectedDiffKey = diff === 'easy' ? 'easy' : (diff === 'normal' ? 'normal' : 'hard');

      let freshJson = null;
      for (const p of ['./charts/fresh/fresh-chart.json', 'charts/fresh/fresh-chart.json']) {
        try {
          const res = await fetch(p);
          if (res.ok) { freshJson = await res.json(); break; }
        } catch {}
      }

      // Custom BoF Mix solo riffs on vocal bars (8250ms - 71999ms)
      // Bars 28-31 (56000ms - 63999ms) form an extended 4-bar BoF Solo backed by a Daddy Dearest chorus!
      const FRESH_BOF_REMIX_BARS = {
        5: [
          { t: 10250, dir: 0, l: 0, midi: 55 },
          { t: 10500, dir: 1, l: 0, midi: 58 },
          { t: 10750, dir: 2, l: 0, midi: 60 },
          { t: 11000, dir: 3, l: 250, midi: 63 },
          { t: 11375, dir: 2, l: 0, midi: 60 },
          { t: 11500, dir: 1, l: 0, midi: 58 },
          { t: 11750, dir: 3, l: 250, midi: 65 },
        ],
        15: [
          { t: 30000, dir: 1, l: 0, midi: 58 },
          { t: 30250, dir: 2, l: 0, midi: 60 },
          { t: 30500, dir: 3, l: 0, midi: 63 },
          { t: 30750, dir: 2, l: 0, midi: 60 },
          { t: 31000, dir: 0, l: 0, midi: 55 },
          { t: 31125, dir: 2, l: 0, midi: 60 },
          { t: 31250, dir: 3, l: 0, midi: 63 },
          { t: 31500, dir: 1, l: 375, midi: 65 },
        ],
        23: [
          { t: 46250, dir: 2, l: 0, midi: 60 },
          { t: 46500, dir: 3, l: 0, midi: 63 },
          { t: 46750, dir: 1, l: 0, midi: 58 },
          { t: 47000, dir: 2, l: 0, midi: 62 },
          { t: 47250, dir: 3, l: 0, midi: 65 },
          { t: 47500, dir: 1, l: 0, midi: 60 },
          { t: 47750, dir: 3, l: 250, midi: 67 },
        ],
        // === 4-BAR BOF SOLO + DADDY DEAREST CHORUS (Bars 28-31: 56000ms - 63999ms) ===
        28: [
          { t: 56000, dir: 0, l: 0, midi: 55 },
          { t: 56250, dir: 1, l: 0, midi: 58 },
          { t: 56500, dir: 2, l: 0, midi: 60 },
          { t: 56750, dir: 3, l: 0, midi: 63 },
          { t: 57000, dir: 2, l: 0, midi: 62 },
          { t: 57250, dir: 3, l: 0, midi: 65 },
          { t: 57500, dir: 1, l: 0, midi: 60 },
          { t: 57750, dir: 3, l: 250, midi: 67 },
        ],
        29: [
          { t: 58000, dir: 1, l: 0, midi: 58 },
          { t: 58250, dir: 3, l: 0, midi: 63 },
          { t: 58500, dir: 2, l: 0, midi: 60 },
          { t: 58750, dir: 0, l: 0, midi: 55 },
          { t: 59000, dir: 2, l: 0, midi: 62 },
          { t: 59250, dir: 3, l: 0, midi: 65 },
          { t: 59500, dir: 1, l: 375, midi: 67 },
        ],
        30: [
          { t: 60000, dir: 3, l: 0, midi: 67 },
          { t: 60250, dir: 2, l: 0, midi: 65 },
          { t: 60500, dir: 1, l: 0, midi: 63 },
          { t: 60750, dir: 0, l: 0, midi: 60 },
          { t: 61000, dir: 1, l: 0, midi: 62 },
          { t: 61125, dir: 2, l: 0, midi: 63 },
          { t: 61250, dir: 3, l: 0, midi: 65 },
          { t: 61500, dir: 2, l: 375, midi: 67 },
        ],
        31: [
          { t: 62000, dir: 0, l: 0, midi: 58 },
          { t: 62250, dir: 2, l: 0, midi: 62 },
          { t: 62500, dir: 3, l: 0, midi: 65 },
          { t: 62750, dir: 1, l: 0, midi: 60 },
          { t: 63000, dir: 2, l: 0, midi: 63 },
          { t: 63250, dir: 3, l: 0, midi: 67 },
          { t: 63500, dir: 3, l: 375, midi: 70 },
        ],
      };

      const SOLO_CHORUS_BARS = new Set([28, 29, 30, 31]);

      const FRESH_PITCH_TABLE = [
        [55, 58, 60, 63], [55, 58, 62, 65], [53, 56, 60, 63], [55, 58, 60, 65],
      ];

      const camEvents = Array.isArray(freshJson?.events) ? freshJson.events : [];
      const getMustHitAtBar = (secIdx) => {
        if (SOLO_CHORUS_BARS.has(secIdx)) return true; // Keep camera focused on Bobfriend during his 4-bar solo
        const barTime = secIdx * barMs + 10;
        let focusChar = secIdx % 2 === 1 ? 0 : 1;
        for (const ev of camEvents) {
          if (ev && ev.e === 'FocusCamera' && Number(ev.t) <= barTime) {
            focusChar = Number(ev.v?.char ?? focusChar);
          }
        }
        return focusChar === 0;
      };

      const buildFreshSectionsAndEvents = (diffKey) => {
        const rawNotes = Array.isArray(freshJson?.notes?.[diffKey]) ? freshJson.notes[diffKey] : [];
        const sections = [];
        const bobRemixEvents = [];
        const allBobFallbackEvents = [];
        const fallbackDadEvents = [];

        for (let sec = 0; sec < totalSections; sec++) {
          const secStart = sec * barMs;
          const secEnd = secStart + barMs;
          const mustHit = getMustHitAtBar(sec);
          const isSoloBar = SOLO_CHORUS_BARS.has(sec);
          const secNotes = [];
          const palette = FRESH_PITCH_TABLE[sec % FRESH_PITCH_TABLE.length];

          // 1. Daddy Dearest notes (d >= 4)
                    if (isSoloBar) {
            // During bars 28-31 (56s-64s), Daddy Dearest duets simultaneously with BoF's solo!
            const bofSoloRiff = FRESH_BOF_REMIX_BARS[sec] || [];
            const duetFilter = diffKey === 'easy'
              ? bofSoloRiff.filter((_, idx) => idx % 2 === 0)
              : (diffKey === 'normal'
                ? bofSoloRiff.filter((_, idx) => idx % 2 === 0 || idx === bofSoloRiff.length - 1)
                : bofSoloRiff);
            for (const rn of duetFilter) {
              const oppChartLane = mustHit ? (rn.dir + 4) : rn.dir;
              secNotes.push([rn.t, oppChartLane, rn.l, '']);
              fallbackDadEvents.push({
                time: rn.t / 1000,
                dur: Math.max(0.11, rn.l > 0 ? rn.l / 1000 : 0.14),
                midi: rn.midi - 12,
                lane: rn.dir,
                gain: 0.66,
              });
            }
          } else {
            for (const n of rawNotes) {
              const tMs = Number(n.t);
              const dRaw = Number(n.d);
              const lMs = Number(n.l || 0);
              if (dRaw < 4 || tMs < secStart || tMs >= secEnd) continue;

              const dadDir = dRaw % 4;
              const oppChartLane = mustHit ? (dadDir + 4) : dadDir;
              secNotes.push([tMs, oppChartLane, lMs, '']);
              if (tMs >= 8250 && tMs < 72000) {
                fallbackDadEvents.push({
                  time: tMs / 1000,
                  dur: Math.max(0.10, lMs > 0 ? lMs / 1000 : 0.13),
                  midi: palette[dadDir] - 12,
                  lane: dadDir,
                  gain: 0.92,
                });
              }
            }
          }

          // 2. Player Bobfriend notes (d < 4)
          const remixRiff = FRESH_BOF_REMIX_BARS[sec];
          if (remixRiff && (diffKey !== 'easy' || isSoloBar)) {
            const stepFilter = diffKey === 'easy'
              ? remixRiff.filter((_, idx) => idx % 2 === 0)
              : (diffKey === 'normal'
                ? remixRiff.filter((_, idx) => idx % 2 === 0 || idx === remixRiff.length - 1)
                : remixRiff);
            for (const rn of stepFilter) {
              const playerChartLane = mustHit ? rn.dir : (rn.dir + 4);
              secNotes.push([rn.t, playerChartLane, rn.l, '']);
              const ev = {
                time: rn.t / 1000,
                dur: Math.max(0.10, rn.l > 0 ? rn.l / 1000 : 0.13),
                midi: rn.midi,
                lane: rn.dir,
                gain: 0.98,
              };
              bobRemixEvents.push(ev);
              allBobFallbackEvents.push(ev);
            }
          } else {
            for (const n of rawNotes) {
              const tMs = Number(n.t);
              const dRaw = Number(n.d);
              const lMs = Number(n.l || 0);
              if (dRaw >= 4 || tMs < secStart || tMs >= secEnd) continue;

              const dir = dRaw % 4;
              const playerChartLane = mustHit ? dir : (dir + 4);
              secNotes.push([tMs, playerChartLane, lMs, '']);
              if (tMs >= 8250 && tMs < 72000) {
                allBobFallbackEvents.push({
                  time: tMs / 1000,
                  dur: Math.max(0.10, lMs > 0 ? lMs / 1000 : 0.13),
                  midi: palette[dir],
                  lane: dir,
                  gain: 0.98,
                });
              }
            }
          }

          secNotes.sort((a, b) => a[0] - b[0]);
          sections.push({
            mustHitSection: mustHit,
            sectionBeats: 4,
            sectionNotes: secNotes,
          });
        }

        return { sections, bobRemixEvents, allBobFallbackEvents, fallbackDadEvents };
      };

      const { sections: activeSections } = buildFreshSectionsAndEvents(selectedDiffKey);
      const { bobRemixEvents: masterBobRemixEvents, allBobFallbackEvents, fallbackDadEvents: masterFallbackDadEvents } = buildFreshSectionsAndEvents('hard');

      const speedMap = { easy: 1.5, normal: 1.75, hard: 2.0 };
      const chart = parseAnyChart({
        song: {
          song: 'Fresh',
          bpm,
          speed: speedMap[selectedDiffKey] || 2.0,
          player1: charKey,
          player2: 'dad',
          gfVersion: 'gf',
          notes: activeSections,
        },
        events: [],
      }, null, selectedDiffKey, 'Fresh (BoF Mix)', false);
      chart.player1 = charKey;
      chart.player2 = 'dad';

      let stems = window.__secretModMasterAudio.get('fresh_bof');
      if (!stems) stems = await __bofTryLoadLocalFiles('fresh-bof', 'opp');
      if (!stems) {
        await loadChromaticMidis(ALL_CHRO_MIDIS);

        const fetchAudio = async (paths) => {
          for (const p of paths) {
            try {
              const res = await fetch(p);
              if (res.ok) return await audioCtx.decodeAudioData(await res.arrayBuffer());
            } catch {}
          }
          return null;
        };

        const realBfVox = await fetchAudio(['./songs/fresh/Voices-bf.ogg', 'songs/fresh/Voices-bf.ogg']);
        const realDadVox = await fetchAudio(['./songs/fresh/Voices-dad.ogg', 'songs/fresh/Voices-dad.ogg']);

        const sampleRate = realBfVox?.sampleRate || realDadVox?.sampleRate || 44100;
        const durationSec = Math.max(80.5, realBfVox?.duration || 80.5, realDadVox?.duration || 80.5);
        const totalSamples = Math.ceil(durationSec * sampleRate);

        const instBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const pVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const oVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);

        const instData = instBuf.getChannelData(0);
        const pVoxData = pVoxBuf.getChannelData(0);
        const oVoxData = oVoxBuf.getChannelData(0);

        // 1. Synthesize the original BoF Mix acapella beatbox for BOTH intro (0-8249ms) AND outro (72000ms+)!
        const beatboxNotes = (Array.isArray(freshJson?.notes?.hard) ? freshJson.notes.hard : [])
          .filter((n) => Number(n.t) < 8250 || Number(n.t) >= 72000);

        for (const n of beatboxNotes) {
          const tMs = Number(n.t);
          const dRaw = Number(n.d);
          const isDad = dRaw >= 4;
          const dir = dRaw % 4;
          const startIdx = Math.floor((tMs / 1000) * sampleRate);
          const hitLen = Math.floor(0.14 * sampleRate);

          for (let k = 0; k < hitLen && (startIdx + k) < totalSamples; k++) {
            const kt = k / sampleRate;
            const noise = (((Math.sin((startIdx + k) * (isDad ? 41.7 : 73.9)) * 43758.5453) % 1) * 2 - 1);
            let s = 0;

            if (isDad) {
              if (dir === 1) {
                s = Math.sin(2 * Math.PI * (126 * Math.exp(-kt * 32) + 40) * kt) * 0.52 * Math.exp(-kt * 15)
                  + Math.tanh(Math.sin(2 * Math.PI * 52 * kt) * 2.2) * 0.14 * Math.exp(-kt * 18);
              } else if (dir === 0) {
                s = (noise * 0.72 + Math.sin(2 * Math.PI * (175 * Math.exp(-kt * 24) + 88) * kt) * 0.38) * 0.42 * Math.exp(-kt * 24);
              } else if (dir === 2) {
                s = (Math.sin(2 * Math.PI * (220 * Math.exp(-kt * 28) + 105) * kt) * 0.45 + noise * 0.35) * 0.38 * Math.exp(-kt * 22);
              } else {
                s = noise * 0.30 * Math.exp(-kt * 42);
              }
            } else {
              if (dir === 1) {
                s = Math.sin(2 * Math.PI * (172 * Math.exp(-kt * 42) + 52) * kt) * 0.48 * Math.exp(-kt * 20);
              } else if (dir === 0) {
                s = (noise * 0.78 + Math.sin(2 * Math.PI * 245 * kt) * 0.34) * 0.38 * Math.exp(-kt * 28);
              } else if (dir === 2) {
                s = (Math.sin(2 * Math.PI * (310 * Math.exp(-kt * 35) + 135) * kt) * 0.42 + noise * 0.25) * 0.34 * Math.exp(-kt * 26);
              } else {
                s = noise * 0.28 * Math.exp(-kt * 50);
              }
            }

            instData[startIdx + k] = Math.max(-0.95, Math.min(0.95, instData[startIdx + k] + s));
          }
        }

        // 2. Synth & drum groove runs from 8.25s up to 72.0s (drops out at 72.0s for the outro beatbox!)
        const dropStartIdx = Math.floor(8.25 * sampleRate);
        const outroStartIdx = Math.floor(72.0 * sampleRate);
        const stepSec = 60 / bpm / 4;
        const bassRoots = [98.00, 116.54, 130.81, 87.31];
        const synthChords = [
          [196.00, 233.08, 293.66, 349.23],
          [233.08, 293.66, 349.23, 415.30],
          [261.63, 311.13, 392.00, 466.16],
          [174.61, 220.00, 261.63, 311.13],
        ];

        for (let i = dropStartIdx; i < outroStartIdx && i < totalSamples; i++) {
          const t = i / sampleRate;
          const grooveT = t - 8.25;
          const stepFloat = grooveT / stepSec;
          const stepIdx = Math.floor(stepFloat);
          const stepFrac = stepFloat - stepIdx;
          const curBar = Math.floor(t / 2.0);
          const barStep = stepIdx % 16;
          const chordIdx = Math.floor(stepIdx / 16) % 4;
          const isRemixBar = Boolean(FRESH_BOF_REMIX_BARS[curBar]);
          const isSoloBar = SOLO_CHORUS_BARS.has(curBar);

          const root = bassRoots[chordIdx];
          const isBassHit = (barStep === 0 || barStep === 2 || barStep === 3 || barStep === 6 || barStep === 8 || barStep === 11 || barStep === 14);
          const octaveJump = (barStep === 3 || barStep === 11 || barStep === 14) ? 2.0 : 1.0;
          const bassEnv = isBassHit ? Math.exp(-stepFrac * 2.4) : 0.12;
          const bassWave = Math.tanh(
            Math.sin(2 * Math.PI * root * octaveJump * t) * 1.55 +
            Math.sin(2 * Math.PI * root * octaveJump * 2 * t) * 0.4
          ) * (isSoloBar ? 0.25 : 0.23) * bassEnv;

          const chord = synthChords[chordIdx];
          const isStab = (barStep === 0 || barStep === 6 || barStep === 10 || barStep === 14);
          const stabDecay = isStab ? Math.exp(-stepFrac * 1.4) : Math.exp(-stepFrac * 3.2) * 0.45;
          let padSum = 0;
          for (let c = 0; c < chord.length; c++) {
            const f = chord[c];
            padSum += Math.sin(2 * Math.PI * f * t) + 0.22 * Math.sin(2 * Math.PI * f * 2 * t);
          }
          // Slightly pull back synth pads during the 4-bar BoF Solo so BoF + DD Chorus cut through clearly
          const padWave = (padSum / chord.length) * (isSoloBar ? 0.055 : 0.085) * stabDecay;

          let drum = 0;
          if (barStep === 0 || barStep === 3 || barStep === 7 || barStep === 8 || barStep === 10 || (isRemixBar && barStep === 15)) {
            const kt = stepFrac * stepSec;
            drum += Math.sin(2 * Math.PI * (155 * Math.exp(-kt * 36) + 48) * kt) * 0.38 * Math.exp(-kt * 9.0);
          }
          if ((barStep === 4 || barStep === 12 || (isRemixBar && barStep === 14)) && stepFrac < 0.85) {
            const snareNoise = (((Math.sin(i * 19.137) * 43758.5453) % 1) * 2 - 1) * 0.78;
            const snareSnap = Math.sin(2 * Math.PI * 210 * stepFrac * stepSec) * 0.45;
            drum += (snareNoise + snareSnap) * 0.25 * Math.exp(-stepFrac * 8.5);
          }
          const hatGain = isRemixBar ? (barStep % 2 === 1 ? 0.075 : 0.045) : (barStep % 2 === 0 ? 0.055 : 0.032);
          drum += (((Math.sin(i * 91.713) * 29413.123) % 1) * 2 - 1) * hatGain * Math.exp(-stepFrac * 22);

          instData[i] = Math.max(-0.95, Math.min(0.95, bassWave + padWave + drum));
        }

        // 3. Opponent Daddy Dearest vocals: 8.20s -> 72.0s (with warm chorus backing during bars 28-31 solo!)
        if (realDadVox) {
          const dSrc = realDadVox.getChannelData(0);
          const voxStartIdx = Math.floor(8.20 * sampleRate);
          const soloStartIdx = Math.floor(56.0 * sampleRate);
          const soloEndIdx = Math.floor(64.0 * sampleRate);
          const copyEnd = Math.min(totalSamples, dSrc.length, outroStartIdx);

          for (let i = voxStartIdx; i < copyEnd; i++) {
            if (i < soloStartIdx || i >= soloEndIdx) {
              oVoxData[i] = dSrc[i];
            }
          }
          // Stamp Daddy Dearest singing a simultaneous duet harmony alongside Bobfriend (56s-64s)
          const dadDuetEvents = masterFallbackDadEvents.filter((ev) => ev.time >= 56.0 && ev.time < 64.0);
          stampChromaticSamples(
            dadDuetEvents.map((ev) => ({ ...ev, gain: 0.68 })),
            oVoxData,
            sampleRate,
            totalSamples,
            { voiceType: 'dad' }
          );
          stampChromaticSamples(
            dadDuetEvents.map((ev) => ({ ...ev, midi: ev.midi + 7, gain: 0.34 })),
            oVoxData,
            sampleRate,
            totalSamples,
            { voiceType: 'dad', basePitchJitter: 1.002 }
          );
        } else {
          stampChromaticSamples(masterFallbackDadEvents, oVoxData, sampleRate, totalSamples, { voiceType: 'dad' });
        }

        // 4. Player Bobfriend vocals: 8.20s -> 72.0s (with 4-bar solo on bars 28-31, and zero singing after 72.0s!)
        if (realBfVox) {
          const barSec = barMs / 1000;
          const mixSliceIntoPlayer = (destStartSec, sliceData, gain = 1.0) => {
            const destIdx = Math.floor(destStartSec * sampleRate);
            const len = Math.min(outroStartIdx - destIdx, totalSamples - destIdx, sliceData.length);
            for (let i = 0; i < len; i++) {
              pVoxData[destIdx + i] = Math.max(-0.96, Math.min(0.96, pVoxData[destIdx + i] + sliceData[i] * gain));
            }
          };

          mixSliceIntoPlayer(8.20, renderBobfriendFromRealBfStem(realBfVox, 8.20, 1.92, 0), 1.0);
          for (let sec = 5; sec < 36; sec++) {
            if (!FRESH_BOF_REMIX_BARS[sec]) {
              const destTimeSec = sec * barSec;
              mixSliceIntoPlayer(destTimeSec, renderBobfriendFromRealBfStem(realBfVox, destTimeSec, barSec + 0.12, 0), 1.0);
            }
          }

          stampChromaticSamples(masterBobRemixEvents, pVoxData, sampleRate, totalSamples, { voiceType: 'bobfriend' });
        } else {
          stampChromaticSamples(allBobFallbackEvents, pVoxData, sampleRate, totalSamples, { voiceType: 'bobfriend' });
        }

        stems = { instBuf, pVoxBuf, oVoxBuf };
        window.__secretModMasterAudio.set('fresh_bof', stems);
      }

      return { chart, instBuf: stems.instBuf, pVoxBuf: stems.pVoxBuf, oVoxBuf: stems.oVoxBuf, effectiveDiff: selectedDiffKey };
    };

    // =========================================================================
    // Dadbattle (BoF Mix) - 180 BPM (Week 1 Track 3 Finale)
    // Opponent = Daddy Dearest (real Voices-dad.ogg + Dad chromatic duet finale)
    // Player   = Bobfriend (high-speed BoF Mix riffs + rock/synth-bass inst)
    // =========================================================================
    const generateDadbattleBofSongPackage = async (...args) => {
      const yieldToBrowser = () => new Promise((resolve) => setTimeout(resolve, 0));
      const diff = getDiff(args);
      const selectedDiffKey = diff === 'easy' ? 'easy' : (diff === 'normal' ? 'normal' : 'hard');

      let dbJson = null;
      for (const p of ['./charts/dadbattle/dadbattle-chart.json', 'charts/dadbattle/dadbattle-chart.json']) {
        try {
          const res = await fetch(p);
          if (res.ok) { dbJson = await res.json(); break; }
        } catch {}
      }

      let dbMeta = null;
      for (const p of ['./charts/dadbattle/dadbattle-metadata.json', 'charts/dadbattle/dadbattle-metadata.json']) {
        try {
          const res = await fetch(p);
          if (res.ok) { dbMeta = await res.json(); break; }
        } catch {}
      }

      const bpm = Number(dbMeta?.timeChanges?.[0]?.bpm) || 180;
      const beatMs = 60000 / bpm;       // 333.3333ms at 180 BPM
      const barMs = beatMs * 4;         // 1333.3333ms at 180 BPM
      const stepMs = beatMs / 4;        // 83.3333ms (16th note)

      const baseSections = 64;
      const totalSections = 100; // 64 base bars + 28 reprise bars + 4-bar Beatbox Solo + 4-bar Grand Finale

      const FM_SCALE = [
        [53, 56, 60, 65],
        [53, 56, 61, 65],
        [56, 60, 63, 65],
        [55, 58, 60, 64],
      ];

      // BoF Mix custom vocal sections in the main song (Bars 14-15, 20-23, 32-39)
      const buildMainBofMixBars = () => {
        const bofBars = new Map();
        const muteBfRanges = [];

        const putBars = (obj) => {
          for (const [k, arr] of Object.entries(obj)) {
            const sec = Number(k);
            const s0 = sec * barMs;
            bofBars.set(sec, arr.map((p) => ({
              t: Math.round(s0 + p.step * stepMs),
              d: p.dir,
              l: p.l > 0 ? Math.round(p.l * stepMs) : 0,
              midi: p.midi,
            })));
          }
        };

        // Bars 14..15 (18.67s - 21.33s): Clean, melodic BoF Mix Verse 1 Answer (no double-Down stack!)
        putBars({
          14: [
            { step: 0, dir: 1, midi: 56, l: 0 },
            { step: 2, dir: 0, midi: 53, l: 0 },
            { step: 4, dir: 2, midi: 60, l: 0 },
            { step: 6, dir: 3, midi: 65, l: 0 },
            { step: 8, dir: 2, midi: 63, l: 0 },
            { step: 12, dir: 3, midi: 67, l: 0 },
          ],
          15: [
            { step: 0, dir: 0, midi: 60, l: 0 },
            { step: 2, dir: 1, midi: 63, l: 0 },
            { step: 4, dir: 2, midi: 64, l: 0 },
            { step: 6, dir: 3, midi: 67, l: 0 },
            { step: 8, dir: 2, midi: 64, l: 0 },
            { step: 10, dir: 3, midi: 67, l: 0 },
            { step: 12, dir: 3, midi: 65, l: 3 },
          ],
        });
        muteBfRanges.push([(14 * barMs - 25) / 1000, (16 * barMs - 15) / 1000]);

        // Bars 20..23 (26.67s - 32.00s): BoF Mix Verse 2 Answer
        putBars({
          20: [
            { step: 2, dir: 0, midi: 53, l: 0 },
            { step: 4, dir: 1, midi: 56, l: 0 },
            { step: 6, dir: 2, midi: 60, l: 0 },
            { step: 10, dir: 3, midi: 65, l: 0 },
            { step: 12, dir: 2, midi: 63, l: 0 },
          ],
          21: [
            { step: 0, dir: 1, midi: 61, l: 0 },
            { step: 2, dir: 2, midi: 65, l: 0 },
            { step: 4, dir: 3, midi: 67, l: 0 },
            { step: 6, dir: 2, midi: 65, l: 0 },
            { step: 8, dir: 1, midi: 61, l: 0 },
            { step: 10, dir: 0, midi: 56, l: 0 },
            { step: 12, dir: 2, midi: 60, l: 3 },
          ],
          22: [
            { step: 0, dir: 0, midi: 56, l: 0 },
            { step: 2, dir: 1, midi: 60, l: 0 },
            { step: 4, dir: 2, midi: 63, l: 0 },
            { step: 6, dir: 3, midi: 67, l: 0 },
            { step: 8, dir: 1, midi: 63, l: 0 },
            { step: 10, dir: 2, midi: 65, l: 0 },
            { step: 12, dir: 3, midi: 67, l: 3 },
          ],
          23: [
            { step: 0, dir: 3, midi: 64, l: 0 },
            { step: 2, dir: 2, midi: 60, l: 0 },
            { step: 4, dir: 1, midi: 58, l: 0 },
            { step: 6, dir: 0, midi: 55, l: 0 },
            { step: 8, dir: 1, midi: 58, l: 0 },
            { step: 10, dir: 2, midi: 60, l: 0 },
            { step: 12, dir: 3, midi: 65, l: 3 },
          ],
        });
        muteBfRanges.push([(20 * barMs - 25) / 1000, (24 * barMs - 15) / 1000]);

        // Bars 32..39 (42.67s - 53.33s): Full 8-Bar BoF Mix Chorus
        putBars({
          32: [{ step: 1, dir: 0, midi: 60, l: 2 }, { step: 4, dir: 2, midi: 63, l: 0 }, { step: 6, dir: 3, midi: 65, l: 2 }, { step: 10, dir: 2, midi: 63, l: 0 }, { step: 12, dir: 1, midi: 60, l: 3 }],
          33: [{ step: 0, dir: 1, midi: 61, l: 0 }, { step: 2, dir: 2, midi: 65, l: 0 }, { step: 4, dir: 3, midi: 67, l: 2 }, { step: 8, dir: 2, midi: 65, l: 0 }, { step: 10, dir: 1, midi: 61, l: 0 }, { step: 12, dir: 2, midi: 63, l: 3 }],
          34: [{ step: 0, dir: 0, midi: 56, l: 0 }, { step: 2, dir: 1, midi: 60, l: 0 }, { step: 4, dir: 2, midi: 63, l: 0 }, { step: 6, dir: 3, midi: 67, l: 0 }, { step: 8, dir: 2, midi: 65, l: 0 }, { step: 10, dir: 1, midi: 63, l: 0 }, { step: 12, dir: 0, midi: 60, l: 3 }],
          35: [{ step: 0, dir: 3, midi: 64, l: 0 }, { step: 2, dir: 2, midi: 60, l: 0 }, { step: 4, dir: 1, midi: 58, l: 0 }, { step: 6, dir: 2, midi: 60, l: 0 }, { step: 8, dir: 3, midi: 64, l: 0 }, { step: 10, dir: 2, midi: 60, l: 0 }, { step: 12, dir: 3, midi: 67, l: 3 }],
          36: [{ step: 0, dir: 0, midi: 60, l: 0 }, { step: 2, dir: 1, midi: 63, l: 0 }, { step: 4, dir: 2, midi: 65, l: 2 }, { step: 8, dir: 1, midi: 63, l: 0 }, { step: 10, dir: 2, midi: 65, l: 0 }, { step: 12, dir: 3, midi: 67, l: 3 }],
          37: [{ step: 0, dir: 3, midi: 67, l: 0 }, { step: 2, dir: 2, midi: 65, l: 0 }, { step: 4, dir: 1, midi: 61, l: 0 }, { step: 6, dir: 0, midi: 56, l: 0 }, { step: 8, dir: 1, midi: 61, l: 0 }, { step: 10, dir: 2, midi: 63, l: 0 }, { step: 12, dir: 3, midi: 65, l: 3 }],
          38: [{ step: 0, dir: 0, midi: 60, l: 0 }, { step: 2, dir: 2, midi: 63, l: 0 }, { step: 4, dir: 3, midi: 67, l: 0 }, { step: 6, dir: 2, midi: 65, l: 0 }, { step: 8, dir: 1, midi: 63, l: 0 }, { step: 10, dir: 2, midi: 65, l: 0 }, { step: 12, dir: 3, midi: 67, l: 3 }],
          39: [{ step: 0, dir: 3, midi: 67, l: 0 }, { step: 2, dir: 2, midi: 64, l: 0 }, { step: 4, dir: 1, midi: 60, l: 0 }, { step: 6, dir: 2, midi: 64, l: 0 }, { step: 8, dir: 3, midi: 65, l: 6 }],
        });
        muteBfRanges.push([(32 * barMs - 25) / 1000, (40 * barMs - 15) / 1000]);

        return { bofBars, muteBfRanges };
      };

      const { bofBars, muteBfRanges } = buildMainBofMixBars();

      // =======================================================================
      // Reprise Plan for Bars 64..95 (85.33s -> 128.00s):
      // Pulls the REAL iconic bars directly from dadbattle-chart.json at their
      // true speed & density, trading turn-by-turn between Dad and BoF!
      // =======================================================================
      const REPRISE_PLAN = [
        // 1. Opening Hook Reprise (Real Bars 8-11: Dad 8-9, BoF 10-11, then repeated 2 bars each)
        { dstBar: 64, srcBar: 8,  role: 'dad' },
        { dstBar: 65, srcBar: 9,  role: 'dad' },
        { dstBar: 66, srcBar: 10, role: 'bof' },
        { dstBar: 67, srcBar: 11, role: 'bof' },
        { dstBar: 68, srcBar: 12, role: 'dad' },
        { dstBar: 69, srcBar: 13, role: 'dad' },
        { dstBar: 70, srcBar: 14, role: 'bof' },
        { dstBar: 71, srcBar: 15, role: 'bof' },

        // 2. Chorus & Iconic Trill Battle Reprise (Real Bars 36-39 traded 2 bars Dad -> 2 bars BoF)
        { dstBar: 72, srcBar: 36, role: 'dad' },
        { dstBar: 73, srcBar: 37, role: 'dad' },
        { dstBar: 74, srcBar: 36, role: 'bof' },
        { dstBar: 75, srcBar: 37, role: 'bof' },
        { dstBar: 76, srcBar: 38, role: 'dad' },
        { dstBar: 77, srcBar: 39, role: 'dad' },
        { dstBar: 78, srcBar: 38, role: 'bof' },
        { dstBar: 79, srcBar: 39, role: 'bof' },

        // 3. Syncopated Stutter & Rapid Back-and-Forth Reprise (Real Bars 28-31)
        { dstBar: 80, srcBar: 28, role: 'dad' },
        { dstBar: 81, srcBar: 29, role: 'dad' },
        { dstBar: 82, srcBar: 28, role: 'bof' },
        { dstBar: 83, srcBar: 29, role: 'bof' },
        { dstBar: 84, srcBar: 30, role: 'dad' },
        { dstBar: 85, srcBar: 30, role: 'bof' },
        { dstBar: 86, srcBar: 31, role: 'both' }, // Real Bar 31 ping-pong duet!
        { dstBar: 87, srcBar: 31, role: 'both' },

        // 4. Climax Build (Bars 88-91), Full-Band Harmonized Duet Finale (Bars 92-95), & BoF Beatbox Outro (Bars 96-99)
        { dstBar: 88, srcBar: 44, role: 'dad' },
        { dstBar: 89, srcBar: 45, role: 'dad' },
        { dstBar: 90, srcBar: 46, role: 'bof' },
        { dstBar: 91, srcBar: 47, role: 'both' },
        { dstBar: 92, srcBar: 47, role: 'duet' },
        { dstBar: 93, srcBar: 51, role: 'duet' },
        { dstBar: 94, srcBar: 47, role: 'duet' },
        { dstBar: 95, srcBar: 51, role: 'duet' },
        // Bars 96-99 (very end of the song) are BoF's Instrumental Beatbox Outro!
      ];

      const buildVsliceChartAndEvents = (diffKey) => {
        const rawNotes = Array.isArray(dbJson?.notes?.[diffKey]) ? dbJson.notes[diffKey] : [];
        const vNotes = [];
        const bobChroEvents = [];
        const allBobFallbackEvents = [];
        const dadChroEvents = [];
        const fallbackDadEvents = [];

        const filterForDiff = (arr) => {
          if (diffKey === 'easy') return arr.filter((_, idx) => idx % 2 === 0);
          if (diffKey === 'normal') return arr.filter((_, idx) => idx % 2 === 0 || idx === arr.length - 1);
          return arr;
        };

        // 1. Bars 0..63 (Main Song)
        for (let sec = 0; sec < baseSections; sec++) {
          const secStart = sec * barMs - 2.0;
          const secEnd = (sec + 1) * barMs - 2.0;
          const palette = FM_SCALE[sec % FM_SCALE.length];

          // Opponent notes (d >= 4) untouched from dadbattle-chart.json
          for (const n of rawNotes) {
            const tMs = Number(n.t);
            const dRaw = Number(n.d);
            const lMs = Number(n.l || 0);
            if (dRaw < 4 || tMs < secStart || tMs >= secEnd) continue;
            const dadDir = dRaw % 4;
            vNotes.push({ t: Math.round(tMs), d: dadDir + 4, l: Math.round(lMs) });
            fallbackDadEvents.push({
              time: tMs / 1000,
              dur: Math.max(0.09, lMs > 0 ? lMs / 1000 : 0.13),
              midi: palette[dadDir] - 12,
              lane: dadDir,
              gain: 1.15,
            });
          }

          // Player notes (d < 4): custom BoF Mix bars or original chart notes
          const bofCustom = bofBars.get(sec);
          if (bofCustom) {
            for (const rn of filterForDiff(bofCustom)) {
              vNotes.push({ t: rn.t, d: rn.d, l: rn.l });
              const bev = {
                time: rn.t / 1000,
                dur: Math.max(0.10, rn.l > 0 ? rn.l / 1000 : 0.14),
                midi: rn.midi,
                lane: rn.d,
                gain: 0.96,
              };
              bobChroEvents.push(bev);
              allBobFallbackEvents.push(bev);
            }
          } else {
            for (const n of rawNotes) {
              const tMs = Number(n.t);
              const dRaw = Number(n.d);
              const lMs = Number(n.l || 0);
              if (dRaw >= 4 || tMs < secStart || tMs >= secEnd) continue;
              const dir = dRaw % 4;
              vNotes.push({ t: Math.round(tMs), d: dir, l: Math.round(lMs) });
              allBobFallbackEvents.push({
                time: tMs / 1000,
                dur: Math.max(0.09, lMs > 0 ? lMs / 1000 : 0.13),
                midi: palette[dir],
                lane: dir,
                gain: 0.96,
              });
            }
          }
        }

        // 2. Bars 64..95 (Extended Reprise Finale cloned from real Dadbattle bars!)
        for (const item of REPRISE_PLAN) {
          const srcStart = item.srcBar * barMs - 2.0;
          const srcEnd = (item.srcBar + 1) * barMs - 2.0;
          const dstStart = item.dstBar * barMs;
          const palette = FM_SCALE[item.dstBar % FM_SCALE.length];

          const srcSlice = rawNotes.filter((n) => Number(n.t) >= srcStart && Number(n.t) < srcEnd);
          for (const n of srcSlice) {
            const relMs = Math.max(0, Number(n.t) - item.srcBar * barMs);
            const tMs = Math.round(dstStart + relMs);
            const dRaw = Number(n.d);
            const dir = dRaw % 4;
            const lMs = Math.round(Number(n.l || 0));

            if (item.role === 'dad') {
              vNotes.push({ t: tMs, d: dir + 4, l: lMs });
              const dev = {
                time: tMs / 1000,
                dur: Math.max(0.09, lMs > 0 ? lMs / 1000 : 0.13),
                midi: palette[dir] - 12,
                lane: dir,
                gain: 1.16,
              };
              dadChroEvents.push(dev);
              fallbackDadEvents.push(dev);
            } else if (item.role === 'bof') {
              vNotes.push({ t: tMs, d: dir, l: lMs });
              const bev = {
                time: tMs / 1000,
                dur: Math.max(0.09, lMs > 0 ? lMs / 1000 : 0.13),
                midi: palette[dir],
                lane: dir,
                gain: 0.96,
              };
              bobChroEvents.push(bev);
              allBobFallbackEvents.push(bev);
            } else if (item.role === 'both') {
              // Preserves real Bar 31 / 47 / 51 back-and-forth ping-pong!
              if (dRaw < 4) {
                vNotes.push({ t: tMs, d: dir, l: lMs });
                const bev = { time: tMs / 1000, dur: Math.max(0.09, lMs > 0 ? lMs / 1000 : 0.13), midi: palette[dir], lane: dir, gain: 0.96 };
                bobChroEvents.push(bev);
                allBobFallbackEvents.push(bev);
              } else {
                vNotes.push({ t: tMs, d: dir + 4, l: lMs });
                const dev = { time: tMs / 1000, dur: Math.max(0.09, lMs > 0 ? lMs / 1000 : 0.13), midi: palette[dir] - 12, lane: dir, gain: 1.16 };
                dadChroEvents.push(dev);
                fallbackDadEvents.push(dev);
              }
            } else if (item.role === 'duet') {
              // Harmonized Octave Duet Grand Finale (Bars 94-95)
              if (dRaw < 4) {
                vNotes.push({ t: tMs, d: dir, l: lMs });
                vNotes.push({ t: tMs, d: dir + 4, l: lMs });
                const bev = { time: tMs / 1000, dur: Math.max(0.10, lMs > 0 ? lMs / 1000 : 0.14), midi: palette[dir], lane: dir, gain: 0.96 };
                const dev = { time: tMs / 1000, dur: Math.max(0.10, lMs > 0 ? lMs / 1000 : 0.14), midi: palette[dir] - 12, lane: dir, gain: 1.05 };
                bobChroEvents.push(bev);
                allBobFallbackEvents.push(bev);
                dadChroEvents.push(dev);
                fallbackDadEvents.push(dev);
              }
            }
          }
        }

        // 3. Bars 96..99 (128.00s -> 133.33s): BoF Beatbox Outro directly at the end!
        // Baked straight into the instrumental (instBuf) so BoF's singing chromatics stay silent.
        // Arrow mapping: Left (0) = Lip Kick "B", Down (1) = Rimshot/Snare "Pf/K", Up (2) = Crisp Hat "Ts", Right (3) = Lip-Roll Bass "Brr"
        const beatboxEvents = [];
        const BEATBOX_BARS = {
          96: [
            { step: 0,  dir: 0, type: 'kick',    l: 0 },
            { step: 2,  dir: 2, type: 'hat',     l: 0 },
            { step: 4,  dir: 1, type: 'snare',   l: 0 },
            { step: 6,  dir: 2, type: 'hat',     l: 0 },
            { step: 7,  dir: 0, type: 'kick',    l: 0 },
            { step: 8,  dir: 0, type: 'kick',    l: 0 },
            { step: 10, dir: 2, type: 'hat',     l: 0 },
            { step: 12, dir: 1, type: 'snare',   l: 0 },
            { step: 14, dir: 2, type: 'hat',     l: 0 },
            { step: 15, dir: 1, type: 'rim',     l: 0 },
          ],
          97: [
            { step: 0,  dir: 0, type: 'kick',    l: 0 },
            { step: 2,  dir: 2, type: 'hat',     l: 0 },
            { step: 3,  dir: 0, type: 'kick',    l: 0 },
            { step: 4,  dir: 1, type: 'snare',   l: 0 },
            { step: 6,  dir: 3, type: 'liproll', l: 2 },
            { step: 8,  dir: 0, type: 'kick',    l: 0 },
            { step: 9,  dir: 2, type: 'hat',     l: 0 },
            { step: 10, dir: 0, type: 'kick',    l: 0 },
            { step: 12, dir: 1, type: 'snare',   l: 0 },
            { step: 13, dir: 2, type: 'hat',     l: 0 },
            { step: 14, dir: 1, type: 'rim',     l: 0 },
            { step: 15, dir: 2, type: 'hat',     l: 0 },
          ],
          98: [
            { step: 0,  dir: 0, type: 'kick',    l: 0 },
            { step: 1,  dir: 2, type: 'hat',     l: 0 },
            { step: 2,  dir: 0, type: 'kick',    l: 0 },
            { step: 4,  dir: 1, type: 'snare',   l: 0 },
            { step: 6,  dir: 2, type: 'hat',     l: 0 },
            { step: 7,  dir: 1, type: 'rim',     l: 0 },
            { step: 8,  dir: 0, type: 'kick',    l: 0 },
            { step: 9,  dir: 1, type: 'rim',     l: 0 },
            { step: 10, dir: 0, type: 'kick',    l: 0 },
            { step: 11, dir: 2, type: 'hat',     l: 0 },
            { step: 12, dir: 1, type: 'snare',   l: 0 },
            { step: 14, dir: 3, type: 'liproll', l: 2 },
          ],
          99: [
            // Hype beatbox outro combo ending on a clean mic-drop "B - Ts - Pf - Brr-Pf!"
            { step: 0,  dir: 0, type: 'kick',    l: 0 },
            { step: 2,  dir: 2, type: 'hat',     l: 0 },
            { step: 4,  dir: 1, type: 'snare',   l: 0 },
            { step: 6,  dir: 0, type: 'kick',    l: 0 },
            { step: 7,  dir: 2, type: 'hat',     l: 0 },
            { step: 8,  dir: 1, type: 'rim',     l: 0 },
            { step: 9,  dir: 0, type: 'kick',    l: 0 },
            { step: 10, dir: 3, type: 'liproll', l: 2 },
            { step: 12, dir: 0, type: 'kick',    l: 0 },
            { step: 13, dir: 2, type: 'hat',     l: 0 },
            { step: 14, dir: 1, type: 'snare',   l: 0 },
          ],
        };

        for (const [bStr, list] of Object.entries(BEATBOX_BARS)) {
          const bIdx = Number(bStr);
          const s0 = bIdx * barMs;
          const filtered = filterForDiff(list);
          for (const ev of filtered) {
            const tMs = Math.round(s0 + ev.step * stepMs);
            const lMs = ev.l > 0 ? Math.round(ev.l * stepMs) : 0;
            vNotes.push({ t: tMs, d: ev.dir, l: lMs });
            beatboxEvents.push({
              time: tMs / 1000,
              dur: Math.max(0.08, lMs > 0 ? lMs / 1000 : 0.14),
              type: ev.type,
              lane: ev.dir,
            });
          }
        }

        // Only remove exact duplicate notes (< 45ms on the exact same lane 0..7)
        // Normal 8th notes (166.67ms) and 16th-note trills (83.33ms) are 100% preserved!
        vNotes.sort((a, b) => (a.t - b.t) || (a.d - b.d));
        const seenByLane = new Map();
        const cleanVNotes = vNotes.filter((n) => {
          const prevT = seenByLane.get(n.d) ?? -9999;
          if (n.t - prevT < 45) return false;
          seenByLane.set(n.d, n.t);
          return true;
        });

        return { vNotes: cleanVNotes, bobChroEvents, allBobFallbackEvents, dadChroEvents, fallbackDadEvents, beatboxEvents };
      };

      const { vNotes: activeVNotes } = buildVsliceChartAndEvents(selectedDiffKey);
      const {
        bobChroEvents: masterBobChroEvents,
        allBobFallbackEvents,
        dadChroEvents: masterDadChroEvents,
        fallbackDadEvents: masterFallbackDadEvents,
        beatboxEvents: masterBeatboxEvents,
      } = buildVsliceChartAndEvents('hard');

      await yieldToBrowser();

      // Feed native V-Slice JSON into parseAnyChart so scrollSpeed (2.3 on Hard),
      // BPM (180), and player/opponent lanes match Dadbattle 1:1!
      const vSlicePayload = {
        scrollSpeed: dbJson?.scrollSpeed || { easy: 1.6, normal: 1.8, hard: 2.3 },
        notes: {
          [selectedDiffKey]: activeVNotes,
        },
      };
      const chart = parseAnyChart(vSlicePayload, dbMeta, selectedDiffKey, 'Dadbattle', false);
      chart.player1 = charKey;
      chart.player2 = 'dad';

      await yieldToBrowser();

      for (const oldKey of ['dadbattle_bof', 'dadbattle_bof_v3', 'dadbattle_bof_v4', 'dadbattle_bof_v5', 'dadbattle_bof_v6', 'dadbattle_bof_fast']) {
        window.__secretModMasterAudio.delete(oldKey);
      }

      window.__secretModMasterAudio.delete('dadbattle_bof_vslice');
      window.__secretModMasterAudio.delete('dadbattle_bof_beatbox');
      let stems = window.__secretModMasterAudio.get('dadbattle_bof_beatbox_outro');
      if (!stems) stems = await __bofTryLoadLocalFiles('dadbattle-bof', 'opp');
      if (!stems) {
        await loadChromaticMidis(ALL_CHRO_MIDIS);
        await yieldToBrowser();

        const fetchAudio = async (paths) => {
          for (const p of paths) {
            try {
              const res = await fetch(p);
              if (res.ok) return await audioCtx.decodeAudioData(await res.arrayBuffer());
            } catch {}
          }
          return null;
        };

        const realBfVox = await fetchAudio(['./songs/dadbattle/Voices-bf.ogg', 'songs/dadbattle/Voices-bf.ogg']);
        const realDadVox = await fetchAudio(['./songs/dadbattle/Voices-dad.ogg', 'songs/dadbattle/Voices-dad.ogg']);
        await yieldToBrowser();

        const sampleRate = realBfVox?.sampleRate || realDadVox?.sampleRate || 44100;
        const durationSec = (totalSections * barMs) / 1000 + 1.8; // ~129.8s (2m 10s)
        const totalSamples = Math.ceil(durationSec * sampleRate);

        const instBuf = audioCtx.createBuffer(2, totalSamples, sampleRate);
        const instL = instBuf.getChannelData(0);
        const instR = instBuf.getChannelData(1);

        const stepSec = 60 / bpm / 4;
        const barSec = stepSec * 16;
        const barSamples = Math.round(barSec * sampleRate);
        const loop4BarSamples = barSamples * 4;

        const bassRoots = [87.31, 69.30, 103.83, 65.41];
        const powerChords = [
          [174.61, 261.63, 349.23],
          [138.59, 207.65, 277.18],
          [207.65, 311.13, 415.30],
          [130.81, 196.00, 261.63],
        ];
        const padChords = [
          [349.23, 415.30, 523.25, 622.25],
          [277.18, 349.23, 415.30, 523.25],
          [311.13, 415.30, 523.25, 622.25],
          [261.63, 329.63, 392.00, 466.16],
        ];
        const leadHookNotes = [523.25, 622.25, 698.46, 622.25, 554.37, 523.25, 466.16, 523.25];
        const fastSaw = (ph) => 2 * (ph - Math.floor(ph)) - 1;

        const render4BarGroove = (mode) => {
          const L = new Float32Array(loop4BarSamples);
          const R = new Float32Array(loop4BarSamples);
          for (let i = 0; i < loop4BarSamples; i++) {
            const t = i / sampleRate;
            const stepFloat = t / stepSec;
            const stepIdx = Math.floor(stepFloat);
            const stepFrac = stepFloat - stepIdx;
            const localBar = Math.floor(stepIdx / 16) % 4;
            const barStep = stepIdx % 16;

            const root = bassRoots[localBar];
            const pChord = powerChords[localBar];
            const pad = padChords[localBar];

            let bass = 0;
            if (mode === 'halftime') {
              const isHit = (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 14);
              const oct = (barStep === 6 || barStep === 14) ? 2.0 : 1.0;
              bass = (Math.sin(2 * Math.PI * root * oct * t) * 0.85 + fastSaw(root * oct * t) * 0.30) * 0.48 * (isHit ? Math.exp(-stepFrac * 0.9) : 0.34);
            } else if (barStep % 2 === 0) {
              const oct = (barStep === 6 || barStep === 14) ? 2.0 : 1.0;
              bass = (Math.sin(2 * Math.PI * root * oct * t) * 0.85 + fastSaw(root * oct * t) * 0.36) * 0.48 * Math.exp(-stepFrac * 1.3);
            }

            let gL = 0, gR = 0;
            if (mode !== 'halftime') {
              const isHeavy = (mode === 'heavy');
              const isBeatHit = isHeavy ? (barStep % 4 === 0) : (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 14);
              const env = isBeatHit ? Math.exp(-stepFrac * 0.75) : (barStep % 2 === 0 ? Math.exp(-stepFrac * 2.6) * 0.55 : 0.16);
              const drive = isHeavy ? 0.34 : 0.25;
              const sL = (Math.tanh(fastSaw(pChord[0] * t) * 2.4) + Math.tanh(fastSaw(pChord[1] * t) * 2.4) + Math.tanh(fastSaw(pChord[2] * t) * 2.4)) / 3;
              const sR = (Math.tanh(fastSaw(pChord[0] * 1.004 * t + 0.19) * 2.4) + Math.tanh(fastSaw(pChord[1] * 1.004 * t + 0.19) * 2.4) + Math.tanh(fastSaw(pChord[2] * 1.004 * t + 0.19) * 2.4)) / 3;
              gL = sL * drive * env;
              gR = sR * drive * env;
            }

            const padEnv = (mode === 'halftime')
              ? Math.exp(-((barStep + stepFrac) / 16) * 1.2) * 0.28
              : ((barStep < 8) ? Math.exp(-((barStep + stepFrac) / 8) * 1.4) * 0.16 : 0);
            let pL = 0, pR = 0;
            if (padEnv > 0.001) {
              pL = (Math.sin(2 * Math.PI * pad[0] * t) + Math.sin(2 * Math.PI * pad[2] * t)) * padEnv * 0.35;
              pR = (Math.sin(2 * Math.PI * pad[1] * t) + Math.sin(2 * Math.PI * pad[3] * t)) * padEnv * 0.35;
            }

            let lead = 0;
            if (mode === 'heavy' && barStep % 2 === 0) {
              const lf = leadHookNotes[(Math.floor(barStep / 2) + localBar * 2) % leadHookNotes.length];
              lead = (Math.sin(2 * Math.PI * lf * t) * 0.75 + fastSaw(lf * t) * 0.25) * 0.14 * Math.exp(-stepFrac * 1.2);
            }

            L[i] = bass + gL + pL + lead * 0.85;
            R[i] = bass + gR + pR + lead * 1.15;
          }
          return { L, R };
        };

        const grooveHalf = render4BarGroove('halftime');
        const grooveVerse = render4BarGroove('verse');
        const grooveHeavy = render4BarGroove('heavy');
        await yieldToBrowser();

        for (let bar = 0; bar < totalSections; bar += 4) {
          const dstStart = bar * barSamples;
          const copyLen = Math.min(loop4BarSamples, totalSamples - dstStart);
          if (copyLen <= 0) break;
          if (bar >= 96) {
            // Leave Bars 96..99 open for BoF's solo beatbox outro in the instrumental!
            continue;
          }
          const g = (bar < 8 || (bar >= 48 && bar < 56) || (bar >= 64 && bar < 72))
            ? grooveHalf
            : ((bar >= 8 && bar < 24) || (bar >= 80 && bar < 88) ? grooveVerse : grooveHeavy);
          instL.set(g.L.subarray(0, copyLen), dstStart);
          instR.set(g.R.subarray(0, copyLen), dstStart);
        }

        let rng = 0x51A7F00D;
        const nextRand = () => {
          rng = (Math.imul(1664525, rng) + 1013904223) >>> 0;
          return (rng / 2147483648) - 1;
        };
        const makeDrum = (durSec, fn) => {
          const len = Math.ceil(durSec * sampleRate);
          const arr = new Float32Array(len);
          for (let i = 0; i < len; i++) arr[i] = fn(i / sampleRate, nextRand());
          return arr;
        };
        const kickSample = makeDrum(0.24, (t) => Math.sin(2 * Math.PI * (165 * Math.exp(-t * 42) + 44) * t) * 0.90 * Math.exp(-t * 10.5));
        const snareSample = makeDrum(0.18, (t, n) => (n * 0.68 * Math.exp(-t * 22) + Math.sin(2 * Math.PI * (215 * Math.exp(-t * 18) + 110) * t) * 0.55 * Math.exp(-t * 28)));
        const hatClosed = makeDrum(0.055, (t, n) => n * 0.24 * Math.exp(-t * 65));
        const hatOpen = makeDrum(0.20, (t, n) => n * 0.26 * Math.exp(-t * 16));
        const crashSample = makeDrum(1.25, (t, n) => n * 0.44 * Math.exp(-t * 3.1));
        const toms = [210, 175, 145, 115].map((f) => makeDrum(0.16, (t) => Math.sin(2 * Math.PI * (f * (1 + 0.38 * Math.exp(-t * 35))) * t) * 0.64 * Math.exp(-t * 14)));

        const stampHit = (buf, startSec, panL, panR, gain = 1.0) => {
          const s0 = Math.floor(startSec * sampleRate);
          const end = Math.min(totalSamples, s0 + buf.length);
          for (let i = s0, j = 0; i < end; i++, j++) {
            const v = buf[j] * gain;
            instL[i] += v * panL;
            instR[i] += v * panR;
          }
        };

        for (let bar = 0; bar < totalSections; bar++) {
          const b0 = bar * barSec;
          const chordIdx = bar % 4;
          const isIntro = bar < 8;
          const isBridge = (bar >= 48 && bar < 56);
          const isRepriseHook = (bar >= 64 && bar < 72);
          const isBeatboxOutro = (bar >= 96);
          const isChorus = (bar >= 24 && bar < 40);
          const isClimax = (bar >= 56 && bar < 64);
          const isRepriseChorus = (bar >= 72 && bar < 80);
          const isGrandDuet = (bar >= 88 && bar < 96);

          if (isBeatboxOutro) {
            // Stereo crash ring-out on Bar 96 Beat 1 as the band drops out for BoF's solo beatbox outro!
            if (bar === 96) {
              stampHit(crashSample, b0, 1.15, 0.85, 1.05);
              stampHit(crashSample, b0, 0.85, 1.15, 1.05);
            }
            continue;
          }

          if (!isIntro && !isBridge && !isRepriseHook && chordIdx === 0) {
            stampHit(crashSample, b0, 0.72, 1.15, bar === 92 ? 1.25 : 0.95);
          }

          if (isIntro) {
            if (bar >= 4) {
              stampHit(hatClosed, b0 + 4 * stepSec, 1.12, 0.85, 0.8);
              stampHit(hatOpen, b0 + 12 * stepSec, 1.12, 0.85, 0.8);
              if (bar === 7) {
                for (let s = 0; s < 16; s += 2) stampHit(snareSample, b0 + s * stepSec, 0.95, 1.05, 0.35 + (s / 16) * 0.65);
              }
            }
          } else if (isBridge || isRepriseHook) {
            stampHit(kickSample, b0, 1.0, 1.0, 1.0);
            stampHit(kickSample, b0 + 10 * stepSec, 1.0, 1.0, 0.92);
            stampHit(snareSample, b0 + 8 * stepSec, 0.94, 1.06, 0.95);
            for (let s = 0; s < 16; s += 2) stampHit(s === 14 ? hatOpen : hatClosed, b0 + s * stepSec, 1.15, 0.82, 0.85);
            if (bar === 71) {
              for (let s = 8; s < 16; s++) stampHit(snareSample, b0 + s * stepSec, 0.9, 1.1, 0.45 + ((s - 8) / 8) * 0.55);
            }
          } else {
            const isHeavy = isChorus || isClimax || isRepriseChorus || isGrandDuet;
            const isPhraseEnd = (bar % 4 === 3);
            const kicks = isHeavy ? [0, 2, 6, 8, 10, 14] : [0, 3, 6, 8, 10];
            for (const ks of kicks) {
              if (!(isPhraseEnd && ks >= 12)) stampHit(kickSample, b0 + ks * stepSec, 1.0, 1.0, 1.0);
            }
            stampHit(snareSample, b0 + 4 * stepSec, 0.94, 1.06, 1.0);
            if (isPhraseEnd) {
              stampHit(toms[0], b0 + 12 * stepSec, 1.25, 0.72, 0.95);
              stampHit(toms[1], b0 + 13 * stepSec, 1.08, 0.90, 0.95);
              stampHit(toms[2], b0 + 14 * stepSec, 0.90, 1.08, 0.95);
              stampHit(toms[3], b0 + 15 * stepSec, 0.72, 1.25, 0.95);
            } else {
              stampHit(snareSample, b0 + 12 * stepSec, 0.94, 1.06, 1.0);
            }
            for (let s = 0; s < 16; s += 2) {
              if (!(isPhraseEnd && s >= 12)) stampHit(s === 14 ? hatOpen : hatClosed, b0 + s * stepSec, 1.15, 0.82, 0.9);
            }
          }
        }

        // Authentic Vocal-Tract Human Beatboxing Engine stamped directly into the Instrumental (instL / instR)!
        // Uses resonant oral-cavity formant biquads so it sounds like real mouth beatboxing:
        // - kick ("B"): closed-lip plosive burst + sub drop + 310Hz oral cavity resonance
        // - snare ("Pf"): labial "P" pop + 1.8kHz aspirated breathy burst
        // - rim ("K"): crisp throat-click glottal snap at 1.1kHz + 2.6kHz
        // - hat ("Ts"): dental "T" click + 6.8kHz teeth hiss
        // - liproll ("Brr"): 26Hz oscillating lip-roll sub-bass growl with 380Hz mouth formant
        const stampBofBeatboxToInst = (events, outL, outR) => {
          if (!Array.isArray(events) || events.length === 0) return;

          const makeBP = (freq, Q) => {
            const w0 = (2 * Math.PI * freq) / sampleRate;
            const alpha = Math.sin(w0) / (2 * Q);
            const b0 = alpha, b1 = 0, b2 = -alpha;
            const a0 = 1 + alpha, a1 = -2 * Math.cos(w0), a2 = 1 - alpha;
            const nb0 = b0 / a0, nb2 = b2 / a0, na1 = a1 / a0, na2 = a2 / a0;
            let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
            return (x) => {
              const y = nb0 * x + nb2 * x2 - na1 * y1 - na2 * y2;
              x2 = x1; x1 = x; y2 = y1; y1 = y;
              return y;
            };
          };

          let bxRng = 0xB0FBE47;
          const bxRand = () => {
            bxRng = (Math.imul(1664525, bxRng) + 1013904223) >>> 0;
            return (bxRng / 2147483648) - 1;
          };

          for (const ev of events) {
            const s0 = Math.floor(ev.time * sampleRate);
            const durSec = ev.type === 'liproll' ? Math.max(0.18, ev.dur) : (ev.type === 'kick' ? 0.17 : (ev.type === 'snare' ? 0.15 : (ev.type === 'rim' ? 0.09 : 0.065)));
            const len = Math.min(outL.length - s0, Math.ceil(durSec * sampleRate));
            if (len <= 0) continue;

            const mouthFormant = makeBP(ev.type === 'kick' ? 310 : (ev.type === 'liproll' ? 380 : 1850), ev.type === 'kick' ? 2.4 : 1.6);
            const teethFormant = makeBP(ev.type === 'hat' ? 6800 : 2750, 2.2);

            for (let j = 0; j < len; j++) {
              const t = j / sampleRate;
              let v = 0;
              if (ev.type === 'kick') {
                // "Buh" vocal kick: closed-lip pop + throat pitch sweep + oral cavity formant
                const pitch = 210 * Math.exp(-t * 52) + 56;
                const sub = Math.sin(2 * Math.PI * pitch * t) * 0.85 * Math.exp(-t * 13);
                const lipPop = (Math.sin(2 * Math.PI * 440 * t) + bxRand() * 0.4) * Math.exp(-t * 180) * 0.65;
                const cavity = mouthFormant(sub * 1.4 + lipPop) * 0.75;
                v = (sub + lipPop + cavity) * 1.05;
              } else if (ev.type === 'snare') {
                // "Pf!" vocal snare: labial "P" lip burst + breathy formant aspiration
                const lipBurst = Math.sin(2 * Math.PI * (340 * Math.exp(-t * 45) + 150) * t) * 0.75 * Math.exp(-t * 42);
                const breath = mouthFormant(bxRand()) * 1.35 * Math.exp(-t * 21);
                const crisp = teethFormant(bxRand()) * 0.55 * Math.exp(-t * 28);
                v = (lipBurst + breath + crisp) * 1.05;
              } else if (ev.type === 'rim') {
                // "K!" inward/outward beatbox rimshot click
                const click = Math.sin(2 * Math.PI * (1150 * Math.exp(-t * 65) + 520) * t) * 0.85 * Math.exp(-t * 48);
                const snap = teethFormant(bxRand()) * 0.95 * Math.exp(-t * 55);
                v = (click + snap) * 1.05;
              } else if (ev.type === 'liproll') {
                // "Brr-oom!" classic beatbox lip-roll bass flutter
                const flutter = 0.55 + 0.45 * Math.sin(2 * Math.PI * 27 * t);
                const growl = Math.tanh(Math.sin(2 * Math.PI * 64 * t) * 2.4) * flutter;
                const formant = mouthFormant(growl * 1.6 + bxRand() * 0.15 * flutter);
                const env = Math.min(1, t / 0.012) * Math.exp(-t * 5.2);
                v = (growl * 0.65 + formant * 0.85) * env * 1.1;
              } else {
                // "Ts!" crisp dental hi-hat
                const tClick = bxRand() * 0.7 * Math.exp(-t * 260);
                const hiss = teethFormant(bxRand()) * 1.35 * Math.exp(-t * 68);
                v = (tClick + hiss) * 0.92;
              }
              outL[s0 + j] += v * 0.96;
              outR[s0 + j] += v * 1.04;
            }
          }
        };
        stampBofBeatboxToInst(masterBeatboxEvents, instL, instR);

        for (let i = 0; i < totalSamples; i++) {
          const l = instL[i] * 1.15;
          const r = instR[i] * 1.15;
          instL[i] = (l / (1 + Math.abs(l) * 0.25)) * 0.90;
          instR[i] = (r / (1 + Math.abs(r) * 0.25)) * 0.90;
        }
        await yieldToBrowser();

        const pVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const oVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const pVoxData = pVoxBuf.getChannelData(0);
        const oVoxData = oVoxBuf.getChannelData(0);

        const baseEndSample = Math.min(totalSamples, Math.floor((baseSections * barMs / 1000) * sampleRate));
        if (realDadVox) {
          const dSrc = realDadVox.getChannelData(0);
          oVoxData.set(dSrc.subarray(0, Math.min(baseEndSample, dSrc.length)));
        } else {
          stampChromaticSamples(masterFallbackDadEvents, oVoxData, sampleRate, totalSamples, { voiceType: 'dad' });
        }
        await yieldToBrowser();

        if (masterDadChroEvents.length > 0) {
          stampChromaticSamples(masterDadChroEvents, oVoxData, sampleRate, totalSamples, { voiceType: 'dad' });
        }
        await yieldToBrowser();

        if (realBfVox) {
          const fullBobStem = renderBobfriendFromRealBfStem(realBfVox, 0, (baseSections * barMs) / 1000, 0);
          await yieldToBrowser();
          const copyLen = Math.min(baseEndSample, fullBobStem.length);
          pVoxData.set(fullBobStem.subarray(0, copyLen));

          for (const [wStart, wEnd] of muteBfRanges) {
            const s0 = Math.max(0, Math.floor((wStart - 0.025) * sampleRate));
            const s1 = Math.min(copyLen, Math.ceil((wEnd + 0.025) * sampleRate));
            for (let i = s0; i < s1; i++) {
              const tSec = i / sampleRate;
              if (tSec >= wStart && tSec <= wEnd) {
                pVoxData[i] = 0;
              } else if (tSec < wStart) {
                pVoxData[i] *= Math.max(0, (wStart - tSec) / 0.025);
              } else {
                pVoxData[i] *= Math.max(0, (tSec - wEnd) / 0.025);
              }
            }
          }
          await yieldToBrowser();
          stampChromaticSamples(masterBobChroEvents, pVoxData, sampleRate, totalSamples, { voiceType: 'bobfriend' });
        } else {
          stampChromaticSamples(allBobFallbackEvents, pVoxData, sampleRate, totalSamples, { voiceType: 'bobfriend' });
        }

                stems = { instBuf, pVoxBuf, oVoxBuf };
        window.__secretModMasterAudio.set('dadbattle_bof_beatbox_outro', stems);
      }

      return { chart, instBuf: stems.instBuf, pVoxBuf: stems.pVoxBuf, oVoxBuf: stems.oVoxBuf, effectiveDiff: selectedDiffKey };
    };

        // =========================================================================
    // Spookeez (BoF Mix) - 150 BPM (Week 2 Track 1)
    // Opponent = Skid & Pump (real Voices-spooky.ogg + Spooky Kids.wav chromatic)
    // Player   = Bobfriend (syncopated BoF Mix riffs + spooky trap/organ inst + beatbox outro)
    // =========================================================================
    const generateSpookeezBofSongPackage = async (...args) => {
      const yieldToBrowser = () => new Promise((resolve) => setTimeout(resolve, 0));
      const diff = getDiff(args);
      const selectedDiffKey = diff === 'easy' ? 'easy' : (diff === 'normal' ? 'normal' : 'hard');

      let spJson = null;
      for (const p of ['./charts/spookeez/spookeez-chart.json', 'charts/spookeez/spookeez-chart.json']) {
        try {
          const res = await fetch(p);
          if (res.ok) { spJson = await res.json(); break; }
        } catch {}
      }

      let spMeta = null;
      for (const p of ['./charts/spookeez/spookeez-metadata.json', 'charts/spookeez/spookeez-metadata.json']) {
        try {
          const res = await fetch(p);
          if (res.ok) { spMeta = await res.json(); break; }
        } catch {}
      }

      const bpm = Number(spMeta?.timeChanges?.[0]?.bpm) || 150;
      const beatMs = 60000 / bpm;       // 400ms at 150 BPM
      const barMs = beatMs * 4;         // 1600ms at 150 BPM
      const stepMs = beatMs / 4;        // 100ms (16th note)

      const baseSections = 60;  // 0.0s -> 96.0s (original Spookeez length)
      const totalSections = 88; // 60 base bars + 24 spliced reprise bars + 4 Spooky Outro bars = 140.8s

      // C Harmonic Minor spooky palette (used only if .ogg vocal files are missing)
      const SPOOKY_SCALE = [
        [60, 63, 67, 71],
        [56, 60, 63, 68],
        [53, 56, 60, 65],
        [55, 59, 62, 67],
      ];

      // Custom BoF Mix riffs for BoF's solo answer phrases in the main song
      const buildMainBofMixBars = () => {
        const bofBars = new Map();
        const muteBfRanges = [];

        const putBars = (obj) => {
          for (const [k, arr] of Object.entries(obj)) {
            const sec = Number(k);
            const s0 = sec * barMs;
            bofBars.set(sec, arr.map((p) => ({
              t: Math.round(s0 + p.step * stepMs),
              d: p.dir,
              l: p.l > 0 ? Math.round(p.l * stepMs) : 0,
              midi: p.midi,
            })));
          }
        };

        // Bars 10..11 (16.0s - 19.2s): BoF Mix Verse 1 Answer
        putBars({
          10: [
            { step: 0,  dir: 2, midi: 67, l: 0 },
            { step: 2,  dir: 0, midi: 60, l: 0 },
            { step: 4,  dir: 1, midi: 63, l: 0 },
            { step: 6,  dir: 3, midi: 71, l: 0 },
            { step: 8,  dir: 2, midi: 67, l: 0 },
            { step: 10, dir: 3, midi: 72, l: 0 },
            { step: 12, dir: 1, midi: 63, l: 2 },
          ],
          11: [
            { step: 0,  dir: 1, midi: 62, l: 0 },
            { step: 2,  dir: 3, midi: 67, l: 0 },
            { step: 4,  dir: 2, midi: 68, l: 0 },
            { step: 6,  dir: 3, midi: 71, l: 0 },
            { step: 8,  dir: 2, midi: 67, l: 0 },
            { step: 10, dir: 0, midi: 60, l: 0 },
            { step: 12, dir: 3, midi: 72, l: 2 },
          ],
        });
        muteBfRanges.push([(10 * barMs - 25) / 1000, (12 * barMs - 15) / 1000]);

        // Bars 16..19 (25.6s - 32.0s): BoF Mix Syncopated Bounce Answer
        putBars({
          16: [
            { step: 0,  dir: 2, midi: 67, l: 0 },
            { step: 2,  dir: 3, midi: 72, l: 0 },
            { step: 3,  dir: 1, midi: 63, l: 0 },
            { step: 4,  dir: 3, midi: 71, l: 0 },
            { step: 7,  dir: 3, midi: 72, l: 0 },
            { step: 10, dir: 3, midi: 71, l: 0 },
            { step: 12, dir: 2, midi: 67, l: 0 },
            { step: 14, dir: 0, midi: 60, l: 0 },
          ],
          17: [
            { step: 0,  dir: 3, midi: 68, l: 0 },
            { step: 3,  dir: 3, midi: 72, l: 0 },
            { step: 6,  dir: 3, midi: 71, l: 0 },
            { step: 8,  dir: 2, midi: 67, l: 0 },
            { step: 10, dir: 1, midi: 63, l: 0 },
            { step: 12, dir: 3, midi: 72, l: 3 },
          ],
          18: [
            { step: 0,  dir: 2, midi: 65, l: 0 },
            { step: 2,  dir: 1, midi: 63, l: 0 },
            { step: 4,  dir: 3, midi: 68, l: 0 },
            { step: 7,  dir: 3, midi: 72, l: 0 },
            { step: 10, dir: 3, midi: 71, l: 0 },
            { step: 12, dir: 2, midi: 67, l: 0 },
            { step: 14, dir: 0, midi: 60, l: 0 },
          ],
          19: [
            { step: 0,  dir: 3, midi: 67, l: 0 },
            { step: 2,  dir: 2, midi: 65, l: 0 },
            { step: 4,  dir: 1, midi: 62, l: 0 },
            { step: 6,  dir: 0, midi: 59, l: 0 },
            { step: 8,  dir: 1, midi: 62, l: 0 },
            { step: 10, dir: 2, midi: 65, l: 0 },
            { step: 12, dir: 3, midi: 67, l: 2 },
          ],
        });
        muteBfRanges.push([(16 * barMs - 25) / 1000, (19 * barMs + 1450) / 1000]);

        // Bars 32..35 (51.2s - 57.6s): BoF Mix Second Chorus Showcase
        putBars({
          32: [
            { step: 0,  dir: 2, midi: 67, l: 0 },
            { step: 2,  dir: 3, midi: 72, l: 0 },
            { step: 4,  dir: 1, midi: 63, l: 0 },
            { step: 7,  dir: 3, midi: 71, l: 0 },
            { step: 10, dir: 3, midi: 72, l: 0 },
            { step: 12, dir: 2, midi: 67, l: 0 },
            { step: 14, dir: 0, midi: 60, l: 0 },
          ],
          33: [
            { step: 0,  dir: 3, midi: 72, l: 0 },
            { step: 3,  dir: 3, midi: 71, l: 0 },
            { step: 6,  dir: 3, midi: 68, l: 0 },
            { step: 8,  dir: 2, midi: 67, l: 0 },
            { step: 10, dir: 1, midi: 63, l: 0 },
            { step: 12, dir: 3, midi: 72, l: 3 },
          ],
          34: [
            { step: 0,  dir: 2, midi: 68, l: 0 },
            { step: 2,  dir: 3, midi: 72, l: 0 },
            { step: 4,  dir: 1, midi: 65, l: 0 },
            { step: 7,  dir: 3, midi: 71, l: 0 },
            { step: 10, dir: 3, midi: 72, l: 0 },
            { step: 12, dir: 2, midi: 67, l: 0 },
            { step: 14, dir: 0, midi: 60, l: 0 },
          ],
          35: [
            { step: 0,  dir: 3, midi: 71, l: 0 },
            { step: 2,  dir: 2, midi: 67, l: 0 },
            { step: 4,  dir: 1, midi: 62, l: 0 },
            { step: 6,  dir: 3, midi: 67, l: 0 },
            { step: 8,  dir: 2, midi: 65, l: 0 },
            { step: 10, dir: 3, midi: 71, l: 0 },
            { step: 12, dir: 3, midi: 72, l: 2 },
          ],
        });
        muteBfRanges.push([(32 * barMs - 25) / 1000, (36 * barMs - 15) / 1000]);

        return { bofBars, muteBfRanges };
      };

      const { bofBars, muteBfRanges } = buildMainBofMixBars();

      // Spliced Real-Vocal Reprise Plan (Bars 60..83, 96.0s -> 134.4s)
      const REPRISE_PLAN = [
        { dstBar: 60, srcBar: 4,  role: 'spooky' },
        { dstBar: 61, srcBar: 5,  role: 'spooky' },
        { dstBar: 62, srcBar: 6,  role: 'bof' },
        { dstBar: 63, srcBar: 7,  role: 'bof' },
        { dstBar: 64, srcBar: 8,  role: 'spooky' },
        { dstBar: 65, srcBar: 9,  role: 'spooky' },
        { dstBar: 66, srcBar: 10, role: 'bof' },
        { dstBar: 67, srcBar: 11, role: 'bof' },

        { dstBar: 68, srcBar: 12, role: 'spooky' },
        { dstBar: 69, srcBar: 13, role: 'spooky' },
        { dstBar: 70, srcBar: 20, role: 'bof' },
        { dstBar: 71, srcBar: 21, role: 'bof' },
        { dstBar: 72, srcBar: 14, role: 'spooky' },
        { dstBar: 73, srcBar: 15, role: 'spooky' },
        { dstBar: 74, srcBar: 22, role: 'bof' },
        { dstBar: 75, srcBar: 23, role: 'bof' },

        { dstBar: 76, srcBar: 36, role: 'spooky' },
        { dstBar: 77, srcBar: 37, role: 'spooky' },
        { dstBar: 78, srcBar: 40, role: 'bof' },
        { dstBar: 79, srcBar: 41, role: 'bof' },
        { dstBar: 80, srcBar: 43, role: 'both' },
        { dstBar: 81, srcBar: 47, role: 'both' },
        { dstBar: 82, srcBar: 51, role: 'both' },
        { dstBar: 83, srcBar: 55, role: 'both' },
      ];

      const buildVsliceChartAndEvents = (diffKey) => {
        const rawNotes = Array.isArray(spJson?.notes?.[diffKey]) ? spJson.notes[diffKey] : [];
        const vNotes = [];
        const bobChroEvents = [];
        const allBobFallbackEvents = [];
        const fallbackSpookyEvents = [];

        const filterForDiff = (arr) => {
          if (diffKey === 'easy') return arr.filter((_, idx) => idx % 2 === 0);
          if (diffKey === 'normal') return arr.filter((_, idx) => idx % 2 === 0 || idx === arr.length - 1);
          return arr;
        };

        // 1. Base Song (Bars 0..59)
        for (let sec = 0; sec < baseSections; sec++) {
          const secStart = sec * barMs - 2.0;
          const secEnd = (sec + 1) * barMs - 2.0;
          const palette = SPOOKY_SCALE[sec % SPOOKY_SCALE.length];

          // Skid & Pump notes (d >= 4)
          for (const n of rawNotes) {
            const tMs = Number(n.t);
            const dRaw = Number(n.d);
            const lMs = Number(n.l || 0);
            if (dRaw < 4 || tMs < secStart || tMs >= secEnd) continue;
            const spDir = dRaw % 4;
            const entry = { t: Math.round(tMs), d: spDir + 4, l: Math.round(lMs) };
            if (n.k) entry.k = n.k;
            vNotes.push(entry);
            fallbackSpookyEvents.push({
              time: tMs / 1000,
              dur: Math.max(0.09, lMs > 0 ? lMs / 1000 : 0.13),
              midi: palette[spDir],
              lane: spDir,
              gain: 1.05,
            });
          }

          // BoF notes (d < 4)
          const bofCustom = bofBars.get(sec);
          if (bofCustom) {
            for (const rn of filterForDiff(bofCustom)) {
              vNotes.push({ t: rn.t, d: rn.d, l: rn.l });
              const bev = {
                time: rn.t / 1000,
                dur: Math.max(0.10, rn.l > 0 ? rn.l / 1000 : 0.14),
                midi: rn.midi,
                lane: rn.d,
                gain: 0.96,
              };
              bobChroEvents.push(bev);
              allBobFallbackEvents.push(bev);
            }
            for (const n of rawNotes) {
              const tMs = Number(n.t);
              if (Number(n.d) < 4 && n.k === 'noanim' && tMs >= secStart && tMs < secEnd) {
                vNotes.push({ t: Math.round(tMs), d: Number(n.d) % 4, l: 0, k: 'noanim' });
              }
            }
          } else {
            for (const n of rawNotes) {
              const tMs = Number(n.t);
              const dRaw = Number(n.d);
              const lMs = Number(n.l || 0);
              if (dRaw >= 4 || tMs < secStart || tMs >= secEnd) continue;
              const dir = dRaw % 4;
              const entry = { t: Math.round(tMs), d: dir, l: Math.round(lMs) };
              if (n.k) entry.k = n.k;
              vNotes.push(entry);
              allBobFallbackEvents.push({
                time: tMs / 1000,
                dur: Math.max(0.09, lMs > 0 ? lMs / 1000 : 0.13),
                midi: palette[dir],
                lane: dir,
                gain: 0.96,
              });
            }
          }
        }

        // 2. Spliced Vocal Reprise (Bars 60..83)
        for (const item of REPRISE_PLAN) {
          const srcStart = item.srcBar * barMs - 2.0;
          const srcEnd = (item.srcBar + 1) * barMs - 2.0;
          const dstStart = item.dstBar * barMs;
          const palette = SPOOKY_SCALE[item.dstBar % SPOOKY_SCALE.length];

          const customSrc = bofBars.get(item.srcBar);
          if (item.role === 'bof' && customSrc) {
            for (const rn of filterForDiff(customSrc)) {
              const relMs = Math.max(0, rn.t - item.srcBar * barMs);
              const tMs = Math.round(dstStart + relMs);
              vNotes.push({ t: tMs, d: rn.d, l: rn.l });
              allBobFallbackEvents.push({
                time: tMs / 1000,
                dur: Math.max(0.09, rn.l > 0 ? rn.l / 1000 : 0.14),
                midi: rn.midi,
                lane: rn.d,
                gain: 0.96,
              });
            }
            continue;
          }

          const srcSlice = rawNotes.filter((n) => Number(n.t) >= srcStart && Number(n.t) < srcEnd && n.k !== 'noanim');
          for (const n of srcSlice) {
            const relMs = Math.max(0, Number(n.t) - item.srcBar * barMs);
            const tMs = Math.round(dstStart + relMs);
            const dRaw = Number(n.d);
            const dir = dRaw % 4;
            const lMs = Math.round(Number(n.l || 0));

            if (item.role === 'spooky' && dRaw >= 4) {
              vNotes.push({ t: tMs, d: dir + 4, l: lMs });
              fallbackSpookyEvents.push({
                time: tMs / 1000,
                dur: Math.max(0.09, lMs > 0 ? lMs / 1000 : 0.14),
                midi: palette[dir],
                lane: dir,
                gain: 1.05,
              });
            } else if (item.role === 'bof' && dRaw < 4) {
              vNotes.push({ t: tMs, d: dir, l: lMs });
              allBobFallbackEvents.push({
                time: tMs / 1000,
                dur: Math.max(0.09, lMs > 0 ? lMs / 1000 : 0.14),
                midi: palette[dir],
                lane: dir,
                gain: 0.96,
              });
            } else if (item.role === 'both') {
              if (dRaw < 4) {
                vNotes.push({ t: tMs, d: dir, l: lMs });
                allBobFallbackEvents.push({ time: tMs / 1000, dur: Math.max(0.09, lMs > 0 ? lMs / 1000 : 0.14), midi: palette[dir], lane: dir, gain: 0.96 });
              } else {
                vNotes.push({ t: tMs, d: dir + 4, l: lMs });
                fallbackSpookyEvents.push({ time: tMs / 1000, dur: Math.max(0.09, lMs > 0 ? lMs / 1000 : 0.14), midi: palette[dir], lane: dir, gain: 1.05 });
              }
            }
          }
        }

        // 3. Bars 84..87 (134.4s -> 140.8s): Spooky Haunted-Mansion Outro!
        // BoF's custom chromatics sing the eerie C-harmonic-minor lullaby melody
        // right alongside the music-box chimes, howling wind, gothic pipe organ & thunder!
        const spookyOutroEvents = [];
        const SPOOKY_OUTRO_BARS = {
          84: [
            { step: 0,  dir: 2, type: 'bell',  freq: 783.99, midi: 67, l: 0 }, // G4
            { step: 2,  dir: 3, type: 'bell',  freq: 987.77, midi: 71, l: 0 }, // B4
            { step: 4,  dir: 1, type: 'bell',  freq: 622.25, midi: 63, l: 0 }, // Eb4
            { step: 6,  dir: 0, type: 'bell',  freq: 523.25, midi: 60, l: 0 }, // C4
            { step: 8,  dir: 2, type: 'bell',  freq: 830.61, midi: 68, l: 0 }, // Ab4
            { step: 10, dir: 1, type: 'bell',  freq: 622.25, midi: 63, l: 0 }, // Eb4
            { step: 12, dir: 3, type: 'organ', freq: 392.00, midi: 67, l: 4 }, // G4 haunted hold
          ],
          85: [
            { step: 0,  dir: 2, type: 'bell',  freq: 783.99,  midi: 67, l: 0 }, // G4
            { step: 2,  dir: 3, type: 'bell',  freq: 1046.50, midi: 72, l: 0 }, // C5
            { step: 4,  dir: 1, type: 'bell',  freq: 622.25,  midi: 63, l: 0 }, // Eb4
            { step: 6,  dir: 0, type: 'bell',  freq: 523.25,  midi: 60, l: 0 }, // C4
            { step: 8,  dir: 1, type: 'bell',  freq: 587.33,  midi: 62, l: 0 }, // D4
            { step: 10, dir: 2, type: 'bell',  freq: 783.99,  midi: 67, l: 0 }, // G4
            { step: 12, dir: 3, type: 'organ', freq: 493.88,  midi: 71, l: 4 }, // B4 eerie hold
          ],
          86: [
            { step: 0,  dir: 3, type: 'bell',  freq: 1046.50, midi: 72, l: 0 }, // C5
            { step: 2,  dir: 2, type: 'bell',  freq: 987.77,  midi: 71, l: 0 }, // B4
            { step: 4,  dir: 1, type: 'bell',  freq: 783.99,  midi: 67, l: 0 }, // G4
            { step: 6,  dir: 0, type: 'bell',  freq: 622.25,  midi: 63, l: 0 }, // Eb4
            { step: 8,  dir: 1, type: 'bell',  freq: 587.33,  midi: 62, l: 0 }, // D4
            { step: 10, dir: 0, type: 'bell',  freq: 523.25,  midi: 60, l: 0 }, // C4
            { step: 12, dir: 2, type: 'bell',  freq: 493.88,  midi: 59, l: 0 }, // B3
            { step: 14, dir: 3, type: 'bell',  freq: 622.25,  midi: 63, l: 0 }, // Eb4
          ],
          87: [
            // BoF sings final sustained C4 note with the haunted pipe-organ & thunderclap!
            { step: 0,  dir: 0, type: 'organ_final', freq: 261.63, midi: 60, l: 8 },
          ],
        };

        for (const [bStr, list] of Object.entries(SPOOKY_OUTRO_BARS)) {
          const bIdx = Number(bStr);
          const s0 = bIdx * barMs;
          for (const ev of filterForDiff(list)) {
            const tMs = Math.round(s0 + ev.step * stepMs);
            const lMs = ev.l > 0 ? Math.round(ev.l * stepMs) : 0;
            vNotes.push({ t: tMs, d: ev.dir, l: lMs });
            spookyOutroEvents.push({
              time: tMs / 1000,
              dur: Math.max(0.22, lMs > 0 ? lMs / 1000 : 0.35),
              type: ev.type,
              freq: ev.freq,
            });
            const bev = {
              time: tMs / 1000,
              dur: Math.max(0.14, lMs > 0 ? lMs / 1000 : 0.19),
              midi: ev.midi,
              lane: ev.dir,
              gain: 1.0,
            };
            bobChroEvents.push(bev);
            allBobFallbackEvents.push(bev);
          }
        }

        vNotes.sort((a, b) => (a.t - b.t) || (a.d - b.d));
        const seenByLane = new Map();
        const cleanVNotes = vNotes.filter((n) => {
          const prevT = seenByLane.get(n.d) ?? -9999;
          if (n.t - prevT < 45) return false;
          seenByLane.set(n.d, n.t);
          return true;
        });

        return { vNotes: cleanVNotes, bobChroEvents, allBobFallbackEvents, fallbackSpookyEvents, spookyOutroEvents };
      };

      const { vNotes: activeVNotes } = buildVsliceChartAndEvents(selectedDiffKey);
      const {
        bobChroEvents: masterBobChroEvents,
        allBobFallbackEvents,
        fallbackSpookyEvents: masterFallbackSpookyEvents,
        spookyOutroEvents: masterSpookyOutroEvents,
      } = buildVsliceChartAndEvents('hard');

      await yieldToBrowser();

      const vSlicePayload = {
        scrollSpeed: spJson?.scrollSpeed || { easy: 1.6, normal: 1.8, hard: 2.4 },
        notes: {
          [selectedDiffKey]: activeVNotes,
        },
      };
      const chart = parseAnyChart(vSlicePayload, spMeta, selectedDiffKey, 'Spookeez', false);
      chart.player1 = charKey;
      chart.player2 = 'spooky';

      await yieldToBrowser();

      window.__secretModMasterAudio.delete('spookeez_bof_v1');
      window.__secretModMasterAudio.delete('spookeez_bof_v2');
      let stems = window.__secretModMasterAudio.get('spookeez_bof_v3');
      if (!stems) stems = await __bofTryLoadLocalFiles('spookeez-bof', 'opp');
      if (!stems) {
        await loadChromaticMidis(ALL_CHRO_MIDIS);
        await yieldToBrowser();

        const fetchAudio = async (paths) => {
          for (const p of paths) {
            try {
              const res = await fetch(p);
              if (res.ok) return await audioCtx.decodeAudioData(await res.arrayBuffer());
            } catch {}
          }
          return null;
        };

        const realBfVox = await fetchAudio(['./songs/spookeez/Voices-bf.ogg', 'songs/spookeez/Voices-bf.ogg']);
        const realSpookyVox = await fetchAudio(['./songs/spookeez/Voices-spooky.ogg', 'songs/spookeez/Voices-spooky.ogg']);
        await yieldToBrowser();

        const sampleRate = realSpookyVox?.sampleRate || realBfVox?.sampleRate || 44100;
        const durationSec = (totalSections * barMs) / 1000 + 1.6; // ~142.4s
        const totalSamples = Math.ceil(durationSec * sampleRate);

        const instBuf = audioCtx.createBuffer(2, totalSamples, sampleRate);
        const instL = instBuf.getChannelData(0);
        const instR = instBuf.getChannelData(1);

        const stepSec = 60 / bpm / 4; // 0.1s at 150 BPM
        const barSec = stepSec * 16;  // 1.6s
        const barSamples = Math.round(barSec * sampleRate);
        const loop4BarSamples = barSamples * 4;

        // C Harmonic Minor Spooky Gothic Progression: Cm -> Ab -> Fm -> G7
        const bassRoots = [65.41, 51.91, 43.65, 49.00];
        const bellRoots = [130.81, 103.83, 87.31, 98.00]; // C3, Ab2, F2, G2 tubular church bells
        const organChords = [
          [261.63, 311.13, 392.00, 523.25], // Cm
          [207.65, 261.63, 311.13, 415.30], // Ab
          [174.61, 207.65, 261.63, 349.23], // Fm
          [196.00, 246.94, 293.66, 392.00], // G7
        ];
        // Baroque C Harmonic Minor Harpsichord Runs (16th-note gothic arpeggios)
        const harpsichordArps = [
          [523.25, 622.25, 783.99, 987.77, 1046.50, 987.77, 783.99, 622.25, 523.25, 493.88, 523.25, 622.25, 783.99, 622.25, 523.25, 392.00],
          [415.30, 523.25, 622.25, 830.61, 1046.50, 830.61, 622.25, 523.25, 415.30, 392.00, 415.30, 523.25, 622.25, 523.25, 415.30, 311.13],
          [349.23, 415.30, 523.25, 698.46, 830.61, 698.46, 523.25, 415.30, 349.23, 311.13, 349.23, 415.30, 523.25, 415.30, 349.23, 261.63],
          [392.00, 493.88, 587.33, 783.99, 987.77, 783.99, 587.33, 493.88, 392.00, 349.23, 392.00, 493.88, 587.33, 622.25, 783.99, 987.77],
        ];
        const spookyCelesta = [523.25, 622.25, 783.99, 987.77, 1046.50, 987.77, 783.99, 622.25];
        const spookyTheremin = [1046.50, 987.77, 1046.50, 1244.51, 1174.66, 1046.50, 987.77, 783.99];
        const fastSaw = (ph) => 2 * (ph - Math.floor(ph)) - 1;

        const render4BarSpookyGroove = (mode) => {
          const L = new Float32Array(loop4BarSamples);
          const R = new Float32Array(loop4BarSamples);
          for (let i = 0; i < loop4BarSamples; i++) {
            const t = i / sampleRate;
            const stepFloat = t / stepSec;
            const stepIdx = Math.floor(stepFloat);
            const stepFrac = stepFloat - stepIdx;
            const localBar = Math.floor(stepIdx / 16) % 4;
            const barStep = stepIdx % 16;
            const barTime = (barStep + stepFrac) * stepSec;

            const root = bassRoots[localBar];
            const bellF = bellRoots[localBar];
            const chord = organChords[localBar];
            const harpSeq = harpsichordArps[localBar];

            // 1. Punchy Trap 808 Sub + Octave Glide
            let bass = 0;
            if (mode !== 'intro' && mode !== 'breakdown') {
              const isHit = (barStep === 0 || barStep === 3 || barStep === 6 || barStep === 8 || barStep === 11 || barStep === 14);
              const isGlide = (barStep === 14 || barStep === 15);
              const glideMult = isGlide ? (1.0 + 0.5 * stepFrac) : ((barStep === 6) ? 2.0 : 1.0);
              const env = isHit ? Math.exp(-stepFrac * 0.72) : 0.36;
              bass = Math.tanh((Math.sin(2 * Math.PI * root * glideMult * t) * 1.7 + fastSaw(root * glideMult * t) * 0.28)) * 0.54 * env;
            } else {
              bass = Math.sin(2 * Math.PI * root * t) * 0.34 * Math.exp(-((barStep + stepFrac) / 16) * 0.9);
            }

            // 2. Cathedral Tubular Church Bell Tolling on Downbeats (Chorus & Breakdown)
            let churchBell = 0;
            if (mode === 'chorus' || mode === 'breakdown') {
              const bEnv = Math.min(1, barTime / 0.008) * Math.exp(-barTime * 1.75);
              const bellTone = Math.sin(2 * Math.PI * bellF * t) * 0.55
                + Math.sin(2 * Math.PI * (bellF * 2.0) * t) * 0.30
                + Math.sin(2 * Math.PI * (bellF * 2.76) * t) * 0.22 * Math.exp(-barTime * 3.2)
                + Math.sin(2 * Math.PI * (bellF * 4.07) * t) * 0.12 * Math.exp(-barTime * 4.5);
              churchBell = bellTone * bEnv * (mode === 'chorus' ? 0.36 : 0.44);
            }

            // 3. Haunted Gothic Pipe Organ Chords
            const isStab = (mode === 'intro' || mode === 'breakdown')
              ? (barStep % 4 === 0)
              : (barStep === 2 || barStep === 6 || barStep === 10 || barStep === 14);
            const stabEnv = isStab ? Math.exp(-stepFrac * 1.55) * (mode === 'chorus' ? 0.34 : 0.25) : 0;
            let oL = 0, oR = 0;
            if (stabEnv > 0.001) {
              const orgA = (fastSaw(chord[0] * t) * 0.45 + Math.sin(2 * Math.PI * chord[1] * t) * 0.65 + fastSaw(chord[2] * t) * 0.4) / 1.5;
              const orgB = (Math.sin(2 * Math.PI * chord[1] * 1.003 * t) * 0.65 + fastSaw(chord[2] * 1.003 * t) * 0.45 + Math.sin(2 * Math.PI * chord[3] * t) * 0.55) / 1.65;
              oL = orgA * stabEnv;
              oR = orgB * stabEnv;
            }

            // 4. Gothic Harpsichord Baroque Counter-Melody (adds huge Halloween energy!)
            let harpL = 0, harpR = 0;
            if (mode === 'verse' || mode === 'chorus') {
              const hf = harpSeq[barStep];
              const hEnv = Math.min(1, stepFrac / 0.03) * Math.exp(-stepFrac * 2.6) * (mode === 'chorus' ? 0.21 : 0.16);
              const pluck = (fastSaw(hf * t) * 0.52 + fastSaw(hf * 2 * t) * 0.30 + Math.sin(2 * Math.PI * hf * t) * 0.35) * hEnv;
              harpL = pluck * (barStep % 2 === 0 ? 1.2 : 0.75);
              harpR = pluck * (barStep % 2 === 0 ? 0.75 : 1.2);
            }

            // 5. Eerie Music-Box Celesta in Intro & Breakdown
            let cel = 0;
            if ((mode === 'intro' || mode === 'breakdown') && barStep % 2 === 0) {
              const cf = spookyCelesta[(Math.floor(barStep / 2) + localBar) % spookyCelesta.length];
              const cEnv = Math.exp(-stepFrac * 2.0) * 0.28;
              cel = (Math.sin(2 * Math.PI * cf * t) + Math.sin(2 * Math.PI * cf * 2.003 * t) * 0.34) * cEnv;
            }

            // 6. Ghostly Pitch-Gliding Theremin Wail in Chorus & Breakdown
            let theremin = 0;
            if (mode === 'chorus' || mode === 'breakdown') {
              const noteIdx = (Math.floor(barStep / 2) + localBar * 2) % spookyTheremin.length;
              const nextIdx = (noteIdx + 1) % spookyTheremin.length;
              const fCur = spookyTheremin[noteIdx];
              const fNext = spookyTheremin[nextIdx];
              const glide = (barStep % 2 === 1 && stepFrac > 0.45) ? ((stepFrac - 0.45) / 0.55) : 0;
              const tf = fCur + (fNext - fCur) * glide;
              const vib = 1.0 + 0.014 * Math.sin(2 * Math.PI * 6.8 * t);
              const thGain = mode === 'breakdown' ? 0.14 : 0.12;
              theremin = (Math.sin(2 * Math.PI * tf * vib * t) * 0.85 + Math.sin(2 * Math.PI * tf * 2 * vib * t) * 0.15) * thGain;
            }

            L[i] = bass + churchBell + oL + harpL + cel * 1.15 + theremin * 0.75;
            R[i] = bass + churchBell + oR + harpR + cel * 0.85 + theremin * 1.25;
          }
          return { L, R };
        };

        const grooveIntro = render4BarSpookyGroove('intro');
        const grooveBreakdown = render4BarSpookyGroove('breakdown');
        const grooveVerse = render4BarSpookyGroove('verse');
        const grooveChorus = render4BarSpookyGroove('chorus');
        await yieldToBrowser();

        for (let bar = 0; bar < totalSections; bar += 4) {
          if (bar >= 84) continue; // Bars 84..87 are the Spooky Haunted-Mansion Outro!
          const dstStart = bar * barSamples;
          const copyLen = Math.min(loop4BarSamples, totalSamples - dstStart);
          if (copyLen <= 0) break;
          const g = (bar < 4)
            ? grooveIntro
            : (((bar >= 36 && bar < 44) || (bar >= 76 && bar < 80))
              ? grooveBreakdown
              : (((bar >= 20 && bar < 36) || (bar >= 52 && bar < 60) || (bar >= 68 && bar < 76) || (bar >= 80 && bar < 84)) ? grooveChorus : grooveVerse));
          instL.set(g.L.subarray(0, copyLen), dstStart);
          instR.set(g.R.subarray(0, copyLen), dstStart);
        }

        // Loud, Punchy Trap / Electro Drum Kit + Spooky Thunderclaps
        let rng = 0x5900CEE2;
        const nextRand = () => {
          rng = (Math.imul(1664525, rng) + 1013904223) >>> 0;
          return (rng / 2147483648) - 1;
        };
        const makeDrum = (durSec, fn) => {
          const len = Math.ceil(durSec * sampleRate);
          const arr = new Float32Array(len);
          for (let i = 0; i < len; i++) arr[i] = fn(i / sampleRate, nextRand());
          return arr;
        };
        const kickSample = makeDrum(0.24, (t) => Math.sin(2 * Math.PI * (180 * Math.exp(-t * 44) + 46) * t) * 1.05 * Math.exp(-t * 10));
        const snareSample = makeDrum(0.18, (t, n) => (n * 0.85 * Math.exp(-t * 22) + Math.sin(2 * Math.PI * (245 * Math.exp(-t * 22) + 130) * t) * 0.62 * Math.exp(-t * 30)));
        const hatClosed = makeDrum(0.05, (t, n) => n * 0.30 * Math.exp(-t * 70));
        const hatOpen = makeDrum(0.20, (t, n) => n * 0.32 * Math.exp(-t * 16));
        const crashSample = makeDrum(1.35, (t, n) => n * 0.52 * Math.exp(-t * 2.9));
        const thunderBoom = makeDrum(1.8, (t, n) => {
          const rumble = Math.sin(2 * Math.PI * (58 * Math.exp(-t * 2.4) + 32) * t) * 0.65 * Math.exp(-t * 1.8);
          const crack = n * 0.50 * Math.exp(-t * 3.1);
          return rumble + crack;
        });

        const stampHit = (buf, startSec, panL, panR, gain = 1.0) => {
          const s0 = Math.floor(startSec * sampleRate);
          const end = Math.min(totalSamples, s0 + buf.length);
          for (let i = s0, j = 0; i < end; i++, j++) {
            const v = buf[j] * gain;
            instL[i] += v * panL;
            instR[i] += v * panR;
          }
        };

        for (let bar = 0; bar < totalSections; bar++) {
          const b0 = bar * barSec;
          if (bar >= 84) {
            if (bar === 84) {
              stampHit(thunderBoom, b0, 1.15, 0.85, 1.05);
              stampHit(crashSample, b0, 0.85, 1.15, 1.05);
            }
            continue;
          }
          if (bar < 4) {
            if (bar === 0) stampHit(thunderBoom, 0.02, 1.0, 1.0, 0.90);
            if (bar === 3) {
              for (let s = 0; s < 16; s += 2) stampHit(snareSample, b0 + s * stepSec, 0.95, 1.05, 0.35 + (s / 16) * 0.70);
            }
            continue;
          }

          if (bar === 4 || bar === 20 || bar === 36 || bar === 52 || bar === 60 || bar === 68 || bar === 80) {
            stampHit(thunderBoom, b0, 1.08, 0.92, 0.88);
          }

          const isBreakdown = (bar >= 36 && bar < 44) || (bar >= 76 && bar < 80);
          if (isBreakdown) {
            stampHit(kickSample, b0, 1.0, 1.0, 0.95);
            stampHit(snareSample, b0 + 8 * stepSec, 0.95, 1.05, 0.85);
            for (let s = 0; s < 16; s += 4) stampHit(hatClosed, b0 + s * stepSec, 1.12, 0.88, 0.75);
            if (bar === 43 || bar === 79) {
              for (let s = 8; s < 16; s += 2) stampHit(snareSample, b0 + s * stepSec, 0.92, 1.08, 0.50 + ((s - 8) / 8) * 0.55);
            }
            continue;
          }

          if (bar % 4 === 0) stampHit(crashSample, b0, 0.75, 1.15, 1.05);

          const isChorus = (bar >= 20 && bar < 36) || (bar >= 52 && bar < 60) || (bar >= 68 && bar < 76) || (bar >= 80 && bar < 84);
          const kicks = isChorus ? [0, 3, 6, 8, 10, 14] : [0, 3, 8, 11];
          for (const ks of kicks) stampHit(kickSample, b0 + ks * stepSec, 1.0, 1.0, 1.05);

          stampHit(snareSample, b0 + 4 * stepSec, 0.94, 1.06, 1.05);
          stampHit(snareSample, b0 + 12 * stepSec, 0.94, 1.06, 1.05);

          for (let s = 0; s < 16; s++) {
            if (isChorus || s % 2 === 0 || (bar % 2 === 1 && s >= 12)) {
              stampHit(s === 14 ? hatOpen : hatClosed, b0 + s * stepSec, 1.15, 0.82, s % 2 === 0 ? 0.95 : 0.62);
            }
          }
        }

        // =====================================================================
        // Spooky Haunted-Mansion Outro (Bars 84..87, 134.4s -> 140.8s):
        // Howling wind bed + creepy music-box chimes + gothic pipe-organ swells
        // + final thunderclap (with BoF singing along via custom chromatics!)
        // =====================================================================
        const outroStartSample = Math.floor((84 * barSec) * sampleRate);
        const outroLen = totalSamples - outroStartSample;
        if (outroLen > 0) {
          let w1 = 0, w2 = 0;
          for (let j = 0; j < outroLen; j++) {
            const t = j / sampleRate;
            const env = Math.min(1, t / 0.4) * Math.exp(-t * 0.22);
            const n = nextRand() * 0.14;
            w1 = w1 * 0.96 + n * 0.04;
            w2 = w2 * 0.92 + w1 * 0.08;
            const howlFreq = 320 + 95 * Math.sin(2 * Math.PI * 0.35 * t);
            const howl = Math.sin(2 * Math.PI * howlFreq * t) * 0.045 * (0.6 + 0.4 * Math.sin(2 * Math.PI * 0.6 * t));
            instL[outroStartSample + j] += (w2 * 2.2 + howl) * env;
            instR[outroStartSample + j] += (w1 * 2.0 - howl) * env;
          }

          for (const ev of masterSpookyOutroEvents) {
            const s0 = Math.floor(ev.time * sampleRate);
            const durSec = ev.type === 'organ_final' ? 2.8 : (ev.type === 'organ' ? 0.95 : 0.75);
            const len = Math.min(totalSamples - s0, Math.ceil(durSec * sampleRate));
            for (let j = 0; j < len; j++) {
              const t = j / sampleRate;
              let lVal = 0, rVal = 0;
              if (ev.type === 'bell') {
                const env = Math.min(1, t / 0.004) * Math.exp(-t * 4.2);
                const f = ev.freq;
                const bellA = Math.sin(2 * Math.PI * f * t) + Math.sin(2 * Math.PI * f * 2.004 * t) * 0.35 + Math.sin(2 * Math.PI * f * 3.98 * t) * 0.14;
                const bellB = Math.sin(2 * Math.PI * (f * 0.997) * t) + Math.sin(2 * Math.PI * f * 2.0 * t) * 0.32;
                lVal = bellA * env * 0.36;
                rVal = bellB * env * 0.36;
              } else if (ev.type === 'organ') {
                const env = Math.min(1, t / 0.04) * Math.exp(-t * 1.6);
                const f = ev.freq;
                const org = (fastSaw(f * t) * 0.45 + Math.sin(2 * Math.PI * f * 0.5 * t) * 0.65 + fastSaw(f * 1.5 * t) * 0.30) * env * 0.35;
                lVal = org * 1.05;
                rVal = org * 0.95;
              } else {
                const orgEnv = Math.min(1, t / 0.03) * Math.exp(-t * 0.95);
                const cMinor = [130.81, 261.63, 311.13, 392.00, 523.25];
                let chordSum = 0;
                for (const cf of cMinor) {
                  chordSum += fastSaw(cf * t) * 0.24 + Math.sin(2 * Math.PI * cf * t) * 0.32;
                }
                const thunderEnv = Math.exp(-t * 1.85);
                const rumble = Math.sin(2 * Math.PI * (52 * Math.exp(-t * 2.5) + 34) * t) * 0.65 * thunderEnv;
                const crackle = nextRand() * 0.55 * Math.exp(-t * 3.4);
                lVal = (chordSum * orgEnv * 0.40) + rumble + crackle * 1.1;
                rVal = (chordSum * orgEnv * 0.40) + rumble + crackle * 0.9;
              }
              instL[s0 + j] += lVal;
              instR[s0 + j] += rVal;
            }
          }
        }

        // Loud, full-bodied mastering boost
        for (let i = 0; i < totalSamples; i++) {
          const l = instL[i] * 1.65;
          const r = instR[i] * 1.65;
          instL[i] = Math.tanh(l * 1.05) * 0.95;
          instR[i] = Math.tanh(r * 1.05) * 0.95;
        }
        await yieldToBrowser();

        // =====================================================================
        // Vocal Stems:
        // 1. Base song (Bars 0..59) from real Voices-spooky.ogg & Voices-bf.ogg
        // 2. BoF Mix custom riffs in Bars 10-11, 16-19, 32-35 + Spooky Outro Bars 84-87!
        // 3. Real spliced vocal bars from both stems in the Reprise (Bars 60..83)
        // =====================================================================
        const pVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const oVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
        const pVoxData = pVoxBuf.getChannelData(0);
        const oVoxData = oVoxBuf.getChannelData(0);

        const baseEndSample = Math.min(totalSamples, Math.floor((baseSections * barMs / 1000) * sampleRate));
        if (realSpookyVox) {
          const sSrc = realSpookyVox.getChannelData(0);
          oVoxData.set(sSrc.subarray(0, Math.min(baseEndSample, sSrc.length)));
        } else {
          stampChromaticSamples(masterFallbackSpookyEvents, oVoxData, sampleRate, totalSamples, { voiceType: 'spooky' });
        }
        await yieldToBrowser();

        if (realBfVox) {
          const fullBobStem = renderBobfriendFromRealBfStem(realBfVox, 0, (baseSections * barMs) / 1000, 0);
          await yieldToBrowser();
          const copyLen = Math.min(baseEndSample, fullBobStem.length);
          pVoxData.set(fullBobStem.subarray(0, copyLen));

          for (const [wStart, wEnd] of muteBfRanges) {
            const s0 = Math.max(0, Math.floor((wStart - 0.025) * sampleRate));
            const s1 = Math.min(copyLen, Math.ceil((wEnd + 0.025) * sampleRate));
            for (let i = s0; i < s1; i++) {
              const tSec = i / sampleRate;
              if (tSec >= wStart && tSec <= wEnd) {
                pVoxData[i] = 0;
              } else if (tSec < wStart) {
                pVoxData[i] *= Math.max(0, (wStart - tSec) / 0.025);
              } else {
                pVoxData[i] *= Math.max(0, (tSec - wEnd) / 0.025);
              }
            }
          }
          await yieldToBrowser();
          // Stamps both the main BoF Mix riffs AND the Spooky Outro BoF chromatic melody (Bars 84..87)!
          stampChromaticSamples(masterBobChroEvents, pVoxData, sampleRate, totalSamples, { voiceType: 'bobfriend' });
        } else {
          stampChromaticSamples(allBobFallbackEvents, pVoxData, sampleRate, totalSamples, { voiceType: 'bobfriend' });
        }

        // Splice real vocal bars from oVoxData & pVoxData into the Reprise (Bars 60..83)
        const spliceBarAudio = (srcArr, dstArr, srcBar, dstBar, gain = 1.0) => {
          const srcS0 = Math.floor(((srcBar * barMs) / 1000) * sampleRate);
          const dstS0 = Math.floor(((dstBar * barMs) / 1000) * sampleRate);
          const len = Math.min(barSamples, srcArr.length - srcS0, dstArr.length - dstS0);
          if (len <= 0) return;
          const fade = Math.max(1, Math.floor(0.012 * sampleRate));
          for (let j = 0; j < len; j++) {
            const env = Math.min(1, j / fade, (len - 1 - j) / fade);
            dstArr[dstS0 + j] += srcArr[srcS0 + j] * gain * env;
          }
        };

        for (const item of REPRISE_PLAN) {
          if (item.role === 'spooky') {
            spliceBarAudio(oVoxData, oVoxData, item.srcBar, item.dstBar, 1.05);
          } else if (item.role === 'bof') {
            spliceBarAudio(pVoxData, pVoxData, item.srcBar, item.dstBar, 1.02);
          } else if (item.role === 'both') {
            spliceBarAudio(oVoxData, oVoxData, item.srcBar, item.dstBar, 1.05);
            spliceBarAudio(pVoxData, pVoxData, item.srcBar, item.dstBar, 1.02);
          }
        }

        stems = { instBuf, pVoxBuf, oVoxBuf };
        window.__secretModMasterAudio.set('spookeez_bof_v3', stems);
      }

      return { chart, instBuf: stems.instBuf, pVoxBuf: stems.pVoxBuf, oVoxBuf: stems.oVoxBuf, effectiveDiff: selectedDiffKey };
    };

        /* __BOF_DISK_CACHE_AND_SAMPLER_V1__ */
    const __bofOpenDb = () => new Promise((resolve) => {
        if (!window.indexedDB) return resolve(null);
        try {
            const req = indexedDB.open('BofMixAudioCache_v1', 1);
            req.onupgradeneeded = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains('stems')) db.createObjectStore('stems');
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
        } catch { resolve(null); }
    });

    const __bofReadDiskCache = async (cacheKey) => {
        const db = await __bofOpenDb();
        if (!db) return null;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction('stems', 'readonly');
                const req = tx.objectStore('stems').get(cacheKey);
                req.onsuccess = () => {
                    const val = req.result;
                    if (!val || !val.sampleRate || !val.instL || !val.pVox || !val.oVox) return resolve(null);
                    const sr = val.sampleRate;
                    const instBuf = audioCtx.createBuffer(2, val.instL.length, sr);
                    instBuf.getChannelData(0).set(val.instL);
                    instBuf.getChannelData(1).set(val.instR || val.instL);
                    const pVoxBuf = audioCtx.createBuffer(1, val.pVox.length, sr);
                    pVoxBuf.getChannelData(0).set(val.pVox);
                    const oVoxBuf = audioCtx.createBuffer(1, val.oVox.length, sr);
                    oVoxBuf.getChannelData(0).set(val.oVox);
                    resolve({ instBuf, pVoxBuf, oVoxBuf });
                };
                req.onerror = () => resolve(null);
            } catch { resolve(null); }
        });
    };

    const __bofWriteDiskCache = async (cacheKey, stems) => {
        const db = await __bofOpenDb();
        if (!db || !stems) return;
        try {
            const payload = {
                sampleRate: stems.instBuf.sampleRate,
                instL: new Float32Array(stems.instBuf.getChannelData(0)),
                instR: new Float32Array(stems.instBuf.getChannelData(Math.min(1, stems.instBuf.numberOfChannels - 1))),
                pVox: new Float32Array(stems.pVoxBuf.getChannelData(0)),
                oVox: new Float32Array(stems.oVoxBuf.getChannelData(0)),
            };
            const tx = db.transaction('stems', 'readwrite');
            tx.objectStore('stems').put(payload, cacheKey);
        } catch {}
    };

    // Load pre-exported local files from songs/<slug>/ if present
    const __bofTryLoadLocalFiles = async (slug, oppName = 'opponent') => {
        const tryDecode = async (paths) => {
            for (const p of paths) {
                try {
                    const res = await fetch(p);
                    if (res.ok) return await audioCtx.decodeAudioData(await res.arrayBuffer());
                } catch {}
            }
            return null;
        };
        const instBuf = await tryDecode([`./songs/${slug}/Inst.ogg`, `./songs/${slug}/Inst.wav`, `songs/${slug}/Inst.ogg`, `songs/${slug}/Inst.wav`]);
        if (!instBuf) return null;
        const pVoxBuf = await tryDecode([`./songs/${slug}/Voices-bf.ogg`, `./songs/${slug}/Voices-bf.wav`, `songs/${slug}/Voices-bf.ogg`, `songs/${slug}/Voices-bf.wav`]);
        const oVoxBuf = await tryDecode([`./songs/${slug}/Voices-${oppName}.ogg`, `./songs/${slug}/Voices-${oppName}.wav`, `songs/${slug}/Voices-${oppName}.ogg`, `songs/${slug}/Voices-${oppName}.wav`]);
        if (!pVoxBuf || !oVoxBuf) return null;
        return { instBuf, pVoxBuf, oVoxBuf };
    };

    const __bofAudioBufferToWavBlob = (audioBuf) => {
        const numCh = audioBuf.numberOfChannels;
        const sr = audioBuf.sampleRate;
        const len = audioBuf.length;
        const bytesPerSample = 2;
        const blockAlign = numCh * bytesPerSample;
        const dataSize = len * blockAlign;
        const buffer = new ArrayBuffer(44 + dataSize);
        const view = new DataView(buffer);
        const writeStr = (off, str) => { for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i)); };
        writeStr(0, 'RIFF');
        view.setUint32(4, 36 + dataSize, true);
        writeStr(8, 'WAVE');
        writeStr(12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, numCh, true);
        view.setUint32(24, sr, true);
        view.setUint32(28, sr * blockAlign, true);
        view.setUint16(32, blockAlign, true);
        view.setUint16(34, 16, true);
        writeStr(36, 'data');
        view.setUint32(40, dataSize, true);
        const channels = [];
        for (let c = 0; c < numCh; c++) channels.push(audioBuf.getChannelData(c));
        let offset = 44;
        for (let i = 0; i < len; i++) {
            for (let c = 0; c < numCh; c++) {
                const s = Math.max(-1, Math.min(1, channels[c][i]));
                view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
                offset += 2;
            }
        }
        return new Blob([buffer], { type: 'audio/wav' });
    };

    const __bofDownloadBlob = (blob, filename) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 250);
    };

    // Subharmonic-verified pitch detector so vocal grains never lock an octave too high
    const __bofBuildNaturalStemChromatic = (rawSamples, sr, targetRms, maxGrains = 14) => {
        if (!rawSamples || rawSamples.length === 0) return null;
        const sliceLen = Math.round(0.26 * sr);
        const stepScan = Math.round(0.045 * sr);
        const measureRms = (arr) => {
            let sumSq = 0, count = 0;
            for (let i = 0; i < arr.length; i += 8) {
                const v = arr[i];
                if (Math.abs(v) > 0.008) { sumSq += v * v; count++; }
            }
            return count > 0 ? Math.sqrt(sumSq / count) : 0;
        };

        const candidates = [];
        const scanLimit = Math.min(rawSamples.length - sliceLen, Math.round(24 * sr));
        for (let i = Math.round(0.2 * sr); i < scanLimit; i += stepScan * 2) {
            let energy = 0, peak = 0, zcr = 0;
            let prevSign = rawSamples[i] >= 0;
            for (let j = 0; j < sliceLen; j += 8) {
                const v = rawSamples[i + j];
                const a = Math.abs(v);
                energy += v * v;
                if (a > peak) peak = a;
                const s = v >= 0;
                if (s !== prevSign) { zcr++; prevSign = s; }
            }
            const rms = Math.sqrt(energy / (sliceLen / 8));
            if (rms > 0.032 && peak < 0.99) candidates.push({ start: i, rms, zcr });
        }
        candidates.sort((a, b) => b.rms - a.rms);
        if (candidates.length > 48) candidates.length = 48;

        const minLag = Math.floor(sr / 480);
        const maxLag = Math.floor(sr / 110);
        const corrStart = Math.round(0.03 * sr);
        const corrLen = Math.round(0.06 * sr);
        const autoCorrAt = (buf, lag) => {
            if (lag <= 0 || corrStart + corrLen + lag >= buf.length) return -1;
            let dot = 0, nA = 1e-9, nB = 1e-9;
            for (let k = 0; k < corrLen; k += 6) {
                const a = buf[corrStart + k];
                const b = buf[corrStart + k + lag];
                dot += a * b;
                nA += a * a;
                nB += b * b;
            }
            return dot / Math.sqrt(nA * nB);
        };

        const grains = [];
        const minGap = Math.round(0.24 * sr);
        for (let pass = 0; pass < 2 && grains.length < maxGrains; pass++) {
            for (const c of candidates) {
                if (grains.some((g) => Math.abs(g.start - c.start) < minGap)) continue;
                if (pass === 0 && grains.some((g) => Math.abs(g.zcr - c.zcr) < 18) && grains.length < maxGrains - 4) continue;

                const grain = new Float32Array(sliceLen);
                const fade = Math.round(0.012 * sr);
                for (let j = 0; j < sliceLen; j++) {
                    const env = Math.min(1, j / fade, (sliceLen - 1 - j) / fade);
                    grain[j] = rawSamples[c.start + j] * env;
                }
                const gRms = measureRms(grain);
                const scale = (gRms > 1e-5 && targetRms > 1e-5) ? Math.max(0.45, Math.min(2.1, targetRms / gRms)) : 1.05;
                for (let j = 0; j < sliceLen; j++) grain[j] *= scale;

                let bestLag = Math.floor(sr / 261.63);
                let bestCorr = -Infinity;
                for (let lag = minLag; lag <= maxLag; lag++) {
                    const score = autoCorrAt(grain, lag);
                    if (score > bestCorr) { bestCorr = score; bestLag = lag; }
                }
                if (bestLag * 2 <= maxLag && autoCorrAt(grain, bestLag * 2) > bestCorr * 0.86) {
                    bestLag *= 2;
                }
                const detectedMidi = 69 + 12 * Math.log2((sr / bestLag) / 440);
                const safeBaseMidi = Number.isFinite(detectedMidi) ? Math.max(52, Math.min(68, detectedMidi)) : 60;
                grains.push({ start: c.start, zcr: c.zcr, samples: grain, baseMidi: safeBaseMidi });
                if (grains.length >= maxGrains) break;
            }
        }
        grains.sort((a, b) => a.zcr - b.zcr);
        return grains.length > 0 ? grains : null;
    };

    const __bofStampMonophonicChromatic = (events, grains, outArr, sr) => {
        if (!Array.isArray(events) || events.length === 0 || !grains || grains.length === 0) return;
        const sorted = [...events].sort((a, b) => a.time - b.time);
        for (let idx = 0; idx < sorted.length; idx++) {
            const ev = sorted[idx];
            const nextEv = sorted[idx + 1];
            const grain = grains[(ev.lane * 3 + idx) % grains.length];
            const rawRatio = Math.pow(2, (ev.midi - grain.baseMidi) / 12);
            const ratio = Math.max(0.62, Math.min(1.15, rawRatio));

            const s0 = Math.floor(ev.time * sr);
            const rawLen = Math.max(Math.round(0.085 * sr), Math.round(ev.dur * sr));
            const nextS0 = nextEv ? Math.floor(nextEv.time * sr) : outArr.length;
            const targetLen = Math.max(Math.round(0.025 * sr), Math.min(rawLen, nextS0 - s0));

            const gSamples = grain.samples;
            const gLen = gSamples.length;
            const loopStart = Math.floor(gLen * 0.24);
            const loopEnd = Math.floor(gLen * 0.78);
            const loopSpan = Math.max(64, loopEnd - loopStart);
            const atk = Math.round(0.006 * sr);
            const rel = Math.min(Math.round(0.012 * sr), Math.floor(targetLen * 0.35));

            for (let j = 0; j < targetLen; j++) {
                const dstIdx = s0 + j;
                if (dstIdx < 0 || dstIdx >= outArr.length) break;
                let srcPos = j * ratio;
                if (srcPos >= loopEnd) {
                    const over = srcPos - loopStart;
                    const cycle = Math.floor(over / loopSpan);
                    const rem = over % loopSpan;
                    srcPos = (cycle % 2 === 0) ? (loopStart + rem) : (loopEnd - rem);
                }
                const i0 = Math.floor(srcPos);
                const i1 = Math.min(gLen - 1, i0 + 1);
                const frac = srcPos - i0;
                const sample = gSamples[i0] * (1 - frac) + gSamples[i1] * frac;
                const env = Math.min(1, j / atk, (targetLen - 1 - j) / rel);
                outArr[dstIdx] += sample * env * (ev.gain || 1.0);
            }
        }
    };

    // =========================================================================
    // South (BoF Mix) v7 - 165 BPM (Natural Register + Disk Cache + File Loader)
    // =========================================================================
    const generateSouthBofSongPackage = async (...args) => {
        const diff = getDiff(args);
        const selectedDiffKey = diff === 'easy' ? 'easy' : (diff === 'normal' ? 'normal' : 'hard');

        const fetchJsonFirst = async (paths) => {
            for (const p of paths) {
                try {
                    const res = await fetch(p);
                    if (res.ok) return await res.json();
                } catch {}
            }
            return null;
        };

        const [southJson, southMeta] = await Promise.all([
            fetchJsonFirst(['./charts/south-bof/south-bof-chart.json', './charts/south/south-chart.json', 'charts/south/south-chart.json']),
            fetchJsonFirst(['./charts/south-bof/south-bof-metadata.json', './charts/south/south-metadata.json', 'charts/south/south-metadata.json']),
        ]);

        const bpm = Number(southMeta?.timeChanges?.[0]?.bpm) || 165;
        const beatMs = 60000 / bpm;
        const barMs = beatMs * 4;
        const stepMs = beatMs / 4;

        const groupNotesByBar = (notesArr) => {
            const byBar = new Map();
            for (const n of (Array.isArray(notesArr) ? notesArr : [])) {
                const tMs = Number(n.t);
                if (tMs < 0) continue;
                const barIdx = Math.floor((tMs + 1) / barMs);
                if (!byBar.has(barIdx)) byBar.set(barIdx, []);
                byBar.get(barIdx).push({
                    relMs: Math.max(0, tMs - barIdx * barMs),
                    d: Number(n.d),
                    l: Number(n.l || 0),
                    k: n.k || '',
                });
            }
            return byBar;
        };

        const stdNotesByBar = groupNotesByBar(southJson?.notes?.[selectedDiffKey] || southJson?.notes?.hard || []);
        const stdHardByBar = groupNotesByBar(southJson?.notes?.hard || southJson?.notes?.[selectedDiffKey] || []);
        const totalBars = 80;

        const SOLO_DUET_SECTIONS = new Map([
            [30, {
                bof: [
                    { step: 0, dir: 0, midi: 53, l: 0 }, { step: 2, dir: 2, midi: 56, l: 0 },
                    { step: 4, dir: 3, midi: 58, l: 0 }, { step: 6, dir: 1, midi: 56, l: 0 },
                    { step: 8, dir: 3, midi: 60, l: 0 }, { step: 10, dir: 2, midi: 58, l: 0 },
                    { step: 12, dir: 1, midi: 56, l: 0 }, { step: 14, dir: 0, midi: 53, l: 0 },
                ],
                spookyChorus: [
                    { step: 0, dir: 0, midi: 48, l: 3 }, { step: 4, dir: 2, midi: 53, l: 3 },
                    { step: 8, dir: 3, midi: 56, l: 3 }, { step: 12, dir: 1, midi: 53, l: 3 },
                ],
            }],
            [31, {
                bof: [
                    { step: 0, dir: 2, midi: 58, l: 0 }, { step: 2, dir: 1, midi: 56, l: 0 },
                    { step: 4, dir: 0, midi: 55, l: 0 }, { step: 6, dir: 2, midi: 56, l: 0 },
                    { step: 8, dir: 3, midi: 60, l: 0 }, { step: 10, dir: 1, midi: 56, l: 0 },
                    { step: 12, dir: 0, midi: 53, l: 3 },
                ],
                spookyChorus: [
                    { step: 0, dir: 1, midi: 51, l: 3 }, { step: 4, dir: 0, midi: 48, l: 3 },
                    { step: 8, dir: 2, midi: 53, l: 3 }, { step: 12, dir: 0, midi: 48, l: 3 },
                ],
            }],
            [34, {
                bof: [
                    { step: 0, dir: 0, midi: 53, l: 0 }, { step: 1, dir: 1, midi: 55, l: 0 },
                    { step: 2, dir: 2, midi: 56, l: 0 }, { step: 3, dir: 3, midi: 58, l: 0 },
                    { step: 4, dir: 3, midi: 60, l: 0 }, { step: 6, dir: 2, midi: 58, l: 0 },
                    { step: 8, dir: 3, midi: 60, l: 0 }, { step: 10, dir: 1, midi: 56, l: 0 },
                    { step: 12, dir: 0, midi: 53, l: 3 },
                ],
                spookyChorus: [
                    { step: 0, dir: 0, midi: 48, l: 0 }, { step: 4, dir: 2, midi: 53, l: 0 },
                    { step: 6, dir: 1, midi: 51, l: 0 }, { step: 8, dir: 3, midi: 56, l: 2 },
                    { step: 12, dir: 3, midi: 60, l: 3 },
                ],
            }],
            [35, {
                bof: [
                    { step: 0, dir: 3, midi: 60, l: 0 }, { step: 2, dir: 2, midi: 58, l: 0 },
                    { step: 3, dir: 1, midi: 56, l: 0 }, { step: 4, dir: 0, midi: 55, l: 0 },
                    { step: 6, dir: 2, midi: 56, l: 0 }, { step: 8, dir: 3, midi: 60, l: 0 },
                    { step: 10, dir: 1, midi: 56, l: 0 }, { step: 12, dir: 0, midi: 53, l: 3 },
                ],
                spookyChorus: [
                    { step: 0, dir: 3, midi: 56, l: 0 }, { step: 4, dir: 2, midi: 53, l: 0 },
                    { step: 8, dir: 3, midi: 55, l: 0 }, { step: 12, dir: 0, midi: 48, l: 3 },
                ],
            }],
            [64, {
                bof: [
                    { step: 0, dir: 0, midi: 53, l: 0 }, { step: 2, dir: 2, midi: 56, l: 0 },
                    { step: 4, dir: 3, midi: 58, l: 0 }, { step: 6, dir: 3, midi: 60, l: 0 },
                    { step: 8, dir: 2, midi: 58, l: 0 }, { step: 10, dir: 1, midi: 56, l: 0 },
                    { step: 12, dir: 3, midi: 60, l: 0 }, { step: 14, dir: 2, midi: 58, l: 0 },
                ],
                spookyChorus: [
                    { step: 0, dir: 0, midi: 48, l: 3 }, { step: 4, dir: 2, midi: 53, l: 3 },
                    { step: 8, dir: 3, midi: 56, l: 3 }, { step: 12, dir: 3, midi: 60, l: 3 },
                ],
            }],
            [65, {
                bof: [
                    { step: 0, dir: 3, midi: 60, l: 0 }, { step: 1, dir: 2, midi: 58, l: 0 },
                    { step: 2, dir: 1, midi: 56, l: 0 }, { step: 3, dir: 0, midi: 55, l: 0 },
                    { step: 4, dir: 2, midi: 56, l: 0 }, { step: 6, dir: 3, midi: 58, l: 0 },
                    { step: 8, dir: 1, midi: 56, l: 0 }, { step: 10, dir: 0, midi: 55, l: 0 },
                    { step: 12, dir: 3, midi: 60, l: 3 },
                ],
                spookyChorus: [
                    { step: 0, dir: 2, midi: 53, l: 3 }, { step: 4, dir: 1, midi: 51, l: 3 },
                    { step: 8, dir: 1, midi: 53, l: 3 }, { step: 12, dir: 3, midi: 55, l: 3 },
                ],
            }],
            [66, {
                bof: [
                    { step: 0, dir: 2, midi: 56, l: 0 }, { step: 2, dir: 3, midi: 58, l: 0 },
                    { step: 4, dir: 3, midi: 60, l: 0 }, { step: 6, dir: 2, midi: 58, l: 0 },
                    { step: 8, dir: 1, midi: 56, l: 0 }, { step: 10, dir: 0, midi: 55, l: 0 },
                    { step: 12, dir: 2, midi: 56, l: 0 }, { step: 14, dir: 3, midi: 58, l: 0 },
                ],
                spookyChorus: [
                    { step: 0, dir: 1, midi: 51, l: 0 }, { step: 2, dir: 2, midi: 53, l: 0 },
                    { step: 4, dir: 3, midi: 56, l: 2 }, { step: 8, dir: 1, midi: 53, l: 0 },
                    { step: 10, dir: 2, midi: 51, l: 0 }, { step: 12, dir: 0, midi: 48, l: 2 },
                ],
            }],
            [67, {
                bof: [
                    { step: 0, dir: 0, midi: 53, l: 0 }, { step: 2, dir: 2, midi: 56, l: 0 },
                    { step: 4, dir: 3, midi: 58, l: 0 }, { step: 6, dir: 3, midi: 60, l: 0 },
                    { step: 8, dir: 0, midi: 53, l: 6 },
                ],
                spookyChorus: [
                    { step: 0, dir: 0, midi: 48, l: 0 }, { step: 2, dir: 1, midi: 51, l: 0 },
                    { step: 4, dir: 2, midi: 53, l: 0 }, { step: 6, dir: 3, midi: 56, l: 0 },
                    { step: 8, dir: 0, midi: 48, l: 6 },
                ],
            }],
        ]);

        const getBarSpec = (b) => {
            if (b < 4) return { mode: 'intro', type: 'std', srcBar: b };
            if (b < 20) return { mode: 'verse', type: 'std', srcBar: b };
            if (b < 28) return { mode: 'chorus', type: 'std', srcBar: b };
            if (b === 28 || b === 29) return { mode: 'bridge', type: 'spooky_call', srcBar: b - 16 };
            if (b === 30 || b === 31) return { mode: 'bridge', type: 'bof_solo', srcBar: b };
            if (b === 32 || b === 33) return { mode: 'bridge', type: 'spooky_call', srcBar: b - 12 };
            if (b === 34 || b === 35) return { mode: 'bridge', type: 'bof_solo', srcBar: b };
            if (b < 44) return { mode: 'verse', type: 'std', srcBar: b - 8 };
            if (b < 48) return { mode: 'breakdown', type: 'std', srcBar: b - 8 };
            if (b < 52) return { mode: 'verse', type: 'std', srcBar: b - 8 };
            if (b < 64) return { mode: 'chorus', type: 'std', srcBar: 36 + ((b - 52) % 12) };
            if (b < 68) return { mode: 'solo', type: 'bof_solo', srcBar: b };
            if (b < 76) return { mode: 'chorus', type: 'std', srcBar: 44 + (b - 68) };
            return { mode: 'outro', type: 'std', srcBar: 52 + (b - 76) };
        };

        const SOUTH_SCALE = [[53, 56, 60, 63], [49, 53, 56, 60], [51, 55, 58, 63], [48, 53, 56, 60]];

        const buildChartAndEvents = (useHardPool) => {
            const pool = useHardPool ? stdHardByBar : stdNotesByBar;
            const vNotes = [], bobSoloEvents = [], spookyChorusEvents = [], allBobFallbackEvents = [], allSpookyFallbackEvents = [];
            const filterDiff = (arr) => {
                if (useHardPool || selectedDiffKey === 'hard') return arr;
                if (selectedDiffKey === 'easy') return arr.filter((_, idx) => idx % 2 === 0);
                return arr.filter((_, idx) => idx % 2 === 0 || idx === arr.length - 1);
            };
            for (let b = 0; b < totalBars; b++) {
                const spec = getBarSpec(b);
                const barStartMs = b * barMs;
                const palette = SOUTH_SCALE[b % SOUTH_SCALE.length];
                if (spec.type === 'bof_solo') {
                    const soloSpec = SOLO_DUET_SECTIONS.get(b);
                    for (const st of filterDiff(soloSpec.bof)) {
                        const tMs = Math.round(barStartMs + st.step * stepMs);
                        const lMs = st.l > 0 ? Math.round(st.l * stepMs) : 0;
                        vNotes.push({ t: tMs, d: st.dir, l: lMs });
                        const ev = { time: tMs / 1000, dur: Math.max(0.11, lMs > 0 ? lMs / 1000 : 0.14), midi: st.midi, lane: st.dir, gain: 1.0 };
                        bobSoloEvents.push(ev);
                        allBobFallbackEvents.push(ev);
                    }
                    for (const st of soloSpec.spookyChorus) {
                        const tMs = Math.round(barStartMs + st.step * stepMs);
                        const lMs = st.l > 0 ? Math.round(st.l * stepMs) : 0;
                        vNotes.push({ t: tMs, d: st.dir + 4, l: lMs });
                        const sev = { time: tMs / 1000, dur: Math.max(0.12, lMs > 0 ? lMs / 1000 : 0.16), midi: st.midi, lane: st.dir, gain: 1.0 };
                        spookyChorusEvents.push(sev);
                        allSpookyFallbackEvents.push(sev);
                    }
                } else {
                    const barNotes = pool.get(spec.srcBar) || [];
                    for (const n of barNotes) {
                        if (spec.type === 'spooky_call' && n.d < 4) continue;
                        const tMs = Math.round(barStartMs + n.relMs);
                        const entry = { t: tMs, d: n.d, l: n.l };
                        if (n.k) entry.k = n.k;
                        vNotes.push(entry);
                        if (n.k === 'noanim') continue;
                        const dir = n.d % 4;
                        if (n.d >= 4) allSpookyFallbackEvents.push({ time: tMs / 1000, dur: Math.max(0.09, n.l > 0 ? n.l / 1000 : 0.13), midi: palette[dir], lane: dir, gain: 1.0 });
                        else allBobFallbackEvents.push({ time: tMs / 1000, dur: Math.max(0.09, n.l > 0 ? n.l / 1000 : 0.13), midi: palette[dir], lane: dir, gain: 1.0 });
                    }
                }
            }
            vNotes.sort((a, b) => (a.t - b.t) || (a.d - b.d));
            const seenByLane = new Map();
            const cleanVNotes = vNotes.filter((n) => {
                const prevT = seenByLane.get(n.d) ?? -9999;
                if (n.t - prevT < 42) return false;
                seenByLane.set(n.d, n.t);
                return true;
            });
            return { vNotes: cleanVNotes, bobSoloEvents, spookyChorusEvents, allBobFallbackEvents, allSpookyFallbackEvents };
        };

        const { vNotes: activeVNotes } = buildChartAndEvents(false);
        const { bobSoloEvents: masterBobSoloEvents, spookyChorusEvents: masterSpookyChorusEvents, allBobFallbackEvents, allSpookyFallbackEvents } = buildChartAndEvents(true);

        const vSlicePayload = { scrollSpeed: { easy: 1.85, normal: 2.15, hard: 2.55 }, notes: { [selectedDiffKey]: activeVNotes } };
        const chart = parseAnyChart(vSlicePayload, null, selectedDiffKey, 'South', false);
        chart.player1 = charKey;
        chart.player2 = 'spooky';
        chart.stage = 'halloween';

        const cacheId = 'south_bof_v7';
        let stems = window.__secretModMasterAudio.get(cacheId);
        if (!stems) stems = await __bofTryLoadLocalFiles('south-bof', 'opp');
        if (!stems) stems = await __bofReadDiskCache(cacheId);

        if (!stems) {
            await loadChromaticMidis(ALL_CHRO_MIDIS);
            const fetchAudio = async (paths) => {
                for (const p of paths) {
                    try {
                        const res = await fetch(p);
                        if (res.ok) return await audioCtx.decodeAudioData(await res.arrayBuffer());
                    } catch {}
                }
                return null;
            };
            const [stdBfVox, stdSpookyVox] = await Promise.all([
                fetchAudio(['./songs/south/Voices-bf.ogg', 'songs/south/Voices-bf.ogg']),
                fetchAudio(['./songs/south/Voices-spooky.ogg', 'songs/south/Voices-spooky.ogg']),
            ]);

            const sampleRate = stdBfVox?.sampleRate || stdSpookyVox?.sampleRate || 44100;
            const barSec = barMs / 1000;
            const stepSec = barSec / 16;
            const barSamples = Math.round(barSec * sampleRate);
            const loop4BarSamples = barSamples * 4;
            const totalSamples = Math.ceil((totalBars * barSec + 1.2) * sampleRate);

            const instBuf = audioCtx.createBuffer(2, totalSamples, sampleRate);
            const instL = instBuf.getChannelData(0);
            const instR = instBuf.getChannelData(1);

            const applyBiquad = (buf, type, cutoff, q) => {
                const w0 = (2 * Math.PI * cutoff) / sampleRate;
                const cosW = Math.cos(w0);
                const alpha = Math.sin(w0) / (2 * q);
                let b0, b1, b2, a0, a1, a2;
                if (type === 'lowpass') { b0 = (1 - cosW) * 0.5; b1 = 1 - cosW; b2 = (1 - cosW) * 0.5; a0 = 1 + alpha; a1 = -2 * cosW; a2 = 1 - alpha; }
                else if (type === 'highpass') { b0 = (1 + cosW) * 0.5; b1 = -(1 + cosW); b2 = (1 + cosW) * 0.5; a0 = 1 + alpha; a1 = -2 * cosW; a2 = 1 - alpha; }
                else { b0 = alpha; b1 = 0; b2 = -alpha; a0 = 1 + alpha; a1 = -2 * cosW; a2 = 1 - alpha; }
                b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
                let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
                for (let i = 0; i < buf.length; i++) {
                    const x0 = buf[i];
                    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
                    x2 = x1; x1 = x0; y2 = y1; y1 = y0;
                    buf[i] = y0;
                }
                return buf;
            };

            let seed = 1352665871;
            const nextNoise = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return (seed / 2147483648) - 1; };

            const kickBuf = (() => {
                const out = new Float32Array(Math.ceil(0.19 * sampleRate));
                let ph = 0;
                for (let i = 0; i < out.length; i++) {
                    const t = i / sampleRate;
                    ph += (2 * Math.PI * (48 + 92 * Math.exp(-t * 36))) / sampleRate;
                    out[i] = Math.sin(ph) * Math.min(1, t / 0.003) * Math.exp(-t * 14.5) * 0.62;
                }
                return out;
            })();
            const snareBuf = (() => {
                const len = Math.ceil(0.15 * sampleRate);
                const wire = new Float32Array(len);
                for (let i = 0; i < len; i++) { const t = i / sampleRate; wire[i] = nextNoise() * Math.min(1, t / 0.002) * Math.exp(-t * 25); }
                applyBiquad(wire, 'bandpass', 1850, 1.35);
                const out = new Float32Array(len);
                let ph = 0;
                for (let i = 0; i < len; i++) {
                    const t = i / sampleRate;
                    ph += (2 * Math.PI * (122 + 78 * Math.exp(-t * 28))) / sampleRate;
                    out[i] = Math.sin(ph) * Math.min(1, t / 0.002) * Math.exp(-t * 24) * 0.34 + wire[i] * 0.56;
                }
                return out;
            })();
            const makeHat = (dur, dec, cut, g) => {
                const out = new Float32Array(Math.ceil(dur * sampleRate));
                for (let i = 0; i < out.length; i++) { const t = i / sampleRate; out[i] = nextNoise() * Math.min(1, t / 0.0015) * Math.exp(-t * dec) * g; }
                return applyBiquad(out, 'highpass', cut, 1.15);
            };
            const hatClosedBuf = makeHat(0.045, 78, 7600, 0.24);
            const hatOpenBuf = makeHat(0.16, 18, 7000, 0.21);
            const rimBuf = (() => {
                const out = new Float32Array(Math.ceil(0.055 * sampleRate));
                for (let i = 0; i < out.length; i++) {
                    const t = i / sampleRate;
                    out[i] = (Math.sin(2 * Math.PI * 830 * t) + 0.55 * Math.sin(2 * Math.PI * 1245 * t)) * Math.min(1, t / 0.0015) * Math.exp(-t * 58) * 0.22;
                }
                return out;
            })();

            const bassRoots = [43.65, 34.65, 38.89, 32.70];
            const epChords = [
                [174.61, 207.65, 261.63, 311.13],
                [138.59, 174.61, 207.65, 261.63],
                [155.56, 196.00, 233.08, 261.63],
                [130.81, 164.81, 196.00, 233.08],
            ];
            const arpNotes = [
                [349.23, 415.30, 523.25, 493.88, 523.25, 622.25, 523.25, 415.30],
                [349.23, 415.30, 523.25, 554.37, 523.25, 415.30, 349.23, 311.13],
                [392.00, 466.16, 523.25, 622.25, 523.25, 466.16, 392.00, 349.23],
                [329.63, 392.00, 466.16, 523.25, 493.88, 466.16, 392.00, 329.63],
            ];
            const leadNotes = [
                [698.46, 0, 830.61, 0, 1046.50, 987.77, 1046.50, 1244.51],
                [1108.73, 0, 1046.50, 0, 830.61, 0, 698.46, 622.25],
                [783.99, 0, 932.33, 0, 1046.50, 1244.51, 1046.50, 932.33],
                [1046.50, 987.77, 932.33, 783.99, 659.25, 0, 698.46, 0],
            ];
            const triWave = (ph) => 4 * Math.abs((ph - Math.floor(ph)) - 0.5) - 1;

            const build4BarPattern = (mode) => {
                const bassMono = new Float32Array(loop4BarSamples);
                const epL = new Float32Array(loop4BarSamples);
                const epR = new Float32Array(loop4BarSamples);
                const arpL = new Float32Array(loop4BarSamples);
                const arpR = new Float32Array(loop4BarSamples);
                const stabPatterns = { intro: [0, 8], outro: [0, 8], breakdown: [0, 6, 12], verse: [0, 3, 6, 10, 12], bridge: [0, 4, 8, 12], chorus: [0, 3, 6, 8, 11, 14], solo: [0, 6, 12] };
                const activeStabs = stabPatterns[mode] || stabPatterns.verse;

                for (let bar = 0; bar < 4; bar++) {
                    const root = bassRoots[bar], chord = epChords[bar], arp = arpNotes[bar], lead = leadNotes[bar], barOffset = bar * barSamples;
                    for (let step = 0; step < 16; step++) {
                        const isHit = (mode === 'intro' || mode === 'outro' || mode === 'breakdown') ? (step === 0 || step === 6 || step === 8 || step === 14) : ((step % 2 === 0) || step === 7 || step === 15);
                        if (!isHit) continue;
                        const s0 = barOffset + Math.round(step * stepSec * sampleRate);
                        const noteLen = Math.min(loop4BarSamples - s0, Math.round((mode === 'breakdown' ? 2.6 : 1.35) * stepSec * sampleRate));
                        const oct = (mode !== 'breakdown' && (step % 4 === 2 || step === 7 || step === 15)) ? 2.0 : 1.0;
                        const freq = root * oct;
                        const gain = (mode === 'intro' || mode === 'outro') ? 0.20 : (mode === 'chorus' ? 0.33 : 0.27);
                        for (let j = 0; j < noteLen; j++) {
                            const t = j / sampleRate;
                            bassMono[s0 + j] += (Math.sin(2 * Math.PI * freq * t) * 0.78 + triWave(freq * 2 * t) * 0.30) * Math.min(1, t / 0.004) * Math.exp(-t * 7.5) * gain;
                        }
                    }
                    for (const step of activeStabs) {
                        const s0 = barOffset + Math.round(step * stepSec * sampleRate);
                        const noteLen = Math.min(loop4BarSamples - s0, Math.round(2.2 * stepSec * sampleRate));
                        const gain = mode === 'chorus' ? 0.12 : 0.10;
                        for (let j = 0; j < noteLen; j++) {
                            const t = j / sampleRate;
                            const env = Math.min(1, t / 0.006) * Math.exp(-t * 6.5);
                            let sumL = 0, sumR = 0;
                            for (let c = 0; c < chord.length; c++) {
                                const fL = chord[c] - 1.1, fR = chord[c] + 1.1;
                                sumL += Math.sin(2 * Math.PI * fL * t) + 0.24 * Math.sin(2 * Math.PI * fL * 2 * t);
                                sumR += Math.sin(2 * Math.PI * fR * t) + 0.24 * Math.sin(2 * Math.PI * fR * 2 * t);
                            }
                            epL[s0 + j] += (sumL / chord.length) * env * gain;
                            epR[s0 + j] += (sumR / chord.length) * env * gain;
                        }
                    }
                    for (let step = 0; step < 16; step += 2) {
                        if ((mode === 'intro' || mode === 'outro') && step % 4 !== 0) continue;
                        const s0 = barOffset + Math.round(step * stepSec * sampleRate);
                        const noteLen = Math.min(loop4BarSamples - s0, Math.round(1.6 * stepSec * sampleRate));
                        const freq = arp[(step / 2) % arp.length] * (mode === 'chorus' ? 2.0 : 1.0);
                        const gain = mode === 'chorus' ? 0.09 : 0.08;
                        for (let j = 0; j < noteLen; j++) {
                            const t = j / sampleRate;
                            const tone = (triWave(freq * t) * 0.65 + Math.sin(2 * Math.PI * freq * 2 * t) * 0.25) * Math.min(1, t / 0.004) * Math.exp(-t * 9.5) * gain;
                            arpL[s0 + j] += tone * (step % 4 === 0 ? 1.15 : 0.72);
                            arpR[s0 + j] += tone * (step % 4 === 0 ? 0.72 : 1.15);
                        }
                        if (mode === 'chorus' || mode === 'bridge') {
                            const lf = lead[(step / 2) % lead.length];
                            if (lf > 0) {
                                const leadLen = Math.min(loop4BarSamples - s0, Math.round(2.1 * stepSec * sampleRate));
                                for (let j = 0; j < leadLen; j++) {
                                    const t = j / sampleRate;
                                    const lTone = (Math.sin(2 * Math.PI * lf * t) * 0.7 + triWave(lf * t) * 0.3) * Math.min(1, t / 0.008) * Math.exp(-t * 6.5) * 0.068;
                                    arpL[s0 + j] += lTone * 0.85;
                                    arpR[s0 + j] += lTone * 1.15;
                                }
                            }
                        }
                    }
                }
                applyBiquad(bassMono, 'lowpass', 360, 0.8);
                applyBiquad(arpL, 'lowpass', 2400, 0.9);
                applyBiquad(arpR, 'lowpass', 2400, 0.9);
                const outL = new Float32Array(loop4BarSamples), outR = new Float32Array(loop4BarSamples);
                for (let i = 0; i < loop4BarSamples; i++) { outL[i] = bassMono[i] + epL[i] + arpL[i]; outR[i] = bassMono[i] + epR[i] + arpR[i]; }
                const stampDrum = (drumBuf, barIdx, stepIdx, pL, pR, g = 1.0) => {
                    const s0 = barIdx * barSamples + Math.round(stepIdx * stepSec * sampleRate);
                    const end = Math.min(loop4BarSamples, s0 + drumBuf.length);
                    for (let i = s0, j = 0; i < end; i++, j++) { const v = drumBuf[j] * g; outL[i] += v * pL; outR[i] += v * pR; }
                };
                for (let bar = 0; bar < 4; bar++) {
                    if (mode === 'intro' || mode === 'outro') {
                        stampDrum(kickBuf, bar, 0, 1, 1, 0.65); stampDrum(rimBuf, bar, 6, 1.12, 0.85, 0.80); stampDrum(rimBuf, bar, 14, 0.85, 1.12, 0.80); continue;
                    }
                    if (mode === 'breakdown') {
                        stampDrum(kickBuf, bar, 0, 1, 1, 0.88); stampDrum(kickBuf, bar, 10, 1, 1, 0.78); stampDrum(snareBuf, bar, 8, 0.95, 1.05, 0.90);
                        for (let s = 0; s < 16; s += 4) stampDrum(hatClosedBuf, bar, s, 1.1, 0.88, 0.62);
                        continue;
                    }
                    const kicks = mode === 'chorus' ? [0, 3, 6, 8, 10, 14] : [0, 3, 8, 10, 14];
                    for (const ks of kicks) stampDrum(kickBuf, bar, ks, 1, 1, 0.94);
                    stampDrum(snareBuf, bar, 4, 0.95, 1.05, 0.94); stampDrum(snareBuf, bar, 12, 0.95, 1.05, 0.94);
                    stampDrum(rimBuf, bar, 7, 1.15, 0.82, 0.68); stampDrum(rimBuf, bar, 15, 0.82, 1.15, 0.68);
                    if (bar === 3) { stampDrum(snareBuf, bar, 14, 0.9, 1.1, 0.72); stampDrum(snareBuf, bar, 15, 1.1, 0.9, 0.84); }
                    for (let s = 0; s < 16; s++) if (mode === 'chorus' || s % 2 === 0 || s === 15) stampDrum(s === 14 ? hatOpenBuf : hatClosedBuf, bar, s, 1.12, 0.86, s % 2 === 0 ? 0.90 : 0.58);
                }
                return { L: outL, R: outR };
            };

            const patterns = { intro: build4BarPattern('intro'), verse: build4BarPattern('verse'), chorus: build4BarPattern('chorus'), bridge: build4BarPattern('bridge'), breakdown: build4BarPattern('breakdown'), solo: build4BarPattern('solo'), outro: build4BarPattern('outro') };
            for (let bar = 0; bar < totalBars; bar += 4) {
                const dstStart = bar * barSamples;
                const copyLen = Math.min(loop4BarSamples, totalSamples - dstStart);
                if (copyLen <= 0) break;
                const pat = patterns[getBarSpec(bar).mode] || patterns.verse;
                instL.set(pat.L.subarray(0, copyLen), dstStart);
                instR.set(pat.R.subarray(0, copyLen), dstStart);
            }

            const pVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
            const oVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
            const pVoxData = pVoxBuf.getChannelData(0);
            const oVoxData = oVoxBuf.getChannelData(0);
            const measureRms = (arr) => {
                let sumSq = 0, count = 0;
                for (let i = 0; i < arr.length; i += 8) { const v = arr[i]; if (Math.abs(v) > 0.008) { sumSq += v * v; count++; } }
                return count > 0 ? Math.sqrt(sumSq / count) : 0;
            };
            const copyStemBar = (srcArr, dstArr, srcBar, dstBar) => {
                const s0 = srcBar * barSamples, d0 = dstBar * barSamples;
                const len = Math.min(barSamples, srcArr.length - s0, totalSamples - d0);
                if (len <= 0) return;
                const fade = Math.round(0.012 * sampleRate);
                for (let j = 0; j < len; j++) { const env = Math.min(1, j / fade, (len - 1 - j) / fade); dstArr[d0 + j] += srcArr[s0 + j] * env; }
            };

            if (stdSpookyVox) {
                const src = stdSpookyVox.getChannelData(0);
                for (let b = 0; b < totalBars; b++) { const spec = getBarSpec(b); if (spec.type !== 'bof_solo') copyStemBar(src, oVoxData, spec.srcBar, b); }
                const spookyGrains = __bofBuildNaturalStemChromatic(src, sampleRate, measureRms(src) * 1.15, 14);
                if (spookyGrains) __bofStampMonophonicChromatic(masterSpookyChorusEvents, spookyGrains, oVoxData, sampleRate);
                else stampChromaticSamples(masterSpookyChorusEvents, oVoxData, sampleRate, totalSamples, { voiceType: 'spooky' });
            } else {
                stampChromaticSamples(allSpookyFallbackEvents, oVoxData, sampleRate, totalSamples, { voiceType: 'spooky' });
            }

            if (stdBfVox) {
                const rawBf = stdBfVox.getChannelData(0);
                for (let b = 0; b < totalBars; b++) { const spec = getBarSpec(b); if (spec.type !== 'bof_solo' && spec.type !== 'spooky_call') copyStemBar(rawBf, pVoxData, spec.srcBar, b); }
                processBobfriendSignal(pVoxData, sampleRate);
                const bofGrains = __bofBuildNaturalStemChromatic(pVoxData, sampleRate, (measureRms(pVoxData) || measureRms(rawBf)) * 1.22, 14);
                if (bofGrains) __bofStampMonophonicChromatic(masterBobSoloEvents, bofGrains, pVoxData, sampleRate);
                else stampChromaticSamples(masterBobSoloEvents, pVoxData, sampleRate, totalSamples, { voiceType: 'bobfriend' });
            } else {
                stampChromaticSamples(allBobFallbackEvents, pVoxData, sampleRate, totalSamples, { voiceType: 'bobfriend' });
            }

            for (let i = 0; i < totalSamples; i++) {
                if (Math.abs(pVoxData[i]) > 0.96) pVoxData[i] = Math.tanh(pVoxData[i]);
                if (Math.abs(oVoxData[i]) > 0.96) oVoxData[i] = Math.tanh(oVoxData[i]);
            }
            stems = { instBuf, pVoxBuf, oVoxBuf };
            await __bofWriteDiskCache(cacheId, stems);
        }

        window.__secretModMasterAudio.set(cacheId, stems);
        return { chart, instBuf: stems.instBuf, pVoxBuf: stems.pVoxBuf, oVoxBuf: stems.oVoxBuf, effectiveDiff: selectedDiffKey };
    };

    // =========================================================================
    // Blammed (BoF Mix) v3 - 165 BPM (88 Bars, Iconic Blammed Lights Climax,
    // Bright Pitch-Detected Pico.wav Chromatic + Unaccompanied BoF Solos)
    // =========================================================================
    const __bofSliceChromaticScaleWav = (audioBuf) => {
        if (!audioBuf) return null;
        const sr = audioBuf.sampleRate;
        const src = audioBuf.getChannelData(0);
        const hop = Math.round(0.01 * sr);
        const win = Math.round(0.025 * sr);

        // Autocorrelation pitch detector (130 Hz C3 .. 784 Hz G5) so every slice gets its true MIDI note
        const minLag = Math.floor(sr / 784);
        const maxLag = Math.floor(sr / 130);
        const detectSliceMidi = (slice) => {
            const cStart = Math.min(Math.round(0.025 * sr), Math.floor(slice.length * 0.15));
            const cLen = Math.min(Math.round(0.07 * sr), slice.length - cStart - maxLag - 2);
            if (cLen <= 32) return 64;
            const autoCorr = (lag) => {
                let dot = 0, nA = 1e-9, nB = 1e-9;
                for (let k = 0; k < cLen; k += 2) {
                    const a = slice[cStart + k];
                    const b = slice[cStart + k + lag];
                    dot += a * b;
                    nA += a * a;
                    nB += b * b;
                }
                return dot / Math.sqrt(nA * nB);
            };
            let bestLag = Math.floor(sr / 330);
            let bestCorr = -Infinity;
            for (let lag = minLag; lag <= maxLag; lag++) {
                const sc = autoCorr(lag);
                if (sc > bestCorr) { bestCorr = sc; bestLag = lag; }
            }
            // Guard against octave-up harmonic lock
            if (bestLag * 2 <= maxLag && autoCorr(bestLag * 2) > bestCorr * 0.88) {
                bestLag *= 2;
            }
            const midi = Math.round(69 + 12 * Math.log2((sr / bestLag) / 440));
            return Number.isFinite(midi) ? Math.max(48, Math.min(79, midi)) : 64;
        };

        const notes = [];
        let inNote = false;
        let noteStart = 0;
        let peakRms = 0;
        const threshOn = 0.024;
        const threshOff = 0.011;
        const minLen = Math.round(0.10 * sr);

        for (let i = 0; i < src.length - win; i += hop) {
            let sum = 0;
            for (let j = 0; j < win; j += 4) {
                const v = src[i + j];
                sum += v * v;
            }
            const rms = Math.sqrt(sum / (win / 4));
            if (!inNote) {
                if (rms > threshOn) {
                    inNote = true;
                    noteStart = Math.max(0, i - Math.round(0.01 * sr));
                    peakRms = rms;
                }
            } else {
                if (rms > peakRms) peakRms = rms;
                if (rms < threshOff && (i - noteStart) >= minLen) {
                    const noteEnd = Math.min(src.length, i + Math.round(0.015 * sr));
                    const slice = src.slice(noteStart, noteEnd);
                    const normGain = peakRms > 1e-4 ? Math.min(2.3, 0.26 / peakRms) : 1.0;
                    const fade = Math.round(0.008 * sr);
                    for (let k = 0; k < slice.length; k++) {
                        const env = Math.min(1, k / fade, (slice.length - 1 - k) / fade);
                        slice[k] *= normGain * env;
                    }
                    const detectedMidi = detectSliceMidi(slice);
                    notes.push({ midi: detectedMidi, samples: slice, sr });
                    inNote = false;
                    peakRms = 0;
                }
            }
        }
        return notes.length >= 6 ? notes : null;
    };

    const __bofStampSlicedScale = (events, scaleNotes, outArr, sr) => {
        if (!Array.isArray(events) || events.length === 0 || !scaleNotes || scaleNotes.length === 0) return;
        const sorted = [...events].sort((a, b) => a.time - b.time);
        for (let idx = 0; idx < sorted.length; idx++) {
            const ev = sorted[idx];
            const nextEv = sorted[idx + 1];

            // Pick closest pitch-detected slice in Pico.wav so ratio stays close to 1.0 (no chipmunk/deep artifacts)
            let best = scaleNotes[0];
            let bestDist = Math.abs(ev.midi - best.midi);
            for (let n = 1; n < scaleNotes.length; n++) {
                const d = Math.abs(ev.midi - scaleNotes[n].midi);
                if (d < bestDist) { bestDist = d; best = scaleNotes[n]; }
            }

            const rawRatio = Math.pow(2, (ev.midi - best.midi) / 12) * (best.sr / sr);
            const ratio = Math.max(0.75, Math.min(1.42, rawRatio));
            const s0 = Math.floor(ev.time * sr);
            const rawLen = Math.max(Math.round(0.08 * sr), Math.round(ev.dur * sr));
            const nextS0 = nextEv ? Math.floor(nextEv.time * sr) : outArr.length;
            const targetLen = Math.max(Math.round(0.028 * sr), Math.min(rawLen, nextS0 - s0));

            const gSamples = best.samples;
            const gLen = gSamples.length;
            const loopStart = Math.floor(gLen * 0.22);
            const loopEnd = Math.floor(gLen * 0.80);
            const loopSpan = Math.max(64, loopEnd - loopStart);
            const atk = Math.round(0.005 * sr);
            const rel = Math.min(Math.round(0.011 * sr), Math.floor(targetLen * 0.35));

            for (let j = 0; j < targetLen; j++) {
                const dstIdx = s0 + j;
                if (dstIdx < 0 || dstIdx >= outArr.length) break;
                let srcPos = j * ratio;
                if (srcPos >= loopEnd) {
                    const over = srcPos - loopStart;
                    const cycle = Math.floor(over / loopSpan);
                    const rem = over % loopSpan;
                    srcPos = (cycle % 2 === 0) ? (loopStart + rem) : (loopEnd - rem);
                }
                const i0 = Math.floor(srcPos);
                const i1 = Math.min(gLen - 1, i0 + 1);
                const frac = srcPos - i0;
                const sample = gSamples[i0] * (1 - frac) + gSamples[i1] * frac;
                const env = Math.min(1, j / atk, (targetLen - 1 - j) / rel);
                outArr[dstIdx] += sample * env * (ev.gain || 1.0);
            }
        }
    };

    const generateBlammedBofSongPackage = async (...args) => {
        const diff = getDiff(args);
        const selectedDiffKey = diff === 'easy' ? 'easy' : (diff === 'normal' ? 'normal' : 'hard');

        const fetchJsonFirst = async (paths) => {
            for (const p of paths) {
                try {
                    const res = await fetch(p);
                    if (res.ok) return await res.json();
                } catch {}
            }
            return null;
        };

        const [blammedJson, blammedMeta] = await Promise.all([
            fetchJsonFirst(['./charts/blammed-bof/blammed-bof-chart.json', './charts/blammed/blammed-chart.json', 'charts/blammed/blammed-chart.json']),
            fetchJsonFirst(['./charts/blammed-bof/blammed-bof-metadata.json', './charts/blammed/blammed-metadata.json', 'charts/blammed/blammed-metadata.json']),
        ]);

        const bpm = Number(blammedMeta?.timeChanges?.[0]?.bpm) || 165;
        const beatMs = 60000 / bpm;
        const barMs = beatMs * 4;
        const stepMs = beatMs / 4;

        const groupNotesByBar = (notesArr) => {
            const byBar = new Map();
            for (const n of (Array.isArray(notesArr) ? notesArr : [])) {
                const tMs = Number(n.t);
                if (tMs < 0) continue;
                const barIdx = Math.floor((tMs + 1) / barMs);
                if (!byBar.has(barIdx)) byBar.set(barIdx, []);
                byBar.get(barIdx).push({
                    relMs: Math.max(0, tMs - barIdx * barMs),
                    d: Number(n.d),
                    l: Number(n.l || 0),
                    k: n.k || '',
                });
            }
            return byBar;
        };

        const stdNotesByBar = groupNotesByBar(blammedJson?.notes?.[selectedDiffKey] || blammedJson?.notes?.hard || []);
        const stdHardByBar = groupNotesByBar(blammedJson?.notes?.hard || blammedJson?.notes?.[selectedDiffKey] || []);
        const totalBars = 88;

        // Custom Sections:
        // - Unaccompanied BoF Solos (picoChorus: []) at Bars 34-35, 38-39, 64-67, 76-77
        // - Iconic "Blammed Lights" Crazy Trading & Octave Duet Climax at Bars 52-63
        // - Finale Octave Duet at Bars 78-79
        // BoF uses MIDI 48..60 (C3..C4); Pico uses bright MIDI 60..74 (C4..D5)
        const BLAMMED_CUSTOM_SECTIONS = new Map([
            // Bridge 1: Unaccompanied BoF Solo #1 (100% by himself)
            [34, {
                bof: [
                    { step: 0, dir: 0, midi: 48, l: 0 }, { step: 2, dir: 2, midi: 51, l: 0 },
                    { step: 4, dir: 3, midi: 55, l: 0 }, { step: 6, dir: 1, midi: 53, l: 0 },
                    { step: 8, dir: 3, midi: 58, l: 0 }, { step: 10, dir: 3, midi: 60, l: 0 },
                    { step: 12, dir: 2, midi: 58, l: 0 }, { step: 14, dir: 1, midi: 55, l: 0 },
                ],
                picoChorus: [],
            }],
            [35, {
                bof: [
                    { step: 0, dir: 2, midi: 56, l: 0 }, { step: 2, dir: 1, midi: 55, l: 0 },
                    { step: 4, dir: 0, midi: 53, l: 0 }, { step: 6, dir: 2, midi: 51, l: 0 },
                    { step: 8, dir: 1, midi: 50, l: 0 }, { step: 10, dir: 2, midi: 51, l: 0 },
                    { step: 12, dir: 0, midi: 48, l: 3 },
                ],
                picoChorus: [],
            }],
            // Bridge 2: Unaccompanied BoF Solo #2 (100% by himself)
            [38, {
                bof: [
                    { step: 0, dir: 0, midi: 48, l: 0 }, { step: 1, dir: 1, midi: 50, l: 0 },
                    { step: 2, dir: 2, midi: 51, l: 0 }, { step: 3, dir: 3, midi: 55, l: 0 },
                    { step: 4, dir: 3, midi: 58, l: 0 }, { step: 6, dir: 3, midi: 60, l: 0 },
                    { step: 8, dir: 2, midi: 58, l: 0 }, { step: 10, dir: 1, midi: 56, l: 0 },
                    { step: 12, dir: 3, midi: 60, l: 3 },
                ],
                picoChorus: [],
            }],
            [39, {
                bof: [
                    { step: 0, dir: 3, midi: 58, l: 0 }, { step: 2, dir: 2, midi: 56, l: 0 },
                    { step: 3, dir: 1, midi: 55, l: 0 }, { step: 4, dir: 0, midi: 53, l: 0 },
                    { step: 6, dir: 2, midi: 51, l: 0 }, { step: 8, dir: 1, midi: 50, l: 0 },
                    { step: 10, dir: 2, midi: 51, l: 0 }, { step: 12, dir: 0, midi: 48, l: 3 },
                ],
                picoChorus: [],
            }],
            // ICONIC "BLAMMED LIGHTS" CRAZY SECTION (Bars 52-63):
            // Bars 52-55: Rapid 16th-note staircase call (Pico bright C4-D5) -> response (BoF C3-C4)
            [52, {
                picoChorus: [
                    { step: 0, dir: 0, midi: 60, l: 0 }, { step: 1, dir: 1, midi: 62, l: 0 },
                    { step: 2, dir: 2, midi: 63, l: 0 }, { step: 3, dir: 3, midi: 67, l: 0 },
                    { step: 4, dir: 2, midi: 63, l: 0 }, { step: 5, dir: 3, midi: 70, l: 0 },
                    { step: 6, dir: 3, midi: 72, l: 0 }, { step: 7, dir: 2, midi: 70, l: 0 },
                ],
                bof: [
                    { step: 8, dir: 0, midi: 48, l: 0 }, { step: 9, dir: 1, midi: 50, l: 0 },
                    { step: 10, dir: 2, midi: 51, l: 0 }, { step: 11, dir: 3, midi: 55, l: 0 },
                    { step: 12, dir: 2, midi: 51, l: 0 }, { step: 13, dir: 3, midi: 58, l: 0 },
                    { step: 14, dir: 3, midi: 60, l: 0 }, { step: 15, dir: 2, midi: 58, l: 0 },
                ],
            }],
            [53, {
                picoChorus: [
                    { step: 0, dir: 3, midi: 72, l: 0 }, { step: 1, dir: 2, midi: 70, l: 0 },
                    { step: 2, dir: 1, midi: 68, l: 0 }, { step: 3, dir: 0, midi: 67, l: 0 },
                    { step: 4, dir: 2, midi: 68, l: 0 }, { step: 5, dir: 3, midi: 70, l: 0 },
                    { step: 6, dir: 3, midi: 72, l: 0 }, { step: 7, dir: 1, midi: 67, l: 0 },
                ],
                bof: [
                    { step: 8, dir: 3, midi: 60, l: 0 }, { step: 9, dir: 2, midi: 58, l: 0 },
                    { step: 10, dir: 1, midi: 56, l: 0 }, { step: 11, dir: 0, midi: 55, l: 0 },
                    { step: 12, dir: 2, midi: 56, l: 0 }, { step: 13, dir: 3, midi: 58, l: 0 },
                    { step: 14, dir: 3, midi: 60, l: 0 }, { step: 15, dir: 1, midi: 55, l: 0 },
                ],
            }],
            [54, {
                picoChorus: [
                    { step: 0, dir: 0, midi: 65, l: 0 }, { step: 1, dir: 2, midi: 68, l: 0 },
                    { step: 2, dir: 3, midi: 72, l: 0 }, { step: 3, dir: 2, midi: 70, l: 0 },
                    { step: 4, dir: 1, midi: 68, l: 0 }, { step: 5, dir: 0, midi: 65, l: 0 },
                    { step: 6, dir: 2, midi: 67, l: 0 }, { step: 7, dir: 3, midi: 70, l: 0 },
                ],
                bof: [
                    { step: 8, dir: 0, midi: 53, l: 0 }, { step: 9, dir: 2, midi: 56, l: 0 },
                    { step: 10, dir: 3, midi: 60, l: 0 }, { step: 11, dir: 2, midi: 58, l: 0 },
                    { step: 12, dir: 1, midi: 56, l: 0 }, { step: 13, dir: 0, midi: 53, l: 0 },
                    { step: 14, dir: 2, midi: 55, l: 0 }, { step: 15, dir: 3, midi: 58, l: 0 },
                ],
            }],
            [55, {
                picoChorus: [
                    { step: 0, dir: 3, midi: 71, l: 0 }, { step: 1, dir: 2, midi: 72, l: 0 },
                    { step: 2, dir: 3, midi: 74, l: 0 }, { step: 3, dir: 2, midi: 72, l: 0 },
                    { step: 4, dir: 1, midi: 71, l: 0 }, { step: 5, dir: 0, midi: 67, l: 0 },
                    { step: 6, dir: 2, midi: 71, l: 0 }, { step: 7, dir: 3, midi: 72, l: 0 },
                ],
                bof: [
                    { step: 8, dir: 3, midi: 59, l: 0 }, { step: 9, dir: 2, midi: 60, l: 0 },
                    { step: 10, dir: 3, midi: 62, l: 0 }, { step: 11, dir: 2, midi: 60, l: 0 },
                    { step: 12, dir: 1, midi: 59, l: 0 }, { step: 13, dir: 0, midi: 55, l: 0 },
                    { step: 14, dir: 2, midi: 59, l: 0 }, { step: 15, dir: 3, midi: 60, l: 0 },
                ],
            }],
            // Bars 56-59: Rapid 1-beat alternating volleys (going crazy!)
            [56, {
                picoChorus: [
                    { step: 0, dir: 0, midi: 60, l: 0 }, { step: 1, dir: 2, midi: 63, l: 0 },
                    { step: 2, dir: 3, midi: 67, l: 0 }, { step: 3, dir: 3, midi: 72, l: 0 },
                    { step: 8, dir: 1, midi: 67, l: 0 }, { step: 9, dir: 2, midi: 70, l: 0 },
                    { step: 10, dir: 3, midi: 72, l: 0 }, { step: 11, dir: 3, midi: 74, l: 0 },
                ],
                bof: [
                    { step: 4, dir: 0, midi: 48, l: 0 }, { step: 5, dir: 2, midi: 51, l: 0 },
                    { step: 6, dir: 3, midi: 55, l: 0 }, { step: 7, dir: 3, midi: 60, l: 0 },
                    { step: 12, dir: 1, midi: 55, l: 0 }, { step: 13, dir: 2, midi: 58, l: 0 },
                    { step: 14, dir: 3, midi: 60, l: 0 }, { step: 15, dir: 3, midi: 62, l: 0 },
                ],
            }],
            [57, {
                picoChorus: [
                    { step: 0, dir: 3, midi: 72, l: 0 }, { step: 1, dir: 2, midi: 70, l: 0 },
                    { step: 2, dir: 1, midi: 68, l: 0 }, { step: 3, dir: 0, midi: 67, l: 0 },
                    { step: 8, dir: 2, midi: 68, l: 0 }, { step: 9, dir: 1, midi: 67, l: 0 },
                    { step: 10, dir: 0, midi: 63, l: 0 }, { step: 11, dir: 0, midi: 60, l: 0 },
                ],
                bof: [
                    { step: 4, dir: 3, midi: 60, l: 0 }, { step: 5, dir: 2, midi: 58, l: 0 },
                    { step: 6, dir: 1, midi: 56, l: 0 }, { step: 7, dir: 0, midi: 55, l: 0 },
                    { step: 12, dir: 2, midi: 56, l: 0 }, { step: 13, dir: 1, midi: 55, l: 0 },
                    { step: 14, dir: 0, midi: 51, l: 0 }, { step: 15, dir: 0, midi: 48, l: 0 },
                ],
            }],
            [58, {
                picoChorus: [
                    { step: 0, dir: 0, midi: 65, l: 0 }, { step: 1, dir: 1, midi: 67, l: 0 },
                    { step: 2, dir: 2, midi: 68, l: 0 }, { step: 3, dir: 3, midi: 72, l: 0 },
                    { step: 8, dir: 3, midi: 74, l: 0 }, { step: 9, dir: 2, midi: 72, l: 0 },
                    { step: 10, dir: 1, midi: 70, l: 0 }, { step: 11, dir: 0, midi: 68, l: 0 },
                ],
                bof: [
                    { step: 4, dir: 0, midi: 53, l: 0 }, { step: 5, dir: 1, midi: 55, l: 0 },
                    { step: 6, dir: 2, midi: 56, l: 0 }, { step: 7, dir: 3, midi: 60, l: 0 },
                    { step: 12, dir: 3, midi: 62, l: 0 }, { step: 13, dir: 2, midi: 60, l: 0 },
                    { step: 14, dir: 1, midi: 58, l: 0 }, { step: 15, dir: 0, midi: 56, l: 0 },
                ],
            }],
            [59, {
                picoChorus: [
                    { step: 0, dir: 2, midi: 71, l: 0 }, { step: 1, dir: 3, midi: 74, l: 0 },
                    { step: 2, dir: 2, midi: 71, l: 0 }, { step: 3, dir: 1, midi: 67, l: 0 },
                    { step: 8, dir: 0, midi: 65, l: 0 }, { step: 9, dir: 1, midi: 67, l: 0 },
                    { step: 10, dir: 2, midi: 71, l: 0 }, { step: 11, dir: 3, midi: 74, l: 0 },
                ],
                bof: [
                    { step: 4, dir: 2, midi: 59, l: 0 }, { step: 5, dir: 3, midi: 62, l: 0 },
                    { step: 6, dir: 2, midi: 59, l: 0 }, { step: 7, dir: 1, midi: 55, l: 0 },
                    { step: 12, dir: 0, midi: 53, l: 0 }, { step: 13, dir: 1, midi: 55, l: 0 },
                    { step: 14, dir: 2, midi: 59, l: 0 }, { step: 15, dir: 3, midi: 62, l: 0 },
                ],
            }],
            // Bars 60-63: FULL OCTAVE DUET CLIMAX (Both singing full 16th-note runs together!)
            [60, {
                bof: [
                    { step: 0, dir: 0, midi: 48, l: 0 }, { step: 1, dir: 1, midi: 50, l: 0 },
                    { step: 2, dir: 2, midi: 51, l: 0 }, { step: 3, dir: 3, midi: 55, l: 0 },
                    { step: 4, dir: 3, midi: 58, l: 0 }, { step: 6, dir: 3, midi: 60, l: 0 },
                    { step: 8, dir: 2, midi: 58, l: 0 }, { step: 9, dir: 1, midi: 56, l: 0 },
                    { step: 10, dir: 2, midi: 58, l: 0 }, { step: 11, dir: 3, midi: 60, l: 0 },
                    { step: 12, dir: 3, midi: 60, l: 0 }, { step: 14, dir: 2, midi: 58, l: 0 },
                ],
                picoChorus: [
                    { step: 0, dir: 0, midi: 60, l: 0 }, { step: 2, dir: 2, midi: 63, l: 0 },
                    { step: 4, dir: 3, midi: 67, l: 0 }, { step: 6, dir: 3, midi: 72, l: 0 },
                    { step: 8, dir: 2, midi: 70, l: 0 }, { step: 10, dir: 2, midi: 70, l: 0 },
                    { step: 12, dir: 3, midi: 72, l: 0 }, { step: 14, dir: 2, midi: 70, l: 0 },
                ],
            }],
            [61, {
                bof: [
                    { step: 0, dir: 3, midi: 60, l: 0 }, { step: 1, dir: 2, midi: 58, l: 0 },
                    { step: 2, dir: 1, midi: 56, l: 0 }, { step: 3, dir: 0, midi: 55, l: 0 },
                    { step: 4, dir: 2, midi: 56, l: 0 }, { step: 5, dir: 3, midi: 58, l: 0 },
                    { step: 6, dir: 3, midi: 60, l: 0 }, { step: 8, dir: 1, midi: 56, l: 0 },
                    { step: 10, dir: 0, midi: 55, l: 0 }, { step: 12, dir: 3, midi: 60, l: 3 },
                ],
                picoChorus: [
                    { step: 0, dir: 3, midi: 72, l: 0 }, { step: 2, dir: 1, midi: 68, l: 0 },
                    { step: 4, dir: 2, midi: 68, l: 0 }, { step: 6, dir: 3, midi: 72, l: 0 },
                    { step: 8, dir: 1, midi: 68, l: 0 }, { step: 10, dir: 0, midi: 67, l: 0 },
                    { step: 12, dir: 3, midi: 72, l: 3 },
                ],
            }],
            [62, {
                bof: [
                    { step: 0, dir: 2, midi: 56, l: 0 }, { step: 1, dir: 3, midi: 58, l: 0 },
                    { step: 2, dir: 3, midi: 60, l: 0 }, { step: 3, dir: 2, midi: 58, l: 0 },
                    { step: 4, dir: 3, midi: 60, l: 0 }, { step: 6, dir: 2, midi: 58, l: 0 },
                    { step: 8, dir: 1, midi: 56, l: 0 }, { step: 9, dir: 0, midi: 55, l: 0 },
                    { step: 10, dir: 0, midi: 53, l: 0 }, { step: 11, dir: 1, midi: 51, l: 0 },
                    { step: 12, dir: 2, midi: 53, l: 0 }, { step: 14, dir: 1, midi: 51, l: 0 },
                ],
                picoChorus: [
                    { step: 0, dir: 2, midi: 68, l: 0 }, { step: 2, dir: 3, midi: 72, l: 0 },
                    { step: 4, dir: 3, midi: 72, l: 2 }, { step: 8, dir: 1, midi: 68, l: 0 },
                    { step: 10, dir: 0, midi: 65, l: 0 }, { step: 12, dir: 2, midi: 65, l: 2 },
                ],
            }],
            [63, {
                bof: [
                    { step: 0, dir: 0, midi: 48, l: 0 }, { step: 1, dir: 1, midi: 50, l: 0 },
                    { step: 2, dir: 2, midi: 51, l: 0 }, { step: 3, dir: 3, midi: 55, l: 0 },
                    { step: 4, dir: 3, midi: 58, l: 0 }, { step: 6, dir: 3, midi: 60, l: 0 },
                    { step: 8, dir: 0, midi: 48, l: 6 },
                ],
                picoChorus: [
                    { step: 0, dir: 0, midi: 60, l: 0 }, { step: 2, dir: 2, midi: 63, l: 0 },
                    { step: 4, dir: 3, midi: 70, l: 0 }, { step: 6, dir: 3, midi: 72, l: 0 },
                    { step: 8, dir: 0, midi: 60, l: 6 },
                ],
            }],
            // Bars 64-67: UNACCOMPANIED CLIMACTIC BoF SOLO #3 (100% by himself!)
            [64, {
                bof: [
                    { step: 0, dir: 0, midi: 48, l: 0 }, { step: 2, dir: 2, midi: 51, l: 0 },
                    { step: 4, dir: 3, midi: 55, l: 0 }, { step: 6, dir: 3, midi: 58, l: 0 },
                    { step: 8, dir: 3, midi: 60, l: 0 }, { step: 9, dir: 2, midi: 58, l: 0 },
                    { step: 10, dir: 1, midi: 56, l: 0 }, { step: 11, dir: 0, midi: 55, l: 0 },
                    { step: 12, dir: 2, midi: 56, l: 0 }, { step: 14, dir: 3, midi: 58, l: 0 },
                ],
                picoChorus: [],
            }],
            [65, {
                bof: [
                    { step: 0, dir: 3, midi: 60, l: 0 }, { step: 1, dir: 2, midi: 58, l: 0 },
                    { step: 2, dir: 1, midi: 56, l: 0 }, { step: 3, dir: 0, midi: 55, l: 0 },
                    { step: 4, dir: 2, midi: 56, l: 0 }, { step: 6, dir: 3, midi: 58, l: 0 },
                    { step: 8, dir: 3, midi: 60, l: 0 }, { step: 10, dir: 2, midi: 58, l: 0 },
                    { step: 12, dir: 1, midi: 56, l: 3 },
                ],
                picoChorus: [],
            }],
            [66, {
                bof: [
                    { step: 0, dir: 0, midi: 53, l: 0 }, { step: 1, dir: 1, midi: 55, l: 0 },
                    { step: 2, dir: 2, midi: 56, l: 0 }, { step: 3, dir: 3, midi: 58, l: 0 },
                    { step: 4, dir: 3, midi: 60, l: 0 }, { step: 6, dir: 2, midi: 58, l: 0 },
                    { step: 8, dir: 1, midi: 56, l: 0 }, { step: 10, dir: 0, midi: 55, l: 0 },
                    { step: 12, dir: 2, midi: 53, l: 0 }, { step: 14, dir: 1, midi: 51, l: 0 },
                ],
                picoChorus: [],
            }],
            [67, {
                bof: [
                    { step: 0, dir: 0, midi: 48, l: 0 }, { step: 2, dir: 2, midi: 51, l: 0 },
                    { step: 4, dir: 3, midi: 55, l: 0 }, { step: 6, dir: 3, midi: 58, l: 0 },
                    { step: 8, dir: 3, midi: 60, l: 6 },
                ],
                picoChorus: [],
            }],
            // Bars 76-77: Unaccompanied BoF Solo Tag #4 (by himself!)
            [76, {
                bof: [
                    { step: 0, dir: 0, midi: 48, l: 0 }, { step: 1, dir: 1, midi: 50, l: 0 },
                    { step: 2, dir: 2, midi: 51, l: 0 }, { step: 3, dir: 3, midi: 55, l: 0 },
                    { step: 4, dir: 3, midi: 58, l: 0 }, { step: 6, dir: 3, midi: 60, l: 0 },
                    { step: 8, dir: 2, midi: 58, l: 0 }, { step: 10, dir: 1, midi: 56, l: 0 },
                    { step: 12, dir: 0, midi: 55, l: 0 }, { step: 14, dir: 2, midi: 56, l: 0 },
                ],
                picoChorus: [],
            }],
            [77, {
                bof: [
                    { step: 0, dir: 3, midi: 58, l: 0 }, { step: 2, dir: 3, midi: 60, l: 0 },
                    { step: 4, dir: 2, midi: 58, l: 0 }, { step: 6, dir: 1, midi: 56, l: 0 },
                    { step: 8, dir: 0, midi: 53, l: 0 }, { step: 10, dir: 2, midi: 55, l: 0 },
                    { step: 12, dir: 3, midi: 60, l: 3 },
                ],
                picoChorus: [],
            }],
            // Bars 78-79: Encore Octave Duet Finale
            [78, {
                bof: [
                    { step: 0, dir: 0, midi: 48, l: 0 }, { step: 2, dir: 2, midi: 51, l: 0 },
                    { step: 4, dir: 3, midi: 55, l: 0 }, { step: 6, dir: 3, midi: 58, l: 0 },
                    { step: 8, dir: 3, midi: 60, l: 0 }, { step: 10, dir: 2, midi: 58, l: 0 },
                    { step: 12, dir: 1, midi: 56, l: 0 }, { step: 14, dir: 0, midi: 55, l: 0 },
                ],
                picoChorus: [
                    { step: 0, dir: 0, midi: 60, l: 0 }, { step: 2, dir: 2, midi: 63, l: 0 },
                    { step: 4, dir: 3, midi: 67, l: 0 }, { step: 6, dir: 3, midi: 70, l: 0 },
                    { step: 8, dir: 3, midi: 72, l: 0 }, { step: 10, dir: 2, midi: 70, l: 0 },
                    { step: 12, dir: 1, midi: 68, l: 0 }, { step: 14, dir: 0, midi: 67, l: 0 },
                ],
            }],
            [79, {
                bof: [
                    { step: 0, dir: 2, midi: 56, l: 0 }, { step: 2, dir: 3, midi: 58, l: 0 },
                    { step: 4, dir: 3, midi: 60, l: 0 }, { step: 6, dir: 2, midi: 58, l: 0 },
                    { step: 8, dir: 0, midi: 48, l: 6 },
                ],
                picoChorus: [
                    { step: 0, dir: 2, midi: 68, l: 0 }, { step: 2, dir: 3, midi: 70, l: 0 },
                    { step: 4, dir: 3, midi: 72, l: 0 }, { step: 6, dir: 2, midi: 70, l: 0 },
                    { step: 8, dir: 0, midi: 60, l: 6 },
                ],
            }],
        ]);

        const getBarSpec = (b) => {
            if (b < 8) return { mode: 'intro', type: 'std', srcBar: b };
            if (b < 24) return { mode: 'verse', type: 'std', srcBar: b };
            if (b < 32) return { mode: 'chorus', type: 'std', srcBar: b };
            if (b === 32 || b === 33) return { mode: 'bridge', type: 'pico_call', srcBar: b - 16 };
            if (b === 34 || b === 35) return { mode: 'solo', type: 'bof_custom', srcBar: b };
            if (b === 36 || b === 37) return { mode: 'bridge', type: 'pico_call', srcBar: b - 12 };
            if (b === 38 || b === 39) return { mode: 'solo', type: 'bof_custom', srcBar: b };
            if (b < 48) return { mode: 'verse', type: 'std', srcBar: b - 8 };
            if (b < 52) return { mode: 'breakdown', type: 'std', srcBar: 32 + (b - 48) };
            if (b < 64) return { mode: 'blammed_lights', type: 'bof_custom', srcBar: b };
            if (b < 68) return { mode: 'solo', type: 'bof_custom', srcBar: b };
            if (b < 76) return { mode: 'chorus', type: 'std', srcBar: 48 + (b - 68) };
            if (b < 80) return { mode: b < 78 ? 'solo' : 'blammed_lights', type: 'bof_custom', srcBar: b };
            if (b < 84) return { mode: 'chorus', type: 'std', srcBar: 56 + (b - 80) };
            return { mode: 'outro', type: 'std', srcBar: 60 + (b - 84) };
        };

        const C_MINOR_BOF_SCALE = [[48, 51, 55, 58], [48, 51, 56, 60], [50, 53, 58, 62], [48, 53, 56, 60]];
        const C_MINOR_PICO_SCALE = [[60, 63, 67, 70], [60, 63, 68, 72], [62, 65, 70, 74], [60, 65, 68, 72]];

        const buildChartAndEvents = (useHardPool) => {
            const pool = useHardPool ? stdHardByBar : stdNotesByBar;
            const vNotes = [], bobSoloEvents = [], picoChorusEvents = [], allBobFallbackEvents = [], allPicoFallbackEvents = [];
            const filterDiff = (arr) => {
                if (useHardPool || selectedDiffKey === 'hard') return arr;
                if (selectedDiffKey === 'easy') return arr.filter((_, idx) => idx % 2 === 0);
                return arr.filter((_, idx) => idx % 2 === 0 || idx === arr.length - 1);
            };
            for (let b = 0; b < totalBars; b++) {
                const spec = getBarSpec(b);
                const barStartMs = b * barMs;
                const bofPal = C_MINOR_BOF_SCALE[b % C_MINOR_BOF_SCALE.length];
                const picoPal = C_MINOR_PICO_SCALE[b % C_MINOR_PICO_SCALE.length];

                if (spec.type === 'bof_custom') {
                    const customSpec = BLAMMED_CUSTOM_SECTIONS.get(b);
                    for (const st of filterDiff(customSpec.bof || [])) {
                        const tMs = Math.round(barStartMs + st.step * stepMs);
                        const lMs = st.l > 0 ? Math.round(st.l * stepMs) : 0;
                        vNotes.push({ t: tMs, d: st.dir, l: lMs });
                        const ev = { time: tMs / 1000, dur: Math.max(0.10, lMs > 0 ? lMs / 1000 : 0.13), midi: st.midi, lane: st.dir, gain: 1.08 };
                        bobSoloEvents.push(ev);
                        allBobFallbackEvents.push(ev);
                    }
                    for (const st of (customSpec.picoChorus || [])) {
                        const tMs = Math.round(barStartMs + st.step * stepMs);
                        const lMs = st.l > 0 ? Math.round(st.l * stepMs) : 0;
                        vNotes.push({ t: tMs, d: st.dir + 4, l: lMs });
                        const pev = { time: tMs / 1000, dur: Math.max(0.10, lMs > 0 ? lMs / 1000 : 0.13), midi: st.midi, lane: st.dir, gain: 1.02 };
                        picoChorusEvents.push(pev);
                        allPicoFallbackEvents.push(pev);
                    }
                } else {
                    const barNotes = pool.get(spec.srcBar) || [];
                    for (const n of barNotes) {
                        if (spec.type === 'pico_call' && n.d < 4) continue;
                        const tMs = Math.round(barStartMs + n.relMs);
                        const entry = { t: tMs, d: n.d, l: n.l };
                        if (n.k) entry.k = n.k;
                        vNotes.push(entry);
                        if (n.k === 'noanim') continue;
                        const dir = n.d % 4;
                        if (n.d >= 4) allPicoFallbackEvents.push({ time: tMs / 1000, dur: Math.max(0.09, n.l > 0 ? n.l / 1000 : 0.13), midi: picoPal[dir], lane: dir, gain: 1.02 });
                        else allBobFallbackEvents.push({ time: tMs / 1000, dur: Math.max(0.09, n.l > 0 ? n.l / 1000 : 0.13), midi: bofPal[dir], lane: dir, gain: 1.08 });
                    }
                }
            }
            vNotes.sort((a, b) => (a.t - b.t) || (a.d - b.d));
            const seenByLane = new Map();
            const cleanVNotes = vNotes.filter((n) => {
                const prevT = seenByLane.get(n.d) ?? -9999;
                if (n.t - prevT < 42) return false;
                seenByLane.set(n.d, n.t);
                return true;
            });
            return { vNotes: cleanVNotes, bobSoloEvents, picoChorusEvents, allBobFallbackEvents, allPicoFallbackEvents };
        };

        const { vNotes: activeVNotes } = buildChartAndEvents(false);
        const { bobSoloEvents: masterBobSoloEvents, picoChorusEvents: masterPicoChorusEvents, allBobFallbackEvents, allPicoFallbackEvents } = buildChartAndEvents(true);

        const vSlicePayload = { scrollSpeed: { easy: 1.95, normal: 2.25, hard: 2.7 }, notes: { [selectedDiffKey]: activeVNotes } };
        const chart = parseAnyChart(vSlicePayload, null, selectedDiffKey, 'Blammed', false);
        chart.player1 = charKey;
        chart.player2 = 'pico';
        chart.stage = 'philly';

        const cacheId = 'blammed_bof_v3';
        let stems = window.__secretModMasterAudio.get(cacheId);
        if (!stems) stems = await __bofTryLoadLocalFiles('blammed-bof', 'opp');
        if (!stems) stems = await __bofReadDiskCache(cacheId);

        if (!stems) {
            await loadChromaticMidis(ALL_CHRO_MIDIS);
            const fetchAudio = async (paths) => {
                for (const p of paths) {
                    try {
                        const res = await fetch(p);
                        if (res.ok) return await audioCtx.decodeAudioData(await res.arrayBuffer());
                    } catch {}
                }
                return null;
            };
            const [stdBfVox, stdPicoVox, picoChroWav] = await Promise.all([
                fetchAudio(['./songs/blammed/Voices-bf.ogg', 'songs/blammed/Voices-bf.ogg']),
                fetchAudio(['./songs/blammed/Voices-pico.ogg', 'songs/blammed/Voices-pico.ogg']),
                fetchAudio(['./sounds/chromatics/Pico.wav', 'sounds/chromatics/Pico.wav']),
            ]);

            const sampleRate = stdBfVox?.sampleRate || stdPicoVox?.sampleRate || 44100;
            const barSec = barMs / 1000;
            const stepSec = barSec / 16;
            const barSamples = Math.round(barSec * sampleRate);
            const loop4BarSamples = barSamples * 4;
            const totalSamples = Math.ceil((totalBars * barSec + 1.2) * sampleRate);

            const instBuf = audioCtx.createBuffer(2, totalSamples, sampleRate);
            const instL = instBuf.getChannelData(0);
            const instR = instBuf.getChannelData(1);

            const applyBiquad = (buf, type, cutoff, q) => {
                const w0 = (2 * Math.PI * cutoff) / sampleRate;
                const cosW = Math.cos(w0);
                const alpha = Math.sin(w0) / (2 * q);
                let b0, b1, b2, a0, a1, a2;
                if (type === 'lowpass') { b0 = (1 - cosW) * 0.5; b1 = 1 - cosW; b2 = (1 - cosW) * 0.5; a0 = 1 + alpha; a1 = -2 * cosW; a2 = 1 - alpha; }
                else if (type === 'highpass') { b0 = (1 + cosW) * 0.5; b1 = -(1 + cosW); b2 = (1 + cosW) * 0.5; a0 = 1 + alpha; a1 = -2 * cosW; a2 = 1 - alpha; }
                else { b0 = alpha; b1 = 0; b2 = -alpha; a0 = 1 + alpha; a1 = -2 * cosW; a2 = 1 - alpha; }
                b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
                let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
                for (let i = 0; i < buf.length; i++) {
                    const x0 = buf[i];
                    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
                    x2 = x1; x1 = x0; y2 = y1; y1 = y0;
                    buf[i] = y0;
                }
                return buf;
            };

            let seed = 987654321;
            const nextNoise = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return (seed / 2147483648) - 1; };

            const kickBuf = (() => {
                const out = new Float32Array(Math.ceil(0.22 * sampleRate));
                let ph = 0;
                for (let i = 0; i < out.length; i++) {
                    const t = i / sampleRate;
                    ph += (2 * Math.PI * (45 + 115 * Math.exp(-t * 36))) / sampleRate;
                    out[i] = Math.sin(ph) * Math.min(1, t / 0.002) * Math.exp(-t * 13.5) * 0.72;
                }
                return out;
            })();
            const snareBuf = (() => {
                const len = Math.ceil(0.16 * sampleRate);
                const wire = new Float32Array(len);
                for (let i = 0; i < len; i++) { const t = i / sampleRate; wire[i] = nextNoise() * Math.min(1, t / 0.0015) * Math.exp(-t * 22); }
                applyBiquad(wire, 'bandpass', 2250, 1.25);
                const out = new Float32Array(len);
                let ph = 0;
                for (let i = 0; i < len; i++) {
                    const t = i / sampleRate;
                    ph += (2 * Math.PI * (145 + 98 * Math.exp(-t * 32))) / sampleRate;
                    out[i] = Math.sin(ph) * Math.min(1, t / 0.0018) * Math.exp(-t * 22) * 0.38 + wire[i] * 0.66;
                }
                return out;
            })();
            const makeHat = (dur, dec, cut, g) => {
                const out = new Float32Array(Math.ceil(dur * sampleRate));
                for (let i = 0; i < out.length; i++) { const t = i / sampleRate; out[i] = nextNoise() * Math.min(1, t / 0.001) * Math.exp(-t * dec) * g; }
                return applyBiquad(out, 'highpass', cut, 1.15);
            };
            const hatClosedBuf = makeHat(0.04, 85, 8000, 0.27);
            const hatOpenBuf = makeHat(0.17, 17, 7200, 0.24);
            const rimBuf = (() => {
                const out = new Float32Array(Math.ceil(0.048 * sampleRate));
                for (let i = 0; i < out.length; i++) {
                    const t = i / sampleRate;
                    out[i] = (Math.sin(2 * Math.PI * 980 * t) + 0.55 * Math.sin(2 * Math.PI * 1470 * t)) * Math.min(1, t / 0.001) * Math.exp(-t * 64) * 0.25;
                }
                return out;
            })();

            // Blammed C-Minor Philly Synth-Bass & Lead Progression (Cm -> Ab -> Fm -> G)
            const bassRoots = [32.70, 51.91, 43.65, 49.00];
            const padChords = [
                [130.81, 155.56, 196.00, 233.08],
                [103.83, 130.81, 155.56, 196.00],
                [130.81, 174.61, 207.65, 261.63],
                [123.47, 146.83, 174.61, 196.00],
            ];
            const arpNotes = [
                [261.63, 311.13, 392.00, 523.25, 466.16, 392.00, 311.13, 261.63],
                [207.65, 261.63, 311.13, 415.30, 392.00, 311.13, 261.63, 207.65],
                [174.61, 207.65, 261.63, 349.23, 392.00, 349.23, 261.63, 207.65],
                [196.00, 246.94, 293.66, 392.00, 466.16, 392.00, 293.66, 246.94],
            ];
            // Iconic Blammed high-energy synth lead melody
            const leadNotes = [
                [523.25, 622.25, 783.99, 1046.50, 932.33, 783.99, 622.25, 587.33],
                [622.25, 523.25, 415.30, 523.25, 622.25, 830.61, 783.99, 622.25],
                [698.46, 830.61, 1046.50, 932.33, 830.61, 698.46, 622.25, 587.33],
                [587.33, 698.46, 783.99, 987.77, 1174.66, 987.77, 783.99, 698.46],
            ];
            const triWave = (ph) => 4 * Math.abs((ph - Math.floor(ph)) - 0.5) - 1;
            const sawWave = (ph) => 2 * (ph - Math.floor(ph)) - 1;

            const build4BarPattern = (mode) => {
                const bassMono = new Float32Array(loop4BarSamples);
                const epL = new Float32Array(loop4BarSamples);
                const epR = new Float32Array(loop4BarSamples);
                const arpL = new Float32Array(loop4BarSamples);
                const arpR = new Float32Array(loop4BarSamples);
                const stabPatterns = {
                    intro: [0, 8],
                    outro: [0, 8],
                    breakdown: [0, 6, 12],
                    verse: [0, 3, 6, 10, 12],
                    bridge: [0, 4, 8, 12],
                    chorus: [0, 3, 6, 8, 11, 14],
                    blammed_lights: [0, 2, 4, 6, 8, 10, 12, 14],
                    solo: [0, 8],
                };
                const activeStabs = stabPatterns[mode] || stabPatterns.verse;

                for (let bar = 0; bar < 4; bar++) {
                    const root = bassRoots[bar], chord = padChords[bar], arp = arpNotes[bar], lead = leadNotes[bar], barOffset = bar * barSamples;

                    // Bassline: driving 16th-note octave bounce in blammed_lights; clean supportive bass in solo
                    for (let step = 0; step < 16; step++) {
                        let isHit = false;
                        if (mode === 'blammed_lights') isHit = true;
                        else if (mode === 'solo' || mode === 'intro' || mode === 'outro' || mode === 'breakdown') isHit = (step === 0 || step === 6 || step === 8 || step === 14);
                        else isHit = (step === 0 || step === 2 || step === 3 || step === 6 || step === 8 || step === 10 || step === 11 || step === 14);
                        if (!isHit) continue;

                        const s0 = barOffset + Math.round(step * stepSec * sampleRate);
                        const noteLen = Math.min(loop4BarSamples - s0, Math.round((mode === 'blammed_lights' ? 0.95 : (mode === 'solo' ? 2.2 : 1.25)) * stepSec * sampleRate));
                        const oct = (mode === 'blammed_lights') ? ((step % 2 === 1) ? 2.0 : 1.0) : ((mode !== 'breakdown' && mode !== 'solo' && (step === 3 || step === 6 || step === 11 || step === 14)) ? 2.0 : 1.0);
                        const freq = root * oct;
                        const gain = (mode === 'blammed_lights') ? 0.40 : ((mode === 'solo' || mode === 'intro' || mode === 'outro') ? 0.24 : (mode === 'chorus' ? 0.38 : 0.32));
                        for (let j = 0; j < noteLen; j++) {
                            const t = j / sampleRate;
                            bassMono[s0 + j] += (Math.sin(2 * Math.PI * freq * t) * 0.72 + sawWave(freq * 2 * t) * 0.28) * Math.min(1, t / 0.003) * Math.exp(-t * 7.8) * gain;
                        }
                    }

                    // Synth Stabs
                    for (const step of activeStabs) {
                        const s0 = barOffset + Math.round(step * stepSec * sampleRate);
                        const noteLen = Math.min(loop4BarSamples - s0, Math.round((mode === 'blammed_lights' ? 1.4 : 2.0) * stepSec * sampleRate));
                        const gain = mode === 'blammed_lights' ? 0.135 : (mode === 'solo' ? 0.075 : (mode === 'chorus' ? 0.13 : 0.11));
                        for (let j = 0; j < noteLen; j++) {
                            const t = j / sampleRate;
                            const env = Math.min(1, t / 0.005) * Math.exp(-t * 7.0);
                            let sumL = 0, sumR = 0;
                            for (let c = 0; c < chord.length; c++) {
                                const fL = chord[c] - 1.3, fR = chord[c] + 1.3;
                                sumL += Math.sin(2 * Math.PI * fL * t) + 0.30 * triWave(fL * 2 * t);
                                sumR += Math.sin(2 * Math.PI * fR * t) + 0.30 * triWave(fR * 2 * t);
                            }
                            epL[s0 + j] += (sumL / chord.length) * env * gain;
                            epR[s0 + j] += (sumR / chord.length) * env * gain;
                        }
                    }

                    // 16th-Note Philly Arp & Neon Lead (full 16th-note frenzy in blammed_lights; light space in solo)
                    const arpStepInc = (mode === 'blammed_lights' || mode === 'breakdown') ? 1 : 2;
                    for (let step = 0; step < 16; step += arpStepInc) {
                        if ((mode === 'intro' || mode === 'outro' || mode === 'solo') && step % 4 !== 0) continue;
                        const s0 = barOffset + Math.round(step * stepSec * sampleRate);
                        const noteLen = Math.min(loop4BarSamples - s0, Math.round((arpStepInc === 1 ? 0.95 : 1.55) * stepSec * sampleRate));
                        const octMult = (mode === 'blammed_lights' && step % 2 === 1) ? 2.0 : (mode === 'chorus' ? 2.0 : 1.0);
                        const freq = arp[step % arp.length] * octMult;
                        const gain = mode === 'blammed_lights' ? 0.105 : (mode === 'solo' ? 0.055 : (mode === 'chorus' ? 0.10 : 0.088));
                        for (let j = 0; j < noteLen; j++) {
                            const t = j / sampleRate;
                            const tone = (triWave(freq * t) * 0.62 + sawWave(freq * t) * 0.26) * Math.min(1, t / 0.0025) * Math.exp(-t * 10.5) * gain;
                            arpL[s0 + j] += tone * (step % 2 === 0 ? 1.18 : 0.70);
                            arpR[s0 + j] += tone * (step % 2 === 0 ? 0.70 : 1.18);
                        }

                        if (step % 2 === 0 && (mode === 'blammed_lights' || mode === 'chorus' || mode === 'bridge')) {
                            const lf = lead[(step / 2) % lead.length];
                            if (lf > 0) {
                                const leadLen = Math.min(loop4BarSamples - s0, Math.round(1.9 * stepSec * sampleRate));
                                const lGain = mode === 'blammed_lights' ? 0.095 : 0.072;
                                for (let j = 0; j < leadLen; j++) {
                                    const t = j / sampleRate;
                                    const lTone = (Math.sin(2 * Math.PI * lf * t) * 0.65 + sawWave(lf * t) * 0.28) * Math.min(1, t / 0.005) * Math.exp(-t * 6.5) * lGain;
                                    arpL[s0 + j] += lTone * 0.85;
                                    arpR[s0 + j] += lTone * 1.15;
                                }
                            }
                        }
                    }
                }

                applyBiquad(bassMono, 'lowpass', mode === 'blammed_lights' ? 520 : 420, 0.9);
                applyBiquad(arpL, 'lowpass', mode === 'blammed_lights' ? 3600 : 2800, 0.9);
                applyBiquad(arpR, 'lowpass', mode === 'blammed_lights' ? 3600 : 2800, 0.9);

                const outL = new Float32Array(loop4BarSamples), outR = new Float32Array(loop4BarSamples);
                for (let i = 0; i < loop4BarSamples; i++) { outL[i] = bassMono[i] + epL[i] + arpL[i]; outR[i] = bassMono[i] + epR[i] + arpR[i]; }

                const stampDrum = (drumBuf, barIdx, stepIdx, pL, pR, g = 1.0) => {
                    const s0 = barIdx * barSamples + Math.round(stepIdx * stepSec * sampleRate);
                    const end = Math.min(loop4BarSamples, s0 + drumBuf.length);
                    for (let i = s0, j = 0; i < end; i++, j++) { const v = drumBuf[j] * g; outL[i] += v * pL; outR[i] += v * pR; }
                };

                for (let bar = 0; bar < 4; bar++) {
                    if (mode === 'intro' || mode === 'outro') {
                        stampDrum(kickBuf, bar, 0, 1, 1, 0.72); stampDrum(rimBuf, bar, 6, 1.12, 0.85, 0.85); stampDrum(rimBuf, bar, 14, 0.85, 1.12, 0.85); continue;
                    }
                    if (mode === 'breakdown') {
                        // Pre-drop snare build-up before Blammed Lights!
                        stampDrum(kickBuf, bar, 0, 1, 1, 0.92); stampDrum(kickBuf, bar, 8, 1, 1, 0.88);
                        if (bar >= 2) {
                            for (let s = 0; s < 16; s += (bar === 3 ? 1 : 2)) {
                                stampDrum(snareBuf, bar, s, 0.95, 1.05, 0.42 + (s / 16) * 0.45);
                            }
                        } else {
                            stampDrum(snareBuf, bar, 8, 0.95, 1.05, 0.92);
                        }
                        continue;
                    }
                    if (mode === 'solo') {
                        // Stripped-back pocket breakbeat so unaccompanied BoF solo shines clearly
                        stampDrum(kickBuf, bar, 0, 1, 1, 0.90); stampDrum(kickBuf, bar, 10, 1, 1, 0.82);
                        stampDrum(snareBuf, bar, 4, 0.95, 1.05, 0.90); stampDrum(snareBuf, bar, 12, 0.95, 1.05, 0.90);
                        for (let s = 0; s < 16; s += 2) stampDrum(s === 14 ? hatOpenBuf : hatClosedBuf, bar, s, 1.1, 0.88, 0.68);
                        continue;
                    }
                    const kicks = (mode === 'blammed_lights' || mode === 'chorus') ? [0, 3, 6, 8, 10, 11, 14] : [0, 3, 7, 10, 11, 14];
                    for (const ks of kicks) stampDrum(kickBuf, bar, ks, 1, 1, mode === 'blammed_lights' ? 1.05 : 0.98);
                    stampDrum(snareBuf, bar, 4, 0.95, 1.05, 1.0); stampDrum(snareBuf, bar, 12, 0.95, 1.05, 1.0);
                    stampDrum(rimBuf, bar, 9, 1.15, 0.82, 0.72); stampDrum(rimBuf, bar, 15, 0.82, 1.15, 0.72);
                    if (bar === 3 || mode === 'blammed_lights') {
                        stampDrum(snareBuf, bar, 14, 0.9, 1.1, 0.78); stampDrum(snareBuf, bar, 15, 1.1, 0.9, 0.92);
                    }
                    for (let s = 0; s < 16; s++) {
                        if (mode === 'blammed_lights' || mode === 'chorus' || s % 2 === 0 || s === 15) {
                            stampDrum(s === 14 ? hatOpenBuf : hatClosedBuf, bar, s, 1.12, 0.86, s % 2 === 0 ? 0.96 : 0.66);
                        }
                    }
                }
                return { L: outL, R: outR };
            };

            const patterns = {
                intro: build4BarPattern('intro'),
                verse: build4BarPattern('verse'),
                chorus: build4BarPattern('chorus'),
                bridge: build4BarPattern('bridge'),
                breakdown: build4BarPattern('breakdown'),
                blammed_lights: build4BarPattern('blammed_lights'),
                solo: build4BarPattern('solo'),
                outro: build4BarPattern('outro'),
            };

            for (let bar = 0; bar < totalBars; bar += 4) {
                const dstStart = bar * barSamples;
                const copyLen = Math.min(loop4BarSamples, totalSamples - dstStart);
                if (copyLen <= 0) break;
                const pat = patterns[getBarSpec(bar).mode] || patterns.verse;
                instL.set(pat.L.subarray(0, copyLen), dstStart);
                instR.set(pat.R.subarray(0, copyLen), dstStart);
            }

            const pVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
            const oVoxBuf = audioCtx.createBuffer(1, totalSamples, sampleRate);
            const pVoxData = pVoxBuf.getChannelData(0);
            const oVoxData = oVoxBuf.getChannelData(0);
            const copyStemBar = (srcArr, dstArr, srcBar, dstBar) => {
                const s0 = srcBar * barSamples, d0 = dstBar * barSamples;
                const len = Math.min(barSamples, srcArr.length - s0, totalSamples - d0);
                if (len <= 0) return;
                const fade = Math.round(0.012 * sampleRate);
                for (let j = 0; j < len; j++) { const env = Math.min(1, j / fade, (len - 1 - j) / fade); dstArr[d0 + j] += srcArr[s0 + j] * env; }
            };

            // Opponent (Pico): Original Voices-pico bars + pitch-detected Pico.wav chromatic scale for bright climax/duets
            const picoScaleNotes = __bofSliceChromaticScaleWav(picoChroWav);
            if (stdPicoVox) {
                const src = stdPicoVox.getChannelData(0);
                for (let b = 0; b < totalBars; b++) {
                    const spec = getBarSpec(b);
                    if (spec.type !== 'bof_custom') copyStemBar(src, oVoxData, spec.srcBar, b);
                }
                if (picoScaleNotes) __bofStampSlicedScale(masterPicoChorusEvents, picoScaleNotes, oVoxData, sampleRate);
                else stampChromaticSamples(masterPicoChorusEvents, oVoxData, sampleRate, totalSamples, { voiceType: 'pico' });
            } else if (picoScaleNotes) {
                __bofStampSlicedScale(allPicoFallbackEvents, picoScaleNotes, oVoxData, sampleRate);
            } else {
                stampChromaticSamples(allPicoFallbackEvents, oVoxData, sampleRate, totalSamples, { voiceType: 'pico' });
            }

            // Player (Bobfriend): Voices-bf bars + REGULAR BoF chromatic (BF_48..BF_63) for solos & Blammed Lights!
            if (stdBfVox) {
                const rawBf = stdBfVox.getChannelData(0);
                for (let b = 0; b < totalBars; b++) {
                    const spec = getBarSpec(b);
                    if (spec.type !== 'bof_custom' && spec.type !== 'pico_call') copyStemBar(rawBf, pVoxData, spec.srcBar, b);
                }
                processBobfriendSignal(pVoxData, sampleRate);
                stampChromaticSamples(masterBobSoloEvents, pVoxData, sampleRate, totalSamples, { voiceType: 'bobfriend' });
            } else {
                stampChromaticSamples(allBobFallbackEvents, pVoxData, sampleRate, totalSamples, { voiceType: 'bobfriend' });
            }

            for (let i = 0; i < totalSamples; i++) {
                if (Math.abs(pVoxData[i]) > 0.96) pVoxData[i] = Math.tanh(pVoxData[i]);
                if (Math.abs(oVoxData[i]) > 0.96) oVoxData[i] = Math.tanh(oVoxData[i]);
            }
            stems = { instBuf, pVoxBuf, oVoxBuf };
            await __bofWriteDiskCache(cacheId, stems);
        }

        window.__secretModMasterAudio.set(cacheId, stems);
        return { chart, instBuf: stems.instBuf, pVoxBuf: stems.pVoxBuf, oVoxBuf: stems.oVoxBuf, effectiveDiff: selectedDiffKey };
    };
    // Export rendered BoF Mix WAV stems + V-Slice JSON charts as downloadable files
    window.exportBofMixFiles = async function exportBofMixFiles(songSlug = 'blammed-bof') {
        const specs = {
            'south-bof': { opp: 'spooky', fn: generateSouthBofSongPackage },
            'blammed-bof': { opp: 'pico', fn: generateBlammedBofSongPackage },
        };
        const target = specs[songSlug];
        if (!target) throw new Error(`Unknown BoF song slug: ${songSlug}. Use 'south-bof' or 'blammed-bof'.`);
        const pkg = await target.fn('hard');
        __bofDownloadBlob(__bofAudioBufferToWavBlob(pkg.instBuf), `${songSlug}-Inst.wav`);
        __bofDownloadBlob(__bofAudioBufferToWavBlob(pkg.pVoxBuf), `${songSlug}-Voices-bf.wav`);
        __bofDownloadBlob(__bofAudioBufferToWavBlob(pkg.oVoxBuf), `${songSlug}-Voices-${target.opp}.wav`);
        const metaJson = JSON.stringify({ songName: pkg.chart.songName || songSlug, timeChanges: [{ t: 0, bpm: 165 }] }, null, 2);
        __bofDownloadBlob(new Blob([metaJson], { type: 'application/json' }), `${songSlug}-metadata.json`);
        console.log(`Exported ${songSlug} WAV stems & metadata! Place them in songs/${songSlug}/ as Inst.wav, Voices-bf.wav, and Voices-${target.opp}.wav.`);
    };
    window.exportModAudio = async function exportModAudio(onlySlug = null) {
      const generators = {
        '8-bit': () => generate8BitSongPackage('hard'),
        '8-bit-erect': () => generate8BitErectSongPackage('erect'),
        'hd': () => generateHdSongPackage('hard'),
        'hd-erect': () => generateHdErectSongPackage('erect'),
        '4k': () => generate4kSongPackage('hard'),
        'bopeebo-bof': () => generateBopeeboBofSongPackage('hard'),
        'fresh-bof': () => generateFreshBofSongPackage('hard'),
        'dadbattle-bof': () => generateDadbattleBofSongPackage('hard'),
        'spookeez-bof': () => generateSpookeezBofSongPackage('hard'),
        'south-bof': () => generateSouthBofSongPackage('hard'),
        'blammed-bof': () => generateBlammedBofSongPackage('hard'),
        'out-funked': () => generateOutFunkedSongPackage('hard'),
      };
      const encodeWav = (audioBuffer) => {
        const samples = audioBuffer.getChannelData(0); const sr = audioBuffer.sampleRate;
        const buf = new ArrayBuffer(44 + samples.length * 2); const view = new DataView(buf);
        const str = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
        str(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
        view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
        view.setUint32(24, sr, true); view.setUint32(28, sr * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
        str(36, 'data'); view.setUint32(40, samples.length * 2, true);
        for (let i = 0; i < samples.length; i++) {
          const s = Math.max(-1, Math.min(1, samples[i]));
          view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
        }
        return new Blob([buf], { type: 'audio/wav' });
      };
      const downloadBlob = (blob, name) => {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
      };
      for (const [slug, gen] of Object.entries(generators)) { if (onlySlug && slug !== onlySlug) continue;
        const pkg = await gen();
        downloadBlob(encodeWav(pkg.instBuf), `${slug}_Inst.wav`);
        downloadBlob(encodeWav(pkg.pVoxBuf), `${slug}_Voices-bf.wav`);
        downloadBlob(encodeWav(pkg.oVoxBuf), `${slug}_Voices-opp.wav`);
      }
      return 'Exported stems for 8-Bit, 8-Bit (Erect), HD, HD (Erect), 4K, and Bopeebo (BoF Mix)!';
    };

    const registerModSong = (songMeta, addToFreeplayList = true) => {
      const catIdx = SONG_CATALOG.findIndex((s) => s.id === songMeta.id);
      if (catIdx >= 0) SONG_CATALOG[catIdx] = songMeta;
      else SONG_CATALOG.push(songMeta);

      if (addToFreeplayList) {
        const fpIdx = FREEPLAY_ITEMS.findIndex((s) => s.id === songMeta.id);
        if (fpIdx >= 0) FREEPLAY_ITEMS[fpIdx] = { ...songMeta, isRandom: false };
        else FREEPLAY_ITEMS.push({ ...songMeta, isRandom: false });
      }
    };

    const metaBase = { week: 1, album: 'FNF OST VOL 1', stage: 'stage', bf: 'boyfriend', gf: 'gf', opp: charKey, voiceOpp: 'bf', hasErect: false, hasPico: false, difficulties: ['Easy', 'Normal', 'Hard'] };

    registerModSong({
      ...metaBase,
      id: `secret_mod_${modSlug}_bopeebo_bof`,
      title: 'Bopeebo (BoF Mix)',
      bf: charKey,
      opp: 'dad',
      voiceOpp: 'dad',
      bofMix: true,
      customModGenerator: generateBopeeboBofSongPackage,
    }, true);

    registerModSong({
      ...metaBase,
      id: `secret_mod_${modSlug}_dadbattle_bof`,
      title: 'Dadbattle (BoF Mix)',
      bf: charKey,
      opp: 'dad',
      voiceOpp: 'dad',
      bofMix: true,
      customModGenerator: generateDadbattleBofSongPackage,
    }, true);

    registerModSong({
      ...metaBase,
      id: `secret_mod_${modSlug}_spookeez_bof`,
      title: 'Spookeez (BoF Mix)',
      stage: 'halloween',
      bf: charKey,
      opp: 'spooky',
      voiceOpp: 'spooky',
      bofMix: true,
      customModGenerator: generateSpookeezBofSongPackage,
    }, true);

    registerModSong({
      ...metaBase,
      id: `secret_mod_${modSlug}_south_bof`,
      title: 'South (BoF Mix)',
      stage: 'halloween',
      bf: charKey,
      opp: 'spooky',
      voiceOpp: 'spooky',
      bofMix: true,
      customModGenerator: generateSouthBofSongPackage,
    }, true);

    registerModSong({
      ...metaBase,
      id: `secret_mod_${modSlug}_blammed_bof`,
      title: 'Blammed (BoF Mix)',
      stage: 'philly',
      bf: charKey,
      opp: 'pico',
      voiceOpp: 'pico',
      bofMix: true,
      customModGenerator: generateBlammedBofSongPackage,
    }, true);

        const generateOutFunkedErectSongPackage = async (difficultyName = 'erect') => {
      const diff = String(difficultyName || 'erect').toLowerCase() === 'nightmare' ? 'nightmare' : 'erect';
      const chartFile = diff === 'nightmare'
        ? 'out-funked-erect-chart-nightmare.json'
        : 'out-funked-erect-chart-erect.json';
      const tryJson = async (paths) => {
        for (const p of paths) {
          try {
            const res = await fetch(p);
            if (res.ok) return await res.json();
          } catch {}
        }
        return null;
      };

      window.__outFunkedErectChartCache = window.__outFunkedErectChartCache || new Map();
      let cachedChart = window.__outFunkedErectChartCache.get(diff);
      if (!cachedChart) {
        const rawChart = await tryJson([
          `./charts/out-funked-erect/${chartFile}`,
          `charts/out-funked-erect/${chartFile}`,
        ]);
        if (!rawChart) throw new Error(`Missing chart file: ./charts/out-funked-erect/${chartFile}`);
        const metaJson = await tryJson([
          './charts/out-funked-erect/out-funked-erect-metadata.json',
          'charts/out-funked-erect/out-funked-erect-metadata.json',
        ]);
        cachedChart = { rawChart, metaJson };
        window.__outFunkedErectChartCache.set(diff, cachedChart);
      }

      const chart = parseAnyChart(cachedChart.rawChart, cachedChart.metaJson, diff, 'Out-Funked (Erect)', true);
      chart.events = [];
      chart.superBfSwapMs = Math.round(64 * 4 * (60000 / 155));

      if (!loadedCharCache.has('super-bf') && !window.__superBfLoadPromise) {
        window.__superBfLoadPromise = ensureCharacterLoaded('super-bf')
          .catch(() => null)
          .finally(() => { window.__superBfLoadPromise = null; });
      }

      window.__secretModMasterAudio = window.__secretModMasterAudio || new Map();
      const cacheKey = 'out-funked-erect-v1';
      let stems = window.__secretModMasterAudio.get(cacheKey);
      if (!stems && audioCtx) {
        if (!window.__outFunkedErectLocalPromise) {
          window.__outFunkedErectLocalPromise = __bofTryLoadLocalFiles('out-funked-erect', 'opp')
            .then((res) => {
              if (res) {
                console.log('[Out-Funked Erect] Loaded local .ogg/.wav stems!');
                window.__secretModMasterAudio.set(cacheKey, res);
              }
              return res;
            })
            .catch(() => null);
        }
        stems = await window.__outFunkedErectLocalPromise;
        if (!stems) window.__outFunkedErectLocalPromise = null;
      }
      if (!stems) {
        throw new Error('Missing Out-Funked (Erect) audio stems in ./songs/out-funked-erect/');
      }

      return { chart, instBuf: stems.instBuf, pVoxBuf: stems.pVoxBuf, oVoxBuf: stems.oVoxBuf, effectiveDiff: diff };
    };

    const generateOutFunkedSongPackage = async (difficultyName = 'hard') => {
      const diff = String(difficultyName || 'hard').toLowerCase();
      if (diff === 'erect' || diff === 'nightmare') {
        return generateOutFunkedErectSongPackage(diff);
      }
      const bpm = 165;
      const beatSec = 60 / bpm;
      const stepSec = beatSec / 4;
      const stepMs = stepSec * 1000;
      const totalSections = 112; // ~2:43 + tail (~2:45 total)
      const superSwapBar = 64;   // ~93.09s drop: Dm -> Em + Super BF
      const totalDuration = totalSections * 4 * beatSec + 2.5;

      // Chord palette: 0=Dm7, 1=Bbmaj7, 2=Gm7, 3=A7 | Bridge: 4=Bb, 5=C, 6=Dm, 7=A7
      const baseBass = [38, 34, 31, 33, 34, 36, 38, 33];
      const baseChords = [
        [50, 53, 57, 60], // Dm7
        [46, 50, 53, 57], // Bbmaj7
        [43, 46, 50, 53], // Gm7
        [45, 49, 52, 55], // A7 (C# leading tone)
        [46, 50, 53, 58], // Bb
        [48, 52, 55, 60], // C
        [50, 53, 57, 62], // Dm
        [45, 49, 52, 55], // A7
      ];

      const getHarmony = (sec) => {
        const clampedSec = Math.min(sec, totalSections - 1);
        const isSuper = clampedSec >= superSwapBar;
        const keyShift = isSuper ? 2 : 0;
        const isBridge = (clampedSec >= 48 && clampedSec < 64) || (clampedSec >= 96 && clampedSec < 104);
        const chordId = isBridge ? (4 + (clampedSec % 4)) : (clampedSec % 4);
        return {
          isSuper,
          keyShift,
          chordId,
          bassMidi: baseBass[chordId] + keyShift,
          chordMidis: baseChords[chordId].map((m) => m + keyShift),
        };
      };

      // Hand-written vocal motifs: [stepIndex, midiNote, sustainSteps]
      const motifs = {
        verse: [
          [[0,62,0],[2,65,0],[3,67,0],[4,69,1],[6,67,0],[8,65,0],[10,62,0],[12,60,1],[14,62,0]],
          [[0,58,0],[2,62,0],[4,65,1],[6,69,0],[8,67,0],[10,65,0],[12,62,2]],
          [[0,67,0],[2,65,0],[3,62,0],[4,58,1],[6,62,0],[8,65,0],[10,67,0],[12,70,2]],
          [[0,69,0],[2,67,0],[4,64,0],[6,61,1],[8,64,0],[10,67,0],[12,69,1],[14,73,1]],
        ],
        chorus: [
          [[0,74,1],[2,72,0],[3,69,0],[4,74,0],[6,72,0],[7,69,0],[8,67,0],[10,69,0],[12,65,1],[14,69,0]],
          [[0,70,1],[2,69,0],[4,65,0],[6,70,0],[7,69,0],[8,74,1],[10,70,0],[12,69,2]],
          [[0,67,0],[1,69,0],[2,70,1],[4,74,0],[6,70,0],[8,67,0],[10,65,0],[12,62,1],[14,67,0]],
          [[0,69,0],[2,73,0],[4,76,1],[6,73,0],[8,69,0],[10,67,0],[12,64,0],[13,67,0],[14,73,1]],
        ],
        fast: [
          [[0,62,0],[1,65,0],[2,67,0],[3,69,0],[4,72,0],[5,69,0],[6,67,0],[7,65,0],[8,74,0],[9,72,0],[10,69,0],[11,67,0],[12,65,0],[13,67,0],[14,69,0],[15,72,0]],
          [[0,70,0],[1,69,0],[2,65,0],[3,62,0],[4,70,0],[5,74,0],[6,70,0],[7,69,0],[8,65,0],[9,67,0],[10,69,0],[11,70,0],[12,74,1],[14,70,0],[15,69,0]],
          [[0,67,0],[1,70,0],[2,74,0],[3,70,0],[4,67,0],[5,65,0],[6,62,0],[7,65,0],[8,67,0],[9,69,0],[10,70,0],[11,74,0],[12,72,0],[13,70,0],[14,69,0],[15,67,0]],
          [[0,69,0],[1,73,0],[2,76,0],[3,73,0],[4,69,0],[5,67,0],[6,64,0],[7,61,0],[8,64,0],[9,67,0],[10,69,0],[11,73,0],[12,76,0],[13,73,0],[14,69,0],[15,73,0]],
        ],
        bridge: [
          [[0,70,3],[4,69,2],[8,65,3],[12,62,2]],
          [[0,72,3],[4,74,2],[8,76,3],[12,72,2]],
          [[0,74,3],[4,72,1],[6,69,2],[8,74,2],[12,77,3]],
          [[0,76,2],[4,73,2],[8,69,2],[12,73,0],[13,74,0],[14,76,1]],
        ],
        intro: [
          [[0,62,2],[8,65,2],[12,69,2]],
          [[0,62,2],[4,65,0],[6,69,1],[8,67,2]],
          [[0,67,2],[4,65,0],[6,62,1],[12,67,2]],
          [[0,69,2],[8,73,2],[12,73,0],[14,76,1]],
        ],
        outro: [
          [[0,74,6],[8,72,2],[12,69,3]],
          [[0,70,4],[6,74,2],[8,70,4],[12,69,3]],
          [[0,67,2],[4,70,2],[8,74,4],[12,72,3]],
          [[0,69,2],[4,73,2],[8,76,4],[12,73,3]],
        ],
      };

      const pickLane = (midi, state) => {
        let lane = state.lane;
        if (state.midi < 0) {
          lane = midi % 4;
        } else if (midi > state.midi) {
          lane = (state.lane === 2) ? 3 : 2;
        } else if (midi < state.midi) {
          lane = (state.lane === 1) ? 0 : 1;
        } else {
          lane = (state.lane + 1) % 4;
        }
        state.midi = midi;
        state.lane = lane;
        return lane;
      };

      const allowNoteForDiff = (step, sustain, isChorusOrClimax, idx) => {
        if (diff === 'hard') return true;
        if (diff === 'normal') return (step % 2 === 0) || (isChorusOrClimax && (step === 3 || step === 7 || step === 15) && idx % 2 === 0);
        return (step % 4 === 0) || (sustain >= 2 && step % 2 === 0);
      };

      const rawSections = [];
      const masterBfEvents = [];
      const masterOppEvents = [];
      const bfLaneState = { midi: -1, lane: 0 };
      const oppLaneState = { midi: -1, lane: 1 };

      for (let sec = 0; sec < totalSections; sec++) {
        const h = getHarmony(sec);
        const baseStep = sec * 16;
        const secNotes = [];
        let oppSings = false;
        let bfSings = false;
        let bank = motifs.verse;
        let bankIdx = h.chordId % 4;
        let isDuet = false;
        let oppOctave = -12;
        let isHigh = false;

        if (sec === 111) {
          // Final ending chord hit
          const bfHit = 74 + h.keyShift;
          const oppHit = 62 + h.keyShift;
          const endMs = baseStep * stepMs;
          const endLenMs = 12 * stepMs;
          masterBfEvents.push({ time: baseStep * stepSec, dur: 12 * stepSec, midi: bfHit, lane: 2, gain: 0.96 });
          masterOppEvents.push({ time: baseStep * stepSec, dur: 12 * stepSec, midi: oppHit, lane: 1, gain: 0.94 });
          secNotes.push([endMs, 2, endLenMs, '']);
          secNotes.push([endMs, 5, endLenMs, '']);
          rawSections.push({ mustHitSection: true, sectionBeats: 4, sectionNotes: secNotes });
          continue;
        }

        if (sec < 4) {
          bank = motifs.intro;
        } else if (sec < 8) {
          bank = motifs.intro;
          oppSings = sec < 6;
          bfSings = sec >= 6;
        } else if (sec < 24) {
          bank = motifs.verse;
          oppSings = Math.floor((sec - 8) / 2) % 2 === 0;
          bfSings = !oppSings;
        } else if (sec < 32) {
          bank = motifs.chorus;
          oppSings = sec % 2 === 0;
          bfSings = sec % 2 === 1;
          isHigh = true;
        } else if (sec < 48) {
          // Keith / Verse 2 trade-off pocket (faster runs on odd chunks)
          bank = (sec >= 36 && sec < 44) ? motifs.fast : motifs.verse;
          oppSings = sec % 2 === 0;
          bfSings = sec % 2 === 1;
          oppOctave = (sec % 4 >= 2) ? 0 : -12;
          isHigh = true;
        } else if (sec < 64) {
          bank = motifs.bridge;
          bankIdx = h.chordId - 4;
          oppSings = sec < 52 || (sec >= 56 && sec < 60);
          bfSings = (sec >= 52 && sec < 56) || sec >= 60;
        } else if (sec < 80) {
          // Super BF Chorus 2 (post key-change!)
          bank = (sec % 4 === 3) ? motifs.fast : motifs.chorus;
          oppSings = Math.floor((sec - 64) / 2) % 2 === 0;
          bfSings = !oppSings || sec >= 76;
          isDuet = sec >= 76;
          isHigh = true;
        } else if (sec < 96) {
          // Dual Climax / Fast trading -> full duet
          bank = motifs.fast;
          oppSings = (sec % 2 === 0) || sec >= 88;
          bfSings = (sec % 2 === 1) || sec >= 88;
          isDuet = sec >= 88;
          oppOctave = (sec >= 92) ? -12 : 0;
          isHigh = true;
        } else if (sec < 104) {
          bank = motifs.bridge;
          bankIdx = h.chordId - 4;
          oppSings = sec < 100;
          bfSings = sec >= 100;
        } else {
          bank = motifs.outro;
          oppSings = sec < 108 || sec >= 110;
          bfSings = sec >= 106;
          isDuet = sec >= 108;
          isHigh = true;
        }

        const mustHit = bfSings && (!oppSings || sec % 2 === 1);
        const phrase = bank[bankIdx % bank.length];

        for (let idx = 0; idx < phrase.length; idx++) {
          const [s, rawMidi, sustainSteps] = phrase[idx];
          const timeSec = (baseStep + s) * stepSec;
          const timeMs = timeSec * 1000;
          const lenMs = sustainSteps * stepMs;
          const durSec = sustainSteps > 0 ? Math.max(0.11, (sustainSteps + 0.6) * stepSec) : 0.11;

          if (bfSings) {
            const bfMidi = rawMidi + h.keyShift;
            const lane = pickLane(bfMidi, bfLaneState);
            masterBfEvents.push({ time: timeSec, dur: durSec, midi: bfMidi, lane, gain: h.isSuper ? 0.98 : 0.92 });
            if (allowNoteForDiff(s, sustainSteps, isHigh, idx)) {
              secNotes.push([timeMs, mustHit ? lane : lane + 4, lenMs, '']);
              if (diff === 'hard' && h.isSuper && isDuet && s === 0) {
                secNotes.push([timeMs, mustHit ? ((lane + 2) % 4) : (((lane + 2) % 4) + 4), 0, '']);
              }
            }
          }

          if (oppSings) {
            const oppMidi = rawMidi + h.keyShift + oppOctave;
            const lane = pickLane(oppMidi, oppLaneState);
            masterOppEvents.push({ time: timeSec, dur: durSec, midi: oppMidi, lane, gain: isDuet ? 0.80 : 0.95 });
            if (allowNoteForDiff(s, sustainSteps, isHigh, idx)) {
              secNotes.push([timeMs, mustHit ? lane + 4 : lane, lenMs, '']);
            }
          }
        }

        secNotes.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        rawSections.push({ mustHitSection: mustHit, sectionBeats: 4, sectionNotes: secNotes });
      }

      const scrollSpeed = diff === 'hard' ? 3.2 : (diff === 'normal' ? 2.7 : 2.1);
      const chart = parseAnyChart({
        song: { song: 'Out-Funked', bpm, speed: scrollSpeed, notes: rawSections },
        events: [],
      }, null, diff, 'Out-Funked', false);
      chart.events = [];

      if (!loadedCharCache.has('super-bf') && !window.__superBfLoadPromise) {
        window.__superBfLoadPromise = ensureCharacterLoaded('super-bf')
          .catch(() => null)
          .finally(() => { window.__superBfLoadPromise = null; });
      }

      window.__secretModMasterAudio = window.__secretModMasterAudio || new Map();
      const cacheKey = 'out-funked-v2';
      let stems = window.__secretModMasterAudio.get(cacheKey);
      if (!stems && audioCtx) {
        if (!window.__outFunkedLocalPromise && !window.__outFunkedLocalChecked) {
          window.__outFunkedLocalChecked = true;
          window.__outFunkedLocalPromise = __bofTryLoadLocalFiles('out-funked', 'opp')
            .then((res) => {
              if (res) {
                console.log('[Out-Funked] Loaded local .ogg/.wav stems!');
                window.__secretModMasterAudio.set(cacheKey, res);
              }
              return res;
            })
            .catch(() => null);
        }
        if (window.__outFunkedLocalPromise) {
          stems = await window.__outFunkedLocalPromise;
        }
      }
      if (!stems) {
        await loadChromaticMidis(ALL_CHRO_MIDIS);
        const sampleRate = 22050;
        const totalSamples = Math.ceil(totalDuration * sampleRate);
        const actx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        const instBuf = actx.createBuffer(1, totalSamples, sampleRate);
        const pVoxBuf = actx.createBuffer(1, totalSamples, sampleRate);
        const oVoxBuf = actx.createBuffer(1, totalSamples, sampleRate);
        const instData = instBuf.getChannelData(0);

        const TWO_PI = Math.PI * 2;
        const midiToInc = (m) => (TWO_PI * 440 * Math.pow(2, (m - 69) / 12)) / sampleRate;

        // Fast xorshift32 noise (clean drums, zero metallic sine ringing)
        let rng = 0x9e3779b9;
        let prevNoise = 0;

        // Oscillator phases & envelopes
        let kickPhase = 0, kickEnv = 0, kickPitchEnv = 0;
        let snarePhase = 0, snareEnv = 0, snareToneEnv = 0;
        let hatClosedEnv = 0, hatOpenEnv = 0, crashEnv = 0;
        let subDropPhase = 0, subDropEnv = 0;
        let riserPhase = 0;

        let bassPhase = 0, bassInc = midiToInc(38), bassEnv = 0, bassLp = 0;
        let chordPhases = [0, 0, 0, 0], chordIncs = [0, 0, 0, 0], chordEnv = 0, chordLp = 0;
        let arpPhase = 0, arpInc = midiToInc(62), arpEnv = 0;
        let leadPhase = 0, leadInc = midiToInc(74), leadEnv = 0, leadLp = 0;

        let lastStepIdx = -1;
        let chordDecay = 0.99965;
        const fadeOutSamples = Math.floor(0.45 * sampleRate);

        const bassRhythm = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0];
        const bassOctave = [0, 0, 0, 12, 0, 0, 12, 0, 0, 0, 12, 0, 0, 12, 0, 0];

        for (let i = 0; i < totalSamples; i++) {
          const t = i / sampleRate;
          const totalSteps = t / stepSec;
          const stepIdx = Math.floor(totalSteps);
          const barIdx = Math.floor(stepIdx / 16);
          const barStep = stepIdx % 16;

          rng ^= rng << 13;
          rng ^= rng >>> 17;
          rng ^= rng << 5;
          const noise = ((rng >>> 0) / 4294967296) * 2 - 1;
          const hpNoise = noise - prevNoise * 0.85;
          prevNoise = noise;

          if (stepIdx !== lastStepIdx && barIdx < totalSections) {
            lastStepIdx = stepIdx;
            const h = getHarmony(barIdx);
            const isIntro = barIdx < 8;
            const isChorus = (barIdx >= 24 && barIdx < 32) || (barIdx >= 64 && barIdx < 96) || (barIdx >= 104 && barIdx < 111);
            const isVerse2 = barIdx >= 32 && barIdx < 48;
            const isBridge = barIdx >= 48 && barIdx < 56;
            const isRiser = barIdx >= 56 && barIdx < 64;
            const isBreak = barIdx >= 96 && barIdx < 104;
            const isFinalHit = barIdx === 111;
            const isPreDropSilence = barIdx === 63 && barStep >= 13;

            if (isFinalHit) {
              if (barStep === 0) {
                kickPhase = 0; kickEnv = 1.0; kickPitchEnv = 1.0;
                crashEnv = 1.0;
                subDropPhase = 0; subDropEnv = 0.9;
                bassInc = midiToInc(h.bassMidi); bassEnv = 1.0;
                for (let c = 0; c < 4; c++) chordIncs[c] = midiToInc(h.chordMidis[c]);
                chordEnv = 1.0;
                chordDecay = 0.99993;
              }
            } else if (!isPreDropSilence) {
              chordDecay = isBridge || isBreak ? 0.99978 : 0.99962;

              // Crash cymbals on major section transitions
              if (barStep === 0 && (barIdx === 0 || barIdx === 8 || barIdx === 24 || barIdx === 32 || barIdx === 64 || barIdx === 80 || barIdx === 104)) {
                crashEnv = barIdx === 64 ? 1.0 : 0.72;
              }
              if (barIdx === 64 && barStep === 0) {
                subDropPhase = 0; subDropEnv = 1.0;
              }

              // Kick pattern
              let hitKick = false;
              if (isIntro && barIdx < 4) hitKick = (barStep === 0 || barStep === 8);
              else if (isIntro) hitKick = (barStep % 4 === 0);
              else if (isBridge || isBreak) hitKick = (barStep === 0 || (barIdx % 2 === 1 && barStep === 10));
              else if (isRiser) hitKick = (barIdx < 62 && barStep % 4 === 0);
              else if (isChorus && h.isSuper) hitKick = (barStep === 0 || barStep === 3 || barStep === 6 || barStep === 8 || barStep === 10 || barStep === 14);
              else if (isChorus) hitKick = (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 14);
              else if (isVerse2) hitKick = (barStep === 0 || barStep === 3 || barStep === 8 || barStep === 10);
              else hitKick = (barStep === 0 || barStep === 10);

              if (hitKick) {
                kickPhase = 0;
                kickEnv = (barStep === 0) ? 1.0 : 0.88;
                kickPitchEnv = 1.0;
              }

              // Snare pattern & fills
              let hitSnare = false;
              if (isIntro && barIdx === 7) hitSnare = (barStep >= 12);
              else if (isRiser) {
                if (barIdx < 60) hitSnare = (barStep % 4 === 0);
                else if (barIdx < 62) hitSnare = (barStep % 2 === 0);
                else hitSnare = (barStep < 13);
              } else if (isBridge || isBreak) {
                hitSnare = (barStep === 8) || ((barIdx === 55 || barIdx === 103) && barStep >= 12);
              } else if (!isIntro || barIdx >= 4) {
                hitSnare = (barStep === 4 || barStep === 12);
                if (isVerse2 && barStep === 15 && barIdx % 2 === 1) hitSnare = true;
                if ((barIdx === 23 || barIdx === 31 || barIdx === 47 || barIdx === 79 || barIdx === 87 || barIdx === 95 || barIdx === 110) && barStep >= 12) hitSnare = true;
              }
              if (hitSnare) {
                snarePhase = 0;
                snareEnv = isRiser ? (0.45 + 0.55 * ((barIdx - 56) / 7)) : ((barStep === 4 || barStep === 12) ? 0.92 : 0.65);
                snareToneEnv = snareEnv;
              }

              // Hi-hats
              if (!isRiser && !(isIntro && barIdx < 2)) {
                if ((isChorus && h.isSuper) || isVerse2) {
                  hatClosedEnv = (barStep % 2 === 0) ? 0.55 : 0.30;
                  if (isChorus && (barStep === 2 || barStep === 6 || barStep === 10 || barStep === 14)) hatOpenEnv = 0.52;
                } else if (isChorus) {
                  if (barStep % 2 === 0) hatClosedEnv = 0.45;
                  if (barStep % 4 === 2) hatOpenEnv = 0.45;
                } else if (isBridge || isBreak) {
                  if (barStep === 4 || barStep === 12) hatOpenEnv = 0.30;
                } else if (barStep % 2 === 1) {
                  hatClosedEnv = 0.42;
                }
              }

              // Bassline
              const playBass = !isRiser && (
                (isChorus && h.isSuper && barStep % 2 === 0) ||
                ((isBridge || isBreak) && (barStep === 0 || barStep === 8)) ||
                (!(isBridge || isBreak) && bassRhythm[barStep])
              );
              if (playBass && !(isIntro && barIdx < 2 && barStep > 0)) {
                const oct = (isBridge || isBreak) ? 0 : (h.isSuper && isChorus ? (barStep % 4 === 2 ? 12 : 0) : bassOctave[barStep]);
                bassInc = midiToInc(h.bassMidi + oct);
                bassEnv = (barStep === 0) ? 1.0 : 0.80;
              }

              // Chords (syncopated stabs on chorus/verse, sustained pads on intro/bridge)
              const hitChord = (isIntro || isBridge || isBreak)
                ? (barStep === 0 || (isBridge && barStep === 8))
                : (barStep === 0 || barStep === 6 || barStep === 12 || (isChorus && barStep === 3));
              if (hitChord) {
                for (let c = 0; c < 4; c++) chordIncs[c] = midiToInc(h.chordMidis[c]);
                chordEnv = (isChorus ? 0.90 : 0.68);
              }

              // 16th-note bright arpeggiator
              if ((isChorus || isRiser || (isVerse2 && barIdx >= 40)) && !isFinalHit) {
                const arpMidi = h.chordMidis[(barStep + barIdx) % 4] + (barStep % 8 >= 4 ? 24 : 12);
                arpInc = midiToInc(arpMidi);
                arpEnv = isRiser ? (0.25 + 0.55 * ((barIdx - 56) / 7)) : (isChorus ? 0.55 : 0.35);
              }

              // Subtle melodic counter-lead during chorus/outro
              if ((isChorus || (barIdx >= 2 && barIdx < 8)) && barStep % 2 === 0 && !isRiser) {
                const leadIdx = (barStep / 2 + barIdx) % 4;
                const leadNote = h.chordMidis[leadIdx] + 12;
                leadInc = midiToInc(leadNote);
                leadEnv = isChorus ? 0.42 : 0.25;
              }
            }
          }

          // Advance envelopes
          kickEnv *= 0.9990;
          kickPitchEnv *= 0.9972;
          snareEnv *= 0.9988;
          snareToneEnv *= 0.9975;
          hatClosedEnv *= 0.9965;
          hatOpenEnv *= 0.99935;
          crashEnv *= 0.99982;
          subDropEnv *= 0.99987;
          bassEnv *= 0.99945;
          chordEnv *= chordDecay;
          arpEnv *= 0.9985;
          leadEnv *= 0.99950;

          // Drum synthesis
          const kickFreq = 44 + 128 * kickPitchEnv;
          kickPhase += (TWO_PI * kickFreq) / sampleRate;
          if (kickPhase > TWO_PI) kickPhase -= TWO_PI;
          const kick = Math.sin(kickPhase) * kickEnv * 0.58;

          snarePhase += (TWO_PI * (170 + 75 * snareToneEnv)) / sampleRate;
          if (snarePhase > TWO_PI) snarePhase -= TWO_PI;
          const snare = (hpNoise * snareEnv * 0.26) + (Math.sin(snarePhase) * snareToneEnv * 0.16);

          const hats = hpNoise * (hatClosedEnv * 0.085 + hatOpenEnv * 0.09 + crashEnv * 0.13);

          // 808 Sub drop on Super BF bar 64
          let subDrop = 0;
          if (subDropEnv > 0.005) {
            const sf = 34 + 65 * subDropEnv;
            subDropPhase += (TWO_PI * sf) / sampleRate;
            if (subDropPhase > TWO_PI) subDropPhase -= TWO_PI;
            subDrop = Math.sin(subDropPhase) * subDropEnv * 0.34;
          }

          // Riser sweep (bars 56-63 before drop silence)
          let riser = 0;
          if (barIdx >= 56 && barIdx < 64 && !(barIdx === 63 && barStep >= 13)) {
            const prog = Math.min(1, ((barIdx - 56) * 16 + barStep) / 125);
            riserPhase += (TWO_PI * (190 + prog * 1450)) / sampleRate;
            if (riserPhase > TWO_PI) riserPhase -= TWO_PI;
            riser = (Math.sin(riserPhase) * 0.09 + hpNoise * prog * 0.09) * prog;
          }

          // Synth Bass (sub sine + resonant low-pass sawtooth)
          bassPhase += bassInc;
          if (bassPhase > TWO_PI) bassPhase -= TWO_PI;
          const bassSaw = (bassPhase / Math.PI) - 1;
          const bassCutoff = Math.min(0.60, 0.04 + 0.36 * bassEnv);
          bassLp += bassCutoff * (bassSaw - bassLp);
          const sidechain = 1 - 0.50 * kickEnv;
          const bass = (Math.sin(bassPhase) * 0.24 + bassLp * 0.22) * bassEnv * sidechain;

          // Filtered Chord Pad/Stabs
          let chordSum = 0;
          for (let c = 0; c < 4; c++) {
            chordPhases[c] += chordIncs[c];
            if (chordPhases[c] > TWO_PI) chordPhases[c] -= TWO_PI;
            chordSum += (chordPhases[c] / Math.PI) - 1;
          }
          const chordCut = (barIdx >= 56 && barIdx < 64) ? (0.06 + 0.32 * ((barIdx - 56) / 8))
            : (barIdx >= 64 ? 0.20 : (barIdx < 8 ? 0.06 : 0.13));
          chordLp += chordCut * (chordSum * 0.25 - chordLp);
          const chords = chordLp * chordEnv * 0.28 * sidechain;

          // Sparkling Arpeggiator
          arpPhase += arpInc;
          if (arpPhase > TWO_PI) arpPhase -= TWO_PI;
          const arp = (((arpPhase / Math.PI) - 1) * 0.6 + Math.sin(arpPhase) * 0.4) * arpEnv * 0.11 * sidechain;

          // Counter-lead
          leadPhase += leadInc;
          if (leadPhase > TWO_PI) leadPhase -= TWO_PI;
          const leadRaw = Math.sin(leadPhase) * 0.55 + Math.sin(leadPhase * 2) * 0.22;
          leadLp += 0.20 * (leadRaw - leadLp);
          const lead = leadLp * leadEnv * 0.14 * sidechain;

          let mix = kick + snare + hats + subDrop + riser + bass + chords + arp + lead;
          // Clean fade-out on final tail
          if (i >= totalSamples - fadeOutSamples) {
            mix *= Math.max(0, (totalSamples - i) / fadeOutSamples);
          }
          instData[i] = Math.tanh(mix * 1.15) * 0.72;
        }

        stampChromaticSamples(masterBfEvents, pVoxBuf.getChannelData(0), sampleRate, totalSamples, { voiceType: 'bf' });
        stampChromaticSamples(masterOppEvents, oVoxBuf.getChannelData(0), sampleRate, totalSamples, { voiceType: 'bobfriend' });

        stems = { instBuf, pVoxBuf, oVoxBuf };
        window.__secretModMasterAudio.set(cacheKey, stems);
      }

      return { chart, instBuf: stems.instBuf, pVoxBuf: stems.pVoxBuf, oVoxBuf: stems.oVoxBuf, effectiveDiff: diff };
    };


    registerModSong({
      ...metaBase,
      id: `secret_mod_${modSlug}_8bit`,
      title: '8-Bit',
      hasErect: true,
      difficulties: ['Easy', 'Normal', 'Hard', 'Erect', 'Nightmare'],
      customModGenerator: generate8BitSongPackage,
    }, true);


    registerModSong({
      ...metaBase,
      id: `secret_mod_${modSlug}_hd`,
      title: 'HD',
      hasErect: true,
      difficulties: ['Easy', 'Normal', 'Hard', 'Erect', 'Nightmare'],
      customModGenerator: generateHdSongPackage,
    }, true);


    registerModSong({
      ...metaBase,
      id: `secret_mod_${modSlug}_4k`,
      title: '4K',
      customModGenerator: generate4kSongPackage,
    }, true);

    registerModSong({
      ...metaBase,
      id: `secret_mod_${modSlug}_out_funked`,
      title: 'Out-Funked',
      stage: 'stage',
      bf: 'boyfriend',
      opp: charKey,
      oppPartner: 'keith',
      voiceOpp: 'opp',
      bofMix: false,
      hasErect: true,
      superBfSwapMs: Math.round(64 * 4 * (60000 / 165)),
      difficulties: ['Easy', 'Normal', 'Hard', 'Erect', 'Nightmare'],
      customModGenerator: generateOutFunkedSongPackage,
    }, true);

    const generateTrainSongPackage = async (difficultyName = 'hard') => {
      const rawDiff = String(difficultyName || 'hard').toLowerCase();
      const diff = rawDiff === 'easy' ? 'easy' : (rawDiff === 'normal' ? 'normal' : 'hard');
      const targetKc = diff === 'hard' ? 6 : 4;
      const chartFile = `train-chart-${diff}.json`;
      const tryJson = async (paths) => {
        for (const p of paths) {
          try {
            const res = await fetch(p);
            if (res.ok) return await res.json();
          } catch {}
        }
        return null;
      };

      window.__trainChartCache = window.__trainChartCache || new Map();
      let cachedChart = window.__trainChartCache.get(diff);
      if (!cachedChart) {
        const rawChart = await tryJson([
          `./charts/train/${chartFile}`,
          `charts/train/${chartFile}`,
        ]);
        if (!rawChart) throw new Error(`Missing chart file: ./charts/train/${chartFile}`);
        const metaJson = await tryJson([
          './charts/train/train-metadata.json',
          'charts/train/train-metadata.json',
        ]);
        cachedChart = { rawChart, metaJson };
        window.__trainChartCache.set(diff, cachedChart);
      }

      const chart = parseAnyChart(cachedChart.rawChart, cachedChart.metaJson, diff, 'Train', false, targetKc);
      chart.events = [];
      chart.keyCount = targetKc;

      window.__secretModMasterAudio = window.__secretModMasterAudio || new Map();
      const cacheKey = 'train-v1';
      let stems = window.__secretModMasterAudio.get(cacheKey);
      if (!stems && audioCtx) {
        if (!window.__trainLocalPromise) {
          window.__trainLocalPromise = __bofTryLoadLocalFiles('train', 'opp')
            .then((res) => {
              if (res) {
                console.log('[Train] Loaded local .ogg/.wav stems!');
                window.__secretModMasterAudio.set(cacheKey, res);
              }
              return res;
            })
            .catch(() => null);
        }
        stems = await window.__trainLocalPromise;
        if (!stems) window.__trainLocalPromise = null;
      }
      if (!stems) {
        throw new Error('Missing Train audio stems in ./songs/train/');
      }

      return { chart, instBuf: stems.instBuf, pVoxBuf: stems.pVoxBuf, oVoxBuf: stems.oVoxBuf, effectiveDiff: diff };
    };

    registerModSong({
      ...metaBase,
      id: `secret_mod_${modSlug}_train`,
      title: 'Train',
      stage: 'stage',
      bf: 'boyfriend',
      opp: 'keith',
      voiceOpp: 'opp',
      bofMix: false,
      hasErect: false,
      difficulties: ['Easy', 'Normal', 'Hard'],
      customModGenerator: generateTrainSongPackage,
    }, true);

    const generateGreenPowerSongPackage = async (difficultyName = 'normal') => {
      const config = window.GREEN_POWER_CONFIG;
      if (!config) throw new Error('Missing Green Power runtime configuration.');
      const diff = ['easy', 'normal', 'hard'].includes(String(difficultyName || 'normal').toLowerCase())
        ? String(difficultyName || 'normal').toLowerCase()
        : 'normal';
      const keyCount = config.getKeyCount(diff);
      const audioKey = 'green-power-v1';

      window.__secretModMasterAudio = window.__secretModMasterAudio || new Map();
      let stems = window.__secretModMasterAudio.get(audioKey);
      if (!stems) {
        if (!window.__greenPowerAudioPromise) {
          const decodeStem = async (path) => {
            const response = await fetch(path.startsWith('./') ? path : `./${path}`);
            if (!response.ok) throw new Error(`Missing Green Power audio stem: ${path}`);
            return audioCtx.decodeAudioData(await response.arrayBuffer());
          };
          window.__greenPowerAudioPromise = Promise.all([
            decodeStem(config.audio.inst),
            decodeStem(config.audio.voicesBf),
            decodeStem(config.audio.voicesKeith),
          ]).then(([instBuf, pVoxBuf, oVoxBuf]) => ({ instBuf, pVoxBuf, oVoxBuf }))
            .finally(() => { window.__greenPowerAudioPromise = null; });
        }
        stems = await window.__greenPowerAudioPromise;
        window.__secretModMasterAudio.set(audioKey, stems);
      }

      window.__greenPowerChartCache = window.__greenPowerChartCache || new Map();
      let rawChart = window.__greenPowerChartCache.get(diff);
      if (!rawChart) {
        const chartPath = config.charts[diff];
        const response = await fetch(chartPath.startsWith('./') ? chartPath : `./${chartPath}`);
        if (!response.ok) throw new Error(`Missing Green Power chart: ${chartPath}`);
        rawChart = await response.json();
        window.__greenPowerChartCache.set(diff, rawChart);
      }

      const chart = parseAnyChart(rawChart, null, diff, config.title, false, keyCount);
      chart.events = (rawChart.song?.events || []).flatMap(([timeMs, eventRows]) => {
        if (!Number.isFinite(Number(timeMs)) || !Array.isArray(eventRows)) return [];
        return eventRows.flatMap(([name, target, character]) => (
          name === 'Change Character'
            ? [{
                time: Number(timeMs),
                name,
                value: { target, character },
                triggered: false,
              }]
            : []
        ));
      }).sort((a, b) => a.time - b.time);

      return { chart, ...stems, effectiveDiff: diff };
    };

    registerModSong({
      ...metaBase,
      id: `secret_mod_${modSlug}_green_power`,
      title: 'Green Power',
      stage: 'stage',
      bf: 'boyfriend',
      opp: 'keith',
      voiceOpp: 'keith',
      bofMix: false,
      hasErect: false,
      hasPico: false,
      difficulties: ['Easy', 'Normal', 'Hard'],
      midSongOpponentSwap: { character: 'super-keith' },
      customModGenerator: generateGreenPowerSongPackage,
    }, true);

    const generateAutonomousSongPackage = async (difficultyName = 'normal') => {
      if (!loadedCharCache.has('super-keith') && !window.__superKeithLoadPromise) {
        window.__superKeithLoadPromise = ensureCharacterLoaded('super-keith')
          .catch(() => null)
          .finally(() => { window.__superKeithLoadPromise = null; });
      }
      const config = {
        title: 'Autonomous',
        keyCountByDiff: { easy: 4, normal: 5, hard: 6 },
        audio: {
          inst: 'songs/autonomous/Inst.ogg',
          voicesBf: 'songs/autonomous/Voices-BF.ogg',
          voicesKeith: 'songs/autonomous/Voices-Keith.ogg',
        },
        charts: {
          easy: 'charts/autonomous/autonomous-easy.json',
          normal: 'charts/autonomous/autonomous-normal.json',
          hard: 'charts/autonomous/autonomous-hard.json',
        },
      };
      const rawDiff = String(difficultyName || 'normal').toLowerCase();
      const diff = ['easy', 'normal', 'hard'].includes(rawDiff) ? rawDiff : 'normal';
      const keyCount = config.keyCountByDiff[diff] || 5;
      const audioKey = 'autonomous-v1';

      window.__secretModMasterAudio = window.__secretModMasterAudio || new Map();
      let stems = window.__secretModMasterAudio.get(audioKey);
      if (!stems) {
        if (!window.__autonomousAudioPromise) {
          const decodeStem = async (path) => {
            const response = await fetch(path.startsWith('./') ? path : `./${path}`);
            if (!response.ok) throw new Error(`Missing Autonomous audio stem: ${path}`);
            return audioCtx.decodeAudioData(await response.arrayBuffer());
          };
          window.__autonomousAudioPromise = Promise.all([
            decodeStem(config.audio.inst),
            decodeStem(config.audio.voicesBf),
            decodeStem(config.audio.voicesKeith),
          ]).then(([instBuf, pVoxBuf, oVoxBuf]) => ({ instBuf, pVoxBuf, oVoxBuf }))
            .finally(() => { window.__autonomousAudioPromise = null; });
        }
        stems = await window.__autonomousAudioPromise;
        window.__secretModMasterAudio.set(audioKey, stems);
      }

      window.__autonomousChartCache = window.__autonomousChartCache || new Map();
      let rawChart = window.__autonomousChartCache.get(diff);
      if (!rawChart) {
        const chartPath = config.charts[diff];
        const response = await fetch(chartPath.startsWith('./') ? chartPath : `./${chartPath}`);
        if (!response.ok) throw new Error(`Missing Autonomous chart: ${chartPath}`);
        rawChart = await response.json();
        window.__autonomousChartCache.set(diff, rawChart);
      }

      const chart = parseAnyChart(rawChart, null, diff, config.title, false, keyCount);
      chart.events = (rawChart.song?.events || []).flatMap(([timeMs, eventRows]) => {
        if (!Number.isFinite(Number(timeMs)) || !Array.isArray(eventRows)) return [];
        return eventRows.flatMap(([name, target, character]) => (
          name === 'Change Character'
            ? [{
                time: Number(timeMs),
                name,
                value: { target, character },
                triggered: false,
              }]
            : []
        ));
      }).sort((a, b) => a.time - b.time);

      return { chart, ...stems, effectiveDiff: diff };
    };

    registerModSong({
      ...metaBase,
      id: `secret_mod_${modSlug}_autonomous`,
      title: 'Autonomous',
      stage: 'stage',
      bf: 'boyfriend',
      opp: 'keith',
      voiceOpp: 'keith',
      bofMix: false,
      hasErect: false,
      hasPico: false,
      difficulties: ['Easy', 'Normal', 'Hard'],
      midSongOpponentSwap: { character: 'super-keith' },
      customModGenerator: generateAutonomousSongPackage,
    }, true);

    if (typeof cachedFpKey !== 'undefined') cachedFpKey = '';
    showModToast(`MOD LOADED: ${cleanModName.toUpperCase()} + BOPEEBO (BOF MIX) + GREEN POWER + AUTONOMOUS`, '#A855F7');
    return `Secret mod "${cleanModName}" loaded! Green Power and Autonomous are now available in Freeplay. Phase-locked WSOLA vocals + native Opponent BF offsets active!`;
  };
  async function refreshOnlineLobbyList() {
    onlineRefreshButton.disabled = true;
    setOnlineStatus('Loading lobbies-');
    try {
      const { listLobbies } = await getOnlineModule();
      const lobbies = await listLobbies();
      onlineLobbyList.replaceChildren();
      if (lobbies.length === 0) {
        const emptyItem = document.createElement('li');
        emptyItem.textContent = 'No open lobbies yet.';
        onlineLobbyList.appendChild(emptyItem);
      } else {
        for (const lobby of lobbies) {
          const item = document.createElement('li');
          const label = document.createElement('span');
          label.textContent =
            `[${(lobby.mode || '1v1').toUpperCase()}] ${getOnlineSongLabel(lobby.songId, lobby.diffName)} - ${lobby.lobbyId} - ${lobby.playerCount}/${lobby.maxPlayers || 2}`;
          const btnWrap = document.createElement('div');
          btnWrap.style.display = 'flex';
          btnWrap.style.gap = '8px';

          const joinButton = document.createElement('button');
          joinButton.type = 'button';
          joinButton.textContent = 'Join';
          joinButton.addEventListener('click', () => joinOnlineLobby(lobby.lobbyId));
          btnWrap.appendChild(joinButton);

          if (mfDevUnlocked) {
            const delButton = document.createElement('button');
            delButton.type = 'button';
            delButton.textContent = 'Delete';
            delButton.style.background = '#DC2626';
            delButton.style.borderColor = '#FCA5A5';
            delButton.style.color = '#FFFFFF';
            delButton.addEventListener('click', () => forceDeleteLobby(lobby.lobbyId));
            btnWrap.appendChild(delButton);
          }

          item.append(label, btnWrap);
          onlineLobbyList.appendChild(item);
        }
      }
      setOnlineStatus(mfDevUnlocked ? 'Lobby list updated [DEV MODE ACTIVE].' : 'Lobby list is up to date.');
    } catch (error) {
      setOnlineStatus(`Could not load lobbies: ${error.message}`);
    } finally {
      onlineRefreshButton.disabled = false;
    }
  }

  async function createOnlineLobby() {
    onlineCreateButton.disabled = true;
    saveOnlineProfile();
    setOnlineStatus('Creating lobby-');
    try {
      if (audioCtx.state === 'suspended') await audioCtx.resume();
      const { createLobby } = await getOnlineModule();
      const session = await createLobby(
        onlineUsername.value,
        onlineSkin.value,
        onlineSelectedSongId,
        onlineSelectedDiff,
        onlineModeSelect.value,
      );
      beginOnlineSession(session);
    } catch (error) {
      setOnlineStatus(`Could not create lobby: ${error.message}`);
    } finally {
      onlineCreateButton.disabled = false;
    }
  }

  async function joinOnlineLobby(lobbyCode = onlineLobbyCodeInput.value) {
    onlineJoinButton.disabled = true;
    saveOnlineProfile();
    setOnlineStatus('Joining lobby-');
    try {
      if (audioCtx.state === 'suspended') await audioCtx.resume();
      const { joinLobby } = await getOnlineModule();
      const session = await joinLobby(lobbyCode, onlineUsername.value, onlineSkin.value);
      beginOnlineSession(session);
    } catch (error) {
      setOnlineStatus(`Could not join lobby: ${error.message}`);
    } finally {
      onlineJoinButton.disabled = false;
    }
  }

  async function leaveOnlineLobby() {
    if (!onlineSession) return;
    onlineLeaveButton.disabled = true;
    leavingOnlineLobby = true;
    setOnlineStatus('Leaving lobby-');
    try {
      const { leaveLobby } = await getOnlineModule();
      await leaveLobby(onlineSession);
      if (onlineLobbyUnsubscribe) onlineLobbyUnsubscribe();
      for (const unsub of onlineNotesUnsubscribers.values()) unsub();
      onlineNotesUnsubscribers.clear();
      onlineSession = null;
      onlineStartHandled = false;
      showOnlineBrowse();
      setOnlineStatus('You left the lobby.');
      await refreshOnlineLobbyList();
    } catch (error) {
      setOnlineStatus(`Could not leave lobby: ${error.message}`);
    } finally {
      leavingOnlineLobby = false;
      onlineLeaveButton.disabled = false;
    }
  }

  document.getElementById('online-username').addEventListener('change', saveOnlineProfile);
  document.getElementById('online-skin').addEventListener('change', saveOnlineProfile);
  onlineCreateButton.addEventListener('click', createOnlineLobby);
  onlineJoinButton.addEventListener('click', () => joinOnlineLobby());
  onlineRefreshButton.addEventListener('click', refreshOnlineLobbyList);
  onlineChooseSongButton.addEventListener('click', openOnlineSongPicker);
  if (onlineChangeSongButton) onlineChangeSongButton.addEventListener('click', openOnlineSongPicker);
  onlineLeaveButton.addEventListener('click', leaveOnlineLobby);
  onlineStartButton.addEventListener('click', startOnlineSong);
  onlineReadyButton.addEventListener('click', toggleOnlineReady);
  onlineSwitchSlotButton.addEventListener('click', switchOnlineTeam);
  document.getElementById('online-back').addEventListener('click', () => enterMainMenu());
  onlineLobbyCodeInput.addEventListener('input', () => {
    onlineLobbyCodeInput.value = onlineLobbyCodeInput.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '');
  });
  updateOnlineSongSelection();

  function showStatusBanner(text, color = '#FFD838', duration = 2.6) {
    statusBanner = { text, color, duration };
  }

  let loadState = {
    progress: 0,
    stepText: 'PREPARING ASSETS...',
    songTitle: 'Dadbattle',
    diffLabel: 'HARD',
    charLabel: 'BOYFRIEND',
    lockInTimer: 0,
    lockInReady: false,
    pendingStartFn: null,
    token: 0,
  };

  let countdownState = {
    active: false,
    timer: 0,
    beatSec: 0.4,
    lastStep: -1,
    popupText: '',
    popupImg: null,
    popupAlpha: 0,
    popupScale: 1,
  };

  let gameOverState = {
    timer: 0,
    musicStarted: false,
    confirmed: false,
    confirmTimer: 0,
    variant: 'bf',
  };

  let pauseSelection = 0;

  let storyWeekIdx = 0;
  let storyDiffIdx = 2;
  let storyPlaylist = [];
  let storyWeekScore = 0;

  const FREEPLAY_ITEMS = [
    { id: 'random', title: 'Random', week: 0, album: 'FNF OST VOL 1', stage: 'stage', bf: 'boyfriend', gf: 'gf', opp: 'dad', voiceOpp: 'dad', hasErect: true, hasPico: true, isRandom: true },
    ...SONG_CATALOG.map((s) => ({ ...s, isRandom: false })),
  ];
  const FREEPLAY_DIFFS = ['easy', 'normal', 'hard', 'erect', 'nightmare', 'hell'];
  const FP_CATEGORIES = ['ALL', 'VOL 1', 'VOL 2', 'ERECT', 'BF MIXES'];
  let fpPlayableChar = 'bf';
  let fpCharSwitchFlash = 0;
  let fpCategoryIdx = 0;
  let fpSelected = 1;
  let fpSelectedFloat = 1;
  let fpDiffIdx = 1;
  let fpLerpScore = 0;
  let fpLerpCompletion = 0;
  let fpDifficultyRating = 0;
  let fpReturnMode = 'menu';
  let fpPreviewToken = 0;
  let fpPreviewDebounceTimer = null;
  const fpMetadataCache = new Map();
  let bgMusicSource = null;

  let cachedFpKey = '';
  let cachedFpList = FREEPLAY_ITEMS;

  let bofCharMenuOpen = false;
  let bofCharMenuIndex = 0;

  function getPlayableCharOptions() {
    const opts = [
      { id: 'bf', name: 'BF', subtitle: 'Boyfriend', iconKey: 'boyfriend', accent: '#38BDF8' },
      { id: 'pico', name: 'Pico', subtitle: 'Pico Mixes', iconKey: 'pico', accent: '#4ADE80' },
      { id: 'super-bf', name: 'Super BF', subtitle: 'Super Boyfriend', iconKey: 'super-bf', accent: '#FFD838' },
    ];
    if (CHARACTER_REGISTRY?.secret_bobfriend) {
      opts.push({
        id: 'bof',
        name: 'BoF',
        subtitle: CHARACTER_REGISTRY.secret_bobfriend.label || 'Bobfriend',
        iconKey: 'secret_bobfriend',
        accent: '#A855F7',
      });
    }
    return opts;
  }

  function getIconDataUrl(iconKey) {
    window.__bofIconUrlCache = window.__bofIconUrlCache || new Map();
    if (window.__bofIconUrlCache.has(iconKey)) return window.__bofIconUrlCache.get(iconKey);
    const img = iconImages?.[iconKey];
    if (!img) return '';
    try {
      const w = img.naturalWidth || img.width || 300;
      const h = img.naturalHeight || img.height || 150;
      const frameW = w >= h * 1.6 ? Math.floor(w / 2) : w;
      const canvas = document.createElement('canvas');
      canvas.width = frameW;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, frameW, h, 0, 0, frameW, h);
      const url = canvas.toDataURL('image/png');
      window.__bofIconUrlCache.set(iconKey, url);
      return url;
    } catch {
      return '';
    }
  }

  function applyFreeplayCharacterSelection(charId) {
    fpPlayableChar = charId;
    fpCategoryIdx = Math.min(fpCategoryIdx, getFreeplayCategories().length - 1);
    fpCharSwitchFlash = 1.0;





    if (typeof cachedFpKey !== 'undefined') cachedFpKey = '';
    const updatedList = getFilteredFreeplayItems();
    fpSelected = Math.min(fpSelected, Math.max(0, updatedList.length - 1));
    fpSelectedFloat = fpSelected;
    updateFreeplayPreview();
  }

  function closeBofCharSelectMenu() {
    bofCharMenuOpen = false;
    const el = document.getElementById('mf-char-select-overlay');
    if (el) el.remove();
  }

  function renderBofCharSelectMenu() {
    const opts = getPlayableCharOptions();
    let overlay = document.getElementById('mf-char-select-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'mf-char-select-overlay';
      Object.assign(overlay.style, {
        position: 'fixed',
        inset: '0',
        zIndex: '99998',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(2, 6, 23, 0.72)',
        backdropFilter: 'blur(6px)',
        fontFamily: '"Fredoka", "Segoe UI", system-ui, sans-serif',
      });
      overlay.addEventListener('click', (ev) => {
        if (ev.target === overlay) closeBofCharSelectMenu();
      });
      document.body.appendChild(overlay);
    }

    overlay.innerHTML = '';
    const panel = document.createElement('div');
    Object.assign(panel.style, {
      width: '340px',
      maxWidth: '92vw',
      borderRadius: '18px',
      background: 'linear-gradient(180deg, rgba(15, 23, 42, 0.97), rgba(30, 27, 75, 0.97))',
      border: '2px solid rgba(168, 85, 247, 0.65)',
      boxShadow: '0 22px 50px rgba(0, 0, 0, 0.75)',
      padding: '18px',
      color: '#F8FAFC',
    });

    const header = document.createElement('div');
    header.innerHTML = '<div style="font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#C084FC;font-weight:700;">Select Character</div><div style="font-size:20px;font-weight:800;margin-top:2px;">Freeplay Roster</div>';
    header.style.marginBottom = '14px';
    panel.appendChild(header);

    opts.forEach((opt, idx) => {
      const selected = idx === bofCharMenuIndex;
      const active = fpPlayableChar === opt.id;
      const row = document.createElement('button');
      row.type = 'button';
      Object.assign(row.style, {
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        padding: '10px 14px',
        marginBottom: idx === opts.length - 1 ? '0' : '9px',
        borderRadius: '12px',
        border: selected ? `2px solid ${opt.accent}` : '2px solid rgba(148, 163, 184, 0.22)',
        background: selected ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.65)',
        color: '#F8FAFC',
        cursor: 'pointer',
        textAlign: 'left',
        transform: selected ? 'scale(1.02)' : 'scale(1)',
        transition: 'all 0.14s ease',
      });

      const left = document.createElement('div');
      Object.assign(left.style, { display: 'flex', alignItems: 'center', gap: '12px' });

      const iconUrl = getIconDataUrl(opt.iconKey);
      if (iconUrl) {
        const img = document.createElement('img');
        img.src = iconUrl;
        Object.assign(img.style, {
          width: '46px',
          height: '46px',
          objectFit: 'contain',
          filter: selected ? 'drop-shadow(0 2px 8px rgba(0,0,0,0.6))' : 'none',
        });
        left.appendChild(img);
      }

      const textWrap = document.createElement('div');
      textWrap.innerHTML = `<div style="font-size:18px;font-weight:800;line-height:1.1;color:${selected ? opt.accent : '#F8FAFC'}">${opt.name}</div><div style="font-size:12px;color:#CBD5E1;margin-top:2px;">${opt.subtitle}</div>`;
      left.appendChild(textWrap);
      row.appendChild(left);

      if (active) {
        const badge = document.createElement('span');
        badge.textContent = 'ACTIVE';
        Object.assign(badge.style, {
          fontSize: '10px',
          fontWeight: '800',
          letterSpacing: '0.8px',
          padding: '4px 8px',
          borderRadius: '999px',
          background: opt.accent,
          color: '#090D16',
        });
        row.appendChild(badge);
      }

      row.addEventListener('mouseenter', () => {
        bofCharMenuIndex = idx;
        renderBofCharSelectMenu();
      });
      row.addEventListener('click', () => {
        closeBofCharSelectMenu();
        applyFreeplayCharacterSelection(opt.id);
      });

      panel.appendChild(row);
    });

    const footer = document.createElement('div');
    footer.textContent = '↑/↓ or TAB to Cycle  •  ENTER to Select  •  ESC to Close';
    Object.assign(footer.style, {
      marginTop: '12px',
      textAlign: 'center',
      fontSize: '11px',
      color: '#94A3B8',
      fontWeight: '600',
    });
    panel.appendChild(footer);

    overlay.appendChild(panel);
  }

  function openBofCharSelectMenu() {
    const opts = getPlayableCharOptions();
    if (opts.length <= 2) {
      applyFreeplayCharacterSelection(fpPlayableChar === 'bf' ? 'pico' : 'bf');
      return;
    }
    bofCharMenuOpen = true;
    const curIdx = opts.findIndex((o) => o.id === fpPlayableChar);
    bofCharMenuIndex = curIdx >= 0 ? curIdx : 0;
    renderBofCharSelectMenu();
  }

  function getFreeplayCategories() {
    return fpPlayableChar === 'bf' ? FP_CATEGORIES : FP_CATEGORIES.slice(0, -1);
  }

  function songSupportsErectForChar(item, playableChar = fpPlayableChar) {
    if (!item || !item.hasErect) return false;
    if (item.week === 8 && playableChar === 'bf') return false;
    if (playableChar === 'pico') {
      if (item.hasPicoErect !== undefined) return Boolean(item.hasPicoErect);
      return item.week === 8 || Boolean(item.picoErect);
    }
    return true;
  }

  function songSupportsHell(item) {
    return Boolean(item && ((item.id === 'dadbattle' || item.id === 'bopeebo' || item.id === 'fresh' || item.id === 'spookeez') || item.isRandom));
  }

  function getAllowedFreeplayDiffs(item, playableChar = fpPlayableChar) {
    const base = songSupportsErectForChar(item, playableChar)
      ? ['easy', 'normal', 'hard', 'erect', 'nightmare']
      : ['easy', 'normal', 'hard'];
    return songSupportsHell(item) ? [...base, 'hell'] : base;
  }

  function getEffectiveFreeplayDiff(item, diff, playableChar = fpPlayableChar) {
    if (diff === 'hell') return songSupportsHell(item) ? 'hell' : 'hard';
    if (diff !== 'erect' && diff !== 'nightmare') return diff;
    if (!songSupportsErectForChar(item, playableChar)) return 'hard';
    return diff;
  }

  function getFreeplayDisplayTitle(item, playableChar, diff) {
    if (item.isRandom) return item.title;
    if (playableChar === 'pico' && item.week < 8 && item.hasPico) {
      return `${item.title} (Pico Mix)`;
    }
    if (playableChar === 'bf' && item.week === 8 && item.bfMix) {
      return `${item.title} (BF Mix)`;
    }
    const effectiveDiff = getEffectiveFreeplayDiff(item, diff, playableChar);
    if (effectiveDiff === 'hell') return item.title + ' (Hell)'; return effectiveDiff === 'erect' || effectiveDiff === 'nightmare'
      ? `${item.title} (Erect)`
      : item.title;
  }

  function getFilteredFreeplayItems() {
    if (fpPlayableChar === 'bof') {
      return FREEPLAY_ITEMS.filter((it) => it && !it.isRandom && (Boolean(it.bofMix) || String(it.id || '').includes('_bof')));
    }
    const basePool = FREEPLAY_ITEMS.filter((it) => !it?.bofMix && !String(it?.id || '').includes('_bof'));
    const key = `${fpPlayableChar}_${fpCategoryIdx}`;
    if (key === cachedFpKey) return cachedFpList;

    const cat = getFreeplayCategories()[fpCategoryIdx] || 'ALL';
    cachedFpList = basePool.filter((i) => {
      if (i.isRandom) return cat !== 'BF MIXES' || fpPlayableChar === 'bf';
      if (fpPlayableChar === 'pico' && !i.hasPico) return false;
      if (fpPlayableChar === 'bf' && i.week === 8 && !i.bfMix) return false;
      if (cat === 'VOL 1') return i.album === 'FNF OST VOL 1';
      if (cat === 'VOL 2') return i.album === 'FNF OST VOL 2';
      if (cat === 'ERECT') return songSupportsErectForChar(i, fpPlayableChar);
      if (cat === 'BF MIXES') return fpPlayableChar === 'bf' && Boolean(i.bfMix);
      return true;
    });
    cachedFpKey = key;
    return cachedFpList;
  }

  let onComboMenu = true;
  let draggingComboTarget = null;
  let dragStartMouse = { x: 0, y: 0 };
  let dragStartOffset = { x: 0, y: 0 };
  let beatHitBanner = { alpha: 0, y: 320, vy: 0 };
  let offsetAudioSrc = null;
  let offsetAudioStart = 0;

  let activeChart = null;
  let noteScanStart = 0;
  let noteRenderStart = 0;
  let secScanStart = 0;
  let activeDiffName = 'hard';
  let activeCharVariation = 'bf';
  let activeDuration = 120;
  let activeAudioSources = [];
  let playerVoiceGain = null;
  let audioStartTime = 0;
  let songTime = 0;
  let lastBeat = -1;
  let score = 0;
  let misses = 0;
  let combo = 0;
  let maxCombo = 0;
  let totalNotesJudged = 0;
  let accuracySum = 0;
  let health = 1.0;
  let iconBeatScale = 1.0;
  let ratingPopup = null;
  let cachedHudText = '';
  let cachedHudKey = '';
  const hudTextCanvas = document.createElement('canvas');
  hudTextCanvas.width = 960;
  hudTextCanvas.height = 36;
  const hudTextCtx = hudTextCanvas.getContext('2d');

  const heldDirs = [false, false, false, false, false, false, false, false, false];
  const heldCodes = new Set();
  const activeTouches = new Map();
  let touchScrollState = {
    pointerId: null,
    startY: 0,
    lastY: 0,
    accumY: 0,
    moved: false,
  };
  let suppressNextClick = false;

  const isIosLikeDevice = () => (
    /iP(hone|ad|od)/i.test(navigator.userAgent || '') ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
  const isStandaloneApp = () => Boolean(
    window.navigator?.standalone ||
    window.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen)').matches
  );
  const isNativeFullscreenSupported = () => Boolean(
    document.documentElement.requestFullscreen ||
    document.documentElement.webkitRequestFullscreen
  );
  const isAnyFullscreenActive = () => Boolean(
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    isStandaloneApp() ||
    document.documentElement.classList.contains('ios-pseudo-fs')
  );

  async function toggleFullscreenMode() {
    try {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (!isNativeFullscreenSupported() || isIosLikeDevice()) {
        if (isStandaloneApp()) {
          showStatusBanner('Already running in Home Screen fullscreen', '#4ADE80', 2.0);
          return;
        }
        const rootEl = document.documentElement;
        const nextPseudo = !rootEl.classList.contains('ios-pseudo-fs');
        rootEl.classList.toggle('ios-pseudo-fs', nextPseudo);
        try { window.scrollTo(0, 1); } catch {}
        showStatusBanner(
          nextPseudo
            ? 'iOS Safari: Share -> Add to Home Screen for true fullscreen'
            : 'Exited fit mode',
          '#7DD3FC',
          4.0
        );
        return;
      }
      if (!fsEl) {
        const target = document.documentElement;
        if (target.requestFullscreen) {
          try {
            await target.requestFullscreen({ navigationUI: 'hide' });
          } catch {
            await target.requestFullscreen();
          }
        } else if (target.webkitRequestFullscreen) {
          target.webkitRequestFullscreen();
        }
        setTimeout(() => {
          if (screen.orientation?.lock) {
            screen.orientation.lock('landscape').catch(() => {});
          }
        }, 120);
        setTimeout(() => {
          try { window.scrollTo(0, 0); } catch {}
        }, 180);
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      }
    } catch (err) {
      showStatusBanner('Fullscreen unavailable on this browser', '#FACC15', 2.0);
    }
  }

  const mobileFsModal = document.getElementById('mobile-fs-modal');
  const mobileFsYes = document.getElementById('mobile-fs-yes');
  const mobileFsNo = document.getElementById('mobile-fs-no');
  let fsPromptDismissed = false;

  function syncMobileFullscreenPrompt() {
    if (!mobileFsModal) return;
    const isFs = isAnyFullscreenActive();
    if (!isMobileDevice || isFs || fsPromptDismissed) {
      mobileFsModal.hidden = true;
    } else {
      if (!isNativeFullscreenSupported() || isIosLikeDevice()) {
        const p = mobileFsModal.querySelector('p');
        if (p) p.textContent = 'iPhone Safari blocks browser fullscreen. For true bar-free fullscreen, tap Share -> Add to Home Screen and open Multi Funk from there, or tap below to fit the screen.';
        if (mobileFsYes) mobileFsYes.textContent = 'Fit Screen';
      }
      mobileFsModal.hidden = false;
    }
  }

  if (mobileFsYes) {
    mobileFsYes.addEventListener('click', async () => {
      fsPromptDismissed = true;
      if (mobileFsModal) mobileFsModal.hidden = true;
      await toggleFullscreenMode();
    });
  }
  if (mobileFsNo) {
    mobileFsNo.addEventListener('click', () => {
      fsPromptDismissed = true;
      if (mobileFsModal) mobileFsModal.hidden = true;
    });
  }
  document.addEventListener('fullscreenchange', syncMobileFullscreenPrompt);
  document.addEventListener('webkitfullscreenchange', syncMobileFullscreenPrompt);
  syncMobileFullscreenPrompt();

  function getFullscreenButtonRect() {
    if (gameState === 'online' && !onlinePanel.hidden) return null;
    if (gameState === 'playing' || gameState === 'countdown') {
      return { x: CANVAS_WIDTH - 168, y: 14, w: 64, h: 52 };
    }
    if (gameState === 'story' || gameState === 'freeplay') {
      return { x: CANVAS_WIDTH - 248, y: 10, w: 72, h: 42 };
    }
    return { x: CANVAS_WIDTH - 88, y: 14, w: 72, h: 44 };
  }

  const activeTouchLanes = new Map();

  let touchHitboxMode = isMobileDevice ? 'full' : 'receptors';

  window.__setTouchHitboxMode = function (mode) {
    if (mode === 'full' || mode === 'receptors') {
      touchHitboxMode = mode;
      showStatusBanner(
        mode === 'full' ? 'Touch zones: FULL SCREEN (4 wide lanes)' : 'Touch zones: ARROWS ONLY (no overlap)',
        '#38BDF8',
        1.8
      );
    }
    return touchHitboxMode;
  };

  function toggleTouchHitboxMode() {
    window.__setTouchHitboxMode(touchHitboxMode === 'full' ? 'receptors' : 'full');
  }

  function getTouchModePillRect() {
    if (gameState !== 'playing' && gameState !== 'countdown') return null;
    if (prefs.layout !== 'vslice' && !isMobileDevice) return null;
    const fs = typeof getFullscreenButtonRect === 'function' ? getFullscreenButtonRect() : null;
    if (fs && fs.x < CANVAS_WIDTH * 0.5 && fs.y < 120) {
      return { x: fs.x, y: fs.y + fs.h + 8, w: 148, h: 30 };
    }
    return { x: 16, y: 16, w: 148, h: 30 };
  }

  function getTouchLaneZones() {
    const localStrums = getStrumsForSide(getLocalSide());
    if (!localStrums || !Array.isArray(localStrums.receptors) || localStrums.receptors.length === 0) {
      return [];
    }
    const recs = localStrums.receptors;
    const count = recs.length;

    // Full-screen mode: divide the entire screen width evenly with ZERO overlap
    if (touchHitboxMode === 'full') {
      const colW = CANVAS_WIDTH / count;
      return recs.map((rec, i) => ({
        lane: i,
        cx: (i + 0.5) * colW,
        left: i * colW,
        right: (i + 1) * colW,
        cy: typeof rec?.baseY === 'number' ? rec.baseY : (Number(rec?.y) || 0),
      }));
    }

    // Arrows-only mode: strict midpoint split between adjacent receptors (ZERO overlap)
    const centers = recs.map((r) => (typeof r?.baseX === 'number' ? r.baseX : (Number(r?.x) || 0)));
    const rawSpacing = count > 1
      ? Math.abs(centers[1] - centers[0])
      : (Number(localStrums.spacing) || 112);
    const spacing = Math.max(24, rawSpacing || Number(localStrums.spacing) || 112);
    const outerPad = spacing * 0.58;
    return recs.map((rec, i) => {
      const cx = centers[i];
      const left = i === 0 ? Math.max(0, cx - outerPad) : (centers[i - 1] + cx) * 0.5;
      const right = i === count - 1 ? Math.min(CANVAS_WIDTH, cx + outerPad) : (cx + centers[i + 1]) * 0.5;
      return {
        lane: i,
        cx,
        left,
        right,
        cy: typeof rec?.baseY === 'number' ? rec.baseY : (Number(rec?.y) || 0),
      };
    });
  }

  function getDirectTouchLanes(mx, my) {
    if (my < 0 || my > CANVAS_HEIGHT) return [];
    const zones = getTouchLaneZones();
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      const inZone = i === zones.length - 1
        ? (mx >= z.left && mx <= z.right)
        : (mx >= z.left && mx < z.right);
      // Strict single lane per finger prevents accidental double hits
      if (inZone) return [z.lane];
    }
    return [];
  }

  function getDirectTouchLane(mx, my) {
    const lanes = getDirectTouchLanes(mx, my);
    return lanes.length > 0 ? lanes[0] : -1;
  }

  function releaseMultiTouchLaneIfUnused(lane, ignorePointerId = null) {
    for (const [pid, laneSet] of activeTouchLanes.entries()) {
      if (pid !== ignorePointerId && laneSet.has(lane)) return;
    }
    for (const [pid, activeLane] of activeTouches.entries()) {
      if (pid !== ignorePointerId && activeLane === lane) return;
    }
    heldDirs[lane] = false;
    const localStrums = getStrumsForSide(getLocalSide());
    if (localStrums) localStrums.setState(lane, 'static');
  }

  function clearMultiTouchPointer(e) {
    const pid = e?.pointerId;
    if (pid === undefined || !activeTouchLanes.has(pid)) return;
    const laneSet = activeTouchLanes.get(pid);
    activeTouchLanes.delete(pid);
    for (const lane of laneSet) releaseMultiTouchLaneIfUnused(lane, pid);
  }

  function clearAllMultiTouchLanes() {
    if (activeTouchLanes.size === 0) return;
    const allSets = Array.from(activeTouchLanes.values());
    activeTouchLanes.clear();
    for (const laneSet of allSets) {
      for (const lane of laneSet) releaseMultiTouchLaneIfUnused(lane);
    }
  }

  function drawVSliceTouchOverlay() {
    if (gameState !== 'playing' && gameState !== 'countdown') return;
    if (prefs.layout !== 'vslice' && !isMobileDevice && activeTouchLanes.size === 0) return;
    const zones = getTouchLaneZones();
    if (zones.length === 0) return;
    const heldByTouch = new Set();
    for (const laneSet of activeTouchLanes.values()) {
      for (const lane of laneSet) heldByTouch.add(lane);
    }
    const laneColors = ['#C24B99', '#00FFFF', '#12FA05', '#F9393F'];
    const arrowLabels = zones.length === 4 ? ['◄', '▼', '▲', '►'] : null;

    ctx.save();
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      const colW = Math.max(1, z.right - z.left);
      const isActive = heldByTouch.has(z.lane);
      const color = zones.length === 4 ? laneColors[i] : '#38BDF8';
      if (isActive) {
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.2;
        ctx.fillRect(z.left, 0, colW, CANVAS_HEIGHT);
        ctx.globalAlpha = 0.6;
        ctx.fillRect(z.left, CANVAS_HEIGHT - 10, colW, 10);
      }
      // Subtle divider ticks showing exact non-overlapping lane boundaries
      ctx.globalAlpha = touchHitboxMode === 'full' ? 0.2 : 0.16;
      ctx.fillStyle = '#FFFFFF';
      if (i > 0) ctx.fillRect(Math.round(z.left), CANVAS_HEIGHT - (touchHitboxMode === 'full' ? 70 : 38), 1, touchHitboxMode === 'full' ? 70 : 38);

      if (touchHitboxMode === 'full') {
        ctx.globalAlpha = isActive ? 0.85 : 0.28;
        ctx.fillStyle = isActive ? color : '#FFFFFF';
        ctx.font = 'bold 28px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(arrowLabels ? arrowLabels[i] : String(i + 1), z.cx, CANVAS_HEIGHT - 36);
      }
    }

    // Small toggle pill so you can switch FULL <-> ARROWS on desktop or phone
    const pill = getTouchModePillRect();
    if (pill) {
      drawRoundedRect(pill.x, pill.y, pill.w, pill.h, 8);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.76)';
      ctx.globalAlpha = 0.92;
      ctx.fill();
      ctx.strokeStyle = touchHitboxMode === 'full' ? '#38BDF8' : 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#E2E8F0';
      ctx.font = 'bold 12px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(touchHitboxMode === 'full' ? 'ZONES: FULL SCREEN' : 'ZONES: ARROWS', pill.x + pill.w / 2, pill.y + pill.h / 2 + 0.5);
    }
    ctx.restore();
  }
  window.addEventListener('pointerup', clearMultiTouchPointer);
  window.addEventListener('pointercancel', clearMultiTouchPointer);
  window.addEventListener('blur', clearAllMultiTouchLanes);

  function releaseTouchLaneIfUnused(lane, ignorePointerId = null) {
    for (const [pid, activeLane] of activeTouches.entries()) {
      if (pid !== ignorePointerId && activeLane === lane) return;
    }
    heldDirs[lane] = false;
    getStrumsForSide(getLocalSide()).setState(lane, 'static');
  }

  // === Online Emotes System ===
  const ONLINE_EMOTE_DURATION_MS = 2000;
  const ONLINE_EMOTE_COOLDOWN_MS = 1500;
  const ONLINE_EMOTES = [
    { code: '_laugh_', label: 'Laugh', src: 'emotes/laugh.svg' },
    { code: '_grin_', label: 'Grin', src: 'emotes/grin.svg' },
    { code: '_panik_', label: 'Panik', src: 'emotes/panik.svg' },
    { code: '_oops_', label: 'Oops', src: 'emotes/oops.svg' },
    { code: '_unimpressed_', label: 'Unimpressed', src: 'emotes/unimpressed.svg' },
    { code: '_sad_', label: 'Sad', src: 'emotes/sad.svg' },
    { code: '_good_', label: 'Good', src: 'emotes/good.svg' },
  ];
  const onlineEmoteButtonImg = new Image();
  onlineEmoteButtonImg.src = 'emotes/button.svg';
  const onlineEmoteImageMap = new Map();
  for (const emoteDef of ONLINE_EMOTES) {
    const img = new Image();
    img.src = emoteDef.src;
    onlineEmoteImageMap.set(emoteDef.code, img);
  }
  const onlineEmoteUnsubscribers = new Map();
  const activeCharacterEmotes = new Map(); // `${side}:${slot}` -> { code, startMs, expiresAtMs }
  let emotePickerOpen = false;
  let emoteCooldownUntilMs = 0;

  function isOnlineEmoteMatchActive() {
    return (
      fpReturnMode === 'online' &&
      Boolean(onlineSession) &&
      (gameState === 'playing' || gameState === 'countdown')
    );
  }

  function clearAllOnlineEmoteState() {
    for (const unsub of onlineEmoteUnsubscribers.values()) {
      try { unsub(); } catch { /* ignore */ }
    }
    onlineEmoteUnsubscribers.clear();
    activeCharacterEmotes.clear();
    emotePickerOpen = false;
    emoteCooldownUntilMs = 0;
  }

  function showCharacterEmote(side, slot, code) {
    if (!onlineEmoteImageMap.has(code)) return;
    const nowMs = performance.now();
    activeCharacterEmotes.set(`${side}:${slot}`, {
      code,
      startMs: nowMs,
      expiresAtMs: nowMs + ONLINE_EMOTE_DURATION_MS,
    });
  }

  function handleRemoteLobbyEmote(event, peerUid) {
    if (!isOnlineEmoteMatchActive() || !event || typeof event.code !== 'string') return;
    if (!onlineEmoteImageMap.has(event.code)) return;
    const norm = getNormalizedOnlinePlayers(onlineLobbyData);
    const sender = norm.find((p) => p.uid === peerUid);
    const senderSide = sender?.side || (onlineSession.side === 'player' ? 'opponent' : 'player');
    const senderSlot = sender?.slot || 0;
    showCharacterEmote(senderSide, senderSlot, event.code);
  }

  function triggerLocalEmote(code) {
    if (!isOnlineEmoteMatchActive()) return;
    if (!onlineEmoteImageMap.has(code)) return;
    const nowMs = performance.now();
    if (nowMs < emoteCooldownUntilMs) return;

    emoteCooldownUntilMs = nowMs + ONLINE_EMOTE_COOLDOWN_MS;
    emotePickerOpen = false;
    showCharacterEmote(onlineSession.side, onlineSession.slot || 0, code);

    const sessionSnap = onlineSession;
    getOnlineModule()
      .then(({ publishLobbyEmote }) => publishLobbyEmote(sessionSnap, code))
      .catch((error) => setOnlineStatus(`Could not send emote: ${error.message}`));
  }

  function getEmoteButtonRect() {
    if (!isOnlineEmoteMatchActive()) return null;
    const fs = getFullscreenButtonRect();
    if (!fs) return null;
    const w = 64;
    return { x: fs.x - w - 8, y: fs.y, w, h: fs.h };
  }

  function getEmotePickerLayout() {
    const btn = getEmoteButtonRect();
    if (!btn || !emotePickerOpen) return null;
    const pad = 8;
    const gap = 8;
    const itemW = 68;
    const itemH = 52;
    const cols = Math.min(4, Math.max(1, ONLINE_EMOTES.length));
    const rows = Math.ceil(ONLINE_EMOTES.length / cols);
    const panelW = pad * 2 + cols * itemW + (cols - 1) * gap;
    const panelH = pad * 2 + rows * itemH + (rows - 1) * gap;
    const panelX = Math.max(12, Math.min(CANVAS_WIDTH - panelW - 12, btn.x + btn.w - panelW));
    const panelY = btn.y + btn.h + 8;

    const items = ONLINE_EMOTES.map((emoteDef, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      return {
        code: emoteDef.code,
        label: emoteDef.label,
        x: panelX + pad + col * (itemW + gap),
        y: panelY + pad + row * (itemH + gap),
        w: itemW,
        h: itemH,
      };
    });

    return { panelX, panelY, panelW, panelH, items };
  }

  function handleOnlineEmotePointerDown(mx, my) {
    const btn = getEmoteButtonRect();
    if (!btn) {
      emotePickerOpen = false;
      return false;
    }

    if (mx >= btn.x && mx <= btn.x + btn.w && my >= btn.y && my <= btn.y + btn.h) {
      emotePickerOpen = !emotePickerOpen;
      return true;
    }

    if (emotePickerOpen) {
      const layout = getEmotePickerLayout();
      if (layout) {
        for (const item of layout.items) {
          if (mx >= item.x && mx <= item.x + item.w && my >= item.y && my <= item.y + item.h) {
            triggerLocalEmote(item.code);
            return true;
          }
        }
        if (
          mx >= layout.panelX &&
          mx <= layout.panelX + layout.panelW &&
          my >= layout.panelY &&
          my <= layout.panelY + layout.panelH
        ) {
          return true;
        }
      }
      // Close picker without blocking gameplay taps outside the menu
      emotePickerOpen = false;
    }

    return false;
  }

  function drawSvgContain(img, x, y, w, h) {
    if (!img || !img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) return false;
    const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    return true;
  }

  function drawOnlineEmotesWorld() {
    if (!isOnlineEmoteMatchActive() || activeCharacterEmotes.size === 0) return;
    const nowMs = performance.now();

    for (const [key, entry] of activeCharacterEmotes.entries()) {
      if (nowMs >= entry.expiresAtMs) {
        activeCharacterEmotes.delete(key);
        continue;
      }

      const [side, slotStr] = key.split(':');
      const slot = Number(slotStr) || 0;
      const ch = getCharacterForSideAndSlot(side, slot);
      if (!ch) continue;

      const img = onlineEmoteImageMap.get(entry.code);
      if (!img || !img.complete || img.naturalWidth <= 0) continue;

      const elapsed = nowMs - entry.startMs;
      const remaining = entry.expiresAtMs - nowMs;

      let scale = 1;
      if (elapsed < 160) {
        const t = elapsed / 160;
        scale = 0.3 + 0.85 * Math.sin(t * Math.PI * 0.65);
      }
      const alpha = remaining < 300 ? Math.max(0, remaining / 300) : 1;
      const floatY = (elapsed / ONLINE_EMOTE_DURATION_MS) * 28;

      let cx = ch.x;
      let topY = ch.y - 280;
      if (ch.anchorBottomCenter) {
        const h = typeof getCharacterHeight === 'function' ? (Number(getCharacterHeight(ch)) || 0) : 0;
        topY = ch.y - (h > 0 ? h : 320);
      } else {
        const frame = ch.currentAnim?.frames?.[ch.frameIndex] || ch.currentAnim?.frames?.[0];
        const chScale = Number(ch.scale) || 1;
        const w = frame ? frame.frameWidth * chScale : 420;
        cx = ch.x + w / 2;
        topY = ch.y;
      }

      const bubbleW = 112;
      const bubbleH = 82;
      const anchorX = cx;
      const anchorY = topY - 18 - floatY;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(anchorX, anchorY);
      ctx.scale(scale, scale);

      const bx = -bubbleW / 2;
      const by = -bubbleH - 12;

      drawRoundedRect(bx, by, bubbleW, bubbleH, 16);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.fill();
      ctx.strokeStyle = '#543883';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-10, by + bubbleH - 1);
      ctx.lineTo(0, by + bubbleH + 12);
      ctx.lineTo(10, by + bubbleH - 1);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-10, by + bubbleH);
      ctx.lineTo(0, by + bubbleH + 12);
      ctx.lineTo(10, by + bubbleH);
      ctx.strokeStyle = '#543883';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      drawSvgContain(img, bx + 10, by + 8, bubbleW - 20, bubbleH - 16);
      ctx.restore();
    }
  }

  const hudOverlayState = {
    bound: false,
    fsBtn: null,
    fsIconPath: null,
    emoteBtn: null,
    emoteCd: null,
    pickerEl: null,
    itemBtns: [],
    lastRects: {},
    lastFsActive: null,
    lastEmoteOpen: null,
    lastCooldown: null,
    lastCdText: '',
    lastCols: 0,
  };

  function setHudRect(el, key, x, y, w, h) {
    const sig = `${x}|${y}|${w}|${h}`;
    if (hudOverlayState.lastRects[key] === sig) return;
    hudOverlayState.lastRects[key] = sig;
    el.style.left = `${(x / CANVAS_WIDTH) * 100}%`;
    el.style.top = `${(y / CANVAS_HEIGHT) * 100}%`;
    el.style.width = `${(w / CANVAS_WIDTH) * 100}%`;
    el.style.height = `${(h / CANVAS_HEIGHT) * 100}%`;
  }

  function ensureHudOverlayControls() {
    if (hudOverlayState.bound) return true;
    const fsBtn = document.getElementById('hud-fs-btn');
    const fsIconPath = document.getElementById('hud-fs-icon-path');
    const emoteBtn = document.getElementById('hud-emote-btn');
    const emoteCd = document.getElementById('hud-emote-cd');
    const pickerEl = document.getElementById('hud-emote-picker');
    if (!fsBtn || !emoteBtn || !pickerEl) return false;

    hudOverlayState.fsBtn = fsBtn;
    hudOverlayState.fsIconPath = fsIconPath;
    hudOverlayState.emoteBtn = emoteBtn;
    hudOverlayState.emoteCd = emoteCd;
    hudOverlayState.pickerEl = pickerEl;

    fsBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    fsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFullscreenMode();
    });

    emoteBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    emoteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!isOnlineEmoteMatchActive()) {
        emotePickerOpen = false;
        syncOnlineEmoteOverlay();
        return;
      }
      emotePickerOpen = !emotePickerOpen;
      syncOnlineEmoteOverlay();
    });

    pickerEl.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    pickerEl.addEventListener('click', (e) => {
      e.stopPropagation();
    });

    pickerEl.textContent = '';
    hudOverlayState.itemBtns = ONLINE_EMOTES.map((emoteDef) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hud-emote-item';
      btn.setAttribute('role', 'menuitem');
      btn.setAttribute('aria-label', emoteDef.label);
      btn.title = emoteDef.label;

      const img = document.createElement('img');
      img.src = emoteDef.src;
      img.alt = emoteDef.label;
      img.draggable = false;
      btn.appendChild(img);

      btn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerLocalEmote(emoteDef.code);
        syncOnlineEmoteOverlay();
      });

      pickerEl.appendChild(btn);
      return btn;
    });

    hudOverlayState.bound = true;
    return true;
  }

  function syncOnlineEmoteOverlay() {
    if (!onlineSession && onlineEmoteUnsubscribers.size > 0) {
      clearAllOnlineEmoteState();
    }
    if (!ensureHudOverlayControls()) return;
    const { emoteBtn, emoteCd, pickerEl, itemBtns } = hudOverlayState;

    if (!isOnlineEmoteMatchActive()) {
      emotePickerOpen = false;
      activeCharacterEmotes.clear();
      if (!emoteBtn.hidden) emoteBtn.hidden = true;
      if (!pickerEl.hidden) pickerEl.hidden = true;
      return;
    }

    const rect = getEmoteButtonRect();
    if (!rect) {
      if (!emoteBtn.hidden) emoteBtn.hidden = true;
      if (!pickerEl.hidden) pickerEl.hidden = true;
      return;
    }

    if (emoteBtn.hidden) emoteBtn.hidden = false;
    setHudRect(emoteBtn, 'emote', rect.x, rect.y, rect.w, rect.h);

    const nowMs = performance.now();
    const cooldownLeftMs = Math.max(0, emoteCooldownUntilMs - nowMs);
    const onCooldown = cooldownLeftMs > 0;

    if (hudOverlayState.lastEmoteOpen !== emotePickerOpen) {
      hudOverlayState.lastEmoteOpen = emotePickerOpen;
      emoteBtn.classList.toggle('is-open', emotePickerOpen);
    }

    if (hudOverlayState.lastCooldown !== onCooldown) {
      hudOverlayState.lastCooldown = onCooldown;
      emoteBtn.classList.toggle('is-cooldown', onCooldown);
      for (const b of itemBtns) b.disabled = onCooldown;
    }

    if (emoteCd) {
      if (onCooldown) {
        const cdText = `${(cooldownLeftMs / 1000).toFixed(1)}s`;
        if (emoteCd.hidden) emoteCd.hidden = false;
        if (hudOverlayState.lastCdText !== cdText) {
          hudOverlayState.lastCdText = cdText;
          emoteCd.textContent = cdText;
        }
      } else if (!emoteCd.hidden) {
        emoteCd.hidden = true;
        hudOverlayState.lastCdText = '';
      }
    }

    const layout = getEmotePickerLayout();
    if (!layout) {
      if (!pickerEl.hidden) pickerEl.hidden = true;
      return;
    }

    if (pickerEl.hidden) pickerEl.hidden = false;
    setHudRect(pickerEl, 'picker', layout.panelX, layout.panelY, layout.panelW, layout.panelH);
    const cols = Math.min(4, Math.max(1, ONLINE_EMOTES.length));
    if (hudOverlayState.lastCols !== cols) {
      hudOverlayState.lastCols = cols;
      pickerEl.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    }
  }

  function drawOnlineEmoteButton() {
    syncOnlineEmoteOverlay();
  }

  function drawFullscreenButton() {
    if (!ensureHudOverlayControls()) return;
    const { fsBtn, fsIconPath } = hudOverlayState;
    const rect = getFullscreenButtonRect();
    if (!rect) {
      if (!fsBtn.hidden) fsBtn.hidden = true;
      return;
    }

    if (fsBtn.hidden) fsBtn.hidden = false;
    setHudRect(fsBtn, 'fs', rect.x, rect.y, rect.w, rect.h);

    const isFs = isAnyFullscreenActive();
    if (hudOverlayState.lastFsActive !== isFs) {
      hudOverlayState.lastFsActive = isFs;
      fsBtn.classList.toggle('is-active', isFs);
      if (fsIconPath) {
        fsIconPath.setAttribute(
          'd',
          isFs
            ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5'
            : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'
        );
      }
    }
  }
  const dirToSingAnim = ['singLEFT', 'singDOWN', 'singUP', 'singRIGHT'];
  const dirToMissAnim = ['singLEFTmiss', 'singDOWNmiss', 'singUPmiss', 'singRIGHTmiss'];

  function stopAllAudio() {
    for (const src of activeAudioSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Already stopped
      }
    }
    activeAudioSources = [];
    playerVoiceGain = null;

    if (offsetAudioSrc) {
      try {
        offsetAudioSrc.stop();
        offsetAudioSrc.disconnect();
      } catch {
        // Already stopped
      }
      offsetAudioSrc = null;
    }

    if (bgMusicSource) {
      try {
        bgMusicSource.stop();
        bgMusicSource.disconnect();
      } catch {
        // Already stopped
      }
      bgMusicSource = null;
    }
  }

  function playLoopBuffer(buf, offsetSec = 0, volume = 0.65) {
    stopAllAudio();
    if (!buf) return;
    bgMusicSource = audioCtx.createBufferSource();
    bgMusicSource.buffer = buf;
    bgMusicSource.loop = true;
    const gain = audioCtx.createGain();
    gain.gain.value = volume;
    bgMusicSource.connect(gain);
    gain.connect(audioCtx.destination);
    bgMusicSource.start(audioCtx.currentTime, offsetSec % Math.max(1, buf.duration));
  }

  function getGameOverAudioVariant() {
    const isPico = activeCharVariation === 'pico' || activePlayerId === 'pico-playable' || activePlayerId === 'pico';
    const isPixel = boyfriend.pixelArt || activePlayerId === 'bf-pixel';
    if (isPico && isPixel) return 'pixel-pico';
    if (isPico) return 'pico';
    if (isPixel) return 'pixel';
    return 'bf';
  }

  let __activeStoryWeekId = null;
  let __lastStartedSongId = null;
  let __pendingCutsceneSrc = null;
  let __activeCutsceneCleanup = null;

  const ONLINE_CUTSCENES = {
    'common-sense': { src: './cutscenes/nonsense/common-sense/Cutscene1.webm', durationMs: 9500 },
    'highlights':   { src: './cutscenes/nonsense/highlights/Cutscene2.webm',   durationMs: 7700 },
    'context':      { src: './cutscenes/nonsense/context/Cutscene3.webm',      durationMs: 16700 },
    'nonsense':     { src: './cutscenes/nonsense/nonsense/Cutscene4.webm',     durationMs: 15200 },
  };

  const WHITTY_DIALOGUE_CONFIGS = {
    'lo-fight': {
      dialogueTxtUrl: './assets/dialogue/whitty/lo-fight/lo-fightDialogue.txt',
      portraitDir: './assets/dialogue/whitty',
      bubbleXml: './assets/dialogue/whitty/speech_bubble_talking.xml',
      bubbleImg: './assets/dialogue/whitty/speech_bubble_talking.png',
      speakerMap: { dad: 'whittyPort', bf: 'boyfriendPort' },
      defaultPortraitExpressions: { whittyPort: 'normal', boyfriendPort: 'normal' },
      speakerLabels: { whittyPort: 'WHITTY', boyfriendPort: 'BOYFRIEND' },
      speakerBlips: { whittyPort: './assets/sounds/whitty/whitty.ogg', boyfriendPort: './assets/dialogue/dialogue.ogg' },
      musicSrc: './assets/sounds/whitty/city.ogg',
      musicVolume: 0.4,
      backdropLayers: [
        { img: './stages/alley/whittyBack.png', cover: true },
      ],
    },
    overhead: {
      dialogueTxtUrl: './assets/dialogue/whitty/overhead/overheadDialogue.txt',
      portraitDir: './assets/dialogue/whitty',
      bubbleXml: './assets/dialogue/whitty/speech_bubble_talking.xml',
      bubbleImg: './assets/dialogue/whitty/speech_bubble_talking.png',
      speakerMap: { dad: 'whittyPort', bf: 'boyfriendPort' },
      defaultPortraitExpressions: { whittyPort: 'agitated', boyfriendPort: 'normal' },
      speakerLabels: { whittyPort: 'WHITTY', boyfriendPort: 'BOYFRIEND' },
      speakerBlips: { whittyPort: './assets/sounds/whitty/whitty.ogg', boyfriendPort: './assets/dialogue/dialogue.ogg' },
      musicSrc: './assets/sounds/whitty/city.ogg',
      musicVolume: 0.4,
      backdropLayers: [
        { img: './stages/alley/whittyBack.png', cover: true },
      ],
    },
    ballistic: {
      dialogueTxtUrl: './assets/dialogue/whitty/ballistic/ballisticDialogue.txt',
      portraitDir: './assets/dialogue/whitty',
      bubbleXml: './assets/dialogue/whitty/speech_bubble_talking.xml',
      bubbleImg: './assets/dialogue/whitty/speech_bubble_talking.png',
      speakerMap: { dad: 'whittyPort', bf: 'boyfriendPort' },
      defaultPortraitExpressions: { whittyPort: 'crazy', boyfriendPort: 'normal' },
      speakerLabels: { whittyPort: 'WHITTY', boyfriendPort: 'BOYFRIEND' },
      speakerBlips: { whittyPort: './assets/sounds/whitty/ballistic.ogg', boyfriendPort: './assets/dialogue/dialogue.ogg' },
      angryShake: true,
      musicSrc: './assets/sounds/whitty/windLmao.ogg',
      musicVolume: 0.35,
      backdropLayers: [
        { img: './stages/alley-ballistic/ballisticBG.png', xml: './stages/alley-ballistic/ballisticBG.xml', prefix: 'Background Whitty Moving', cover: true },
        { img: './stages/alley-ballistic/thefunnyeffect.png', cover: true },
      ],
    },
  };

  function playWhittyIntroSequence(songId, onComplete, options = {}) {
    if (typeof __activeCutsceneCleanup === 'function') {
      __activeCutsceneCleanup(false);
    }
    stopAllAudio();
    gameState = 'cutscene';

    let active = true;
    let currentCleanup = null;
    const stopAll = (runFinal = false) => {
      if (!active) return;
      active = false;
      const fn = currentCleanup;
      currentCleanup = null;
      if (__activeCutsceneCleanup === stopAll) __activeCutsceneCleanup = null;
      if (typeof fn === 'function') fn(false);
      if (runFinal && typeof onComplete === 'function') onComplete();
    };
    __activeCutsceneCleanup = stopAll;

    const dlgCfg = WHITTY_DIALOGUE_CONFIGS[songId];
    const startDialoguePhase = () => {
      if (!active) return;
      if (!dlgCfg) {
        stopAll(true);
        return;
      }
      currentCleanup = playDialogue(dlgCfg, () => stopAll(true), options);
    };

    if (songId === 'lo-fight' || songId === 'ballistic') {
      currentCleanup = playWhittyCutscene(songId, startDialoguePhase, options);
    } else {
      startDialoguePhase();
    }
    return stopAll;
  }

  function getCutsceneAccuracy() {
    if (typeof totalNotesJudged === 'number' && typeof accuracySum === 'number' && totalNotesJudged > 0) {
      return (accuracySum / totalNotesJudged) * 100;
    }
    return 100;
  }

  function playCutscene(videoSrc, onComplete, options = {}) {
    const allowSkip = options.allowSkip !== false;
    if (typeof __activeCutsceneCleanup === 'function') {
      __activeCutsceneCleanup(false);
    }
    stopAllAudio();
    gameState = 'cutscene';

    const resolvedUrl = new URL(videoSrc, document.baseURI).href;
    const host = document.fullscreenElement || document.body;
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden;';

    const video = document.createElement('video');
    video.src = resolvedUrl;
    video.playsInline = true;
    video.preload = 'auto';
    video.disablePictureInPicture = true;
    video.style.cssText = 'width:100%;height:100%;object-fit:contain;background:#000;';

    const gameCanvas = document.querySelector('canvas');
    const prevCanvasVis = gameCanvas ? gameCanvas.style.visibility : '';
    if (gameCanvas) gameCanvas.style.visibility = 'hidden';

    const openedAt = performance.now();
    let skipUnlocked = false;
    let unlockTimer = null;
    let activeBlobUrl = null;
    let triedBlobFallback = false;
    let finished = false;
    let unmuteBtn = null;
    let maxTimer = null;

    const onEnded = () => finish(true);

    const onError = () => {
      const err = video.error;
      const codeNames = { 1: 'ABORTED', 2: 'NETWORK', 3: 'DECODE', 4: 'SRC_NOT_SUPPORTED' };
      console.warn(
        'Cutscene failed to load:',
        resolvedUrl,
        '| code:', err ? `${err.code} (${codeNames[err.code] || 'UNKNOWN'})` : 'none',
        '| msg:', err?.message || '(empty)',
        '| networkState:', video.networkState,
        '| readyState:', video.readyState,
        '| blobFallback:', triedBlobFallback,
      );
      if (finished) return;
      if (!triedBlobFallback) {
        triedBlobFallback = true;
        fetch(resolvedUrl, { cache: 'no-store' })
          .then((r) => {
            console.warn(
              'Cutscene fallback fetch:',
              r.status,
              r.headers.get('content-type'),
              '| ranges:', r.headers.get('accept-ranges'),
              '| len:', r.headers.get('content-length'),
            );
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.blob();
          })
          .then((blob) => {
            if (finished) return;
            activeBlobUrl = URL.createObjectURL(blob);
            video.src = activeBlobUrl;
            video.load();
            tryPlayVideo();
          })
          .catch((fallbackErr) => {
            console.warn('Cutscene fallback failed:', fallbackErr);
            finish(true);
          });
        return;
      }
      finish(true);
    };

    const cleanupMediaListeners = () => {
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('error', onError);
    };

    const finish = (runCallback = true) => {
      if (finished) return;
      finished = true;
      if (unlockTimer !== null) clearTimeout(unlockTimer);
      if (maxTimer !== null) clearTimeout(maxTimer);
      window.removeEventListener('keydown', onKeyDown, true);
      cleanupMediaListeners();
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {}
      if (activeBlobUrl) {
        try { URL.revokeObjectURL(activeBlobUrl); } catch {}
        activeBlobUrl = null;
      }
      overlay.remove();
      if (gameCanvas) gameCanvas.style.visibility = prevCanvasVis;
      __activeCutsceneCleanup = null;
      if (runCallback && typeof onComplete === 'function') onComplete();
    };
    __activeCutsceneCleanup = finish;

    const onKeyDown = (e) => {
      if (e.code === 'Enter' || e.code === 'Escape' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        if (!allowSkip || !skipUnlocked || e.repeat || performance.now() - openedAt < 700) return;
        finish(true);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);

    const tryPlayVideo = () => {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((playErr) => {
          if (finished || playErr?.name === 'AbortError') return;
          console.warn('Cutscene play() rejected:', playErr?.name, playErr?.message);
          video.muted = true;
          if (!unmuteBtn) {
            unmuteBtn = document.createElement('button');
            unmuteBtn.type = 'button';
            unmuteBtn.textContent = 'TAP FOR SOUND';
            unmuteBtn.style.cssText = 'position:fixed;left:20px;bottom:20px;z-index:100000;padding:8px 14px;background:rgba(0,0,0,0.65);color:#fff;border:1px solid rgba(255,255,255,0.45);border-radius:6px;font:700 13px monospace;cursor:pointer;';
            unmuteBtn.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              video.muted = false;
              video.play().catch(() => {});
              unmuteBtn.remove();
              unmuteBtn = null;
            });
            overlay.appendChild(unmuteBtn);
          }
          video.play().catch((err2) => {
            if (!finished && err2?.name !== 'AbortError') {
              console.warn('Cutscene muted play() also failed:', err2?.name, err2?.message);
              finish(true);
            }
          });
        });
      }
    };

    video.addEventListener('ended', onEnded);
    video.addEventListener('error', onError);

    overlay.appendChild(video);
    if (allowSkip) {
      const skipBtn = document.createElement('button');
      skipBtn.type = 'button';
      skipBtn.textContent = 'SKIP (ENTER)';
      skipBtn.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:100000;padding:8px 14px;background:rgba(0,0,0,0.65);color:#fff;border:1px solid rgba(255,255,255,0.45);border-radius:6px;font:700 13px monospace;letter-spacing:0.06em;cursor:pointer;opacity:0.45;transition:opacity 0.2s;';
      skipBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (performance.now() - openedAt < 300) return;
        finish(true);
      });
      unlockTimer = setTimeout(() => {
        skipUnlocked = true;
        skipBtn.style.opacity = '1';
      }, 700);
      overlay.appendChild(skipBtn);
    }
    host.appendChild(overlay);
    if (
      typeof options.maxDurationMs === 'number' &&
      Number.isFinite(options.maxDurationMs) &&
      options.maxDurationMs > 0
    ) {
      maxTimer = setTimeout(() => finish(true), options.maxDurationMs);
    }
    tryPlayVideo();
  }

  function triggerGameOver() {
    if (fpReturnMode === 'online') return;
    if (gameState === 'gameover' || gameState === 'cutscene') return;
    stopAllAudio();
    if (
      fpReturnMode === 'story' &&
      __activeStoryWeekId === 'nonsense' &&
      (__lastStartedSongId === 'nonsense' || __lastStartedSongId === 'nonsensical')
    ) {
      playCutscene('./cutscenes/nonsense/credits/Credits_dieOP.webm', () => returnFromGameplay());
      return;
    }
    const variant = getGameOverAudioVariant();
    playGameOverSfx(variant);

    gameOverState = {
      timer: 0,
      musicStarted: false,
      confirmed: false,
      confirmTimer: 0,
      variant,
    };

    if (boyfriend.animations.has('firstDeath')) {
      boyfriend.playAnim('firstDeath', true, false);
    } else if (boyfriend.animations.has('hurt')) {
      boyfriend.playAnim('hurt', true, false);
    } else if (boyfriend.animations.has('singDOWNmiss')) {
      boyfriend.playAnim('singDOWNmiss', true, false);
    }

    gameState = 'gameover';
  }

  function confirmGameOverRetry() {
    if (gameOverState.confirmed) return;
    gameOverState.confirmed = true;
    gameOverState.confirmTimer = 1.35;
    stopAllAudio();
    playGameOverConfirmSfx(gameOverState.variant);

    if (boyfriend.animations.has('deathConfirm')) {
      boyfriend.playAnim('deathConfirm', true, false);
    } else if (boyfriend.animations.has('hey')) {
      boyfriend.playAnim('hey', true, false);
    }
  }

  async function enterMainMenu() {
    if (gameState === 'online' && onlineSession) {
      await leaveOnlineLobby();
      if (onlineSession) return;
    }
    onlinePanel.hidden = true;
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    gameState = 'menu';
    if (!bgMusicSource && menuMusicBuffer) playLoopBuffer(menuMusicBuffer, 0, 0.65);
  }

  async function enterStoryMenu() {
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    gameState = 'story';
    if (!bgMusicSource && menuMusicBuffer) playLoopBuffer(menuMusicBuffer, 0, 0.65);
  }

  async function enterFreeplayState() {
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    onlineSongPickMode = false;
    gameState = 'freeplay';
    updateFreeplayPreview();
  }

  function getFreeplayScoreKey(item, diff, picoMode) {
    const effectiveDiff = getEffectiveFreeplayDiff(item, diff, picoMode ? 'pico' : 'bf');
    const wantsPico = picoMode && item.hasPico;
    return wantsPico ? `${item.id}_${effectiveDiff}_pico` : `${item.id}_${effectiveDiff}`;
  }

  async function getFreeplayDifficultyRating(item, diff) {
    const effectiveDiff = getEffectiveFreeplayDiff(item, diff);
    const wantsPico = fpPlayableChar === 'pico' && item.hasPico;
    const wantsHell = effectiveDiff === 'hell';
    const wantsErect = effectiveDiff === 'erect' || effectiveDiff === 'nightmare';
    const useBfMix = fpPlayableChar === 'bf' && item.bfMix && !wantsErect && !wantsHell;
    const cacheKey = `${item.id}_${wantsHell ? 'hell' : (useBfMix ? 'bf-mix' : (wantsPico ? 'pico' : (wantsErect ? 'erect' : 'bf')))}`;

    if (!fpMetadataCache.has(cacheKey)) {
      const chartNames = [...new Set([item.chartName || item.id, item.id])];
      const suffixes = wantsHell
        ? ['metadata-hell', 'metadata-erect', 'metadata']
        : (useBfMix
          ? ['metadata-bf', 'metadata']
          : (wantsErect
            ? ['metadata-erect', 'metadata']
            : (wantsPico ? ['metadata-pico', 'pico-metadata', 'metadata'] : ['metadata'])));
      const candidates = suffixes.flatMap((suffix) =>
        chartNames.map((name) => `./charts/${item.id}/${name}-${suffix}.json`)
      );
      fpMetadataCache.set(cacheKey, (async () => {
        for (const url of candidates) {
          const metadata = await loadOptionalJSON(url);
          if (metadata) return metadata;
        }
        return null;
      })());
    }

    const metadata = await fpMetadataCache.get(cacheKey);
    const rating = Number(metadata?.playData?.ratings?.[effectiveDiff] ?? metadata?.ratings?.[effectiveDiff]);
    return Number.isFinite(rating) ? Math.max(0, Math.round(rating)) : 0;
  }

  function updateFreeplayPreview() {
    const token = ++fpPreviewToken;
    fpDifficultyRating = 0;
    if (fpPreviewDebounceTimer) {
      clearTimeout(fpPreviewDebounceTimer);
      fpPreviewDebounceTimer = null;
    }

    const list = getFilteredFreeplayItems();
    const item = list[fpSelected] || list[0];
    if (!item || item.isRandom) {
      if (menuMusicBuffer) playLoopBuffer(menuMusicBuffer, 0, 0.65);
      return;
    }

    const diff = getEffectiveFreeplayDiff(item, FREEPLAY_DIFFS[fpDiffIdx]);
    const wantsPico = fpPlayableChar === 'pico' && item.hasPico;
    const wantsErect = diff === 'erect' || diff === 'nightmare' || diff === 'hell';
    const useBfMix = fpPlayableChar === 'bf' && item.bfMix && !wantsErect;

    getFreeplayDifficultyRating(item, diff).then((rating) => {
      if (token === fpPreviewToken) fpDifficultyRating = rating;
    });

    fpPreviewDebounceTimer = setTimeout(async () => {
      fpPreviewDebounceTimer = null;
      if (token !== fpPreviewToken || gameState !== 'freeplay') return;
      const songMeta = (typeof item.customModGenerator === 'function')
        ? item
        : SONG_CATALOG.find((s) => s.id === item.id);
      let buf = null;
      if (typeof songMeta?.customModGenerator === 'function') {
        const modPkg = await songMeta.customModGenerator(diff);
        buf = modPkg?.instBuf || null;
      } else {
        const stems = useBfMix
          ? ['Inst-bf', 'Inst']
          : (wantsErect
            ? ['Inst-erect', 'Inst']
            : (wantsPico ? ['Inst-pico', 'Inst-Pico', 'Inst'] : ['Inst']));
        buf = await loadSongStem(audioCtx, item.id, stems);
      }
      if (token !== fpPreviewToken || gameState !== 'freeplay') return;
      if (buf) playLoopBuffer(buf, buf.duration > 20 ? 12 : 0, 0.65);
    }, 140);
  }

  async function pauseGameplay() {
    if (gameState !== 'playing' && gameState !== 'countdown') return;
    if (fpReturnMode !== 'online' && audioCtx.state === 'running') await audioCtx.suspend();
    pauseSelection = 0;
    gameState = 'paused';
  }

  async function resumeGameplay() {
    if (gameState !== 'paused') return;
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    gameState = countdownState.active ? 'countdown' : 'playing';
  }

  async function enterOffsetState() {
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    stopAllAudio();

    onComboMenu = true;
    draggingComboTarget = null;
    camera.targetScrollX = 120;
    camera.targetScrollY = 130;
    camera.targetZoom = 1.0;
    lastBeat = -1;

    const calBuf = await loadFirstAudioBuffer(audioCtx, ['./songs/dadbattle/Inst.ogg', PATHS.menuMusic]);
    if (calBuf) {
      offsetAudioSrc = audioCtx.createBufferSource();
      offsetAudioSrc.buffer = calBuf;
      offsetAudioSrc.loop = true;
      offsetAudioSrc.connect(audioCtx.destination);
      offsetAudioStart = audioCtx.currentTime;
      offsetAudioSrc.start(offsetAudioStart);
    }

    gameState = 'offsets';
  }

  async function loadSongPackage(songMeta, diffName, charVar = 'bf') {
    const isBofSelected = (charVar === 'bof' || fpPlayableChar === 'bof') && songMeta?.opp !== 'secret_bobfriend';
    const effectiveSongMeta = isBofSelected
      ? { ...songMeta, bf: 'secret_bobfriend' }
      : songMeta;
    if (typeof window.__syncBobfriendSideOffsets === 'function') {
      const p1 = effectiveSongMeta?.bf || (charVar === 'pico' ? 'pico' : 'boyfriend');
      const p2 = effectiveSongMeta?.opp || '';
      const p2Partner = effectiveSongMeta?.oppPartner || '';
      window.__syncBobfriendSideOffsets(p1, p2, p2Partner);
    }
    songMeta = effectiveSongMeta;
    if (typeof songMeta?.customModGenerator === 'function') {
      return await songMeta.customModGenerator(diffName, charVar);
    }
    const id = songMeta.id;
    const wantsPico = charVar === 'pico' && songMeta.hasPico;
    const isHellDiff = diffName === 'hell' && songSupportsHell(songMeta); const isSpecialDiff = diffName === 'erect' || diffName === 'nightmare' || isHellDiff;
    const wantsErect = isSpecialDiff && songSupportsErectForChar(songMeta, charVar);
    const useBfMix = charVar === 'bf' && songMeta.bfMix && !wantsErect;
    const effectiveDiff = isSpecialDiff && !wantsErect ? 'hard' : diffName;
    const chartNames = [...new Set([songMeta.chartName || id, id])];
    const chartSuffixes = useBfMix
      ? ['chart-bf', 'chart']
      : (wantsErect
        ? (isHellDiff
          ? ['chart-hell', 'hell', 'chart-erect', 'erect', 'chart']
          : (diffName === 'nightmare'
            ? ['chart-erect', 'nightmare', 'erect', 'chart']
            : ['chart-erect', 'erect', 'chart']))
        : (wantsPico
          ? ['chart-pico', 'pico-chart', 'pico', 'chart']
          : (effectiveDiff === 'normal'
            ? ['chart', 'normal', '', 'hard', 'legacy']
            : ['chart', effectiveDiff, 'hard', 'legacy'])));
    const metadataSuffixes = useBfMix
      ? ['metadata-bf', 'metadata']
      : (wantsErect
        ? ['metadata-erect', 'metadata']
        : (wantsPico ? ['metadata-pico', 'pico-metadata', 'metadata'] : ['metadata']));
    const chartCandidates = chartSuffixes.flatMap((suffix) =>
      chartNames.map((name) => (suffix ? `./charts/${id}/${name}-${suffix}.json` : `./charts/${id}/${name}.json`))
    );
    const metaCandidates = metadataSuffixes.flatMap((suffix) =>
      chartNames.map((name) => `./charts/${id}/${name}-${suffix}.json`)
    );

    let rawChart = null;
    for (const cUrl of chartCandidates) {
      rawChart = await loadOptionalChartJSON(cUrl);
      if (rawChart) break;
    }
    if (!rawChart) throw new Error(`Chart file missing for ${songMeta.title}`);

    let metaJson = null;
    for (const mUrl of metaCandidates) {
      metaJson = await loadOptionalJSON(mUrl);
      if (metaJson) break;
    }

    const vOpp = songMeta.voiceOpp || songMeta.opp || 'dad';
    const instStems = useBfMix
      ? ['Inst-bf', 'Inst']
      : (wantsErect
        ? ['Inst-erect', 'Inst']
        : (wantsPico ? ['Inst-pico', 'Inst-Pico', 'Inst'] : ['Inst']));
    const playerVoxStems = useBfMix
      ? ['Voices-bf-bf', 'Voices-bf', 'Voices']
      : (wantsPico
        ? (wantsErect
          ? [
              'Voices-pico-erect',
              'Voices-pico-playable-erect',
              'Voices-pico-playable-pico',
              'Voices-pico-pico',
              'Voices-pico',
              'Voices',
            ]
          : [
              'Voices-pico-playable-pico',
              'Voices-pico-playable',
              'Voices-pico-christmas-pico',
              'Voices-pico-pixel-pico',
              'Voices-pico-pico',
              'Voices-pico',
              'Voices-player-pico',
              'Voices-bf',
              'Voices',
            ])
        : (wantsErect
          ? [
              'Voices-bf-erect',
              'Voices-bf-dark-erect',
              'Voices-bf-car-erect',
              'Voices-bf-christmas-erect',
              'Voices-bf-pixel-erect',
              'Voices-erect',
              'Voices-bf-car',
              'Voices-bf',
              'Voices-bf-bf',
              'Voices',
            ]
          : ['Voices-bf-car', 'Voices-bf', 'Voices-bf-bf', 'Voices']));
    const oppVoxStems = useBfMix
      ? [`Voices-${vOpp}-bf`, `Voices-${vOpp}`, 'Voices-darnell-bf', 'Voices']
      : (wantsPico
        ? (wantsErect
          ? [
              `Voices-${vOpp}-erect`,
              `Voices-${vOpp}-dark-erect`,
              `Voices-${vOpp}-pico`,
              `Voices-${vOpp}`,
              'Voices-dad-erect',
              'Voices-dad-pico',
              'Voices-dad',
              'Voices-erect',
              'Voices',
            ]
          : [
              `Voices-${vOpp}-pico`,
              `Voices-${vOpp}-christmas-pico`,
              `Voices-${vOpp}-pixel-pico`,
              'Voices-dad-pico',
              'Voices-opponent-pico',
              `Voices-${vOpp}`,
              'Voices-dad',
              'Voices',
            ])
        : (wantsErect
          ? [
              `Voices-${vOpp}-erect`,
              `Voices-${vOpp}-dark-erect`,
              `Voices-${vOpp}-car-erect`,
              `Voices-${vOpp}-angry-erect`,
              `Voices-${vOpp}-car`,
              `Voices-${vOpp}`,
              'Voices-dad-erect',
              'Voices-dad',
              'Voices',
            ]
          : [`Voices-${vOpp}-car`, `Voices-${vOpp}`, 'Voices-dad', 'Voices']));

    const useSingleCombinedVoice = Boolean(
      (wantsErect && songMeta.erectSingleVoice) ||
      (!wantsErect && !wantsPico && !useBfMix && songMeta.singleVoice)
    );
    const [instBuf, pVoxBuf, rawOVoxBuf] = await Promise.all([
      loadSongStem(audioCtx, id, instStems),
      loadSongStem(audioCtx, id, playerVoxStems),
      useSingleCombinedVoice ? Promise.resolve(null) : loadSongStem(audioCtx, id, oppVoxStems),
    ]);
    const oVoxBuf = useSingleCombinedVoice ? pVoxBuf : rawOVoxBuf;

    if (isHellDiff && rawChart?.notes && !Array.isArray(rawChart.notes) && !rawChart.notes.hell) {
      rawChart.notes.hell = rawChart.notes.erect || rawChart.notes.hard || [];
    }

    const chart = parseAnyChart(rawChart, metaJson, effectiveDiff, songMeta.title, wantsPico);
    chart.events = rawChart.events;

    return {
      chart,
      instBuf,
      pVoxBuf,
      oVoxBuf,
      effectiveDiff,
    };
  }

  function beginSongCountdown(pkg, waitSeconds = 0) {
    resetActiveChartEvents(activeChart?.events);
    const beatSec = 60 / (activeChart.bpm || 150);
    countdownState = {
      active: true,
      timer: -Math.max(0, waitSeconds),
      beatSec,
      lastStep: -1,
      popupText: '',
      popupImg: null,
      popupAlpha: 0,
      popupScale: 1,
    };
    lastBeat = -1;
    songTime = -beatSec * 4 - Math.max(0, waitSeconds);
    activeStateAudioPkg = pkg;
    gameState = 'countdown';
  }

  let activeStateAudioPkg = null;

  async function maybeLaunchPreparedOnlineMatch() {
    if (
      !onlinePreparedPkg ||
      !onlineScheduledStartAt ||
      onlineCountdownStarted ||
      !onlineSession ||
      !activeChart
    ) return;

    onlineCountdownStarted = true;
    try {
      const beatSec = 60 / (activeChart.bpm || 150);
      const serverNowEstimate = Date.now() + (onlineStartTimeOffset || 0);
      const onlineCutscene = ONLINE_CUTSCENES[__lastStartedSongId] || null;
      const songStartAt = onlineScheduledStartAt + (onlineCutscene ? onlineCutscene.durationMs + 4000 : 5000);
      const countdownStartAt = songStartAt - beatSec * 4 * 1000;
      const pkg = onlinePreparedPkg;
      onlinePreparedPkg = null;
      const remainingUntilCountdownMs = countdownStartAt - serverNowEstimate;

      if (onlineCutscene && remainingUntilCountdownMs > 1500) {
        const launchCountdown = () => {
          if (!onlineSession || !activeChart) return;
          const nowEst = Date.now() + (onlineStartTimeOffset || 0);
          const syncedWait = Math.max(0, (countdownStartAt - nowEst) / 1000);
          beginSongCountdown(pkg, syncedWait);
        };
        playCutscene(onlineCutscene.src, launchCountdown, {
          allowSkip: false,
          maxDurationMs: Math.max(500, remainingUntilCountdownMs - 150),
        });
      } else {
        const waitSeconds = Math.max(0, remainingUntilCountdownMs / 1000);
        beginSongCountdown(pkg, waitSeconds);
      }
    } catch (error) {
      onlineCountdownStarted = false;
      console.error('Could not synchronize the online song start:', error);
      setOnlineStatus(`Could not synchronize the song start: ${error.message}`);
      if (gameState === 'loading') {
        loadState.stepText = 'START SYNC FAILED - CHECK CONSOLE';
        showStatusBanner('Online start sync failed. Check the console for details.', '#F9393F', 8.0);
      }
    }
  }

  function getStrumsForSide(side) {
    if (fpReturnMode === 'online' && onlineSession) {
      return side === getLocalSide() ? playerStrums : opponentStrums;
    }
    return side === 'player' ? playerStrums : opponentStrums;
  }

  function getLocalSide() {
    if (fpReturnMode === 'online' && onlineSession) return onlineSession.side;
    return prefs.playAs === 'opponent' ? 'opponent' : 'player';
  }

  function getSingerForSide(side) {
    if (side === 'player') return boyfriend;
    return gfActsAsOpponent ? girlfriend : opponentChar;
  }

  function playBrawlAnimation(actor, animation) {
    if (actor?.animations.has(animation)) actor.playAnim(animation, true, true);
  }

  function triggerBlazinBrawlAnimations(note, side) {
    if (!activeSongMeta?.blazin || !boyfriend || !opponentChar) return;

    const noteActor = side === 'player' ? boyfriend : opponentChar;
    const otherActor = side === 'player' ? opponentChar : boyfriend;
    const kind = String(note?.noteType || '')
      .toLowerCase()
      .replace(/^weekend-1-/, '')
      .replace(/[^a-z0-9]/g, '');
    const isHigh = kind.includes('high') || (!kind.includes('low') && (note?.dir === 2 || note?.dir === 3));
    const punchVariant = (Math.floor((Number(note?.time) || 0) * 1000) + (Number(note?.dir) || 0)) % 2 + 1;
    const punch = (actor, high) => playBrawlAnimation(actor, `punch${high ? 'High' : 'Low'}${punchVariant}`);

    if (!kind || kind === 'idle') {
      if (kind === 'idle') return;
      punch(noteActor, isHigh);
      playBrawlAnimation(otherActor, 'dodge');
      return;
    }

    if (kind.startsWith('darnell') || kind.startsWith('pico')) {
      const actor = kind.startsWith('pico') ? boyfriend : opponentChar;
      const action = kind.replace(/^(darnell|pico)/, '');
      if (action === 'uppercutprep') playBrawlAnimation(actor, 'uppercutPrep');
      else if (action === 'uppercut') playBrawlAnimation(actor, 'uppercut');
      else if (action === 'uppercuthit') playBrawlAnimation(actor, 'uppercutHit');
      return;
    }

    if (kind === 'uppercutprep' || kind === 'uppercut' || kind === 'uppercuthit') {
      playBrawlAnimation(noteActor, kind === 'uppercutprep' ? 'uppercutPrep' : kind);
      return;
    }

    if (kind === 'fakeout' || kind === 'taunt' || kind === 'taunthold') {
      playBrawlAnimation(noteActor, kind === 'taunthold' ? 'taunt-hold' : kind);
      return;
    }

    if (kind.startsWith('punchhigh') || kind.startsWith('punchlow')) {
      const high = kind.startsWith('punchhigh');
      punch(noteActor, high);
      if (kind.includes('blocked')) playBrawlAnimation(otherActor, 'block');
      else if (kind.includes('dodged')) playBrawlAnimation(otherActor, 'dodge');
      else if (kind.includes('spin')) playBrawlAnimation(otherActor, 'hitSpin');
      else playBrawlAnimation(otherActor, high ? 'hitHigh' : 'hitLow');
      return;
    }

    if (kind.startsWith('block')) {
      playBrawlAnimation(noteActor, 'block');
      punch(otherActor, isHigh);
      return;
    }

    if (kind.startsWith('dodge')) {
      playBrawlAnimation(noteActor, 'dodge');
      punch(otherActor, isHigh);
      return;
    }

    if (kind.startsWith('hit')) {
      playBrawlAnimation(noteActor, kind.includes('spin') ? 'hitSpin' : (isHigh ? 'hitHigh' : 'hitLow'));
      punch(otherActor, isHigh);
    }
  }

  function getCharacterForSideAndSlot(side, slot = 0) {
    if (side === 'player') {
      return (slot === 1 && boyfriendPartner) ? boyfriendPartner : boyfriend;
    }
    if (gfActsAsOpponent) return girlfriend;
    return (slot === 1 && opponentPartner) ? opponentPartner : opponentChar;
  }

  function handleRemoteLobbyNote(event, peerUid) {
    if (gameState !== 'playing' && gameState !== 'countdown') return;
    if (!activeChart || !onlineSession || !event) return;

    const norm = getNormalizedOnlinePlayers(onlineLobbyData);
    const sender = norm.find((p) => p.uid === peerUid);
    const senderSide = sender?.side || (onlineSession.side === 'player' ? 'opponent' : 'player');
    const senderSlot = sender?.slot || 0;

    const noteIndex = Number(event.noteIndex);
    const note = activeChart.notes[noteIndex];
    if (
      !Number.isInteger(noteIndex) ||
      !note ||
      note.side !== senderSide ||
      note.dir !== Number(event.dir)
    ) return;

    const strums = getStrumsForSide(senderSide);
    const singer = getCharacterForSideAndSlot(senderSide, senderSlot);
    strums.setState(note.dir, 'confirm', Math.max(0.11, note.sustain));
    if (singer) singer.playAnim(dirToSingAnim[note.dir], true, false);

    const remoteSign = senderSide === 'opponent' ? -1 : 1;
    health = Math.max(0.04, Math.min(1.96, health + 0.035 * remoteSign));

    // Only mark the note as consumed if it belongs to the opposing team
    if (senderSide !== onlineSession.side && !note.hit) {
      note.hit = true;
      note.missed = false;
      note.oppTriggered = true;
      if (note.sustain > 0.05) note.holding = true;
      triggerBlazinBrawlAnimations(note, note.side);
    }
  }

  function launchPreparedAudio(pkg) {
    resetActiveChartEvents(activeChart?.events);
    const startAt = audioCtx.currentTime + 0.04;
    audioStartTime = startAt;
    songTime = -0.04;

    const isOnlineSong = fpReturnMode === 'online' && Boolean(onlineSession);
    const rate = isOnlineSong ? 1.0 : (Number(prefs.playbackRate) || 1.0);
    const muteOppVoice = !isOnlineSong && prefs.playAs === 'opponent' && pkg.oVoxBuf && pkg.oVoxBuf !== pkg.pVoxBuf;

    if (pkg.instBuf) {
      const instSrc = audioCtx.createBufferSource();
      instSrc.buffer = pkg.instBuf;
      instSrc.playbackRate.value = rate;
      instSrc.connect(audioCtx.destination);
      instSrc.start(startAt);
      activeAudioSources.push(instSrc);
    }

    if (pkg.pVoxBuf) {
      const pSrc = audioCtx.createBufferSource();
      pSrc.buffer = pkg.pVoxBuf;
      pSrc.playbackRate.value = rate;
      if (!muteOppVoice) {
        playerVoiceGain = audioCtx.createGain();
        playerVoiceGain.gain.value = 1.0;
        pSrc.connect(playerVoiceGain);
        playerVoiceGain.connect(audioCtx.destination);
      } else {
        pSrc.connect(audioCtx.destination);
      }
      pSrc.start(startAt);
      activeAudioSources.push(pSrc);
    }

    if (pkg.oVoxBuf && pkg.oVoxBuf !== pkg.pVoxBuf) {
      const oSrc = audioCtx.createBufferSource();
      oSrc.buffer = pkg.oVoxBuf;
      oSrc.playbackRate.value = rate;
      if (muteOppVoice) {
        playerVoiceGain = audioCtx.createGain();
        playerVoiceGain.gain.value = 1.0;
        oSrc.connect(playerVoiceGain);
        playerVoiceGain.connect(audioCtx.destination);
      } else {
        oSrc.connect(audioCtx.destination);
      }
      oSrc.start(startAt);
      activeAudioSources.push(oSrc);
    }

    gameState = 'playing';
  }

  async function startSong(options = {}) {
    const {
      songId = 'dadbattle',
      diffName = 'hard',
      charVariation = 'bf',
      returnMode = 'menu',
      waitForOnlineStart = false,
      onlineSkins = null,
    } = options;
    __lastStartedSongId = songId;
    if (returnMode !== 'story') {
      __activeStoryWeekId = null;
      __pendingCutsceneSrc = null;
    }

    const songMeta = SONG_CATALOG.find((s) => s.id === songId) || SONG_CATALOG[0];
    const isBlazin = Boolean(songMeta.blazin);
    const effectiveDiffName = getEffectiveFreeplayDiff(songMeta, diffName, charVariation);
    const token = ++loadState.token;

    fpPreviewToken++;
    if (fpPreviewDebounceTimer) {
      clearTimeout(fpPreviewDebounceTimer);
      fpPreviewDebounceTimer = null;
    }
    activeChart = null;
    activeStateAudioPkg = null;
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    stopAllAudio();
    if (isMobileDevice) {
      clearAudioBufferCache([PATHS.menuMusic, PATHS.sfxIntro3, PATHS.sfxIntro2, PATHS.sfxIntro1, PATHS.sfxIntroGo]);
    }
    await new Promise((r) => setTimeout(r, 0));

    fpReturnMode = returnMode;
    activeSongMeta = ((charVariation === 'bof' || fpPlayableChar === 'bof') && songMeta?.opp !== 'secret_bobfriend')
      ? { ...songMeta, bf: 'secret_bobfriend' }
      : ((charVariation === 'super-bf' || fpPlayableChar === 'super-bf')
        ? { ...songMeta, bf: 'super-bf' }
        : songMeta);
    activeCharVariation = charVariation;
    const wantsErectStage = (
      (effectiveDiffName === 'erect' || effectiveDiffName === 'nightmare') &&
      songMeta.hasErect &&
      songMeta.stage === 'phillyStreets'
    );
    activeStageId = wantsErectStage ? 'phillyStreetsErect' : (songMeta.stage || 'stage');

    loadState = {
      progress: 0.12,
      stepText: 'LOADING STAGE...',
      songTitle: getFreeplayDisplayTitle(songMeta, charVariation, effectiveDiffName),
      diffLabel: effectiveDiffName.toUpperCase(),
      charLabel: charVariation === 'pico' || isBlazin ? 'PICO' : (charVariation === 'super-bf' ? 'SUPER BF' : 'BOYFRIEND'),
      lockInTimer: 0,
      lockInReady: false,
      pendingStartFn: null,
      token,
    };
    gameState = 'loading';

    try {
      const targetGf = (songMeta.gf === null || activeStageId === 'unknownnew') ? null : (songMeta.gf || 'gf');
      const hideOpp = isBlazin
        ? false
        : (onlineSkins
          ? false
          : Boolean(songMeta.gfIsOpponent && prefs.opponentId === 'auto'));
      const targetOpp = isBlazin
        ? 'darnell-blazin'
        : (onlineSkins
          ? onlineSkins.opponent
          : (prefs.opponentId === 'auto' ? songMeta.opp : prefs.opponentId));
      const targetBf = isBlazin
        ? 'pico-blazin'
        : (onlineSkins
          ? onlineSkins.player
          : ((charVariation === 'pico' && songMeta.hasPico)
            ? 'pico-playable'
            : (songMeta.bf || 'boyfriend')));

      // Free previous stage & non-essential characters BEFORE loading new assets to prevent mobile peak-RAM OOM crashes
      if (isMobileDevice) {
        opponentChar = null;
        opponentPartner = null;
        boyfriendPartner = null;
        for (const [k, stgBundle] of Array.from(loadedStages.entries())) {
          if (k !== activeStageId) {
            if (stgBundle?.composite) {
              stgBundle.composite.width = 0;
              stgBundle.composite.height = 0;
            }
            loadedStages.delete(k);
          }
        }
        const preKeep = new Set([
          targetBf, targetGf, targetOpp,
          onlineSkins?.opponentPartner, songMeta?.oppPartner,
          onlineSkins?.playerPartner, songMeta?.bfPartner,
          songMeta?.midSongOpponentSwap?.character,
        ].filter(Boolean));
        for (const k of Array.from(loadedCharCache.keys())) {
          if (!preKeep.has(k)) loadedCharCache.delete(k);
        }
      }

      await loadStageBundle(activeStageId);
      if (token !== loadState.token) return;
      camera.setVerticalBounds(loadedStages.get(activeStageId)?.cameraBounds || null);
      loadState.progress = 0.35;
      loadState.stepText = 'LOADING CHARACTERS...';

      await setStageCast(targetBf, DEVICE_PROFILE.skipGf ? null : targetGf, targetOpp, hideOpp, onlineSkins?.playerPartner || songMeta?.bfPartner || null, onlineSkins?.opponentPartner || songMeta?.oppPartner || null);
      if (token !== loadState.token) return;
      loadState.progress = 0.62;
      loadState.stepText = 'LOADING CHART & AUDIO...';

      const pkg = await loadSongPackage(songMeta, effectiveDiffName, charVariation);
      if (token !== loadState.token) return;
      loadState.progress = 0.85;
      loadState.stepText = 'PRE-WARMING TEXTURES...';

      activeChart = pkg.chart;
      if (fpReturnMode !== 'online' && !onlineSession && Array.isArray(activeChart?.notes)) {
        for (const n of activeChart.notes) {
          n.origSide = n.side;
        }
        if (prefs.playAs === 'both') {
          const merged = [];
          for (const n of activeChart.notes) {
            n.side = 'player';
            const dup = merged.find((m) => Math.abs(m.time - n.time) <= 0.015 && m.dir === n.dir);
            if (dup) {
              dup.bothSides = true;
              dup.sustain = Math.max(dup.sustain, n.sustain);
            } else {
              merged.push(n);
            }
          }
          activeChart.notes = merged;
        }
        const targetPlaySide = getLocalSide();
        if (prefs.randomizer) {
          let i = 0;
          while (i < activeChart.notes.length) {
            if (activeChart.notes[i].side !== targetPlaySide) { i++; continue; }
            const group = [activeChart.notes[i]];
            let j = i + 1;
            while (j < activeChart.notes.length && Math.abs(activeChart.notes[j].time - activeChart.notes[i].time) <= 0.005) {
              if (activeChart.notes[j].side === targetPlaySide) group.push(activeChart.notes[j]);
              j++;
            }
            const lanes = [0, 1, 2, 3];
            for (let k = lanes.length - 1; k > 0; k--) {
              const r = Math.floor(Math.random() * (k + 1));
              [lanes[k], lanes[r]] = [lanes[r], lanes[k]];
            }
            group.forEach((n, idx) => { n.dir = lanes[idx % 4]; });
            i = j;
          }
        }
        if (prefs.mirrorMode) {
          for (const n of activeChart.notes) {
            if (n.side === targetPlaySide) n.dir = 3 - n.dir;
          }
        }
      }
      resetActiveChartEvents(activeChart.events);
      noteScanStart = 0;
      noteRenderStart = 0;
      secScanStart = 0;
      activeDiffName = pkg.effectiveDiff;
      if (effectiveDiffName === 'hell' && activeChart && Array.isArray(activeChart.sections)) {
        activeChart.speed = Math.max(Number(activeChart.speed) || 2.4, 3.25);
        activeChart.sections.forEach((sec) => {
          if (!Array.isArray(sec.notes) || sec.notes.length < 2) return;
          const extras = [];
          for (let i = 0; i < sec.notes.length; i++) {
            const n = sec.notes[i];
            const t = Number(n[0]);
            const lane = Number(n[1]);
            const len = Number(n[2]) || 0;
            if (len === 0 && i % 2 === 0) {
              const base = lane >= 4 ? 4 : 0;
              const mirrorLane = base + (3 - (lane % 4));
              if (mirrorLane !== lane) extras.push([t, mirrorLane, 0, n[3] || '']);
            }
          }
          sec.notes.push(...extras);
          sec.notes.sort((a, b) => a[0] - b[0]);
        });
      }
      cachedHudKey = '';

      const pDownscroll = isPlayerDownscroll(prefs);
      const songKc = Math.max(1, Math.min(9, Number(activeChart?.keyCount || prefs.keyCount) || 4));
      const prefKc = Math.max(1, Math.min(9, Number(prefs.keyCount) || 4));
      if (typeof noteRenderer !== 'undefined' && noteRenderer?.rebuildColoredSprites) {
        if (songKc !== prefKc || window.__activeNoteSpriteKc) {
          noteRenderer.rebuildColoredSprites(null, null, null, false, -1, songKc);
          window.__activeNoteSpriteKc = (songKc !== prefKc) ? songKc : null;
        }
      }
      opponentStrums.configureLayout(prefs.layout, pDownscroll, songKc);
      playerStrums.configureLayout(prefs.layout, pDownscroll, songKc);
      opponentStrums.receptors.forEach((r) => { r.baseX = r.x; r.baseY = r.y; });
      playerStrums.receptors.forEach((r) => { r.baseX = r.x; r.baseY = r.y; });
      opponentStrums.receptors.forEach((r) => { r.setState('static'); r.baseX = r.x; r.baseY = r.y; r.squishTimer = 0; });
      playerStrums.receptors.forEach((r) => { r.setState('static'); r.baseX = r.x; r.baseY = r.y; r.squishTimer = 0; });

      score = 0;
      misses = 0;
      combo = 0;
      maxCombo = 0;
      totalNotesJudged = 0;
      accuracySum = 0;
      health = 1.0;
      iconBeatScale = 1.0;
      lastBeat = -1;
      ratingPopup = null;
      if (superBfSwapped && typeof superBfSwapHelper === 'function' && activeSongMeta?.bf && activePlayerId !== activeSongMeta.bf) {
        superBfSwapHelper(activeSongMeta.bf);
      }
      superBfSwapped = false;
      if (window.__resetTransformFx) window.__resetTransformFx();
      superBfBrightness = 1;
      statusBanner.timer = 0;
      const stageCharacters = loadedStages.get(activeStageId)?.characters;
      const openingSection = activeChart.sections[0];
      const openingFocusKey = openingSection?.mustHitSection ? 'boyfriend' : 'opponent';
      const openingFocus = isBlazin
        ? getBlazinBrawlFocus(null)
        : (stageCharacters
          ? getCameraActorFocus(
              openingFocusKey === 'boyfriend' ? boyfriend : opponentChar,
              openingFocusKey,
              null,
            )
          : null);
      camera.reset(
        openingFocus?.x ?? 120,
        openingFocus?.y ?? 130,
        loadedStages.get(activeStageId)?.defaultZoom || stageData.defaultZoom || 0.9,
      );
      boyfriend.dance(true);
      if (opponentChar) opponentChar.dance(true);
      if (girlfriend) girlfriend.dance(true);

      // Evict unused cached stages & extra characters and explicitly release GPU ImageBitmaps
      if (typeof loadedStages !== 'undefined') {
        for (const [k, stgBundle] of Array.from(loadedStages.entries())) {
          if (k !== activeStageId) {
            if (stgBundle?.composite) {
              stgBundle.composite.width = 0;
              stgBundle.composite.height = 0;
            }
            if (Array.isArray(stgBundle?.stageRenderer?.props)) {
              for (const prop of stgBundle.stageRenderer.props) {
                const bmp = prop?.atlas?.image || prop?.image;
                if (typeof ImageBitmap !== 'undefined' && bmp instanceof ImageBitmap) {
                  try { bmp.close(); } catch {}
                }
              }
            }
            loadedStages.delete(k);
          }
        }
      }
      if (typeof loadedCharCache !== 'undefined') {
        const equippedSkin = prefs.costumeSkin && prefs.costumeSkin !== 'auto' ? prefs.costumeSkin : null;
        const oppPartnerKeep = onlineSkins?.opponentPartner || songMeta?.oppPartner || null;
        const bfPartnerKeep = onlineSkins?.playerPartner || songMeta?.bfPartner || null;
        const superBfKeep = (!isMobileDevice && (activeSongMeta?.superBfSwapMs || songMeta?.superBfSwapMs)) ? 'super-bf' : null;
        const keepChars = isMobileDevice
          ? new Set([targetBf, targetGf, targetOpp, oppPartnerKeep, bfPartnerKeep, activePlayerId, equippedSkin, songMeta?.midSongOpponentSwap?.character].filter(Boolean))
          : new Set(['boyfriend', 'gf', 'dad', 'pico', targetBf, targetGf, targetOpp, oppPartnerKeep, bfPartnerKeep, superBfKeep, activePlayerId, equippedSkin, songMeta?.midSongOpponentSwap?.character].filter(Boolean));
        const activeBitmaps = new Set();
        for (const keepKey of keepChars) {
          const kept = loadedCharCache.get(keepKey);
          if (kept?.atlas?.image) activeBitmaps.add(kept.atlas.image);
          if (kept?.animationRenderer?.spriteImg) activeBitmaps.add(kept.animationRenderer.spriteImg);
        }
        for (const [k, entry] of Array.from(loadedCharCache.entries())) {
          if (!keepChars.has(k)) {
            const imgs = [entry?.atlas?.image, entry?.animationRenderer?.spriteImg];
            const preservedOrigBmps = new Set();
            for (const origRec of originalCharImages.values()) {
              if (origRec?.atlasImg) preservedOrigBmps.add(origRec.atlasImg);
              if (origRec?.animImg) preservedOrigBmps.add(origRec.animImg);
            }
            for (const bmp of imgs) {
              if (bmp && !activeBitmaps.has(bmp) && !preservedOrigBmps.has(bmp) && typeof ImageBitmap !== 'undefined' && bmp instanceof ImageBitmap) {
                try { bmp.close(); } catch {}
              }
            }
            loadedCharCache.delete(k);
          }
        }
      }

      await new Promise((r) => setTimeout(r, 0));

      await prewarmImages([
        boyfriend.atlas.image,
        opponentChar?.atlas?.image,
        girlfriend?.atlas?.image,
        noteAtlas.image,
        sickImg,
        goodImg,
        badImg,
        shitImg,
        readyImg,
        setImg,
        goImg,
        ...numImgs,
      ]);

      if (!isMobileDevice) {
        const __enableCharCache = (ch) => {
          if (!ch?.atlas) return;
          const img = ch.atlas.image;
          const ready = img && (!(img instanceof HTMLImageElement) || (img.complete && img.naturalWidth > 0));
          if (!ready) return;
          ch.atlas.useTrimmedCache = true;
          if (typeof ch.prebakeFrames === 'function') ch.prebakeFrames();
        };
        __enableCharCache(boyfriend);
        __enableCharCache(opponentChar);
        __enableCharCache(girlfriend);
        __enableCharCache(opponentPartner);
        __enableCharCache(boyfriendPartner);
        if (activeSongMeta?.superBfSwapMs) {
          try {
            const __w0 = performance.now();
            if (!loadedCharCache.has('super-bf')) {
              await (window.__superBfLoadPromise || ensureCharacterLoaded('super-bf'));
            }
            const __sEntry = loadedCharCache.get('super-bf');
            const __tLoad = performance.now() - __w0;
            const __tBakeStart = performance.now();
            let __bakedCount = 0;
            let __reusedCount = 0;
            let __skippedCount = 0;
            let __imgInfo = 'none';
            if (__sEntry?.atlas) {
              const __sImg = __sEntry.atlas.image;
              if (__sImg && typeof __sImg.decode === 'function') {
                await __sImg.decode().catch(() => {});
              }
              const __sReady = __sImg && (!(__sImg instanceof HTMLImageElement) || (__sImg.complete && __sImg.naturalWidth > 0));
              if (__sReady) {
                __imgInfo = `${__sImg.width}x${__sImg.height} ${__sImg.constructor?.name || typeof __sImg}`;
                __sEntry.atlas.useTrimmedCache = true;
                if (window.__superBfWarmAtlas !== __sEntry.atlas) {
                  const __sTemp = new FNFCharacter(__sEntry.json, __sEntry.atlas, [0, 0], { isPlayer: true });
                  const __rectCache = new Map();
                  for (const [__animName, __anim] of __sTemp.animations.entries()) {
                    if (/death|dead/i.test(String(__animName))) {
                      __skippedCount += (__anim?.frames?.length || 0);
                      continue;
                    }
                    for (const __fr of (__anim?.frames || [])) {
                      if (!__fr || __fr.baked) continue;
                      const __rk = `${__fr.x},${__fr.y},${__fr.width},${__fr.height},${__fr.rotated ? 1 : 0}`;
                      const __cached = __rectCache.get(__rk);
                      if (__cached) {
                        __fr.baked = __cached;
                        __reusedCount++;
                        continue;
                      }
                      const off = document.createElement('canvas');
                      if (__fr.rotated) {
                        off.width = Math.max(1, __fr.height);
                        off.height = Math.max(1, __fr.width);
                        const octx = off.getContext('2d');
                        octx.translate(0, __fr.width);
                        octx.rotate(-Math.PI / 2);
                        octx.drawImage(__sImg, __fr.x, __fr.y, __fr.width, __fr.height, 0, 0, __fr.width, __fr.height);
                      } else {
                        off.width = Math.max(1, __fr.width);
                        off.height = Math.max(1, __fr.height);
                        const octx = off.getContext('2d');
                        octx.drawImage(__sImg, __fr.x, __fr.y, __fr.width, __fr.height, 0, 0, __fr.width, __fr.height);
                      }
                      __fr.baked = off;
                      __rectCache.set(__rk, off);
                      __bakedCount++;
                    }
                  }
                  window.__superBfWarmAtlas = __sEntry.atlas;
                }
                if (!window.__superBfAuraCanvas) {
                  const auraCanvas = document.createElement('canvas');
                  auraCanvas.width = 512;
                  auraCanvas.height = 512;
                  const actx = auraCanvas.getContext('2d');
                  const g = actx.createRadialGradient(256, 256, 30, 256, 256, 250);
                  g.addColorStop(0, 'rgba(255, 232, 96, 0.36)');
                  g.addColorStop(0.55, 'rgba(255, 196, 28, 0.19)');
                  g.addColorStop(1, 'rgba(255, 150, 0, 0)');
                  actx.fillStyle = g;
                  actx.fillRect(0, 0, 512, 512);
                  window.__superBfAuraCanvas = auraCanvas;
                }
              }
            }
            console.log(`[Warmup] super-bf load=${__tLoad.toFixed(0)}ms bake=${(performance.now() - __tBakeStart).toFixed(0)}ms (baked=${__bakedCount}, reused=${__reusedCount}, skippedDeath=${__skippedCount}, img=${__imgInfo})`);
          } catch (e) {
            console.warn('[Warmup] super-bf warmup failed:', e);
          }
        }
        const __swapOppKey = activeSongMeta?.midSongOpponentSwap?.character || songMeta?.midSongOpponentSwap?.character || null;
        if (__swapOppKey && !isMobileDevice) {
          try {
            const __ow0 = performance.now();
            if (!loadedCharCache.has(__swapOppKey)) {
              const __pendingOpp = (__swapOppKey === 'super-keith' && window.__superKeithLoadPromise)
                ? window.__superKeithLoadPromise
                : ensureCharacterLoaded(__swapOppKey);
              await __pendingOpp;
            }
            const __oEntry = loadedCharCache.get(__swapOppKey);
            const __oOffsetKey = __swapOppKey === 'super-keith' ? 'keith' : __swapOppKey;
            const __oOffsetEntry = loadedCharCache.get(__oOffsetKey) || await ensureCharacterLoaded(__oOffsetKey);
            const __otLoad = performance.now() - __ow0;
            const __otBakeStart = performance.now();
            let __oImgInfo = 'none';
            if (__oEntry?.atlas && __oOffsetEntry?.json) {
              const __oImg = __oEntry.atlas.image;
              if (__oImg && typeof __oImg.decode === 'function') {
                await __oImg.decode().catch(() => {});
              }
              const __oReady = __oImg && (!(__oImg instanceof HTMLImageElement) || (__oImg.complete && __oImg.naturalWidth > 0));
              if (__oReady) {
                __oImgInfo = `${__oImg.width}x${__oImg.height} ${__oImg.constructor?.name || typeof __oImg}`;
                __oEntry.atlas.useTrimmedCache = true;
                window.__warmOpponentAtlases = window.__warmOpponentAtlases || new WeakSet();
                if (!window.__warmOpponentAtlases.has(__oEntry.atlas)) {
                  const __oCfg = __oEntry.cfg || CHARACTER_REGISTRY[__swapOppKey] || {};
                  const __oIsBfSkin = Boolean(__oCfg.isBobfriendClone) || (typeof boyfriendSkinKeys !== 'undefined' && boyfriendSkinKeys.includes(__swapOppKey));
                  const __oIsSkySkin = typeof skySkinKeys !== 'undefined' && skySkinKeys.includes(__swapOppKey);
                  const __oTemp = new FNFCharacter(__oOffsetEntry.json, __oEntry.atlas, [0, 0], {
                    isPlayer: false,
                    swapLeftRight: __oIsBfSkin && !__oIsSkySkin,
                    pixelArt: __oEntry.pixel,
                    forceFlipX: __oCfg.forceFlipX !== undefined ? __oCfg.forceFlipX : null,
                    anchorBottomCenter: Boolean(__oCfg.anchorBottomCenter) || __oIsSkySkin,
                    groundY: __oIsBfSkin ? null : (__oCfg.groundY ?? null),
                    fallbackAnims: __oCfg.defaultJson?.animations || null,
                    animationRenderer: __oEntry.animationRenderer || null,
                  });
                  if (__oTemp.animations instanceof Map) {
                    for (const __k of Array.from(__oTemp.animations.keys())) {
                      if (/death|dead/i.test(String(__k))) __oTemp.animations.delete(__k);
                    }
                  }
                  if (typeof __oTemp.prebakeFrames === 'function') __oTemp.prebakeFrames();
                  window.__warmOpponentAtlases.add(__oEntry.atlas);
                }
              }
            }
            console.log(`[Warmup] ${__swapOppKey} load=${__otLoad.toFixed(0)}ms bake=${(performance.now() - __otBakeStart).toFixed(0)}ms (img=${__oImgInfo})`);
          } catch (__oppWarmErr) {
            console.warn(`[Warmup] Failed to warm ${__swapOppKey}:`, __oppWarmErr);
          }
        }
      }

      const lastNoteEnd = activeChart.notes.length > 0
        ? activeChart.notes[activeChart.notes.length - 1].time + 3
        : 120;
      activeDuration = pkg.instBuf ? pkg.instBuf.duration : lastNoteEnd;

      loadState.progress = 1.0;
      if (waitForOnlineStart) {
        onlinePreparedPkg = pkg;
        loadState.stepText = 'WAITING FOR BOTH PLAYERS...';
        loadState.lockInReady = false;
        loadState.pendingStartFn = null;
        const { markLobbyPlayerReady } = await getOnlineModule();
        await markLobbyPlayerReady(onlineSession);
        maybeLaunchPreparedOnlineMatch();
      } else {
        loadState.stepText = 'READY - LOCK IN!';
        loadState.lockInReady = true;
        loadState.lockInTimer = 1.0;
        const __queuedCutscene = returnMode === 'story' ? __pendingCutsceneSrc : null;
        __pendingCutsceneSrc = null;
        let __launchFired = false;
        loadState.pendingStartFn = () => {
          if (__launchFired) return;
          __launchFired = true;
          if (typeof __queuedCutscene === 'string' && __queuedCutscene.startsWith('whitty:')) {
            playWhittyIntroSequence(__queuedCutscene.slice(7), () => beginSongCountdown(pkg));
          } else if (__queuedCutscene) {
            playCutscene(__queuedCutscene, () => beginSongCountdown(pkg));
          } else {
            beginSongCountdown(pkg);
          }
        };
      }
    } catch (err) {
      console.error(err);
      showStatusBanner(`FAILED: ${err.message}`, '#F9393F', 4.0);
      if (fpReturnMode === 'online') {
        onlinePanel.hidden = false;
        setOnlineStatus(`Could not prepare the online song: ${err.message}`);
        disableBotplayForOnline();
    gameState = 'online';
      } else if (fpReturnMode === 'freeplay') enterFreeplayState();
      else if (fpReturnMode === 'story') enterStoryMenu();
      else enterMainMenu();
    }
  }

  function returnFromGameplay(disconnectOnline = false, customOnlineMsg = '') {
    if (typeof __activeCutsceneCleanup === 'function') __activeCutsceneCleanup(false);
    __activeStoryWeekId = null;
    __pendingCutsceneSrc = null;
    stopAllAudio();
    activeChart = null;
    activeStateAudioPkg = null;
    storyPlaylist = [];
    rebindingDir = -1;
    rebindingBotplayKey = false;
    countdownState.active = false;
    activeStageId = 'stage';
    camera.setVerticalBounds(null);
    camera.targetScrollX = 120;
    camera.targetScrollY = 130;
    camera.targetZoom = stageData.defaultZoom || 0.9;
    if (fpReturnMode === 'online') {
      if (disconnectOnline && typeof leaveOnlineLobby === 'function') {
        leaveOnlineLobby().catch(() => {});
      }
      onlinePanel.hidden = false;
      onlineBrowse.hidden = !onlineSession;
      onlineActiveLobby.hidden = !onlineSession;
      setOnlineStatus(customOnlineMsg || 'Match ended. The lobby is still open.');
      disableBotplayForOnline();
    gameState = 'online';
    } else if (fpReturnMode === 'freeplay') enterFreeplayState();
    else if (fpReturnMode === 'story') enterStoryMenu();
    else enterMainMenu();
  }

  function disableBotplayForOnline() {
    if (prefs.botplay) {
      prefs.botplay = false;
      savePrefs(prefs);
    }
  }

    function getSingAnimIndexForLane(laneIdx) {
    const kc = Math.max(1, Math.min(9, Number(activeChart?.keyCount || prefs.keyCount) || 4));
    const preset = MULTIKEY_PRESETS[kc] || MULTIKEY_PRESETS[4];
    return preset.animDirs[laneIdx] ?? (laneIdx % 4);
  }
function getDirFromCode(code) {
    const kc = Math.max(1, Math.min(9, Number(activeChart?.keyCount || prefs.keyCount) || 4));
    const binds = getActiveKeybinds(prefs, kc);
    const customIdx = binds.indexOf(code);
    if (customIdx !== -1) return customIdx;
    if (kc === 4) {
      const arrowMap = { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };
      return code in arrowMap ? arrowMap[code] : -1;
    }
    return -1;
  }

  function triggerNoteHit(dir) {
    if (!activeChart) return;

    let targetNote = null;
    let targetNoteIndex = -1;
    let bestAbsDiff = 0.165;
    const notes = activeChart.notes;
    const onlineMatch = fpReturnMode === 'online' && onlineSession;
    const localSide = getLocalSide();
    const localStrums = getStrumsForSide(localSide);
    const localSinger = onlineMatch ? getCharacterForSideAndSlot(localSide, onlineSession.slot || 0) : getSingerForSide(localSide);

    for (let i = noteScanStart; i < notes.length; i++) {
      const n = notes[i];
      if (n.time > songTime + 0.17) break;
      if (n.side === localSide && !n.hit && !n.missed && n.dir === dir) {
        const diff = Math.abs(n.time - songTime);
        if (diff <= bestAbsDiff) {
          bestAbsDiff = diff;
          targetNote = n;
          targetNoteIndex = i;
          break;
        }
      }
    }

    if (targetNote) {
      targetNote.hit = true;
      if (targetNote.sustain > 0.05) targetNote.holding = true;

      if (playerVoiceGain) {
        playerVoiceGain.gain.setValueAtTime(1.0, audioCtx.currentTime);
      }

      localStrums.setState(dir, 'confirm');
      if (localStrums.receptors[dir]) localStrums.receptors[dir].squishTimer = 0.18;
      if (prefs.hitsounds && audioCtx) {
        try {
          const hsNow = audioCtx.currentTime;
          const hsOsc = audioCtx.createOscillator();
          const hsGain = audioCtx.createGain();
          hsOsc.type = 'triangle';
          hsOsc.frequency.setValueAtTime(1320, hsNow);
          hsOsc.frequency.exponentialRampToValueAtTime(420, hsNow + 0.032);
          hsGain.gain.setValueAtTime(0.22, hsNow);
          hsGain.gain.exponentialRampToValueAtTime(0.001, hsNow + 0.036);
          hsOsc.connect(hsGain);
          hsGain.connect(audioCtx.destination);
          hsOsc.start(hsNow);
          hsOsc.stop(hsNow + 0.04);
        } catch {}
      }
      if (!onlineMatch && prefs.playAs === 'both') {
        const oppSinger = getSingerForSide('opponent');
        if (targetNote.bothSides) {
          if (boyfriend) boyfriend.playAnim(dirToSingAnim[getSingAnimIndexForLane(dir)], true, false);
          if (oppSinger) oppSinger.playAnim(dirToSingAnim[getSingAnimIndexForLane(dir)], true, false); if (!onlineMatch && opponentPartner) opponentPartner.playAnim(dirToSingAnim[getSingAnimIndexForLane(dir)], true, false);
        } else if (targetNote.origSide === 'opponent') {
          if (oppSinger) oppSinger.playAnim(dirToSingAnim[getSingAnimIndexForLane(dir)], true, false); if (!onlineMatch && opponentPartner) opponentPartner.playAnim(dirToSingAnim[getSingAnimIndexForLane(dir)], true, false);
        } else if (boyfriend) {
          boyfriend.playAnim(dirToSingAnim[getSingAnimIndexForLane(dir)], true, false);
        }
      } else if (localSinger) {
        localSinger.playAnim(dirToSingAnim[getSingAnimIndexForLane(dir)], true, false);
      }
      triggerBlazinBrawlAnimations(targetNote, localSide);
      if (onlineMatch) {
        getOnlineModule()
          .then(({ publishLobbyNote }) => publishLobbyNote(onlineSession, targetNoteIndex, dir))
          .catch((error) => setOnlineStatus(`Could not send note: ${error.message}`));
      }

      combo++;
      if (combo > maxCombo) maxCombo = combo;
      totalNotesJudged++;

      const sideSign = (onlineMatch && localSide === 'opponent') ? -1 : 1;
      const clampOnlineHealth = (v) => (onlineMatch ? Math.max(0.04, Math.min(1.96, v)) : Math.max(0, Math.min(2, v)));

      if (bestAbsDiff <= 0.045) {
        score += 350;
        accuracySum += 1.0;
        health = clampOnlineHealth(health + 0.045 * sideSign);
        ratingPopup = { text: 'SICK!!', timer: 0.65 };
      } else if (bestAbsDiff <= 0.095) {
        score += 200;
        accuracySum += 0.8;
        health = clampOnlineHealth(health + 0.025 * sideSign);
        ratingPopup = { text: 'GOOD!', timer: 0.65 };
      } else if (bestAbsDiff <= 0.135) {
        score += 100;
        accuracySum += 0.5;
        health = clampOnlineHealth(health + 0.01 * sideSign);
        ratingPopup = { text: 'BAD', timer: 0.65 };
      } else {
        score += 50;
        accuracySum += 0.25;
        ratingPopup = { text: 'SHIT', timer: 0.65 };
      }
    } else {
      localStrums.setState(dir, 'press');
      if (!prefs.ghostTapping) {
        misses++;
        combo = 0;
        totalNotesJudged++;
        score -= 10;
        if (fpReturnMode !== 'online') {
          if (prefs.instakill && !prefs.practiceMode && !prefs.botplay) health = 0;
          else health = Math.max(prefs.practiceMode ? 0.05 : 0, health - 0.07);
        } else {
          health = Math.max(0.04, Math.min(1.96, health - 0.045 * (localSide === 'opponent' ? -1 : 1)));
        }
        if (localSinger) localSinger.playAnim(dirToMissAnim[getSingAnimIndexForLane(dir)], true, false);
        if (playerVoiceGain) {
          playerVoiceGain.gain.setValueAtTime(0, audioCtx.currentTime);
        }
        if (health <= 0 && !prefs.practiceMode && fpReturnMode !== 'online') {
          triggerGameOver();
        }
      }
    }
  }

  // ==========================================================================
  // INPUT HANDLERS
  // ==========================================================================

  window.addEventListener('keydown', (e) => {
    const allowRepeat = gameState === 'offsets' && !onComboMenu && (e.code === 'ArrowLeft' || e.code === 'ArrowRight');
    if (heldCodes.has(e.code) && !allowRepeat) return;
    heldCodes.add(e.code);

    if (gameState === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        if (!titleEntered) {
          titleEntered = true;
          titleFlashAlpha = 1.0;
          enterMainMenu();
        }
      }
      return;
    }

    if (gameState === 'gameover') {
      if (e.code === 'Enter' || e.code === 'Space') {
        if (fpReturnMode === 'online') returnFromGameplay();
        else confirmGameOverRetry();
      } else if (e.code === 'Escape') {
        returnFromGameplay();
      }
      return;
    }

    if (gameState === 'options' && rebindingBotplayKey) {
      e.preventDefault();
      if (e.code === 'Escape') {
        rebindingBotplayKey = false;
      } else if (/^(Digit[0-9]|Numpad[0-9]|F([1-9]|1[0-2]))$/.test(e.code)) {
        prefs.botplayKey = e.code;
        savePrefs(prefs);
        rebindingBotplayKey = false;
      }
      return;
    }

    const isBotplayHotkey = e.code === prefs.botplayKey || (prefs.botplayKey === 'F5' && e.code === 'F9');
    if (isBotplayHotkey && rebindingDir === -1 && document.activeElement?.tagName !== 'INPUT') {
      e.preventDefault();
      if (gameState === 'online' || fpReturnMode === 'online' || onlineSession) {
        disableBotplayForOnline();
      } else {
        prefs.botplay = !prefs.botplay;
        savePrefs(prefs);
      }
      return;
    }

    if (gameState === 'options' && rebindingDir !== -1) {
      e.preventDefault();
      if (e.code !== 'Escape') {
        const kc = Math.max(1, Math.min(9, Number(prefs.keyCount) || 4));
        if (!prefs.keybindsByCount) prefs.keybindsByCount = JSON.parse(JSON.stringify(DEFAULT_KEYBINDS_BY_COUNT));
        const curBinds = [...getActiveKeybinds(prefs)];
        curBinds[rebindingDir] = e.code;
        prefs.keybindsByCount[kc] = curBinds;
        if (kc === 4) prefs.keybinds = [...curBinds];
        savePrefs(prefs);
      }
      rebindingDir = -1;
      rebindingBotplayKey = false;
      return;
    }

    if (gameState === 'menu') {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        menuSelection = (menuSelection - 1 + menuButtonSets.length) % menuButtonSets.length;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        menuSelection = (menuSelection + 1) % menuButtonSets.length;
      } else if (e.code === 'Enter' || e.code === 'Space') {
        triggerMainMenuChoice(menuSelection);
      }
      return;
    }

    if (gameState === 'online') {
      if (e.code === 'Escape') enterMainMenu();
      else if (e.code === 'KeyR' && onlineSession && document.activeElement?.tagName !== 'INPUT') toggleOnlineReady();
      return;
    }

    if (gameState === 'story') {
      if (e.code === 'Escape') {
        enterMainMenu();
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        storyWeekIdx = (storyWeekIdx - 1 + STORY_WEEKS.length) % STORY_WEEKS.length;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        storyWeekIdx = (storyWeekIdx + 1) % STORY_WEEKS.length;
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        storyDiffIdx = (storyDiffIdx - 1 + ((STORY_WEEKS[storyWeekIdx]?.tracks || []).includes('dadbattle') ? 4 : 3)) % ((STORY_WEEKS[storyWeekIdx]?.tracks || []).includes('dadbattle') ? 4 : 3);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        storyDiffIdx = (storyDiffIdx + 1) % ((STORY_WEEKS[storyWeekIdx]?.tracks || []).includes('dadbattle') ? 4 : 3);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        launchStoryWeek(storyWeekIdx);
      }
      return;
    }

    if (gameState === 'freeplay') {
      const list = getFilteredFreeplayItems();
      if (bofCharMenuOpen) {
        e.preventDefault();
        const opts = getPlayableCharOptions();
        if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          bofCharMenuIndex = (bofCharMenuIndex - 1 + opts.length) % opts.length;
          renderBofCharSelectMenu();
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Tab') {
          bofCharMenuIndex = (bofCharMenuIndex + 1) % opts.length;
          renderBofCharSelectMenu();
        } else if (e.code === 'Enter' || e.code === 'Space') {
          const chosen = opts[bofCharMenuIndex];
          closeBofCharSelectMenu();
          if (chosen) applyFreeplayCharacterSelection(chosen.id);
        } else if (e.code === 'Escape') {
          closeBofCharSelectMenu();
        }
        return;
      }

      if (e.code === 'Tab' && !onlineSongPickMode) {
        e.preventDefault();
        openBofCharSelectMenu();
      } else if (e.code === 'Escape') {
        exitFreeplayScreen();
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        fpSelected = (fpSelected - 1 + list.length) % list.length;
        updateFreeplayPreview();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        fpSelected = (fpSelected + 1) % list.length;
        updateFreeplayPreview();
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        const _aDiffsL = getAllowedFreeplayDiffs(getFilteredFreeplayItems()[fpSelected]); const _curL = Math.max(0, _aDiffsL.indexOf(getEffectiveFreeplayDiff(getFilteredFreeplayItems()[fpSelected], FREEPLAY_DIFFS[fpDiffIdx]))); fpDiffIdx = FREEPLAY_DIFFS.indexOf(_aDiffsL[(_curL - 1 + _aDiffsL.length) % _aDiffsL.length]);
        updateFreeplayPreview();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        const _aDiffsR = getAllowedFreeplayDiffs(getFilteredFreeplayItems()[fpSelected]); const _curR = Math.max(0, _aDiffsR.indexOf(getEffectiveFreeplayDiff(getFilteredFreeplayItems()[fpSelected], FREEPLAY_DIFFS[fpDiffIdx]))); fpDiffIdx = FREEPLAY_DIFFS.indexOf(_aDiffsR[(_curR + 1) % _aDiffsR.length]);
        updateFreeplayPreview();
      } else if (e.code === 'KeyQ' || e.code === 'KeyE') {
        const step = e.code === 'KeyE' ? 1 : -1;
        const categories = getFreeplayCategories();
        fpCategoryIdx = (fpCategoryIdx + step + categories.length) % categories.length;
        fpSelected = 0;
        fpSelectedFloat = 0;
        updateFreeplayPreview();
      } else if (e.code === 'Enter' || e.code === 'Space') {
        launchFreeplaySelection();
      }
      return;
    }

    if (gameState === 'paused') {
      if (e.code === 'Escape') {
        resumeGameplay();
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        pauseSelection = (pauseSelection - 1 + 5) % 5;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        pauseSelection = (pauseSelection + 1) % 5;
      } else if (e.code === 'Enter' || e.code === 'Space') {
        activatePauseChoice(pauseSelection);
      }
      return;
    }

    if (gameState === 'note_colors') {
      renderNoteColorsMenu();
    } else if (gameState === 'options') {
      e.preventDefault();
      const totalOptions = 30 + Math.max(1, Math.min(9, Number(prefs.keyCount) || 4));
      if (e.code === 'Escape') {
        exitOptionsMenu();
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        optionSelection = (optionSelection - 1 + totalOptions) % totalOptions;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        optionSelection = (optionSelection + 1) % totalOptions;
      } else if (e.code === 'ArrowLeft') {
        activateOptionRow(optionSelection, -1);
      } else if (e.code === 'ArrowRight') {
        activateOptionRow(optionSelection, 1);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        activateOptionRow(optionSelection, 0);
      }
      return;
    }

    if (gameState === 'offsets') {
      const step = e.shiftKey ? 10 : 1;
      if (e.code === 'Escape') {
        stopAllAudio();
        camera.targetZoom = stageData.defaultZoom || 0.9;
        gameState = 'options';
        return;
      }
      if (e.code === 'Enter' || e.code === 'Space') {
        onComboMenu = !onComboMenu;
        return;
      }
      if (e.code === 'KeyR') {
        if (onComboMenu) prefs.comboOffset = [0, 0, 0, 0];
        else prefs.noteOffset = 0;
        savePrefs(prefs);
        return;
      }

      if (onComboMenu) {
        if (e.code === 'ArrowLeft') prefs.comboOffset[0] -= step;
        if (e.code === 'ArrowRight') prefs.comboOffset[0] += step;
        if (e.code === 'ArrowUp') prefs.comboOffset[1] += step;
        if (e.code === 'ArrowDown') prefs.comboOffset[1] -= step;
        if (e.code === 'KeyA') prefs.comboOffset[2] -= step;
        if (e.code === 'KeyD') prefs.comboOffset[2] += step;
        if (e.code === 'KeyW') prefs.comboOffset[3] += step;
        if (e.code === 'KeyS') prefs.comboOffset[3] -= step;
        savePrefs(prefs);
      } else {
        const delayStep = e.shiftKey ? 5 : 1;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          prefs.noteOffset = Math.max(-500, prefs.noteOffset - delayStep);
          savePrefs(prefs);
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          prefs.noteOffset = Math.min(500, prefs.noteOffset + delayStep);
          savePrefs(prefs);
        }
      }
      return;
    }

    if (gameState === 'playing' || gameState === 'countdown') {
      if (e.code === 'Escape' || e.code === 'Enter') {
        pauseGameplay();
        return;
      }
      const dir = getDirFromCode(e.code);
      if (dir !== -1) {
        e.preventDefault();
        heldDirs[dir] = true;
        if (gameState === 'playing') {
          triggerNoteHit(dir);
        } else {
          getStrumsForSide(getLocalSide()).setState(dir, 'press');
        }
      } else if (e.code === 'Space') {
        e.preventDefault();
        boyfriend.triggerHey();
      }
      return;
    }

    if (gameState === 'results') {
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape') {
        returnFromGameplay();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    heldCodes.delete(e.code);
    if (gameState === 'playing' || gameState === 'countdown') {
      const dir = getDirFromCode(e.code);
      if (dir !== -1) {
        heldDirs[dir] = false;
        getStrumsForSide(getLocalSide()).setState(dir, 'static');
      }
    }
  });

  window.addEventListener('wheel', (e) => {
    if (gameState === 'freeplay') {
      const list = getFilteredFreeplayItems();
      const dir = e.deltaY > 0 ? 1 : -1;
      fpSelected = (fpSelected + dir + list.length) % list.length;
      updateFreeplayPreview();
    } else if (gameState === 'story') {
      const dir = e.deltaY > 0 ? 1 : -1;
      storyWeekIdx = (storyWeekIdx + dir + STORY_WEEKS.length) % STORY_WEEKS.length;
    }
  });

  function triggerMainMenuChoice(idx) {
    menuConfirmTimer = 0.28;
    if (idx === 0) enterStoryMenu();
    else if (idx === 1) enterFreeplayState();
    else if (idx === 2) {
      optionSelection = 0;
      optionsReturnState = 'menu';
      gameState = 'options';
    } else {
      disableBotplayForOnline();
    gameState = 'online';
      onlinePanel.hidden = false;
      showOnlineBrowse();
      syncOnlineStagePreview(true);
      refreshOnlineLobbyList();
    }
  }

  function exitOptionsMenu() {
    if (optionsReturnState === 'paused') {
      const pDownscroll = isPlayerDownscroll(prefs);
      opponentStrums.configureLayout(prefs.layout, pDownscroll, prefs.keyCount || 4);
      playerStrums.configureLayout(prefs.layout, pDownscroll, prefs.keyCount || 4);
      opponentStrums.receptors.forEach((r) => { r.baseX = r.x; r.baseY = r.y; });
      playerStrums.receptors.forEach((r) => { r.baseX = r.x; r.baseY = r.y; });
      gameState = 'paused';
    } else {
      enterMainMenu();
    }
  }

  function activatePauseChoice(idx) {
    if (fpReturnMode === 'online') {
      if (idx === 0) resumeGameplay();
      else if (idx === 1) {
        optionSelection = 0;
        optionsReturnState = 'paused';
        gameState = 'options';
      } else if (idx === 2) {
        returnFromGameplay(true);
      }
      return;
    }
    if (idx === 0) {
      resumeGameplay();
    } else if (idx === 1) {
      startSong({
        songId: activeSongMeta.id,
        diffName: activeDiffName,
        charVariation: activeCharVariation,
        returnMode: fpReturnMode,
      });
    } else if (idx === 2) {
      const avail = (
        activeSongMeta.hasErect &&
        !(activeSongMeta.week === 8 && activeCharVariation === 'bf')
      )
        ? FREEPLAY_DIFFS
        : ['easy', 'normal', 'hard'];
      const nextDiff = avail[(avail.indexOf(activeDiffName) + 1) % avail.length];
      startSong({
        songId: activeSongMeta.id,
        diffName: nextDiff,
        charVariation: activeCharVariation,
        returnMode: fpReturnMode,
      });
    } else if (idx === 3) {
      optionSelection = 0;
      optionsReturnState = 'paused';
      gameState = 'options';
    } else if (idx === 4) {
      returnFromGameplay();
    }
  }

  function launchStoryWeek(wkIdx) {
    const wk = STORY_WEEKS[wkIdx];
    const diff = ((wk.tracks || []).includes('dadbattle') ? ['easy', 'normal', 'hard', 'hell'] : ['easy', 'normal', 'hard'])[Math.min(storyDiffIdx, (wk.tracks || []).includes('dadbattle') ? 3 : 2)];
    storyWeekScore = 0;
    __activeStoryWeekId = wk.id;
    storyPlaylist = [...wk.tracks];
    const firstId = storyPlaylist.shift();
    __pendingCutsceneSrc = (wk.id === 'nonsense' && firstId === 'common-sense')
      ? './cutscenes/nonsense/common-sense/Cutscene1.webm'
      : (wk.id === 'whitty' && firstId === 'lo-fight')
        ? 'whitty:lo-fight'
        : null;
    startSong({ songId: firstId, diffName: diff, charVariation: wk.charVariation || 'bf', returnMode: 'story' });
  }

  function launchFreeplaySelection() {
    fpPreviewToken++;
    const list = getFilteredFreeplayItems();
    let item = list[fpSelected] || list[0];
    if (item.isRandom) {
      const playable = list.filter((s) => !s.isRandom);
      item = playable[Math.floor(Math.random() * playable.length)];
    }
    const diffName = getEffectiveFreeplayDiff(item, FREEPLAY_DIFFS[fpDiffIdx] || 'hard');
    if (onlineSongPickMode) {
      onlineSelectedSongId = item.id;
      onlineSelectedDiff = diffName;
      stopAllAudio();
      onlineSongPickMode = false;
      updateOnlineSongSelection();
      onlinePanel.hidden = false;
      disableBotplayForOnline();
    gameState = 'online';
      if (onlineSession && onlineLobbyData) {
        onlinePanel.classList.add('in-lobby');
        onlineBrowse.hidden = true;
        onlineActiveLobby.hidden = false;
        if (onlineSession.isHost) {
          getOnlineModule()
            .then(({ updateLobbySong }) => updateLobbySong(onlineSession, onlineSelectedSongId, onlineSelectedDiff))
            .then(() => setOnlineStatus(`Lobby song updated to ${getOnlineSongLabel(onlineSelectedSongId, onlineSelectedDiff)}.`))
            .catch((err) => setOnlineStatus(`Could not update song: ${err.message}`));
        }
      } else {
        showOnlineBrowse();
        setOnlineStatus(`${getOnlineSongLabel(onlineSelectedSongId, onlineSelectedDiff)} selected.`);
      }
      return;
    }
    storyPlaylist = [];
    startSong({
      songId: item.id,
      diffName,
      charVariation: fpPlayableChar,
      returnMode: 'freeplay',
    });
  }
  let noteColorLane = 0;   // 0=Left, 1=Down, 2=Up, 3=Right
  let noteColorProp = 0;   // 0=Hue, 1=Saturation, 2=Brightness
  const NOTE_LANE_NAMES = ['LEFT', 'DOWN', 'UP', 'RIGHT'];
  const NOTE_COLOR_NAMES = ['purple', 'blue', 'green', 'red'];
  const NOTE_PROP_NAMES = ['HUE', 'SATURATION', 'BRIGHTNESS'];

  function adjustNoteColorValue(delta) {
    const kc = getEditorKeyCount();
    const sCols = ensureSimpleColorsForKeyCount(kc);
    const lane = Math.max(0, Math.min(kc - 1, noteColorLane));
    const cur = sCols[lane] || [0, 0, 0];
    if (noteColorProp === 0) {
      cur[0] = Math.max(-180, Math.min(180, cur[0] + delta * 5));
    } else if (noteColorProp === 1) {
      cur[1] = Math.max(-100, Math.min(100, cur[1] + delta * 5));
    } else {
      cur[2] = Math.max(-100, Math.min(100, cur[2] + delta * 5));
    }
    sCols[lane] = cur;
    if (kc === 4) prefs.noteColors = sCols;
    prefs.noteColorMode = 'simple';
    scheduleNotePreviewSync(true, lane);
  }

            function findNoteAtlasFrame(atlas, prefix) {
    if (!atlas) return null;
    if (typeof atlas.getFrame === 'function') {
      return atlas.getFrame(prefix) || atlas.getFrame(prefix + '0000');
    }
    const frames = atlas.frames || atlas.subTextures || atlas;
    if (!frames) return null;
    if (frames instanceof Map) {
      if (frames.has(prefix)) return frames.get(prefix);
      for (const [k, v] of frames.entries()) {
        if (k.startsWith(prefix)) return v;
      }
    } else if (typeof frames === 'object') {
      if (frames[prefix]) return frames[prefix];
      const key = Object.keys(frames).find((k) => k.startsWith(prefix));
      if (key) return frames[key];
    }
    return null;
  }

  function resolveNoteAtlas() {
    if (typeof noteRenderer !== 'undefined' && noteRenderer?.atlas?.image) return noteRenderer.atlas;
    if (typeof noteAtlas !== 'undefined' && noteAtlas?.image) return noteAtlas;
    if (typeof playerStrums !== 'undefined' && playerStrums?.renderer?.atlas?.image) return playerStrums.renderer.atlas;
    return null;
  }

  function drawFnfOutlinedText(text, x, y, size = 34, fill = '#FFFFFF', align = 'center') {
    ctx.save();
    ctx.textAlign = align;
    ctx.font = `900 ${size}px "PhantomMuff", "VCR OSD Mono", "Arial Black", sans-serif`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4, Math.round(size * 0.16));
    ctx.strokeStyle = '#1E1A10';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

        let notePrefsSaveTimer = null;
  function scheduleNotePrefsSave(fullBake = false) {
    if (notePrefsSaveTimer) clearTimeout(notePrefsSaveTimer);
    notePrefsSaveTimer = setTimeout(() => {
      notePrefsSaveTimer = null;
      savePrefs(prefs);
      if (fullBake) rebuildActiveEditorSprites(false);
    }, 180);
  }

  function flushNoteColorChanges() {
    if (notePrefsSaveTimer) {
      clearTimeout(notePrefsSaveTimer);
      notePrefsSaveTimer = null;
    }
    _advDirtySave = false;
    savePrefs(prefs);
    rebuildActiveEditorSprites(false);
  }
  function getCanvasLogicalPos(e) {
    const rect = canvas.getBoundingClientRect();
    const targetAspect = CANVAS_WIDTH / CANVAS_HEIGHT;
    const rectAspect = rect.width / Math.max(1, rect.height);
    let drawW = rect.width;
    let drawH = rect.height;
    let offsetX = 0;
    let offsetY = 0;
    if (rectAspect > targetAspect) {
      drawW = rect.height * targetAspect;
      offsetX = (rect.width - drawW) * 0.5;
    } else if (rectAspect < targetAspect) {
      drawH = rect.width / targetAspect;
      offsetY = (rect.height - drawH) * 0.5;
    }
    return {
      mx: ((e.clientX - rect.left - offsetX) / drawW) * CANVAS_WIDTH,
      my: ((e.clientY - rect.top - offsetY) / drawH) * CANVAS_HEIGHT,
    };
  }
  let noteColorHubSelection = 0; // 0 = Simple Editor, 1 = Advanced Editor
  let noteColorConfirmTarget = null; // null | 'simple' | 'advanced'
  let noteColorConfirmChoice = 1; // 0 = Yes (Delete & Open), 1 = Cancel

  // Advanced Editor state (Psych Engine 0.7+ style)
  let advNoteLane = 0; // 0=LEFT, 1=DOWN, 2=UP, 3=RIGHT
  let advNotePart = 0; // 0=INNER, 1=HIGHLIGHT, 2=OUTLINE
  let advDraggingWheel = false;
  let advDraggingBri = false;
  let advCopiedRgb = null;

  const ADV_PART_KEYS = ['inner', 'highlight', 'outline'];
  const ADV_PART_LABELS = ['INNER', 'HIGHLIGHT', 'OUTLINE'];
  const ADV_DEFAULT_PARTS = [
    { inner: [194, 75, 153], highlight: [255, 224, 248], outline: [60, 31, 86] },
    { inner: [0, 255, 255], highlight: [224, 255, 255], outline: [21, 66, 183] },
    { inner: [18, 250, 5], highlight: [228, 255, 224], outline: [10, 68, 71] },
    { inner: [249, 57, 63], highlight: [255, 224, 228], outline: [101, 16, 56] },
  ];
  const ADV_SWATCHES = [
    [255, 255, 255], [180, 180, 180], [95, 95, 95], [24, 24, 28],
    [255, 45, 75], [255, 130, 30], [255, 225, 40], [60, 245, 70],
    [0, 235, 255], [55, 120, 255], [175, 75, 255], [255, 85, 200],
  ];

  const MK9_DEFAULT_PART_MAP = {
    left: ADV_DEFAULT_PARTS[0], A: ADV_DEFAULT_PARTS[0], F: ADV_DEFAULT_PARTS[0],
    down: ADV_DEFAULT_PARTS[1], B: ADV_DEFAULT_PARTS[1], G: ADV_DEFAULT_PARTS[1],
    up: ADV_DEFAULT_PARTS[2], C: ADV_DEFAULT_PARTS[2], H: ADV_DEFAULT_PARTS[2],
    right: ADV_DEFAULT_PARTS[3], D: ADV_DEFAULT_PARTS[3], I: ADV_DEFAULT_PARTS[3],
    E: { inner: [255, 210, 45], highlight: [255, 250, 215], outline: [95, 62, 10] },
  };

  function getEditorKeyCount() {
    return Math.max(1, Math.min(9, Number(prefs.keyCount) || 4));
  }

  function getEditorLaneDirs() {
    const kc = getEditorKeyCount();
    return (MULTIKEY_PRESETS[kc] || MULTIKEY_PRESETS[4]).lanes;
  }

  function getEditorLaneLabels() {
    const kc = getEditorKeyCount();
    return (MULTIKEY_PRESETS[kc] || MULTIKEY_PRESETS[4]).labels;
  }

  function getDefaultPartsForKeyCount(kc) {
    const lanes = (MULTIKEY_PRESETS[kc] || MULTIKEY_PRESETS[4]).lanes;
    return lanes.map((l) => {
      const d = MK9_DEFAULT_PART_MAP[l] || ADV_DEFAULT_PARTS[0];
      return { inner: [...d.inner], highlight: [...d.highlight], outline: [...d.outline] };
    });
  }

  function ensureSimpleColorsForKeyCount(kc = getEditorKeyCount()) {
    if (!prefs.noteColorsByCount || typeof prefs.noteColorsByCount !== 'object') prefs.noteColorsByCount = {};
    if (!Array.isArray(prefs.noteColorsByCount[kc]) || prefs.noteColorsByCount[kc].length !== kc) {
      prefs.noteColorsByCount[kc] = (kc === 4 && Array.isArray(prefs.noteColors) && prefs.noteColors.length === 4)
        ? prefs.noteColors.map((c) => [...c])
        : Array.from({ length: kc }, () => [0, 0, 0]);
    }
    if (kc === 4) prefs.noteColors = prefs.noteColorsByCount[4];
    return prefs.noteColorsByCount[kc];
  }

  function ensureAdvColorsForKeyCount(kc = getEditorKeyCount()) {
    if (!prefs.notePartColorsByCount || typeof prefs.notePartColorsByCount !== 'object') prefs.notePartColorsByCount = {};
    if (!Array.isArray(prefs.notePartColorsByCount[kc]) || prefs.notePartColorsByCount[kc].length !== kc) {
      const defs = getDefaultPartsForKeyCount(kc);
      prefs.notePartColorsByCount[kc] = (kc === 4 && Array.isArray(prefs.notePartColors) && prefs.notePartColors.length === 4)
        ? prefs.notePartColors.map((p, idx) => ({
            inner: [...(p?.inner || defs[idx].inner)],
            highlight: [...(p?.highlight || defs[idx].highlight)],
            outline: [...(p?.outline || defs[idx].outline)],
          }))
        : defs;
    }
    if (kc === 4) prefs.notePartColors = prefs.notePartColorsByCount[4];
    return prefs.notePartColorsByCount[kc];
  }

  function rebuildActiveEditorSprites(previewOnly = false, onlyLane = -1) {
    const kc = getEditorKeyCount();
    const sCols = ensureSimpleColorsForKeyCount(kc);
    const aCols = ensureAdvColorsForKeyCount(kc);
    if (typeof noteRenderer !== 'undefined' && noteRenderer?.rebuildColoredSprites) {
      noteRenderer.rebuildColoredSprites(sCols, prefs.noteColorMode, aCols, previewOnly, onlyLane, kc);
    }
  }

  function hasCustomSimpleColors() {
    const sCols = ensureSimpleColorsForKeyCount();
    return sCols.some((c) => c[0] !== 0 || c[1] !== 0 || c[2] !== 0);
  }

  function hasCustomAdvancedColors() {
    const kc = getEditorKeyCount();
    const aCols = ensureAdvColorsForKeyCount(kc);
    const defs = getDefaultPartsForKeyCount(kc);
    for (let i = 0; i < kc; i++) {
      const p = aCols[i];
      const d = defs[i];
      if (!p || !d) continue;
      for (const k of ADV_PART_KEYS) {
        if (p[k][0] !== d[k][0] || p[k][1] !== d[k][1] || p[k][2] !== d[k][2]) return true;
      }
    }
    return false;
  }

  function resetAllNoteColorsToDefault() {
    const kc = getEditorKeyCount();
    if (!prefs.noteColorsByCount) prefs.noteColorsByCount = {};
    if (!prefs.notePartColorsByCount) prefs.notePartColorsByCount = {};
    prefs.noteColorsByCount[kc] = Array.from({ length: kc }, () => [0, 0, 0]);
    prefs.notePartColorsByCount[kc] = getDefaultPartsForKeyCount(kc);
    if (kc === 4) {
      prefs.noteColors = prefs.noteColorsByCount[4];
      prefs.notePartColors = prefs.notePartColorsByCount[4];
    }
    savePrefs(prefs);
    rebuildActiveEditorSprites(false);
  }

  function openNoteEditorWithCheck(targetMode) {
    const curMode = prefs.noteColorMode || 'simple';
    const hasExistingInOther = targetMode === 'advanced'
      ? (curMode === 'simple' && hasCustomSimpleColors())
      : (curMode === 'advanced' && hasCustomAdvancedColors());

    if (hasExistingInOther) {
      noteColorConfirmTarget = targetMode;
      noteColorConfirmChoice = 1; // Default to Cancel for safety
      return;
    }

    prefs.noteColorMode = targetMode;
    savePrefs(prefs);
    if (typeof noteRenderer !== 'undefined' && noteRenderer?.rebuildColoredSprites) {
      rebuildActiveEditorSprites(false);
    }
    if (targetMode === 'simple') {
      noteColorLane = 0;
      noteColorProp = 0;
      gameState = 'note_colors';
    } else {
      advNoteLane = 0;
      advNotePart = 0;
      gameState = 'note_colors_advanced';
    }
  }

  function rgbToHsv255(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    const s = max === 0 ? 0 : d / max;
    const v = max;
    if (max !== min) {
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h *= 60;
    }
    return [h, s, v];
  }

  function hsvToRgb255(h, s, v) {
    h = ((h % 360) + 360) % 360;
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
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

  function parseHexToRgb(hexInput) {
    if (typeof hexInput !== 'string') return null;
    let clean = hexInput.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(clean)) {
      clean = clean.split('').map((ch) => ch + ch).join('');
    }
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }

  function promptAdvHexImport() {
    const curHex = rgbToHexStr(getAdvCurrentRgb());
    const entered = window.prompt('Import Hex Color (e.g. #C24B99 or C24B99):', curHex);
    if (entered === null) return;
    const rgb = parseHexToRgb(entered);
    if (!rgb) {
      showStatusBanner('INVALID HEX CODE', '#FF6B6B', 1.6);
      return;
    }
    setAdvCurrentRgb(rgb);
    flushNoteColorChanges();
    showStatusBanner('IMPORTED ' + rgbToHexStr(rgb), '#FFD838', 1.4);
  }
  function rgbToHexStr(rgb) {
    return '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  function getAdvCurrentRgb() {
    const kc = getEditorKeyCount();
    const parts = ensureAdvColorsForKeyCount(kc);
    const lane = Math.max(0, Math.min(kc - 1, advNoteLane));
    const key = ADV_PART_KEYS[advNotePart];
    return parts[lane][key];
  }

  let _advPendingRaf = false;
  let _advDirtySave = false;

  let _pendingPreviewLane = -1;
  function scheduleNotePreviewSync(isDragging = false, onlyLane = -1) {
    _advDirtySave = true;
    _pendingPreviewLane = onlyLane;
    if (!isDragging) {
      if (notePrefsSaveTimer) {
        clearTimeout(notePrefsSaveTimer);
        notePrefsSaveTimer = null;
      }
      savePrefs(prefs);
      _advDirtySave = false;
      rebuildActiveEditorSprites(false, onlyLane);
      return;
    }
    scheduleNotePrefsSave(true);
    if (_advPendingRaf) return;
    _advPendingRaf = true;
    requestAnimationFrame(() => {
      _advPendingRaf = false;
      rebuildActiveEditorSprites(true, _pendingPreviewLane);
    });
  }

  function flushNoteColorSave() {
    if (!_advDirtySave) return;
    flushNoteColorChanges();
  }

  function setAdvCurrentRgb(rgb, isDragging = false) {
    const kc = getEditorKeyCount();
    const parts = ensureAdvColorsForKeyCount(kc);
    const lane = Math.max(0, Math.min(kc - 1, advNoteLane));
    const key = ADV_PART_KEYS[advNotePart];
    parts[lane][key] = rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))));
    if (kc === 4) prefs.notePartColors = parts;
    prefs.noteColorMode = 'advanced';
    scheduleNotePreviewSync(isDragging, lane);
  }

  let cachedWheelCanvas = null;
  function getColorWheelCanvas(radius) {
    const size = radius * 2;
    if (cachedWheelCanvas && cachedWheelCanvas.width === size) return cachedWheelCanvas;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const wctx = c.getContext('2d');
    const img = wctx.createImageData(size, size);
    const data = img.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - radius;
        const dy = y - radius;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= radius) {
          const sat = dist / radius;
          const deg = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
          const [r, g, b] = hsvToRgb255(deg, sat, 1);
          const idx = (y * size + x) * 4;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = dist > radius - 1.5 ? Math.round((radius - dist) / 1.5 * 255) : 255;
        }
      }
    }
    wctx.putImageData(img, 0, 0);
    cachedWheelCanvas = c;
    return c;
  }

  function drawCustomizeNotesBg() {
    const now = performance.now();

    const dt = Math.min(0.05, Math.max(0.001, (now - lastOptionsRenderTime) / 1000));
    lastOptionsRenderTime = now;
    hoverBoxes = [];

    if (menuBgImg || menuDesatImg) {
      ctx.drawImage(menuBgImg || menuDesatImg, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.fillStyle = 'rgba(12, 10, 24, 0.36)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    } else {
      ctx.fillStyle = '#1E1B38';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }

    const layoutLabels = {
      vslice: 'V-SLICE',
      middlescroll: 'MIDDLESCROLL',
      classic: 'CLASSIC',
    };

    const scrollLabel = prefs.layout === 'vslice'
      ? 'DOWNSCROLL LOCKED'
      : (prefs.downscroll ? 'DOWNSCROLL' : 'UPSCROLL');

    const oppLabel = prefs.opponentId === 'auto'
      ? 'AUTO'
      : (CHARACTER_REGISTRY[prefs.opponentId]?.label || 'DAD').toUpperCase();
  }

  const COSTUME_SKIN_LIST = [
    { key: 'auto', label: 'AUTO (SONG DEFAULT)' },
    { key: 'boyfriend', label: 'BOYFRIEND' },
    { key: 'bf26', label: 'BF 2026' },
    { key: 'bf-christmas', label: 'BF CHRISTMAS' },
    { key: 'bf-car', label: 'BF CAR' },
    { key: 'bf-pixel', label: 'BF PIXEL' },
    { key: 'bfmii', label: 'BF MII' },
    { key: 'boxing_bf', label: 'BOXING BF' },
    { key: 'sky_classic', label: 'SKY CLASSIC' },
    { key: 'sky_redux', label: 'SKY REDUX' },
    { key: 'sky_manifest', label: 'SKY MANIFEST' },
  ];

  let costumeHubRow = 0; // 0 = Skin Selector, 1 = Open Costume Editor
  let costumeSkinIdx = 0;
  let costumePreviewChar = null;
  let costumePreviewKey = '';
  let costumeLoadingSkin = false;

  // Costume Editor state
  let costumeEditSkinKey = 'boyfriend';
  let costumeSrcPalette = [];
  let costumeDstPalette = [];
  let costumeColorIdx = 0;
  let costumeDraggingWheel = false;
  let costumeDraggingBri = false;
  let costumeCopiedRgb = null;
  let costumeSaveTimer = null;

  function getSelectedCostumeItem() {
    return COSTUME_SKIN_LIST[costumeSkinIdx] || COSTUME_SKIN_LIST[0];
  }

  function getEditableSkinKey() {
    const item = getSelectedCostumeItem();
    return item.key === 'auto' ? 'boyfriend' : item.key;
  }

  async function refreshCostumePreview(skinKey) {
    const targetKey = skinKey === 'auto' ? 'boyfriend' : skinKey;
    costumeLoadingSkin = true;
    try {
      const entry = await ensureCharacterLoaded(targetKey);
      if (entry) {
        applyCostumePaletteToEntry(targetKey, entry);
        costumePreviewChar = new FNFCharacter(entry.json, entry.atlas, [0, 0], {
          isPlayer: true,
          swapLeftRight: skySkinKeys.includes(targetKey),
          pixelArt: entry.pixel,
          useRawStagePos: true,
          forceFlipX: null,
          fallbackAnims: entry.cfg?.defaultJson?.animations || null,
          animationRenderer: entry.animationRenderer || null,
        });
        costumePoseList = buildCostumePoseList(costumePreviewChar);
        costumePoseIdx = 0;
        costumePreviewChar.playAnim(costumePoseList[0] || 'idle', true);
        costumePreviewKey = targetKey;
        costumeRawFrameCache.clear();
        costumeLastRenderedFrameKey = '';
        costumePreviewDirty = true;
      }
    } catch (err) {
      console.warn('Costume preview load warning:', err);
    } finally {
      costumeLoadingSkin = false;
    }
  }

  async function selectCostumeSkinByIndex(newIdx) {
    costumeSkinIdx = (newIdx + COSTUME_SKIN_LIST.length) % COSTUME_SKIN_LIST.length;
    const item = getSelectedCostumeItem();
    prefs.costumeSkin = item.key;
    savePrefs(prefs);
    await refreshCostumePreview(item.key);
    if (typeof activePlayerId !== 'undefined') {
      await setStageCast(item.key === 'auto' ? (activeSongMeta?.bf || 'boyfriend') : item.key, 'gf', prefs.opponentId === 'auto' ? 'dad' : prefs.opponentId, false);
    }
  }

  async function openCostumesHub() {
    const savedKey = prefs.costumeSkin || 'auto';
    const foundIdx = COSTUME_SKIN_LIST.findIndex((s) => s.key === savedKey);
    costumeSkinIdx = foundIdx >= 0 ? foundIdx : 0;
    costumeHubRow = 0;
    gameState = 'costumes_hub';
    await refreshCostumePreview(getSelectedCostumeItem().key);
  }

  async function openCostumeColorEditor() {
    const targetKey = getEditableSkinKey();
    costumeEditSkinKey = targetKey;
    costumeLoadingSkin = true;
    const entry = await ensureCharacterLoaded(targetKey);
    costumeLoadingSkin = false;
    if (!entry) {
      showStatusBanner('UNABLE TO LOAD SKIN SPRITESHEET', '#FF6B6B', 1.8);
      return;
    }
    captureOriginalCharImage(targetKey, entry);
    const orig = originalCharImages.get(targetKey);
    const baseImg = orig?.atlasImg || orig?.animImg || entry.atlas?.image;

    // Scan the entire spritesheet for dominant distinct colors!
    const scanned = scanSpritesheetPalette(baseImg, 24);
    if (!scanned || scanned.length === 0) {
      showStatusBanner('NO COLORS FOUND ON SPRITESHEET', '#FF6B6B', 1.8);
      return;
    }

    const existing = prefs.costumePalettes?.[targetKey];
    if (existing && existing.v === 9 && Array.isArray(existing.src) && existing.src.length > 0 && Array.isArray(existing.dst) && existing.src.length === existing.dst.length) {
      costumeSrcPalette = existing.src.map((c) => [...c]);
      costumeDstPalette = existing.dst.map((c) => [...c]);
    } else {
      costumeSrcPalette = scanned.map((c) => [...c]);
      costumeDstPalette = scanned.map((c) => [...c]);
    }

    costumeColorIdx = 0;
    await refreshCostumePreview(targetKey);
    gameState = 'costume_editor';
  }

  let costumePreviewDirty = true;
  const costumePreviewBuf = document.createElement('canvas');
  costumePreviewBuf.width = 260;
  costumePreviewBuf.height = 260;
  const costumePreviewBufCtx = costumePreviewBuf.getContext('2d', { willReadFrequently: true });
  const costumePreviewOutCanvas = document.createElement('canvas');
  costumePreviewOutCanvas.width = 260;
  costumePreviewOutCanvas.height = 260;
  const costumePreviewOutCtx = costumePreviewOutCanvas.getContext('2d');
  const costumePreviewOutImgData = costumePreviewOutCtx.createImageData(260, 260);
  const costumeRawFrameCache = new Map();
  let costumeLastRenderedFrameKey = '';
  let costumePoseList = ['idle'];
  let costumePoseIdx = 0;

  function buildCostumePoseList(charObj) {
    if (!charObj) return ['idle'];
    const preferredOrder = [
      'idle',
      'singLEFT',
      'singDOWN',
      'singUP',
      'singRIGHT',
      'singLEFTmiss',
      'singDOWNmiss',
      'singUPmiss',
      'singRIGHTmiss',
      'hey',
      'scared',
    ];
    const animKeys = charObj.animations instanceof Map
      ? Array.from(charObj.animations.keys())
      : Object.keys(charObj.animations || {});
    if (animKeys.length === 0) return ['idle'];
    const ordered = [];
    for (const k of preferredOrder) {
      if (animKeys.includes(k)) ordered.push(k);
    }
    for (const k of animKeys) {
      if (!ordered.includes(k) && !k.endsWith('-loop')) ordered.push(k);
    }
    return ordered.length > 0 ? ordered : ['idle'];
  }

  function formatCostumePoseLabel(animName) {
    const map = {
      idle: 'IDLE',
      singLEFT: 'SING LEFT',
      singDOWN: 'SING DOWN',
      singUP: 'SING UP',
      singRIGHT: 'SING RIGHT',
      singLEFTmiss: 'MISS LEFT',
      singDOWNmiss: 'MISS DOWN',
      singUPmiss: 'MISS UP',
      singRIGHTmiss: 'MISS RIGHT',
      hey: 'HEY / PEACE',
      scared: 'SCARED',
    };
    return map[animName] || String(animName || 'IDLE').toUpperCase();
  }

  function cycleCostumePose(step) {
    if (!costumePreviewChar || costumePoseList.length === 0) return;
    costumePoseIdx = (costumePoseIdx + step + costumePoseList.length) % costumePoseList.length;
    const nextAnim = costumePoseList[costumePoseIdx];
    costumePreviewChar.playAnim(nextAnim, true);
    costumeLastRenderedFrameKey = '';
  }

  function applyLiveCostumeRecolor(bakeFullSheet = false) {
    costumePreviewDirty = true;
    const entry = loadedCharCache.get(costumeEditSkinKey);
    if (!entry) return;
    if (!prefs.costumePalettes || typeof prefs.costumePalettes !== 'object') {
      prefs.costumePalettes = {};
    }
    prefs.costumePalettes[costumeEditSkinKey] = {
      v: 9,
      src: costumeSrcPalette.map((c) => [...c]),
      dst: costumeDstPalette.map((c) => [...c]),
    };

    // Only bake the full 4K spritesheet when user releases mouse / confirms / exits!
    if (bakeFullSheet) {
      applyCostumePaletteToEntry(costumeEditSkinKey, entry);
      savePrefs(prefs);
    }
  }

  function getCostumeCurRgb() {
    return costumeDstPalette[costumeColorIdx] || [255, 255, 255];
  }

  function setCostumeCurRgb(rgb) {
    if (!costumeDstPalette[costumeColorIdx]) return;
    costumeDstPalette[costumeColorIdx] = rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))));
    applyLiveCostumeRecolor(false);
  }

  function promptCostumeHexImport() {
    const curHex = rgbToHexStr(getCostumeCurRgb());
    const entered = window.prompt('Import Costume Hex Color (e.g. #31B0D1 or 31B0D1):', curHex);
    if (entered === null) return;
    const rgb = parseHexToRgb(entered);
    if (!rgb) {
      showStatusBanner('INVALID HEX CODE', '#FF6B6B', 1.6);
      return;
    }
    setCostumeCurRgb(rgb);
    applyLiveCostumeRecolor(true);
    showStatusBanner('IMPORTED ' + rgbToHexStr(rgb), '#FFD838', 1.4);
  }

  function drawCostumeCharacterPreview(cx, bottomY, maxH, boxRect = null) {
    if (costumeLoadingSkin) {
      drawFnfOutlinedText('SCANNING / LOADING...', cx, bottomY - maxH * 0.45, 24, '#FFD838', 'center');
      return;
    }
    if (!costumePreviewChar) return;
    costumePreviewChar.update(1 / 60);
    if (costumePreviewChar.isAnimFinished?.()) {
      const activePose = costumePoseList[costumePoseIdx] || 'idle';
      costumePreviewChar.playAnim(activePose, true);
    }

    const bufW = costumePreviewBuf.width;
    const bufH = costumePreviewBuf.height;
    const frameIdx = costumePreviewChar.frameIndex || 0;
    const animName = costumePreviewChar.currentAnim?.name || 'idle';
    const bufKey = `${costumePreviewKey}_${animName}_${frameIdx}_${gameState}`;

    if (gameState === 'costume_editor') {
      let rawImgData = costumeRawFrameCache.get(bufKey);
      if (!rawImgData) {
        const entry = loadedCharCache.get(costumePreviewKey);
        const orig = originalCharImages.get(costumePreviewKey);
        const prevAtlasImg = entry?.atlas?.image;
        const prevAnimImg = entry?.animationRenderer?.spriteImg;
        if (orig?.atlasImg && entry?.atlas) entry.atlas.image = orig.atlasImg;
        if (orig?.animImg && entry?.animationRenderer) entry.animationRenderer.spriteImg = orig.animImg;

        costumePreviewBufCtx.clearRect(0, 0, bufW, bufH);
        drawCharCenteredAt(costumePreviewBufCtx, costumePreviewChar, bufW / 2, bufH - 20, bufH - 50);

        if (entry?.atlas && prevAtlasImg) entry.atlas.image = prevAtlasImg;
        if (entry?.animationRenderer && prevAnimImg) entry.animationRenderer.spriteImg = prevAnimImg;

        rawImgData = costumePreviewBufCtx.getImageData(0, 0, bufW, bufH);
        costumeRawFrameCache.set(bufKey, rawImgData);
      }

      if (costumePreviewDirty || bufKey !== costumeLastRenderedFrameKey) {
        costumePreviewDirty = false;
        costumeLastRenderedFrameKey = bufKey;
        const lut = getOrBuildColorLut16(costumeSrcPalette, costumeDstPalette);
        recolorImageDataWithLut(rawImgData, costumePreviewOutImgData, lut);
        costumePreviewOutCtx.putImageData(costumePreviewOutImgData, 0, 0);
      }

      ctx.save();
      if (boxRect) {
        ctx.beginPath();
        ctx.rect(boxRect.x + 2, boxRect.y + 2, boxRect.w - 4, boxRect.h - 4);
        ctx.clip();
      }
      const drawScale = maxH / (bufH - 50);
      const dw = bufW * drawScale;
      const dh = bufH * drawScale;
      ctx.drawImage(costumePreviewOutCanvas, cx - dw / 2, bottomY - dh + 20 * drawScale, dw, dh);
      ctx.restore();
    } else {
      ctx.save();
      if (boxRect) {
        ctx.beginPath();
        ctx.rect(boxRect.x + 2, boxRect.y + 2, boxRect.w - 4, boxRect.h - 4);
        ctx.clip();
      }
      drawCharCenteredAt(ctx, costumePreviewChar, cx, bottomY, maxH);
      ctx.restore();
    }
  }

  function drawCharCenteredAt(targetCtx, charObj, centerX, bottomY, maxH) {
    const anim = charObj.currentAnim;
    if (!anim) return;
    const s = charObj.scale || 1;
    const [offX, offY] = anim.offsets || [0, 0];

    if (anim.timelineLabel && charObj.animationRenderer) {
      const fitScale = Math.min(0.95, maxH / 430);
      charObj.draw(targetCtx, centerX + offX * fitScale, bottomY + offY * fitScale, s * fitScale);
      return;
    }

    const frame = anim.frames?.[charObj.frameIndex] || anim.frames?.[0];
    if (!frame) return;
    const rawW = (frame.frameWidth || frame.w || 350) * s;
    const rawH = (frame.frameHeight || frame.h || 412) * s;
    const fitScale = Math.min(0.95, maxH / Math.max(120, rawH));
    const scaledW = rawW * fitScale;
    const scaledH = rawH * fitScale;

    if (charObj.anchorBottomCenter) {
      charObj.draw(targetCtx, centerX + offX * fitScale, bottomY + offY * fitScale, s * fitScale);
    } else {
      charObj.draw(targetCtx, centerX - scaledW / 2 + offX * fitScale, bottomY - scaledH + offY * fitScale, s * fitScale);
    }
  }

  function renderCostumesHubMenu() {
    drawCustomizeNotesBg();
    const item = getSelectedCostumeItem();
    const editableKey = getEditableSkinKey();
    const hasCustomPal = Boolean(prefs.costumePalettes?.[editableKey]);

    ctx.save();
    drawFnfOutlinedText('COSTUMES', CANVAS_WIDTH / 2, 74, 52, '#FFFFFF', 'center');
    drawFnfOutlinedText('SELECT AN ONLINE SKIN & CUSTOMIZE ITS COLORS', CANVAS_WIDTH / 2, 118, 21, '#FFF5CC', 'center');

    // Left Character Preview Stage Box
    ctx.fillStyle = 'rgba(30, 26, 16, 0.42)';
    ctx.fillRect(110, 165, 420, 445);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.strokeRect(110, 165, 420, 445);

    drawCostumeCharacterPreview(320, 562, 345, { x: 110, y: 165, w: 420, h: 445 });
    drawFnfOutlinedText(item.label, 320, 594, 24, '#FFD838', 'center');

    // Right Column: 1. Skin Selector Card, 2. Costume Editor Card
    const cardX = 585;
    const cardW = 585;

    // Card 0: Skin Selector
    const sel0 = costumeHubRow === 0;
    ctx.fillStyle = sel0 ? 'rgba(30, 26, 16, 0.72)' : 'rgba(30, 26, 16, 0.36)';
    ctx.fillRect(cardX, 200, cardW, 165);
    ctx.strokeStyle = sel0 ? '#FFD838' : 'rgba(30, 26, 16, 0.75)';
    ctx.lineWidth = sel0 ? 4 : 2;
    ctx.strokeRect(cardX, 200, cardW, 165);

    drawFnfOutlinedText('EQUIPPED SKIN', cardX + cardW / 2, 242, 24, '#FFF5CC', 'center');
    drawFnfOutlinedText('<  ' + item.label + '  >', cardX + cardW / 2, 298, 34, sel0 ? '#FFFFFF' : '#E8DCA8', 'center');
    drawFnfOutlinedText(`SKIN ${costumeSkinIdx + 1} OF ${COSTUME_SKIN_LIST.length}  (LEFT / RIGHT)`, cardX + cardW / 2, 342, 18, '#FFD838', 'center');

    // Card 1: Costume Editor
    const sel1 = costumeHubRow === 1;
    ctx.fillStyle = sel1 ? 'rgba(30, 26, 16, 0.72)' : 'rgba(30, 26, 16, 0.36)';
    ctx.fillRect(cardX, 405, cardW, 165);
    ctx.strokeStyle = sel1 ? '#FFD838' : 'rgba(30, 26, 16, 0.75)';
    ctx.lineWidth = sel1 ? 4 : 2;
    ctx.strokeRect(cardX, 405, cardW, 165);

    drawFnfOutlinedText('COSTUME EDITOR', cardX + cardW / 2, 452, 34, sel1 ? '#FFFFFF' : '#E8DCA8', 'center');
    drawFnfOutlinedText('AUTO-SCAN SPRITESHEET & RECOLOR HAIR, SHIRT, ETC.', cardX + cardW / 2, 496, 18, '#FFF5CC', 'center');
    drawFnfOutlinedText(
      hasCustomPal ? 'CUSTOM PALETTE ACTIVE  |  PRESS ENTER' : 'SCAN & EDIT PALETTE  |  PRESS ENTER',
      cardX + cardW / 2,
      536,
      19,
      hasCustomPal ? '#6BFF95' : '#FFD838',
      'center'
    );

    drawFnfOutlinedText('< BACK TO OPTIONS (ESC)', 42, CANVAS_HEIGHT - 30, 24, '#FFFFFF', 'left');
    drawFnfOutlinedText('LEFT/RIGHT: SKIN  |  ENTER: EDIT COSTUME', CANVAS_WIDTH - 42, CANVAS_HEIGHT - 30, 21, '#FFF5CC', 'right');
    ctx.restore();
  }

  function renderCostumeEditorMenu() {
    drawCustomizeNotesBg();

    const curRgb = getCostumeCurRgb();
    const [curH, curS, curV] = rgbToHsv255(curRgb[0], curRgb[1], curRgb[2]);
    const hexCode = rgbToHexStr(curRgb);
    const skinTitle = (COSTUME_SKIN_LIST.find((s) => s.key === costumeEditSkinKey)?.label || costumeEditSkinKey).toUpperCase();

    ctx.save();
    drawFnfOutlinedText('COSTUME EDITOR - ' + skinTitle, CANVAS_WIDTH / 2, 54, 38, '#FFFFFF', 'center');

    // --- LEFT PANEL: Live Character Preview + Pose Switcher + Scanned Color Swatches ---
    ctx.fillStyle = 'rgba(30, 26, 16, 0.42)';
    ctx.fillRect(85, 90, 470, 360);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.strokeRect(85, 90, 470, 360);

    // Pose Switcher Bar at top of preview box
    const poseLabel = formatCostumePoseLabel(costumePoseList[costumePoseIdx]);
    ctx.fillStyle = 'rgba(20, 17, 10, 0.72)';
    ctx.fillRect(88, 93, 464, 34);
    drawFnfOutlinedText(`<  POSE: ${poseLabel}  >  (Z / X)`, 320, 116, 17, '#FFD838', 'center');

    drawCostumeCharacterPreview(320, 442, 300, { x: 85, y: 128, w: 470, h: 320 });

    // Detected Palette Swatch Grid (6 columns, up to 24 colors) below character
    drawFnfOutlinedText(`COLORS (${costumeDstPalette.length}) - CLICK BF TO PICK OR Q/E`, 320, 472, 16, '#FFF5CC', 'center');
    const count = costumeDstPalette.length;
    const cols = 6;
    const swW = 64;
    const swH = 26;
    const gapX = 10;
    const gapY = 6;
    const gridW = cols * swW + (cols - 1) * gapX;
    const startX = 320 - gridW / 2;
    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const sx = startX + col * (swW + gapX);
      const sy = 480 + row * (swH + gapY);
      const c = costumeDstPalette[i];
      const isSel = i === costumeColorIdx;
      ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
      ctx.fillRect(sx, sy, swW, swH);
      ctx.strokeStyle = isSel ? '#FFD838' : '#1E1A10';
      ctx.lineWidth = isSel ? 4 : 2.5;
      ctx.strokeRect(sx, sy, swW, swH);
      drawFnfOutlinedText(String(i + 1), sx + swW / 2, sy + 19, 15, isSel ? '#FFD838' : '#FFFFFF', 'center');
    }

    // --- RIGHT PANEL: Hex Import, Copy/Paste, Brightness Slider, Color Wheel, Quick Swatches ---
    const rightCenterX = 920;

    // Active color box
    ctx.fillStyle = hexCode;
    ctx.fillRect(rightCenterX - 245, 102, 54, 54);
    ctx.strokeStyle = '#1E1A10';
    ctx.lineWidth = 4;
    ctx.strokeRect(rightCenterX - 245, 102, 54, 54);

    // Clickable Hex Import Box
    ctx.fillStyle = 'rgba(30, 26, 16, 0.62)';
    ctx.fillRect(rightCenterX - 165, 96, 290, 42);
    ctx.strokeStyle = '#FFD838';
    ctx.lineWidth = 2;
    ctx.strokeRect(rightCenterX - 165, 96, 290, 42);
    drawFnfOutlinedText(hexCode + '  [HEX (H)]', rightCenterX - 20, 124, 24, '#FFFFFF', 'center');
    drawFnfOutlinedText(`R:${curRgb[0]}  G:${curRgb[1]}  B:${curRgb[2]}`, rightCenterX - 20, 162, 21, '#FFF5CC', 'center');

    // COPY & PASTE Buttons
    const cpLabels = ['COPY (C)', 'PASTE (V)'];
    for (let c = 0; c < 2; c++) {
      const by = 114 + c * 46;
      ctx.fillStyle = 'rgba(30, 26, 16, 0.55)';
      ctx.fillRect(1135 - 75, by - 18, 150, 36);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.strokeRect(1135 - 75, by - 18, 150, 36);
      drawFnfOutlinedText(cpLabels[c], 1135, by + 6, 18, c === 1 && !costumeCopiedRgb ? '#999999' : '#FFFFFF', 'center');
    }

    // Brightness Bar
    const briX = 720;
    const briY = 205;
    const briW = 38;
    const briH = 260;
    const [pureR, pureG, pureB] = hsvToRgb255(curH, curS, 1);
    const briGrad = ctx.createLinearGradient(0, briY, 0, briY + briH);
    briGrad.addColorStop(0, `rgb(${pureR},${pureG},${pureB})`);
    briGrad.addColorStop(1, '#000000');
    ctx.fillStyle = briGrad;
    ctx.fillRect(briX, briY, briW, briH);
    ctx.strokeStyle = '#1E1A10';
    ctx.lineWidth = 4;
    ctx.strokeRect(briX, briY, briW, briH);

    const handleY = briY + (1 - curV) * briH;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(briX - 6, handleY - 5, briW + 12, 10);
    ctx.strokeStyle = '#1E1A10';
    ctx.lineWidth = 2;
    ctx.strokeRect(briX - 6, handleY - 5, briW + 12, 10);

    // Color Wheel
    const wheelR = 130;
    const wheelCX = 935;
    const wheelCY = 335;
    const wheelCanvas = getColorWheelCanvas(wheelR);
    ctx.drawImage(wheelCanvas, wheelCX - wheelR, wheelCY - wheelR);
    ctx.beginPath();
    ctx.arc(wheelCX, wheelCY, wheelR, 0, Math.PI * 2);
    ctx.strokeStyle = '#1E1A10';
    ctx.lineWidth = 4;
    ctx.stroke();

    const rad = (curH * Math.PI) / 180;
    const dotX = wheelCX + Math.cos(rad) * curS * wheelR;
    const dotY = wheelCY + Math.sin(rad) * curS * wheelR;
    ctx.beginPath();
    ctx.arc(dotX, dotY, 8, 0, Math.PI * 2);
    ctx.fillStyle = hexCode;
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Quick Swatches
    for (let s = 0; s < ADV_SWATCHES.length; s++) {
      const col = s % 6;
      const row = Math.floor(s / 6);
      const sx = 740 + col * 44;
      const sy = 500 + row * 44;
      const sw = ADV_SWATCHES[s];
      ctx.fillStyle = `rgb(${sw[0]},${sw[1]},${sw[2]})`;
      ctx.fillRect(sx, sy, 36, 36);
      ctx.strokeStyle = '#1E1A10';
      ctx.lineWidth = 3;
      ctx.strokeRect(sx, sy, 36, 36);
    }

    drawFnfOutlinedText('< BACK (ESC)', 42, CANVAS_HEIGHT - 30, 24, '#FFFFFF', 'left');
    drawFnfOutlinedText('Q/E: COLOR ZONE  |  R: RESET COLOR  |  SHIFT+R: RESET SKIN', CANVAS_WIDTH / 2 + 20, CANVAS_HEIGHT - 30, 18, '#FFF5CC', 'center');
    drawFnfOutlinedText('RESET COLOR (R)', CANVAS_WIDTH - 42, CANVAS_HEIGHT - 30, 22, '#FF9E9E', 'right');
    ctx.restore();
  }

  function applyCostumeWheelPointer(mx, my) {
    const wheelR = 130;
    const wheelCX = 935;
    const wheelCY = 335;
    const dx = mx - wheelCX;
    const dy = my - wheelCY;
    const dist = Math.min(wheelR, Math.sqrt(dx * dx + dy * dy));
    const deg = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
    const sat = dist / wheelR;
    const cur = getCostumeCurRgb();
    const [, , curV] = rgbToHsv255(cur[0], cur[1], cur[2]);
    const val = curV < 0.08 ? 1 : curV;
    setCostumeCurRgb(hsvToRgb255(deg, sat, val));
  }

  function applyCostumeBriPointer(my) {
    const briY = 205;
    const briH = 260;
    const v = Math.max(0, Math.min(1, 1 - (my - briY) / briH));
    const cur = getCostumeCurRgb();
    const [curH, curS] = rgbToHsv255(cur[0], cur[1], cur[2]);
    setCostumeCurRgb(hsvToRgb255(curH, curS, v));
  }

  window.addEventListener('keydown', (e) => {
    if (gameState === 'costumes_hub') {
      if (/^F([1-9]|1[0-2])$/.test(e.code)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code === 'Escape' || e.code === 'Backspace') {
        gameState = 'options';
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'ArrowDown' || e.code === 'KeyS') {
        costumeHubRow = (costumeHubRow + 1) % 2;
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        selectCostumeSkinByIndex(costumeSkinIdx - 1);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        selectCostumeSkinByIndex(costumeSkinIdx + 1);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        if (costumeHubRow === 0) {
          selectCostumeSkinByIndex(costumeSkinIdx + 1);
        } else {
          openCostumeColorEditor();
        }
      }
    } else if (gameState === 'costume_editor') {
      if (/^F([1-9]|1[0-2])$/.test(e.code)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code === 'Escape' || e.code === 'Backspace') {
        applyLiveCostumeRecolor(true);
        gameState = 'costumes_hub';
      } else if (e.code === 'KeyQ' || e.code === 'Tab') {
        costumeColorIdx = (costumeColorIdx + costumeDstPalette.length - 1) % Math.max(1, costumeDstPalette.length);
      } else if (e.code === 'KeyE') {
        costumeColorIdx = (costumeColorIdx + 1) % Math.max(1, costumeDstPalette.length);
      } else if (e.code === 'KeyZ') {
        cycleCostumePose(-1);
      } else if (e.code === 'KeyX') {
        cycleCostumePose(1);
      } else if (e.code === 'KeyH') {
        promptCostumeHexImport();
      } else if (e.code === 'KeyC') {
        costumeCopiedRgb = [...getCostumeCurRgb()];
        showStatusBanner('COPIED ' + rgbToHexStr(costumeCopiedRgb), '#FFD838', 1.2);
      } else if (e.code === 'KeyV' && costumeCopiedRgb) {
        setCostumeCurRgb([...costumeCopiedRgb]);
        applyLiveCostumeRecolor(true);
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        const cur = getCostumeCurRgb();
        const [h, s, v] = rgbToHsv255(cur[0], cur[1], cur[2]);
        setCostumeCurRgb(hsvToRgb255((h + 350) % 360, s || 0.85, v || 0.9));
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        const cur = getCostumeCurRgb();
        const [h, s, v] = rgbToHsv255(cur[0], cur[1], cur[2]);
        setCostumeCurRgb(hsvToRgb255((h + 10) % 360, s || 0.85, v || 0.9));
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        const cur = getCostumeCurRgb();
        const [h, s, v] = rgbToHsv255(cur[0], cur[1], cur[2]);
        setCostumeCurRgb(hsvToRgb255(h, s, Math.min(1, v + 0.05)));
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        const cur = getCostumeCurRgb();
        const [h, s, v] = rgbToHsv255(cur[0], cur[1], cur[2]);
        setCostumeCurRgb(hsvToRgb255(h, s, Math.max(0, v - 0.05)));
      } else if (e.code === 'KeyR') {
        if (e.shiftKey) {
          costumeDstPalette = costumeSrcPalette.map((c) => [...c]);
          costumePreviewDirty = true;
          costumeLastRenderedFrameKey = '';
          if (prefs.costumePalettes) delete prefs.costumePalettes[costumeEditSkinKey];
          const entry = loadedCharCache.get(costumeEditSkinKey);
          if (entry) applyCostumePaletteToEntry(costumeEditSkinKey, entry);
          savePrefs(prefs);
          showStatusBanner('RESET ENTIRE COSTUME', '#FFD838', 1.3);
        } else if (costumeSrcPalette[costumeColorIdx]) {
          setCostumeCurRgb([...costumeSrcPalette[costumeColorIdx]]);
          applyLiveCostumeRecolor(true);
        }
      }
    }
  }, true);

  canvas.addEventListener('pointerdown', (e) => {
    if (gameState === 'costumes_hub') {
      e.preventDefault();
      e.stopImmediatePropagation();
      const { mx, my } = getCanvasLogicalPos(e);
      if (mx <= 380 && my >= CANVAS_HEIGHT - 80) {
        gameState = 'options';
        return;
      }
      // Card 0: Skin Selector
      if (mx >= 585 && mx <= 1170 && my >= 200 && my <= 365) {
        costumeHubRow = 0;
        if (mx < 877) selectCostumeSkinByIndex(costumeSkinIdx - 1);
        else selectCostumeSkinByIndex(costumeSkinIdx + 1);
        return;
      }
      // Card 1: Costume Editor
      if (mx >= 585 && mx <= 1170 && my >= 405 && my <= 570) {
        costumeHubRow = 1;
        openCostumeColorEditor();
        return;
      }
    } else if (gameState === 'costume_editor') {
      e.preventDefault();
      e.stopImmediatePropagation();
      const { mx, my } = getCanvasLogicalPos(e);

      if (mx <= 280 && my >= CANVAS_HEIGHT - 70) {
        applyLiveCostumeRecolor(true);
        gameState = 'costumes_hub';
        return;
      }
      if (mx >= CANVAS_WIDTH - 280 && my >= CANVAS_HEIGHT - 70) {
        if (costumeSrcPalette[costumeColorIdx]) {
          setCostumeCurRgb([...costumeSrcPalette[costumeColorIdx]]);
          applyLiveCostumeRecolor(true);
        }
        return;
      }

      // Pose Switcher Bar at top of preview box
      if (mx >= 85 && mx <= 555 && my >= 90 && my <= 128) {
        cycleCostumePose(mx < 320 ? -1 : 1);
        return;
      }

      // Eyedropper: Click directly on BF in the preview box to select/add that exact color!
      if (mx >= 85 && mx <= 555 && my >= 129 && my <= 450) {
        const rawImgData = costumeRawFrameCache.get(costumeLastRenderedFrameKey);
        if (rawImgData) {
          const maxH = 300;
          const bufW = costumePreviewBuf.width;
          const bufH = costumePreviewBuf.height;
          const drawScale = maxH / (bufH - 50);
          const dw = bufW * drawScale;
          const dh = bufH * drawScale;
          const left = 320 - dw / 2;
          const top = 442 - dh + 20 * drawScale;
          const bx = Math.floor((mx - left) / drawScale);
          const by = Math.floor((my - top) / drawScale);
          if (bx >= 0 && bx < bufW && by >= 0 && by < bufH) {
            const pIdx = (by * bufW + bx) * 4;
            if (rawImgData.data[pIdx + 3] > 200) {
              const pickedRgb = [
                rawImgData.data[pIdx],
                rawImgData.data[pIdx + 1],
                rawImgData.data[pIdx + 2],
              ];
              let bestIdx = 0;
              let bestDist = Infinity;
              for (let i = 0; i < costumeSrcPalette.length; i++) {
                const s = costumeSrcPalette[i];
                const d = Math.hypot(s[0] - pickedRgb[0], s[1] - pickedRgb[1], s[2] - pickedRgb[2]);
                if (d < bestDist) {
                  bestDist = d;
                  bestIdx = i;
                }
              }
              if (bestDist <= 28) {
                costumeColorIdx = bestIdx;
                showStatusBanner(`PICKED COLOR #${bestIdx + 1} (${rgbToHexStr(pickedRgb)})`, '#FFD838', 1.2);
              } else if (costumeSrcPalette.length < 24) {
                costumeSrcPalette.push([...pickedRgb]);
                costumeDstPalette.push([...pickedRgb]);
                costumeColorIdx = costumeSrcPalette.length - 1;
                showStatusBanner(`ADDED COLOR #${costumeColorIdx + 1} (${rgbToHexStr(pickedRgb)})`, '#6BFF95', 1.3);
              } else {
                costumeColorIdx = bestIdx;
                showStatusBanner(`SELECTED NEAREST #${bestIdx + 1}`, '#FFD838', 1.2);
              }
            }
          }
        }
        return;
      }

      // Detected Palette Swatch Grid (6x4, up to 24 colors) under character
      const count = costumeDstPalette.length;
      const cols = 6;
      const swW = 64;
      const swH = 26;
      const gapX = 10;
      const gapY = 6;
      const gridW = cols * swW + (cols - 1) * gapX;
      const startX = 320 - gridW / 2;
      for (let i = 0; i < count; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const sx = startX + col * (swW + gapX);
        const sy = 480 + row * (swH + gapY);
        if (mx >= sx && mx <= sx + swW && my >= sy && my <= sy + swH) {
          costumeColorIdx = i;
          return;
        }
      }

      // Hex Import Box
      if (mx >= 755 && mx <= 1045 && my >= 96 && my <= 138) {
        promptCostumeHexImport();
        return;
      }

      // Copy / Paste
      for (let c = 0; c < 2; c++) {
        const by = 114 + c * 46;
        if (Math.abs(mx - 1135) <= 75 && Math.abs(my - by) <= 18) {
          if (c === 0) {
            costumeCopiedRgb = [...getCostumeCurRgb()];
            showStatusBanner('COPIED ' + rgbToHexStr(costumeCopiedRgb), '#FFD838', 1.2);
          } else if (costumeCopiedRgb) {
            setCostumeCurRgb([...costumeCopiedRgb]);
            applyLiveCostumeRecolor(true);
          }
          return;
        }
      }

      // Color Wheel
      const dx = mx - 935;
      const dy = my - 335;
      if (Math.sqrt(dx * dx + dy * dy) <= 136) {
        costumeDraggingWheel = true;
        applyCostumeWheelPointer(mx, my);
        return;
      }

      // Brightness Bar
      if (mx >= 712 && mx <= 766 && my >= 200 && my <= 470) {
        costumeDraggingBri = true;
        applyCostumeBriPointer(my);
        return;
      }

      // Quick Swatches
      for (let s = 0; s < ADV_SWATCHES.length; s++) {
        const col = s % 6;
        const row = Math.floor(s / 6);
        const sx = 740 + col * 44;
        const sy = 500 + row * 44;
        if (mx >= sx && mx <= sx + 36 && my >= sy && my <= sy + 36) {
          setCostumeCurRgb([...ADV_SWATCHES[s]]);
          applyLiveCostumeRecolor(true);
          return;
        }
      }
    }
  }, true);

  window.addEventListener('pointermove', (e) => {
    if (gameState !== 'costume_editor') return;
    if (!costumeDraggingWheel && !costumeDraggingBri) return;
    const { mx, my } = getCanvasLogicalPos(e);
    if (costumeDraggingWheel) applyCostumeWheelPointer(mx, my);
    if (costumeDraggingBri) applyCostumeBriPointer(my);
  }, { passive: true });

  window.addEventListener('pointerup', () => {
    if (costumeDraggingWheel || costumeDraggingBri) {
      applyLiveCostumeRecolor(true);
    }
    costumeDraggingWheel = false;
    costumeDraggingBri = false;
  }, { passive: true });
  function renderNoteColorsHubMenu() {
    drawCustomizeNotesBg();

    ctx.save();
    drawFnfOutlinedText('CUSTOMIZE NOTES', CANVAS_WIDTH / 2, 92, 52, '#FFFFFF', 'center');
    const activeBadge = (prefs.noteColorMode || 'simple').toUpperCase();
    drawFnfOutlinedText('ACTIVE MODE: ' + activeBadge + '  |  CHOOSE AN EDITOR', CANVAS_WIDTH / 2, 138, 22, '#FFF5CC', 'center');

    const items = [
      {
        title: 'SIMPLE EDITOR',
        desc: 'QUICK HUE, SATURATION & BRIGHTNESS PER ARROW',
      },
      {
        title: 'ADVANCED EDITOR',
        desc: 'COLOR INNER, HIGHLIGHT & OUTLINE WITH RGB WHEEL',
      },
    ];

    for (let i = 0; i < items.length; i++) {
      const cardY = 270 + i * 165;
      const selected = i === noteColorHubSelection && !noteColorConfirmTarget;

      ctx.fillStyle = selected ? 'rgba(30, 26, 16, 0.65)' : 'rgba(30, 26, 16, 0.32)';
      ctx.fillRect(CANVAS_WIDTH / 2 - 370, cardY - 58, 740, 126);
      ctx.strokeStyle = selected ? '#FFFFFF' : 'rgba(30, 26, 16, 0.70)';
      ctx.lineWidth = selected ? 4 : 2;
      ctx.strokeRect(CANVAS_WIDTH / 2 - 370, cardY - 58, 740, 126);

      const label = (selected ? '> ' : '  ') + items[i].title;
      drawFnfOutlinedText(label, CANVAS_WIDTH / 2, cardY - 4, 40, selected ? '#FFFFFF' : '#E8DCA8', 'center');
      drawFnfOutlinedText(items[i].desc, CANVAS_WIDTH / 2, cardY + 38, 20, selected ? '#FFD838' : '#D5C794', 'center');
    }

    drawFnfOutlinedText('< BACK TO OPTIONS (ESC)', 42, CANVAS_HEIGHT - 34, 26, '#FFFFFF', 'left');
    drawFnfOutlinedText('ENTER / TAP TO OPEN', CANVAS_WIDTH - 42, CANVAS_HEIGHT - 34, 24, '#FFF5CC', 'right');

    // Confirmation prompt when switching editors with saved colors in the other mode
    if (noteColorConfirmTarget) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      const boxW = 780;
      const boxH = 310;
      const bx = (CANVAS_WIDTH - boxW) / 2;
      const by = (CANVAS_HEIGHT - boxH) / 2;

      ctx.fillStyle = '#241E12';
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = '#FFD838';
      ctx.lineWidth = 4;
      ctx.strokeRect(bx, by, boxW, boxH);

      drawFnfOutlinedText('OVERWRITE SAVED COLORS?', CANVAS_WIDTH / 2, by + 62, 36, '#FFD838', 'center');
      drawFnfOutlinedText('YOU HAVE CUSTOM COLORS IN THE OTHER EDITOR.', CANVAS_WIDTH / 2, by + 114, 22, '#FFFFFF', 'center');
      drawFnfOutlinedText('DELETE CURRENT SAVED COLORS AND SWITCH?', CANVAS_WIDTH / 2, by + 148, 22, '#FFF5CC', 'center');

      const btnLabels = ['YES, DELETE & OPEN', 'CANCEL'];
      for (let b = 0; b < 2; b++) {
        const btnX = CANVAS_WIDTH / 2 + (b === 0 ? -185 : 185);
        const btnY = by + 235;
        const isSel = noteColorConfirmChoice === b;
        ctx.fillStyle = isSel ? (b === 0 ? '#B83232' : '#4A422B') : 'rgba(255,255,255,0.12)';
        ctx.fillRect(btnX - 155, btnY - 32, 310, 56);
        ctx.strokeStyle = isSel ? '#FFFFFF' : '#887A55';
        ctx.lineWidth = isSel ? 3 : 2;
        ctx.strokeRect(btnX - 155, btnY - 32, 310, 56);
        drawFnfOutlinedText(btnLabels[b], btnX, btnY + 6, 22, isSel ? '#FFFFFF' : '#D5C794', 'center');
      }
    }

    ctx.restore();
  }

  function renderNoteColorsAdvancedMenu() {
    drawCustomizeNotesBg();

    const previewDirs = ['left', 'down', 'up', 'right'];
    const curRgb = getAdvCurrentRgb();
    const [curH, curS, curV] = rgbToHsv255(curRgb[0], curRgb[1], curRgb[2]);
    const hexCode = rgbToHexStr(curRgb);

    ctx.save();
    drawFnfOutlinedText('ADVANCED NOTE EDITOR', CANVAS_WIDTH / 2, 58, 42, '#FFFFFF', 'center');

    // --- LEFT PANEL: Part Tabs (INNER / HIGHLIGHT / OUTLINE), 4 Lane Selectors, Large Live Note ---
    const leftCenterX = 330;

    // 3 Part Selector Tabs
    for (let p = 0; p < 3; p++) {
      const tabX = 110 + p * 150;
      const tabY = 128;
      const isPartSel = advNotePart === p;
      ctx.fillStyle = isPartSel ? 'rgba(30, 26, 16, 0.78)' : 'rgba(30, 26, 16, 0.34)';
      ctx.fillRect(tabX - 68, tabY - 26, 136, 48);
      ctx.strokeStyle = isPartSel ? '#FFD838' : 'rgba(30, 26, 16, 0.75)';
      ctx.lineWidth = isPartSel ? 3 : 2;
      ctx.strokeRect(tabX - 68, tabY - 26, 136, 48);
      drawFnfOutlinedText(ADV_PART_LABELS[p], tabX, tabY + 6, 19, isPartSel ? '#FFD838' : '#E8DCA8', 'center');
    }

    // 1K-9K Lane Buttons
    const edKc = getEditorKeyCount();
    const edDirs = getEditorLaneDirs();
    const edLabels = getEditorLaneLabels();
    if (advNoteLane >= edKc) advNoteLane = 0;
    const advStep = edKc <= 4 ? 142 : Math.min(115, 540 / edKc);
    const advBoxHalf = edKc <= 4 ? 56 : Math.max(26, Math.floor(advStep * 0.44));
    const advStartX = leftCenterX - ((edKc - 1) * advStep) / 2;

    for (let i = 0; i < edKc; i++) {
      const lx = advStartX + i * advStep;
      const ly = 240;
      const isLaneSel = advNoteLane === i;
      ctx.fillStyle = isLaneSel ? 'rgba(30, 26, 16, 0.65)' : 'rgba(30, 26, 16, 0.28)';
      ctx.fillRect(lx - advBoxHalf, ly - advBoxHalf, advBoxHalf * 2, advBoxHalf * 2);
      ctx.strokeStyle = isLaneSel ? '#FFFFFF' : 'rgba(30, 26, 16, 0.65)';
      ctx.lineWidth = isLaneSel ? 4 : 2;
      ctx.strokeRect(lx - advBoxHalf, ly - advBoxHalf, advBoxHalf * 2, advBoxHalf * 2);

      if (typeof noteRenderer !== 'undefined' && noteRenderer?.drawNote) {
        const iconScale = (advBoxHalf / 56) * (isLaneSel ? 0.56 : 0.48);
        noteRenderer.drawNote(ctx, edDirs[i], lx, ly, iconScale, 1);
      }
    }

    // Large Central Preview Card for Selected Arrow
    const bigY = 465;
    ctx.fillStyle = 'rgba(30, 26, 16, 0.42)';
    ctx.fillRect(leftCenterX - 150, bigY - 135, 300, 270);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.strokeRect(leftCenterX - 150, bigY - 135, 300, 270);

    if (typeof noteRenderer !== 'undefined' && noteRenderer?.drawNote) {
      noteRenderer.drawNote(ctx, edDirs[advNoteLane], leftCenterX, bigY - 12, 1.25, 1);
    }
    drawFnfOutlinedText(
      (edLabels[advNoteLane] || `LANE ${advNoteLane + 1}`) + ' - ' + ADV_PART_LABELS[advNotePart],
      leftCenterX,
      bigY + 115,
      22,
      '#FFD838',
      'center'
    );

    // --- RIGHT PANEL: Hex + RGB Readout, Brightness Bar, Color Wheel, Swatches, Copy/Paste ---
    const rightCenterX = 920;

    // Color swatch preview + HEX & RGB values
    ctx.fillStyle = hexCode;
    ctx.fillRect(rightCenterX - 245, 102, 54, 54);
    ctx.strokeStyle = '#1E1A10';
    ctx.lineWidth = 4;
    ctx.strokeRect(rightCenterX - 245, 102, 54, 54);

    // Clickable Hex Import Box
    ctx.fillStyle = 'rgba(30, 26, 16, 0.62)';
    ctx.fillRect(rightCenterX - 165, 96, 290, 42);
    ctx.strokeStyle = '#FFD838';
    ctx.lineWidth = 2;
    ctx.strokeRect(rightCenterX - 165, 96, 290, 42);
    drawFnfOutlinedText(hexCode + '  [HEX (H)]', rightCenterX - 20, 124, 24, '#FFFFFF', 'center');
    drawFnfOutlinedText(`R:${curRgb[0]}  G:${curRgb[1]}  B:${curRgb[2]}`, rightCenterX - 20, 162, 21, '#FFF5CC', 'center');

    // COPY & PASTE Buttons
    const cpLabels = ['COPY (C)', 'PASTE (V)'];
    for (let c = 0; c < 2; c++) {
      const bx = 1135 + c * 0;
      const by = 114 + c * 46;
      ctx.fillStyle = 'rgba(30, 26, 16, 0.55)';
      ctx.fillRect(bx - 75, by - 18, 150, 36);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx - 75, by - 18, 150, 36);
      drawFnfOutlinedText(cpLabels[c], bx, by + 6, 18, c === 1 && !advCopiedRgb ? '#999999' : '#FFFFFF', 'center');
    }

    // Brightness / Value Vertical Bar (Left of Wheel)
    const briX = 720;
    const briY = 205;
    const briW = 38;
    const briH = 260;
    const [pureR, pureG, pureB] = hsvToRgb255(curH, curS, 1);
    const briGrad = ctx.createLinearGradient(0, briY, 0, briY + briH);
    briGrad.addColorStop(0, `rgb(${pureR},${pureG},${pureB})`);
    briGrad.addColorStop(1, '#000000');
    ctx.fillStyle = briGrad;
    ctx.fillRect(briX, briY, briW, briH);
    ctx.strokeStyle = '#1E1A10';
    ctx.lineWidth = 4;
    ctx.strokeRect(briX, briY, briW, briH);

    // Brightness indicator handle
    const handleY = briY + (1 - curV) * briH;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(briX - 6, handleY - 5, briW + 12, 10);
    ctx.strokeStyle = '#1E1A10';
    ctx.lineWidth = 2;
    ctx.strokeRect(briX - 6, handleY - 5, briW + 12, 10);

    // Color Wheel (Hue / Saturation)
    const wheelR = 130;
    const wheelCX = 935;
    const wheelCY = 335;
    const wheelCanvas = getColorWheelCanvas(wheelR);
    ctx.drawImage(wheelCanvas, wheelCX - wheelR, wheelCY - wheelR);
    ctx.beginPath();
    ctx.arc(wheelCX, wheelCY, wheelR, 0, Math.PI * 2);
    ctx.strokeStyle = '#1E1A10';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Wheel cursor dot
    const rad = (curH * Math.PI) / 180;
    const dotX = wheelCX + Math.cos(rad) * curS * wheelR;
    const dotY = wheelCY + Math.sin(rad) * curS * wheelR;
    ctx.beginPath();
    ctx.arc(dotX, dotY, 8, 0, Math.PI * 2);
    ctx.fillStyle = hexCode;
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Quick Swatches Palette (2 rows x 6 cols below wheel)
    const swStartX = 740;
    const swStartY = 500;
    const swSize = 36;
    const swGap = 8;
    for (let s = 0; s < ADV_SWATCHES.length; s++) {
      const col = s % 6;
      const row = Math.floor(s / 6);
      const sx = swStartX + col * (swSize + swGap);
      const sy = swStartY + row * (swSize + swGap);
      const sw = ADV_SWATCHES[s];
      ctx.fillStyle = `rgb(${sw[0]},${sw[1]},${sw[2]})`;
      ctx.fillRect(sx, sy, swSize, swSize);
      ctx.strokeStyle = '#1E1A10';
      ctx.lineWidth = 3;
      ctx.strokeRect(sx, sy, swSize, swSize);
    }

    // Bottom Navigation & Reset Controls
    drawFnfOutlinedText('< BACK (ESC)', 42, CANVAS_HEIGHT - 30, 24, '#FFFFFF', 'left');
    drawFnfOutlinedText('TAB: PART  |  Q/E: ARROW  |  R: RESET PART  |  SHIFT+R: RESET ARROW', CANVAS_WIDTH / 2 + 20, CANVAS_HEIGHT - 30, 18, '#FFF5CC', 'center');
    drawFnfOutlinedText('RESET PART (R)', CANVAS_WIDTH - 42, CANVAS_HEIGHT - 30, 22, '#FF9E9E', 'right');
    ctx.restore();
  }

  function applyAdvWheelPointer(mx, my) {
    const wheelR = 130;
    const wheelCX = 935;
    const wheelCY = 335;
    const dx = mx - wheelCX;
    const dy = my - wheelCY;
    const dist = Math.min(wheelR, Math.sqrt(dx * dx + dy * dy));
    const deg = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
    const sat = dist / wheelR;
    const cur = getAdvCurrentRgb();
    const [, , curV] = rgbToHsv255(cur[0], cur[1], cur[2]);
    const val = curV < 0.08 ? 1 : curV;
    setAdvCurrentRgb(hsvToRgb255(deg, sat, val), advDraggingWheel);
  }

  function applyAdvBriPointer(my) {
    const briY = 205;
    const briH = 260;
    const v = Math.max(0, Math.min(1, 1 - (my - briY) / briH));
    const cur = getAdvCurrentRgb();
    const [curH, curS] = rgbToHsv255(cur[0], cur[1], cur[2]);
    setAdvCurrentRgb(hsvToRgb255(curH, curS, v), advDraggingBri);
  }

  window.addEventListener('keydown', (e) => {
    if (gameState === 'note_colors_hub') {
      if (/^F([1-9]|1[0-2])$/.test(e.code)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (noteColorConfirmTarget) {
        if (e.code === 'Escape' || e.code === 'Backspace') {
          noteColorConfirmTarget = null;
        } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyA' || e.code === 'KeyD') {
          noteColorConfirmChoice = (noteColorConfirmChoice + 1) % 2;
        } else if (e.code === 'Enter' || e.code === 'Space') {
          const target = noteColorConfirmTarget;
          noteColorConfirmTarget = null;
          if (noteColorConfirmChoice === 0) {
            resetAllNoteColorsToDefault();
            prefs.noteColorMode = target;
            savePrefs(prefs);
            if (target === 'simple') {
              noteColorLane = 0;
              noteColorProp = 0;
              gameState = 'note_colors';
            } else {
              advNoteLane = 0;
              advNotePart = 0;
              gameState = 'note_colors_advanced';
            }
          }
        }
        return;
      }

      if (e.code === 'Escape' || e.code === 'Backspace') {
        gameState = 'options';
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'ArrowDown' || e.code === 'KeyS') {
        noteColorHubSelection = (noteColorHubSelection + 1) % 2;
      } else if (e.code === 'Enter' || e.code === 'Space') {
        openNoteEditorWithCheck(noteColorHubSelection === 0 ? 'simple' : 'advanced');
      }
    } else if (gameState === 'note_colors_advanced') {
      if (/^F([1-9]|1[0-2])$/.test(e.code)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code === 'Escape' || e.code === 'Backspace') {
        flushNoteColorChanges();
        gameState = 'note_colors_hub';
      } else if (e.code === 'Tab' || e.code === 'ControlLeft' || e.code === 'ControlRight') {
        advNotePart = (advNotePart + 1) % 3;
      } else if (e.code === 'KeyQ') {
        advNoteLane = (advNoteLane + getEditorKeyCount() - 1) % getEditorKeyCount();
      } else if (e.code === 'KeyE') {
        advNoteLane = (advNoteLane + 1) % getEditorKeyCount();
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        const cur = getAdvCurrentRgb();
        const [h, s, v] = rgbToHsv255(cur[0], cur[1], cur[2]);
        setAdvCurrentRgb(hsvToRgb255((h + 350) % 360, s || 0.85, v || 0.9));
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        const cur = getAdvCurrentRgb();
        const [h, s, v] = rgbToHsv255(cur[0], cur[1], cur[2]);
        setAdvCurrentRgb(hsvToRgb255((h + 10) % 360, s || 0.85, v || 0.9));
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        const cur = getAdvCurrentRgb();
        const [h, s, v] = rgbToHsv255(cur[0], cur[1], cur[2]);
        setAdvCurrentRgb(hsvToRgb255(h, s, Math.min(1, v + 0.05)));
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        const cur = getAdvCurrentRgb();
        const [h, s, v] = rgbToHsv255(cur[0], cur[1], cur[2]);
        setAdvCurrentRgb(hsvToRgb255(h, s, Math.max(0, v - 0.05)));
      } else if (e.code === 'KeyH') {
        promptAdvHexImport();
      } else if (e.code === 'KeyC') {
        advCopiedRgb = [...getAdvCurrentRgb()];
        showStatusBanner('COPIED ' + rgbToHexStr(advCopiedRgb), '#FFD838', 1.2);
      } else if (e.code === 'KeyV' && advCopiedRgb) {
        setAdvCurrentRgb([...advCopiedRgb]);
      } else if (e.code === 'KeyR') {
        const def = ADV_DEFAULT_PARTS[advNoteLane];
        if (e.shiftKey) {
          prefs.notePartColors[advNoteLane] = {
            inner: [...def.inner],
            highlight: [...def.highlight],
            outline: [...def.outline],
          };
          savePrefs(prefs);
          if (typeof noteRenderer !== 'undefined' && noteRenderer?.rebuildColoredSprites) {
            noteRenderer.rebuildColoredSprites(prefs.noteColors, 'advanced', prefs.notePartColors);
          }
        } else {
          const key = ADV_PART_KEYS[advNotePart];
          setAdvCurrentRgb([...def[key]]);
        }
      }
    }
  }, true);

  canvas.addEventListener('pointerdown', (e) => {
    if (gameState === 'note_colors_hub') {
      if (/^F([1-9]|1[0-2])$/.test(e.code)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const { mx, my } = getCanvasLogicalPos(e);

      if (noteColorConfirmTarget) {
        const by = (CANVAS_HEIGHT - 310) / 2;
        const btnY = by + 235;
        for (let b = 0; b < 2; b++) {
          const btnX = CANVAS_WIDTH / 2 + (b === 0 ? -185 : 185);
          if (Math.abs(mx - btnX) <= 155 && Math.abs(my - (btnY - 4)) <= 30) {
            noteColorConfirmChoice = b;
            const target = noteColorConfirmTarget;
            noteColorConfirmTarget = null;
            if (b === 0) {
              resetAllNoteColorsToDefault();
              prefs.noteColorMode = target;
              savePrefs(prefs);
              if (target === 'simple') {
                noteColorLane = 0;
                noteColorProp = 0;
                gameState = 'note_colors';
              } else {
                advNoteLane = 0;
                advNotePart = 0;
                gameState = 'note_colors_advanced';
              }
            }
            return;
          }
        }
        return;
      }

      if (mx <= 380 && my >= CANVAS_HEIGHT - 80) {
        gameState = 'options';
        return;
      }
      for (let i = 0; i < 2; i++) {
        const cardY = 270 + i * 165;
        if (Math.abs(mx - CANVAS_WIDTH / 2) <= 370 && Math.abs(my - (cardY + 5)) <= 64) {
          noteColorHubSelection = i;
          openNoteEditorWithCheck(i === 0 ? 'simple' : 'advanced');
          return;
        }
      }
    } else if (gameState === 'note_colors_advanced') {
      if (/^F([1-9]|1[0-2])$/.test(e.code)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const { mx, my } = getCanvasLogicalPos(e);

      // Back button
      if (mx <= 280 && my >= CANVAS_HEIGHT - 70) {
        gameState = 'note_colors_hub';
        return;
      }
      // Reset Part button
      if (mx >= CANVAS_WIDTH - 280 && my >= CANVAS_HEIGHT - 70) {
        const def = ADV_DEFAULT_PARTS[advNoteLane];
        const key = ADV_PART_KEYS[advNotePart];
        setAdvCurrentRgb([...def[key]]);
        return;
      }
      // 3 Part Tabs
      for (let p = 0; p < 3; p++) {
        const tabX = 110 + p * 150;
        if (Math.abs(mx - tabX) <= 68 && Math.abs(my - 126) <= 26) {
          advNotePart = p;
          return;
        }
      }
      // 1K-9K Lane Boxes
      const edKcClick = getEditorKeyCount();
      const advStepClick = edKcClick <= 4 ? 142 : Math.min(115, 540 / edKcClick);
      const advHitHalf = edKcClick <= 4 ? 58 : Math.max(28, Math.floor(advStepClick * 0.48));
      const advStartClick = 328 - ((edKcClick - 1) * advStepClick) / 2;
      for (let i = 0; i < edKcClick; i++) {
        const lx = advStartClick + i * advStepClick;
        if (Math.abs(mx - lx) <= advHitHalf && Math.abs(my - 240) <= advHitHalf) {
          advNoteLane = i;
          return;
        }
      }
      // Hex Import Box click
      if (mx >= 755 && mx <= 1045 && my >= 96 && my <= 138) {
        promptAdvHexImport();
        return;
      }
      // Copy / Paste buttons
      for (let c = 0; c < 2; c++) {
        const by = 114 + c * 46;
        if (Math.abs(mx - 1135) <= 75 && Math.abs(my - by) <= 18) {
          if (c === 0) {
            advCopiedRgb = [...getAdvCurrentRgb()];
            showStatusBanner('COPIED ' + rgbToHexStr(advCopiedRgb), '#FFD838', 1.2);
          } else if (advCopiedRgb) {
            setAdvCurrentRgb([...advCopiedRgb]);
          }
          return;
        }
      }
      // Color Wheel
      const dx = mx - 935;
      const dy = my - 335;
      if (Math.sqrt(dx * dx + dy * dy) <= 136) {
        advDraggingWheel = true;
        applyAdvWheelPointer(mx, my);
        return;
      }
      // Brightness Bar
      if (mx >= 712 && mx <= 766 && my >= 200 && my <= 470) {
        advDraggingBri = true;
        applyAdvBriPointer(my);
        return;
      }
      // Swatches
      for (let s = 0; s < ADV_SWATCHES.length; s++) {
        const col = s % 6;
        const row = Math.floor(s / 6);
        const sx = 740 + col * 44;
        const sy = 500 + row * 44;
        if (mx >= sx && mx <= sx + 36 && my >= sy && my <= sy + 36) {
          setAdvCurrentRgb([...ADV_SWATCHES[s]]);
          return;
        }
      }
    }
  }, true);

  window.addEventListener('pointermove', (e) => {
    if (gameState !== 'note_colors_advanced') return;
    if (!advDraggingWheel && !advDraggingBri) return;
    const { mx, my } = getCanvasLogicalPos(e);
    if (advDraggingWheel) applyAdvWheelPointer(mx, my);
    if (advDraggingBri) applyAdvBriPointer(my);
  }, { passive: true });

  window.addEventListener('pointerup', () => {
    if (advDraggingWheel || advDraggingBri) flushNoteColorChanges();
    advDraggingWheel = false;
    advDraggingBri = false;
  }, { passive: true });

function renderNoteColorsMenu() {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastOptionsRenderTime) / 1000));
    lastOptionsRenderTime = now;
    hoverBoxes = [];

    if (menuBgImg || menuDesatImg) {
      ctx.drawImage(menuBgImg || menuDesatImg, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.fillStyle = 'rgba(12, 10, 24, 0.36)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    } else {
      ctx.fillStyle = '#1E1B38';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }

    const layoutLabels = {
      vslice: 'V-SLICE',
      middlescroll: 'MIDDLESCROLL',
      classic: 'CLASSIC',
    };

    const scrollLabel = prefs.layout === 'vslice'
      ? 'DOWNSCROLL LOCKED'
      : (prefs.downscroll ? 'DOWNSCROLL' : 'UPSCROLL');

    const oppLabel = prefs.opponentId === 'auto'
      ? 'AUTO'
      : (CHARACTER_REGISTRY[prefs.opponentId]?.label || 'DAD').toUpperCase();

    ctx.save();
    drawFnfOutlinedText('CUSTOMIZE NOTES', CANVAS_WIDTH / 2, 76, 48, '#FFFFFF', 'center');
    drawFnfOutlinedText('UP/DOWN: PROPERTY  |  LEFT/RIGHT: ADJUST  |  Q/E OR TAP: LANE  |  R: RESET  |  ESC: BACK', CANVAS_WIDTH / 2, 114, 19, '#FFF5CC', 'center');

    const edKc = getEditorKeyCount();
    const previewDirs = getEditorLaneDirs();
    const previewLabels = getEditorLaneLabels();
    const simpleCols = ensureSimpleColorsForKeyCount(edKc);
    if (noteColorLane >= edKc) noteColorLane = 0;

    const laneStep = edKc <= 4 ? 170 : Math.min(132, 1080 / edKc);
    const boxHalf = edKc <= 4 ? 68 : Math.max(38, Math.floor(laneStep * 0.44));
    const startX = CANVAS_WIDTH / 2 - ((edKc - 1) * laneStep) / 2;
    const previewY = 235;
    for (let i = 0; i < edKc; i++) {
      const px = startX + i * laneStep;
      const selected = i === noteColorLane;

      ctx.fillStyle = selected ? 'rgba(30, 26, 16, 0.48)' : 'rgba(30, 26, 16, 0.24)';
      ctx.fillRect(px - boxHalf, previewY - boxHalf, boxHalf * 2, boxHalf * 2);
      ctx.strokeStyle = selected ? '#FFFFFF' : 'rgba(30, 26, 16, 0.65)';
      ctx.lineWidth = selected ? 4 : 2;
      ctx.strokeRect(px - boxHalf, previewY - boxHalf, boxHalf * 2, boxHalf * 2);

      if (typeof noteRenderer !== 'undefined' && noteRenderer?.drawNote) {
        const sMult = (boxHalf / 68) * (selected ? 0.72 : 0.62);
        noteRenderer.drawNote(ctx, previewDirs[i], px, previewY, sMult, 1);
      }

      const lblFont = edKc <= 5 ? 22 : (edKc <= 7 ? 17 : 14);
      drawFnfOutlinedText(previewLabels[i] || `L${i + 1}`, px, previewY + boxHalf + 30, lblFont, selected ? '#FFFFFF' : '#E8DCA8', 'center');
    }

    const curVals = simpleCols[noteColorLane] || [0, 0, 0];
    const limits = [180, 100, 100];
    for (let p = 0; p < 3; p++) {
      const rowY = 412 + p * 78;
      const isRowSel = p === noteColorProp;
      const color = isRowSel ? '#FFFFFF' : '#E8DCA8';
      const prefix = isRowSel ? '> ' : '  ';
      const propName = NOTE_PROP_NAMES[p] || ['HUE', 'SATURATION', 'BRIGHTNESS'][p];

      drawFnfOutlinedText(prefix + propName, CANVAS_WIDTH / 2 - 420, rowY, 34, color, 'left');

      const barW = 230;
      const barX = CANVAS_WIDTH / 2 - 55;
      ctx.fillStyle = '#1E1A10';
      ctx.fillRect(barX - 3, rowY - 19, barW + 6, 16);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(barX, rowY - 16, barW, 10);
      const norm = (curVals[p] + limits[p]) / (limits[p] * 2);
      ctx.fillStyle = isRowSel ? '#FFFFFF' : '#FFD838';
      ctx.fillRect(barX + norm * barW - 7, rowY - 23, 14, 24);

      const val = Number(curVals[p]) || 0;
      const valNum = val > 0 ? '+' + val : String(val);
      drawFnfOutlinedText('< ' + valNum + ' >', CANVAS_WIDTH / 2 + 420, rowY, 34, color, 'right');
    }

    drawFnfOutlinedText('< BACK (ESC)', 42, CANVAS_HEIGHT - 34, 26, '#FFFFFF', 'left');
    drawFnfOutlinedText('RESET LANE (R)', CANVAS_WIDTH - 42, CANVAS_HEIGHT - 34, 26, '#FF9E9E', 'right');
    ctx.restore();
  }


  window.addEventListener('keydown', (e) => {
    if (gameState !== 'note_colors') return;
    if (/^F([1-9]|1[0-2])$/.test(e.code)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const kc = getEditorKeyCount();
    if (e.code === 'Escape' || e.code === 'Backspace') {
      flushNoteColorChanges();
      gameState = 'note_colors_hub';
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      noteColorProp = (noteColorProp + 2) % 3;
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      noteColorProp = (noteColorProp + 1) % 3;
    } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      adjustNoteColorValue(-1);
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      adjustNoteColorValue(1);
    } else if (e.code === 'KeyQ') {
      noteColorLane = (noteColorLane + kc - 1) % kc;
    } else if (e.code === 'KeyE') {
      noteColorLane = (noteColorLane + 1) % kc;
    } else if (e.code === 'KeyR') {
      const sCols = ensureSimpleColorsForKeyCount(kc);
      sCols[noteColorLane] = [0, 0, 0];
      if (kc === 4) prefs.noteColors = sCols;
      savePrefs(prefs);
      rebuildActiveEditorSprites(false);
    }
  }, true);

  canvas.addEventListener('pointerdown', (e) => {
    if (gameState !== 'note_colors') return;
    if (/^F([1-9]|1[0-2])$/.test(e.code)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const { mx, my } = getCanvasLogicalPos(e);
    const kc = getEditorKeyCount();

    // Back button (bottom-left)
    if (mx <= 290 && my >= CANVAS_HEIGHT - 80) {
      gameState = 'note_colors_hub';
      return;
    }
    // Reset button (bottom-right)
    if (mx >= CANVAS_WIDTH - 310 && my >= CANVAS_HEIGHT - 80) {
      const sCols = ensureSimpleColorsForKeyCount(kc);
      sCols[noteColorLane] = [0, 0, 0];
      if (kc === 4) prefs.noteColors = sCols;
      savePrefs(prefs);
      rebuildActiveEditorSprites(false);
      return;
    }
    // 1K-9K Note lane boxes
    const laneStep = kc <= 4 ? 170 : Math.min(132, 1080 / kc);
    const hitHalf = kc <= 4 ? 72 : Math.max(40, Math.floor(laneStep * 0.46));
    const startX = CANVAS_WIDTH / 2 - ((kc - 1) * laneStep) / 2;
    const previewY = 235;
    if (Math.abs(my - previewY) <= 85) {
      for (let i = 0; i < kc; i++) {
        if (Math.abs(mx - (startX + i * laneStep)) <= hitHalf) {
          noteColorLane = i;
          return;
        }
      }
    }
    // 3 Property rows & < / > adjustment
    for (let p = 0; p < 3; p++) {
      const rowY = 405 + p * 78;
      if (Math.abs(my - (rowY - 12)) <= 32) {
        noteColorProp = p;
        if (mx > CANVAS_WIDTH / 2 + 120) {
          adjustNoteColorValue(mx > CANVAS_WIDTH / 2 + 250 ? 1 : -1);
        }
        return;
      }
    }
  }, true);

  async function activateOptionRow(idx, dir = 0) {
    const step = dir === -1 ? -1 : 1;
    if (idx === 0) {
      const order = ['vslice', 'middlescroll', 'classic'];
      const cur = Math.max(0, order.indexOf(prefs.layout));
      prefs.layout = order[(cur + step + order.length) % order.length];
      if (prefs.layout === 'vslice') prefs.downscroll = true;
      savePrefs(prefs);
    } else if (idx === 1) {
      if (prefs.layout !== 'vslice') {
        prefs.downscroll = !prefs.downscroll;
        savePrefs(prefs);
      }
    } else if (idx === 2) {
      prefs.showOpponentNotes = !prefs.showOpponentNotes;
      savePrefs(prefs);
    } else if (idx === 3) {
      prefs.ghostTapping = !prefs.ghostTapping;
      savePrefs(prefs);
    } else if (idx === 4) {
      const allOpps = ['auto', ...OPPONENT_KEYS];
      const cur = Math.max(0, allOpps.indexOf(prefs.opponentId));
      const nextIdx = (cur + step + allOpps.length) % allOpps.length;
      prefs.opponentId = allOpps[nextIdx];
      savePrefs(prefs);
      await setStageCast(activePlayerId, 'gf', prefs.opponentId === 'auto' ? 'dad' : prefs.opponentId, false);
    } else if (idx === 5 && dir === 0) {
      enterOffsetState();
    } else if (idx === 6) {
      const curKc = Math.max(1, Math.min(9, Number(prefs.keyCount) || 4));
      const nextKc = ((curKc - 1 + step + 9) % 9) + 1;
      prefs.keyCount = nextKc;
      rebindingDir = -1;
      savePrefs(prefs);
      const pDownscroll = isPlayerDownscroll(prefs);
      opponentStrums.configureLayout(prefs.layout, pDownscroll, nextKc);
      playerStrums.configureLayout(prefs.layout, pDownscroll, nextKc);
    } else if (idx >= 7 && idx < 7 + (Math.max(1, Math.min(9, Number(prefs.keyCount) || 4))) && dir === 0) {
      rebindingBotplayKey = false;
      rebindingDir = idx - 7;
    } else {
      const baseAfterBinds = 7 + Math.max(1, Math.min(9, Number(prefs.keyCount) || 4));
      const rel = idx - baseAfterBinds;
      if (rel === 0) {
        prefs.botplay = !prefs.botplay;
        savePrefs(prefs);
      } else if (rel === 1 && dir === 0) {
        rebindingDir = -1;
        rebindingBotplayKey = true;
      } else if (rel === 2) {
        const caps = [30, 45, 60, 75, 90, 120, 0];
        const cur = Math.max(0, caps.indexOf(Number(prefs.fpsCap)));
        prefs.fpsCap = caps[(cur + step + caps.length) % caps.length];
        savePrefs(prefs);
      } else if (rel === 3) {
        prefs.showFps = !prefs.showFps;
        savePrefs(prefs);
      } else if (rel === 4) {
        const playOrder = ['player', 'opponent', 'both'];
        const curPlay = Math.max(0, playOrder.indexOf(prefs.playAs || 'player'));
        prefs.playAs = playOrder[(curPlay + step + playOrder.length) % playOrder.length];
        savePrefs(prefs);
      } else if (rel === 5) {
        prefs.upsideDown = !prefs.upsideDown;
        savePrefs(prefs);
      } else if (rel === 6) {
        const curScale = Number(prefs.noteScale) || 1.0;
        const nextScale = Math.round((curScale + step * 0.25) * 4) / 4;
        prefs.noteScale = nextScale > 1.5 ? 0.5 : (nextScale < 0.5 ? 1.5 : nextScale);
        savePrefs(prefs);
      } else if (rel === 7) {
        prefs.squishNotes = !prefs.squishNotes;
        savePrefs(prefs);
      } else if (rel === 8) {
        prefs.bouncyNotes = !prefs.bouncyNotes;
        savePrefs(prefs);
      } else if (rel === 9) {
        const curRate = Number(prefs.playbackRate) || 1.0;
        const nextRate = Math.round((curRate + step * 0.05) * 20) / 20;
        prefs.playbackRate = nextRate > 2.0 ? 0.5 : (nextRate < 0.5 ? 2.0 : nextRate);
        savePrefs(prefs);
      } else if (rel === 10) {
        const curSpeed = Number(prefs.scrollSpeed) || 1.0;
        const nextSpeed = Math.round((curSpeed + step * 0.1) * 10) / 10;
        prefs.scrollSpeed = nextSpeed > 3.0 ? 0.5 : (nextSpeed < 0.5 ? 3.0 : nextSpeed);
        savePrefs(prefs);
      } else if (rel === 11) {
        prefs.mirrorMode = !prefs.mirrorMode;
        savePrefs(prefs);
      } else if (rel === 12) {
        prefs.instakill = !prefs.instakill;
        if (prefs.instakill) prefs.practiceMode = false;
        savePrefs(prefs);
      } else if (rel === 13) {
        prefs.practiceMode = !prefs.practiceMode;
        if (prefs.practiceMode) prefs.instakill = false;
        savePrefs(prefs);
      } else if (rel === 14) {
        const modOrder = ['off', 'tipsy', 'drunk', 'beatswap', 'tornado'];
        const curMod = Math.max(0, modOrder.indexOf(prefs.modchart || 'off'));
        prefs.modchart = modOrder[(curMod + step + modOrder.length) % modOrder.length];
        savePrefs(prefs);
      } else if (rel === 15) {
        prefs.randomizer = !prefs.randomizer;
        savePrefs(prefs);
      } else if (rel === 16) {
        prefs.healthDrain = !prefs.healthDrain;
        savePrefs(prefs);
      } else if (rel === 17) {
        prefs.hitsounds = !prefs.hitsounds;
        savePrefs(prefs);
      } else if (rel === 18) {
        prefs.discoNotes = !prefs.discoNotes;
        savePrefs(prefs);
      } else if (rel === 19) {
        prefs.potatoMode = !prefs.potatoMode;
        savePrefs(prefs);
        for (const [k, stgBundle] of Array.from(loadedStages.entries())) {
          if (stgBundle?.composite) {
            stgBundle.composite.width = 0;
            stgBundle.composite.height = 0;
          }
          loadedStages.delete(k);
        }
        for (const [cKey, cEntry] of Array.from(loadedCharCache.entries())) {
          await applyCostumePaletteToEntry(cKey, cEntry);
        }
        if (activeStageId && activeStageId !== 'stage') {
          await loadStageBundle(activeStageId);
        }
        showStatusBanner(prefs.potatoMode ? 'POTATO MODE: ON (CRUNCHY)' : 'POTATO MODE: OFF', '#FFD838', 2.0);
      } else if (rel === 20 && dir === 0) {
        noteColorHubSelection = 0;
        gameState = 'note_colors_hub';
      } else if (rel === 21 && dir === 0) {
        openCostumesHub();
      } else if (rel === 22 && dir === 0) {
        rebindingBotplayKey = false;
        exitOptionsMenu();
      }
    }
  }

  let secretTapCount = 0;
  let secretTapResetAt = 0;
  let secretModalOpenedAt = 0;
  let secretBackdropPointerDown = false;
  function openSecretModModal() {
    const modal = document.getElementById('secret-mod-modal');
    const input = document.getElementById('secret-mod-input');
    const status = document.getElementById('secret-mod-status');
    const loadBtn = document.getElementById('secret-mod-load');
    const cancelBtn = document.getElementById('secret-mod-cancel');
    if (!modal || !input || !loadBtn || !cancelBtn) return;

    const closeModal = () => {
      modal.hidden = true;
      secretBackdropPointerDown = false;
      try { input.blur(); } catch {}
    };
    const submitMod = async () => {
      const code = String(input.value || '').trim();
      if (!code) {
        if (status) status.textContent = 'Enter a code first.';
        return;
      }
      if (typeof window.secretM0d !== 'function') {
        if (status) status.textContent = 'Secret loader unavailable.';
        return;
      }
      loadBtn.disabled = true;
      if (status) status.textContent = 'Loading...';
      try {
        const res = await window.secretM0d(code);
        if (status) status.textContent = typeof res === 'string' ? res : 'Loaded! Check Freeplay.';
        showStatusBanner('Secret mod unlocked in Freeplay!', '#C084FC', 2.8);
        setTimeout(closeModal, 650);
      } catch (err) {
        if (status) status.textContent = err?.message || 'Could not load mod.';
      } finally {
        loadBtn.disabled = false;
      }
    };

    if (!modal.dataset.bound) {
      modal.dataset.bound = '1';
      loadBtn.addEventListener('click', submitMod);
      cancelBtn.addEventListener('click', closeModal);
      modal.addEventListener('pointerdown', (ev) => {
        secretBackdropPointerDown = (ev.target === modal);
      });
      modal.addEventListener('click', (ev) => {
        const elapsed = performance.now() - secretModalOpenedAt;
        // Guard against the lifting finger's ghost click closing the modal right after opening
        if (ev.target === modal && secretBackdropPointerDown && elapsed > 450) {
          closeModal();
        }
        secretBackdropPointerDown = false;
      });
      input.addEventListener('keydown', (ev) => {
        ev.stopPropagation();
        if (ev.key === 'Enter') {
          ev.preventDefault();
          submitMod();
        } else if (ev.key === 'Escape') {
          ev.preventDefault();
          closeModal();
        }
      });
      input.addEventListener('keyup', (ev) => ev.stopPropagation());
    }

    if (status) status.textContent = '';
    secretModalOpenedAt = performance.now();
    secretBackdropPointerDown = false;
    modal.hidden = false;
    setTimeout(() => { try { input.focus(); } catch {} }, 120);
  }

  // Desktop shortcut: press Shift + M while on the Main Menu
  window.addEventListener('keydown', (ev) => {
    if (gameState !== 'menu' || !ev.shiftKey || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    const tag = (ev.target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || ev.target?.isContentEditable) return;
    if (ev.key === 'M' || ev.key === 'm') {
      ev.preventDefault();
      openSecretModModal();
    }
  });
  function getCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_WIDTH,
      y: ((clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.target && typeof e.target.closest === 'function' && e.target.closest('#online-panel')) return;
    const { x: mx, y: my } = getCanvasCoords(e.clientX, e.clientY);

    // Fullscreen & Emotes are real HTML overlay buttons (#hud-overlay-controls, z-index: 40)
    // so they intercept taps above the canvas and never hit mobile note lanes.
    if (emotePickerOpen) {
      emotePickerOpen = false;
    }

    if (gameState === 'title') {
      titleEntered = true;
      titleFlashAlpha = 1.0;
      enterMainMenu();
      return;
    }

    // Hidden mobile/desktop trigger: tap bottom-right corner of Main Menu 7 times
    if (gameState === 'menu' && mx >= CANVAS_WIDTH - 220 && my >= CANVAS_HEIGHT - 150) {
      e.preventDefault();
      e.stopPropagation();
      suppressNextClick = true;
      const tapNow = performance.now();
      if (tapNow > secretTapResetAt) secretTapCount = 0;
      secretTapCount += 1;
      secretTapResetAt = tapNow + 3500;
      if (secretTapCount >= 4 && secretTapCount < 7) {
        const left = 7 - secretTapCount;
        showStatusBanner(`${left} more tap${left === 1 ? '' : 's'}...`, '#C084FC', 1.0);
        return;
      }
      if (secretTapCount >= 7) {
        secretTapCount = 0;
        openSecretModModal();
        return;
      }
      return;
    }

    const isTouchInput = e.pointerType === 'touch' || e.pointerType === 'pen' || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
    if ((gameState === 'playing' || gameState === 'countdown') && (prefs.layout === 'vslice' || isTouchInput)) {
      // Top-right mobile pause button hit area
      if (isTouchInput && mx >= CANVAS_WIDTH - 96 && my <= 84) {
        pauseGameplay();
        return;
      }
      const pillRect = typeof getTouchModePillRect === 'function' ? getTouchModePillRect() : null;
      if (pillRect && mx >= pillRect.x && mx <= pillRect.x + pillRect.w && my >= pillRect.y && my <= pillRect.y + pillRect.h) {
        e.preventDefault();
        e.stopPropagation();
        toggleTouchHitboxMode();
        return;
      }
      const lanes = getDirectTouchLanes(mx, my);
      if (lanes.length === 0) return;
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch {}
      const laneSet = new Set(lanes);
      activeTouchLanes.set(e.pointerId, laneSet);
      for (const lane of laneSet) {
        heldDirs[lane] = true;
        if (gameState === 'playing') triggerNoteHit(lane);
        else getStrumsForSide(getLocalSide()).setState(lane, 'press');
      }
      return;
    }

    if (isTouchInput && ['freeplay', 'story', 'options', 'paused'].includes(gameState)) {
      touchScrollState = {
        pointerId: e.pointerId,
        startY: my,
        lastY: my,
        accumY: 0,
        moved: false,
      };
    }

    if (gameState === 'offsets' && onComboMenu) {
      const baseX = CANVAS_WIDTH * 0.35;
      const baseY = CANVAS_HEIGHT * 0.5;
      const ratingX = baseX - 40 + prefs.comboOffset[0];
      const ratingY = baseY - 60 - prefs.comboOffset[1];
      const numsX = baseX - 90 + prefs.comboOffset[2];
      const numsY = baseY + 80 - prefs.comboOffset[3];

      if (Math.abs(mx - ratingX) <= 130 && Math.abs(my - ratingY) <= 65) {
        draggingComboTarget = 'rating';
        dragStartMouse = { x: mx, y: my };
        dragStartOffset = { x: prefs.comboOffset[0], y: prefs.comboOffset[1] };
      } else if (Math.abs(mx - numsX) <= 120 && Math.abs(my - numsY) <= 60) {
        draggingComboTarget = 'nums';
        dragStartMouse = { x: mx, y: my };
        dragStartOffset = { x: prefs.comboOffset[2], y: prefs.comboOffset[3] };
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const { x: mx, y: my } = getCanvasCoords(e.clientX, e.clientY);

    if (touchScrollState.pointerId === e.pointerId) {
      const dy = my - touchScrollState.lastY;
      touchScrollState.lastY = my;
      if (Math.abs(my - touchScrollState.startY) > 14) {
        touchScrollState.moved = true;
        suppressNextClick = true;
      }
      if (touchScrollState.moved) {
        touchScrollState.accumY += dy;
        const stepPx = 58;
        while (Math.abs(touchScrollState.accumY) >= stepPx) {
          const dir = touchScrollState.accumY > 0 ? -1 : 1;
          touchScrollState.accumY -= (touchScrollState.accumY > 0 ? stepPx : -stepPx);
          if (gameState === 'freeplay') {
            const list = getFilteredFreeplayItems();
            fpSelected = (fpSelected + dir + list.length) % list.length;
            updateFreeplayPreview();
          } else if (gameState === 'story') {
            storyWeekIdx = (storyWeekIdx + dir + STORY_WEEKS.length) % STORY_WEEKS.length;
          } else if (gameState === 'options' && rebindingDir === -1 && !rebindingBotplayKey) {
            optionSelection = (optionSelection + dir + 33) % 33;
          } else if (gameState === 'paused') {
            const count = fpReturnMode === 'online' ? 3 : 5;
            pauseSelection = (pauseSelection + dir + count) % count;
          }
        }
        return;
      }
    }

    if (activeTouchLanes.has(e.pointerId)) {
      if (gameState !== 'playing' && gameState !== 'countdown') {
        clearAllMultiTouchLanes();
        return;
      }
      const prevSet = activeTouchLanes.get(e.pointerId);
      const nextSet = new Set(getDirectTouchLanes(mx, my));
      for (const prevLane of prevSet) {
        if (!nextSet.has(prevLane)) releaseMultiTouchLaneIfUnused(prevLane, e.pointerId);
      }
      activeTouchLanes.set(e.pointerId, nextSet);
      for (const nextLane of nextSet) {
        if (!prevSet.has(nextLane)) {
          heldDirs[nextLane] = true;
          if (gameState === 'playing') triggerNoteHit(nextLane);
          else getStrumsForSide(getLocalSide()).setState(nextLane, 'press');
        }
      }
      return;
    }
    if ((gameState === 'playing' || gameState === 'countdown') && activeTouches.has(e.pointerId)) {
      const prevLane = activeTouches.get(e.pointerId);
      const nextLane = getDirectTouchLane(mx, my);
      if (nextLane === -1) {
        activeTouches.delete(e.pointerId);
        releaseTouchLaneIfUnused(prevLane, e.pointerId);
      } else if (nextLane !== prevLane) {
        activeTouches.set(e.pointerId, nextLane);
        releaseTouchLaneIfUnused(prevLane, e.pointerId);
        heldDirs[nextLane] = true;
        if (gameState === 'playing') triggerNoteHit(nextLane);
        else getStrumsForSide(getLocalSide()).setState(nextLane, 'press');
      }
      return;
    }

    if (gameState === 'offsets' && draggingComboTarget) {
      const dx = Math.round(mx - dragStartMouse.x);
      const dy = Math.round(my - dragStartMouse.y);
      if (draggingComboTarget === 'rating') {
        prefs.comboOffset[0] = dragStartOffset.x + dx;
        prefs.comboOffset[1] = dragStartOffset.y - dy;
      } else {
        prefs.comboOffset[2] = dragStartOffset.x + dx;
        prefs.comboOffset[3] = dragStartOffset.y - dy;
      }
      savePrefs(prefs);
      return;
    }

    for (const box of hoverBoxes) {
      if (mx >= box.x && mx <= box.x + box.w && my >= box.y && my <= box.y + box.h) {
        if (gameState === 'menu') menuSelection = box.index;
        if (gameState === 'paused') pauseSelection = box.index;
        if (gameState === 'options' && rebindingDir === -1 && !rebindingBotplayKey) optionSelection = box.index;
      }
    }
  });

  const clearPointerState = (e) => {
    draggingComboTarget = null;
    if (touchScrollState.pointerId === e.pointerId) {
      touchScrollState.pointerId = null;
      touchScrollState.moved = false;
    }
    if (activeTouches.has(e.pointerId)) {
      const lane = activeTouches.get(e.pointerId);
      activeTouches.delete(e.pointerId);
      releaseTouchLaneIfUnused(lane, e.pointerId);
    }
  };
  window.addEventListener('pointerup', clearPointerState);
  window.addEventListener('pointercancel', (e) => {
    suppressNextClick = false;
    clearPointerState(e);
  });

  canvas.addEventListener('click', (e) => {
    if (suppressNextClick) {
      suppressNextClick = false;
      return;
    }
    const { x: mx, y: my } = getCanvasCoords(e.clientX, e.clientY);

    for (const box of hoverBoxes) {
      if (mx >= box.x && mx <= box.x + box.w && my >= box.y && my <= box.y + box.h) {
        if (gameState === 'menu') {
          triggerMainMenuChoice(box.index);
        } else if (gameState === 'gameover') {
          if (box.action === 'retry') confirmGameOverRetry();
          else if (box.action === 'exit') returnFromGameplay();
        } else if (gameState === 'paused') {
          activatePauseChoice(box.index);
        } else if (gameState === 'story') {
          if (box.action === 'diffLeft') storyDiffIdx = (storyDiffIdx - 1 + ((STORY_WEEKS[storyWeekIdx]?.tracks || []).includes('dadbattle') ? 4 : 3)) % ((STORY_WEEKS[storyWeekIdx]?.tracks || []).includes('dadbattle') ? 4 : 3);
          else if (box.action === 'diffRight') storyDiffIdx = (storyDiffIdx + 1) % ((STORY_WEEKS[storyWeekIdx]?.tracks || []).includes('dadbattle') ? 4 : 3);
          else if (box.action === 'back') enterMainMenu();
          else if (box.action === 'week') {
            if (storyWeekIdx === box.index) launchStoryWeek(storyWeekIdx);
            else storyWeekIdx = box.index;
          }
        } else if (gameState === 'freeplay') {
          if (box.action === 'toggleChar' && !onlineSongPickMode) {
            openBofCharSelectMenu();
          } else if (box.action === 'diffLeft') {
            const _aDiffsL = getAllowedFreeplayDiffs(getFilteredFreeplayItems()[fpSelected]); const _curL = Math.max(0, _aDiffsL.indexOf(getEffectiveFreeplayDiff(getFilteredFreeplayItems()[fpSelected], FREEPLAY_DIFFS[fpDiffIdx]))); fpDiffIdx = FREEPLAY_DIFFS.indexOf(_aDiffsL[(_curL - 1 + _aDiffsL.length) % _aDiffsL.length]);
            updateFreeplayPreview();
          } else if (box.action === 'diffRight') {
            const _aDiffsR = getAllowedFreeplayDiffs(getFilteredFreeplayItems()[fpSelected]); const _curR = Math.max(0, _aDiffsR.indexOf(getEffectiveFreeplayDiff(getFilteredFreeplayItems()[fpSelected], FREEPLAY_DIFFS[fpDiffIdx]))); fpDiffIdx = FREEPLAY_DIFFS.indexOf(_aDiffsR[(_curR + 1) % _aDiffsR.length]);
            updateFreeplayPreview();
          } else if (box.action === 'cat') {
            fpCategoryIdx = box.index;
            fpSelected = 0;
            fpSelectedFloat = 0;
            updateFreeplayPreview();
          } else if (box.action === 'back') {
            exitFreeplayScreen();
          } else if (box.action === 'capsule') {
            if (fpSelected === box.index) launchFreeplaySelection();
            else {
              fpSelected = box.index;
              updateFreeplayPreview();
            }
          }
        } else if (gameState === 'options' && rebindingDir === -1 && !rebindingBotplayKey) {
          activateOptionRow(box.index);
        } else if (gameState === 'offsets') {
          if (box.action === 'toggleMode') onComboMenu = !onComboMenu;
          if (box.action === 'back') {
            stopAllAudio();
            camera.targetZoom = stageData.defaultZoom || 0.9;
            gameState = 'options';
          }
        } else if (gameState === 'results') {
          returnFromGameplay();
        } else if (gameState === 'online' && box.action === 'back') {
          enterMainMenu();
        }
        return;
      }
    }
  });

  // ==========================================================================
  // RENDER HELPERS
  // ==========================================================================

  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.closePath();
  }

  function drawHealthIcon(charKey, x, y, scale, flipX, isLosing) {
    const img = iconImages[charKey];
    if (!img) return;
    const cols = img.width >= img.height * 3 ? 3 : (img.width >= img.height * 2 ? 2 : 1);
    const frameW = (img.width / cols) | 0;
    const frameH = img.height;
    const sx = (isLosing && cols >= 2) ? frameW : 0;

    const normScale = (150 / Math.max(1, frameH)) * scale;
    const dw = Math.round(frameW * normScale);
    const dh = Math.round(frameH * normScale);
    const pixelArt = frameH <= 64;

    if (!flipX && !pixelArt && !prefs.potatoMode) {
      ctx.drawImage(img, sx, 0, frameW, frameH, Math.round(x - dw * 0.5), Math.round(y - dh * 0.5), dw, dh);
      return;
    }

    ctx.save();
    if (pixelArt) ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(x), Math.round(y));
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, sx, 0, frameW, frameH, Math.round(-dw * 0.5), Math.round(-dh * 0.5), dw, dh);
    ctx.restore();
  }

  function drawBigScoreDigits(scoreVal, x, y, scale = 0.65) {
    const str = String(Math.max(0, Math.round(scoreVal))).padStart(7, '0');
    if (fpBigNumsAtlas && bigNumberFrames.size >= 10) {
      let cx = x;
      for (const ch of str) {
        const frame = bigNumberFrames.get(ch);
        if (frame) {
          drawSparrowFrame(ctx, fpBigNumsAtlas, frame, cx, y, { scale });
          cx += (frame.frameWidth - 4) * scale;
        }
      }
      return;
    }

    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = 'bold 34px "VCR OSD Mono", "Segoe UI", sans-serif';
    drawShadowText(str, x, y + 36, '#FFFFFF', 2);
    ctx.restore();
  }

  function getFreeplayRank(accuracy, isFullCombo = false) {
    if (accuracy >= 100 || (accuracy >= 95 && isFullCombo)) return 'P_GOLD';
    if (accuracy >= 95) return 'P';
    if (accuracy >= 90) return 'E';
    if (accuracy >= 80) return 'G_GREAT';
    if (accuracy >= 60) return 'G_GOOD';
    return 'L';
  }

  function drawRankBadge(rankKey, x, y, now, scale = 1.0, center = false) {
    const animMap = {
      P_GOLD: 'PERFECT rank GOLD',
      P: 'PERFECT rank',
      E: 'EXCELLENT rank',
      G_GREAT: 'GREAT rank',
      G_GOOD: 'GOOD rank',
      L: 'LOSS rank',
    };
    const labelMap = {
      P_GOLD: 'P',
      P: 'P',
      E: 'E',
      G_GREAT: 'G',
      G_GOOD: 'G',
      L: 'L',
    };
    const colorMap = {
      P_GOLD: '#FFD838',
      P: '#FF66D9',
      E: '#FDE047',
      G_GREAT: '#FB923C',
      G_GOOD: '#E2E8F0',
      L: '#60A5FA',
    };

    const animPrefix = animMap[rankKey] || 'LOSS rank';
    if (fpRankBadgesAtlas) {
      const frames = getAtlasAnimFrames(fpRankBadgesAtlas, animPrefix);
      if (frames.length > 0) {
        const frameIdx = Math.min(frames.length - 1, Math.floor((now / 42) % frames.length));
        drawSparrowFrame(ctx, fpRankBadgesAtlas, frames[frameIdx], x, y, {
          scale,
          center,
        });
        return true;
      }
    }

    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `bold ${Math.round(32 * scale)}px "You're Gone", "VCR OSD Mono Bold", sans-serif`;
    drawShadowText(labelMap[rankKey] || 'L', center ? x : x + 20 * scale, center ? y + 10 * scale : y + 32 * scale, colorMap[rankKey] || '#FFFFFF', 2);
    ctx.restore();
    return false;
  }

  function drawRatingAndCombo(ratingKey, comboCount, rX, rY, cX, cY, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;

    const rImg = ratingImages[ratingKey];
    if (rImg) {
      const scale = 0.68;
      const rw = rImg.width * scale;
      const rh = rImg.height * scale;
      ctx.drawImage(rImg, rX - rw / 2, rY - rh / 2, rw, rh);
    } else {
      const colors = { 'SICK!!': '#00FFFF', 'GOOD!': '#12FA05', 'BAD': '#FFA500', 'SHIT': '#F9393F' };
      ctx.textAlign = 'center';
      ctx.font = 'bold 40px "VCR OSD Mono", "Segoe UI", sans-serif';
      drawShadowText(ratingKey, rX, rY + 12, colors[ratingKey] || '#FFFFFF', 3);
    }

    if (comboCount > 0) {
      const digitsStr = String(comboCount).padStart(3, '0');
      const imgs = Array.from(digitsStr, (ch) => numImgs[Number(ch)]);

      if (imgs.every(Boolean)) {
        const numScale = 0.52;
        const digitW = 46 * numScale * 1.9;
        const totalW = imgs.length * digitW;
        for (let idx = 0; idx < imgs.length; idx++) {
          const img = imgs[idx];
          const dw = img.width * numScale;
          const dh = img.height * numScale;
          const dx = cX - totalW / 2 + idx * digitW;
          ctx.drawImage(img, dx, cY - dh / 2, dw, dh);
        }
      } else {
        ctx.textAlign = 'center';
        ctx.font = 'bold 36px "VCR OSD Mono", "Segoe UI", sans-serif';
        drawShadowText(`${comboCount}`, cX, cY + 12, '#FFFFFF', 3);
      }
    }

    ctx.restore();
  }

  function getEventDurationSeconds(value, bpm, fallback = 0) {
    if (value?.duration === undefined) return fallback;
    const beats = Number(value.duration);
    if (!Number.isFinite(beats) || beats <= 0) return 0;
    return beats * (60 / (Number(bpm) || activeChart?.bpm || 150));
  }

  function getCharacterHeight(actor) {
    const frame = actor?.currentAnim?.frames?.[0];
    return (Number(actor?.animationRenderer?.height) || Number(frame?.frameHeight) || 0) * (actor?.scale || 1);
  }

  async function changeOpponentCharacter(targetKey) {
    const offsetSourceKey = targetKey === 'super-keith' ? 'keith' : targetKey;
    if (typeof window.__syncBobfriendSideOffsets === 'function') {
      window.__syncBobfriendSideOffsets(activePlayerId, offsetSourceKey);
    }

    const [entry, offsetSourceEntry] = await Promise.all([
      (loadedCharCache.get(targetKey) || ensureCharacterLoaded(targetKey)),
      (loadedCharCache.get(offsetSourceKey) || ensureCharacterLoaded(offsetSourceKey)),
    ]);
    if (!entry || !offsetSourceEntry || !opponentChar) {
      throw new Error(`Could not load opponent character: ${targetKey}`);
    }

    const cfg = entry.cfg || CHARACTER_REGISTRY[targetKey] || {};
    const offsetSourcePosition = offsetSourceEntry.json.position || offsetSourceEntry.json.offsets || [0, 0];
    const stagePosition = [
      opponentChar.x - (Number(offsetSourcePosition[0]) || 0),
      opponentChar.y - (Number(offsetSourcePosition[1]) || 0),
    ];
    const previousAnim = opponentChar.currentAnim?.name;
    const isBoyfriendSkin = Boolean(cfg.isBobfriendClone) || boyfriendSkinKeys.includes(targetKey);
    const nextOpponent = new FNFCharacter(offsetSourceEntry.json, entry.atlas, stagePosition, {
      isPlayer: false,
      swapLeftRight: isBoyfriendSkin && !skySkinKeys.includes(targetKey),
      pixelArt: entry.pixel,
      forceFlipX: cfg.forceFlipX !== undefined ? cfg.forceFlipX : null,
      anchorBottomCenter: Boolean(cfg.anchorBottomCenter) || skySkinKeys.includes(targetKey),
      groundY: isBoyfriendSkin ? null : (cfg.groundY ?? null),
      fallbackAnims: cfg.defaultJson?.animations || null,
      animationRenderer: entry.animationRenderer || null,
    });

    opponentChar = nextOpponent;
    activeOpponentId = targetKey;
    if (targetKey === 'super-keith' && window.__triggerTransformFx) window.__triggerTransformFx('super-keith', opponentChar);
    opponentChar.atlas.useTrimmedCache = true;
    if (!isMobileDevice && typeof opponentChar.prebakeFrames === 'function' && !(window.__warmOpponentAtlases && window.__warmOpponentAtlases.has(opponentChar.atlas))) opponentChar.prebakeFrames();
    if (previousAnim?.startsWith('sing')) opponentChar.playAnim(previousAnim, true, false);
  }

  function getCameraActorFocus(actor, cameraKey, value) {
    if (!actor) return null;

    const frame = actor.currentAnim?.frames?.[0];
    const width = (Number(actor.animationRenderer?.width) || Number(frame?.frameWidth) || 0) * actor.scale;
    const height = getCharacterHeight(actor);
    const bottomCentered = actor.anchorBottomCenter || Boolean(actor.animationRenderer);
    const centerX = bottomCentered ? actor.x : actor.x + width / 2;
    const centerY = bottomCentered ? actor.y - height / 2 : actor.y + height / 2;
    const stageCharacterKey = {
      boyfriend: 'bf',
      opponent: 'dad',
      girlfriend: 'gf',
    }[cameraKey];
    const stageOffset = loadedStages.get(activeStageId)?.characters?.[stageCharacterKey]?.cameraOffsets
      || stageData[`camera_${cameraKey}`];
    const stageOffsetX = Array.isArray(stageOffset) ? Number(stageOffset[0]) || 0 : 0;
    const stageOffsetY = Array.isArray(stageOffset) ? Number(stageOffset[1]) || 0 : 0;
    const characterCameraOffset = actor.data?.cameraOffsets || actor.data?.camera_position;
    const characterOffsetX = Array.isArray(characterCameraOffset) ? Number(characterCameraOffset[0]) || 0 : 0;
    const characterOffsetY = Array.isArray(characterCameraOffset) ? Number(characterCameraOffset[1]) || 0 : 0;
    const eventOffsetX = Number(value?.x) || 0;
    const eventOffsetY = Number(value?.y) || 0;

    return {
      x: centerX + stageOffsetX + characterOffsetX + eventOffsetX - CANVAS_WIDTH / 2,
      y: centerY + stageOffsetY + characterOffsetY + eventOffsetY - CANVAS_HEIGHT / 2,
    };
  }

  function getBlazinBrawlFocus(value) {
    if (!boyfriend || !opponentChar) return null;
    const playerCenterY = boyfriend.y - getCharacterHeight(boyfriend) / 2;
    const opponentCenterY = opponentChar.y - getCharacterHeight(opponentChar) / 2;
    return {
      x: (boyfriend.x + opponentChar.x) / 2 + (Number(value?.x) || 0) - CANVAS_WIDTH / 2,
      y: (playerCenterY + opponentCenterY) / 2 + (Number(value?.y) || 0) - CANVAS_HEIGHT / 2,
    };
  }

  function dispatchChartEvent(event, bpm) {
    const value = event.value;
    switch (event.name) {
      case 'FocusCamera': {
        const charIndex = Number(value && typeof value === 'object' ? value.char : value);
        const focusTargets = [
          { actor: boyfriend, cameraKey: 'boyfriend' },
          {
            actor: gfActsAsOpponent ? girlfriend : opponentChar,
            cameraKey: gfActsAsOpponent ? 'girlfriend' : 'opponent',
          },
          { actor: girlfriend, cameraKey: 'girlfriend' },
        ];
        const target = focusTargets[charIndex];
        const focus = activeSongMeta?.blazin
          ? getBlazinBrawlFocus(value)
          : (target && getCameraActorFocus(target.actor, target.cameraKey, value));
        if (!focus) {
          console.debug('Ignoring FocusCamera event with unavailable character:', value);
          return;
        }
        camera.setFocus(focus.x, focus.y, getEventDurationSeconds(value, bpm, 0.3));
        break;
      }
      case 'ZoomCamera': {
        const zoom = Number(value?.zoom);
        if (!Number.isFinite(zoom)) {
          console.debug('Ignoring ZoomCamera event with invalid zoom:', value);
          return;
        }
        const mode = value.mode || 'direct';
        const stageZoom = loadedStages.get(activeStageId)?.defaultZoom || stageData.defaultZoom || 0.9;
        const targetZoom = mode === 'stage' ? stageZoom * zoom : zoom;
        camera.setZoom(targetZoom, getEventDurationSeconds(value, bpm));
        break;
      }
      case 'PlayAnimation': {
        const targetName = String(value?.target || '').toLowerCase();
        const playerTargets = ['boyfriend', 'bf', 'player', String(activePlayerId).toLowerCase()];
        const opponentTargets = ['dad', 'opponent', String(activeOpponentId).toLowerCase()];
        const target = playerTargets.includes(targetName)
          ? boyfriend
          : opponentTargets.includes(targetName)
            ? (gfActsAsOpponent ? girlfriend : opponentChar)
            : ['girlfriend', 'gf', 'nene', String(girlfriend?.data?.name || '').toLowerCase()].includes(targetName)
              ? girlfriend
              : null;
        if (!target || typeof value?.anim !== 'string') {
          console.debug('Ignoring PlayAnimation event with unavailable target or animation:', value);
          return;
        }
        if (!target.animations.has(value.anim)) {
          console.debug('Ignoring PlayAnimation event with unknown animation:', value);
          return;
        }
        target.playAnim(value.anim, true, true);
        break;
      }
      case 'Change Character': {
        const targetName = String(value?.target || '').toLowerCase();
        const opponentTargets = ['dad', 'opponent', String(activeOpponentId).toLowerCase()];
        const character = String(value?.character || '').trim();
        if (!opponentTargets.includes(targetName) || !character) {
          console.debug('Ignoring Change Character event with unsupported target or character:', value);
          return;
        }
        changeOpponentCharacter(character).catch((error) => {
          console.error('Could not apply chart opponent character change:', error);
        });
        break;
      }
      case 'SetCameraBop': {
        const intensity = Number(value?.intensity);
        const rate = Number(value?.rate);
        camera.setBop(
          Number.isFinite(intensity) ? intensity : 0,
          Number.isFinite(rate) ? rate : camera.bopRate,
        );
        break;
      }
      default:
        console.debug('Ignoring unsupported chart event:', event.name);
    }
  }

  function triggerChartEvents(songPosition, bpm) {
    while (
      activeChartState.nextEventIndex < activeChartState.events.length &&
      songPosition >= activeChartState.events[activeChartState.nextEventIndex].time
    ) {
      const event = activeChartState.events[activeChartState.nextEventIndex];
      activeChartState.nextEventIndex += 1;
      if (event.triggered) continue;
      event.triggered = true;
      dispatchChartEvent(event, bpm);
    }
  }

  function drawStageLayer(img, x, y, scrollFactor, flipX = false, scaleX = 1, scaleY = null) {
    if (!img) return;
    const sy = scaleY !== null ? scaleY : scaleX;
    const w = Math.round(img.width * scaleX);
    const h = Math.round(img.height * sy);
    const drawX = Math.round(x - camera.scrollX * scrollFactor);
    const drawY = Math.round(y - camera.scrollY * scrollFactor);

    if (!flipX) {
      ctx.drawImage(img, drawX, drawY, w, h);
      return;
    }
    ctx.save();
    ctx.translate(drawX + w, drawY);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, w, h);
    ctx.restore();
  }

  // === ZERO-LAG PRE-BAKED TRANSFORMATION FX ===
  window.__activeTransformFx = window.__activeTransformFx || [];
  window.__tfxFlash = null;
  window.__tfxShake = null;
  window.__tfxZoomBump = null;

  function __makeGlowCanvas(size, innerRgba, midRgba) {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const g = c.getContext('2d');
    const r = size / 2;
    const grad = g.createRadialGradient(r, r, size * 0.06, r, r, r);
    grad.addColorStop(0, innerRgba);
    grad.addColorStop(0.45, midRgba);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  function __makeRingCanvas(size, coreRgba, edgeRgba) {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const g = c.getContext('2d');
    const r = size / 2;
    const grad = g.createRadialGradient(r, r, r * 0.56, r, r, r);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.35, edgeRgba);
    grad.addColorStop(0.6, coreRgba);
    grad.addColorStop(0.82, edgeRgba);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  function __makePillarCanvas(w, h, coreRgba, edgeRgba) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.28, edgeRgba);
    grad.addColorStop(0.5, coreRgba);
    grad.addColorStop(0.72, edgeRgba);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    return c;
  }

  window.__ensureTfxAssets = function () {
    if (window.__tfxAssets) return window.__tfxAssets;
    window.__tfxAssets = {
      goldGlow: __makeGlowCanvas(256, 'rgba(255,248,180,0.85)', 'rgba(255,216,56,0.38)'),
      greenGlow: __makeGlowCanvas(256, 'rgba(220,255,232,0.85)', 'rgba(74,222,128,0.40)'),
      goldRing: __makeRingCanvas(256, 'rgba(255,255,220,0.95)', 'rgba(255,216,56,0.45)'),
      greenRing: __makeRingCanvas(256, 'rgba(225,255,235,0.95)', 'rgba(74,222,128,0.45)'),
      goldPillar: __makePillarCanvas(128, 256, 'rgba(255,255,230,0.92)', 'rgba(255,216,56,0.45)'),
      greenPillar: __makePillarCanvas(128, 256, 'rgba(225,255,235,0.92)', 'rgba(74,222,128,0.45)'),
    };
    return window.__tfxAssets;
  };

  function __getTfxActorCenter(actor) {
    if (!actor) return { x: 640, y: 420 };
    const cx = (Number(actor.x) || 0) + 190;
    const cy = (Number(actor.y) || 0) + 210;
    return { x: cx, y: cy };
  }

  window.__triggerTransformFx = function (kind, actor) {
    window.__ensureTfxAssets();
    const now = performance.now() / 1000;
    const pos = __getTfxActorCenter(actor);
    const isGreen = kind === 'super-keith';
    const streaks = [];
    for (let i = 0; i < 18; i++) {
      streaks.push({
        xOff: (Math.random() - 0.5) * 320,
        yStart: 180 + Math.random() * 140,
        speed: 850 + Math.random() * 750,
        w: 6 + Math.random() * 14,
        h: 70 + Math.random() * 120,
        delay: Math.random() * 0.14,
        white: i % 3 === 0,
      });
    }
    window.__activeTransformFx.push({
      kind,
      isGreen,
      x: pos.x,
      y: pos.y,
      startTime: now,
      duration: 0.72,
      streaks,
    });
    window.__tfxFlash = { color: isGreen ? '#4ADE80' : '#FFD838', startTime: now, duration: 0.42 };
    window.__tfxShake = { startTime: now, duration: 0.36, mag: isMobileDevice ? 9 : 14 };
    window.__tfxZoomBump = { startTime: now, duration: 0.48, amount: 0.11 };
  };

  window.__resetTransformFx = function () {
    window.__activeTransformFx = [];
    window.__tfxFlash = null;
    window.__tfxShake = null;
    window.__tfxZoomBump = null;
  };

  window.__getTfxZoomBump = function (now) {
    const z = window.__tfxZoomBump;
    if (!z) return 0;
    const t = (now - z.startTime) / z.duration;
    if (t >= 1 || t < 0) { window.__tfxZoomBump = null; return 0; }
    const ease = 1 - t;
    return z.amount * ease * ease;
  };

  window.__getTfxShake = function (now) {
    const s = window.__tfxShake;
    if (!s) return { x: 0, y: 0 };
    const t = (now - s.startTime) / s.duration;
    if (t >= 1 || t < 0) { window.__tfxShake = null; return { x: 0, y: 0 }; }
    const amp = s.mag * (1 - t) * (1 - t);
    return { x: Math.sin(now * 95) * amp, y: Math.cos(now * 112) * amp };
  };

  window.__drawSuperKeithAura = function (targetCtx, actor, now) {
    const a = window.__ensureTfxAssets();
    const pos = __getTfxActorCenter(actor);
    const pulse = 1 + Math.sin(now * 7.5) * 0.08;
    const sz = 490 * pulse;
    targetCtx.save();
    targetCtx.globalCompositeOperation = 'lighter';
    targetCtx.globalAlpha = 0.55 + Math.sin(now * 11) * 0.1;
    targetCtx.drawImage(a.greenGlow, pos.x - sz / 2, pos.y - sz / 2 - 20, sz, sz);
    targetCtx.restore();
  };

  window.__drawTransformBuildup = function (targetCtx, actor, brightness, now) {
    if (!actor || brightness <= 1.01) return;
    const a = window.__ensureTfxAssets();
    const p = Math.max(0, Math.min(1, (brightness - 1) / 99));
    const pos = __getTfxActorCenter(actor);
    const beamW = 90 + p * 220;
    const glowSz = 300 + p * 320;
    targetCtx.save();
    targetCtx.globalCompositeOperation = 'lighter';
    targetCtx.globalAlpha = 0.18 + p * 0.65;
    targetCtx.drawImage(a.goldPillar, pos.x - beamW / 2, pos.y - 900, beamW, 1180);
    targetCtx.drawImage(a.goldGlow, pos.x - glowSz / 2, pos.y - glowSz / 2, glowSz, glowSz);
    targetCtx.restore();
    // Thin vertical charge streaks
    targetCtx.save();
    targetCtx.globalCompositeOperation = 'lighter';
    targetCtx.fillStyle = '#FFF5B8';
    targetCtx.globalAlpha = 0.12 + p * 0.55;
    for (let i = 0; i < 6; i++) {
      const phase = ((now * (2.5 + i * 0.4) + i * 0.37) % 1);
      const sx = pos.x + Math.sin(i * 2.1 + now * 4) * (95 * (1 - p * 0.3));
      const sy = pos.y + 180 - phase * 420;
      targetCtx.fillRect(sx - 2, sy, 4 + p * 4, 34 + p * 45);
    }
    targetCtx.restore();
  };

  window.__drawTransformFxWorld = function (targetCtx, now, layer) {
    const list = window.__activeTransformFx;
    if (!list || list.length === 0) return;
    const a = window.__ensureTfxAssets();
    for (let i = list.length - 1; i >= 0; i--) {
      const fx = list[i];
      const elapsed = now - fx.startTime;
      const t = elapsed / fx.duration;
      if (t >= 1 || t < 0) {
        if (layer === 'front') list.splice(i, 1);
        continue;
      }
      const fade = 1 - t;
      if (layer === 'behind') {
        const beamW = (180 + (1 - fade) * 160) * fade + 40;
        targetCtx.save();
        targetCtx.globalCompositeOperation = 'lighter';
        targetCtx.globalAlpha = Math.max(0, fade * fade * 0.92);
        targetCtx.drawImage(fx.isGreen ? a.greenPillar : a.goldPillar, fx.x - beamW / 2, fx.y - 1050, beamW, 1380);
        targetCtx.restore();
      } else {
        // Expanding shockwave ring
        const ringSz = 120 + Math.pow(t, 0.55) * 920;
        targetCtx.save();
        targetCtx.globalCompositeOperation = 'lighter';
        targetCtx.globalAlpha = Math.max(0, fade * 0.9);
        targetCtx.drawImage(fx.isGreen ? a.greenRing : a.goldRing, fx.x - ringSz / 2, fx.y - ringSz / 2, ringSz, ringSz);
        targetCtx.restore();

        // Sharp geometric energy streaks (no blur, 2 fill passes total)
        targetCtx.save();
        targetCtx.globalCompositeOperation = 'lighter';
        targetCtx.globalAlpha = Math.max(0, fade * 0.85);
        targetCtx.fillStyle = fx.isGreen ? '#4ADE80' : '#FFD838';
        targetCtx.beginPath();
        for (const s of fx.streaks) {
          if (s.white || elapsed < s.delay) continue;
          const st = elapsed - s.delay;
          const sy = fx.y + s.yStart - st * s.speed;
          const sx = fx.x + s.xOff;
          targetCtx.moveTo(sx, sy - s.h);
          targetCtx.lineTo(sx - s.w * 0.5, sy);
          targetCtx.lineTo(sx + s.w * 0.5, sy);
        }
        targetCtx.fill();

        targetCtx.fillStyle = '#FFFFFF';
        targetCtx.beginPath();
        for (const s of fx.streaks) {
          if (!s.white || elapsed < s.delay) continue;
          const st = elapsed - s.delay;
          const sy = fx.y + s.yStart - st * s.speed;
          const sx = fx.x + s.xOff;
          targetCtx.moveTo(sx, sy - s.h);
          targetCtx.lineTo(sx - s.w * 0.5, sy);
          targetCtx.lineTo(sx + s.w * 0.5, sy);
        }
        targetCtx.fill();
        targetCtx.restore();
      }
    }
  };

  window.__drawTransformFxScreen = function (targetCtx, now) {
    const f = window.__tfxFlash;
    if (!f) return;
    const elapsed = now - f.startTime;
    const t = elapsed / f.duration;
    if (t >= 1 || t < 0) { window.__tfxFlash = null; return; }
    targetCtx.save();
    if (elapsed < 0.045) {
      targetCtx.fillStyle = '#FFFFFF';
      targetCtx.globalAlpha = 0.88;
    } else {
      const fade = 1 - t;
      targetCtx.fillStyle = f.color;
      targetCtx.globalAlpha = fade * fade * 0.42;
    }
    targetCtx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    targetCtx.restore();
  };
  // === END ZERO-LAG PRE-BAKED TRANSFORMATION FX ===

  function renderWorld(dt) {
    camera.update(dt);
    const __tfxNow = performance.now() / 1000;
    const __tfxZoom = window.__getTfxZoomBump ? window.__getTfxZoomBump(__tfxNow) : 0;
    const __tfxShake = window.__getTfxShake ? window.__getTfxShake(__tfxNow) : { x: 0, y: 0 };

    ctx.fillStyle = '#1b1528';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const flipWorld = Boolean(prefs.upsideDown) && !(fpReturnMode === 'online' && onlineSession) && (gameState === 'playing' || gameState === 'countdown' || gameState === 'paused');
    ctx.save();
    ctx.translate(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
    const __tfxZ = camera.drawZoom + __tfxZoom;
    ctx.scale(flipWorld ? -__tfxZ : __tfxZ, flipWorld ? -__tfxZ : __tfxZ);
    ctx.translate(-CANVAS_WIDTH / 2, -CANVAS_HEIGHT / 2);

    const stg = loadedStages.get(activeStageId);
    const activeComposite = (stg && stg.composite) ? stg.composite : baseStageComposite;
    const usingPhillyStage = Boolean(stg?.stageRenderer?.hasVisualAssets);
    const usingBaseStage = !usingPhillyStage && activeComposite === baseStageComposite;

    if (usingPhillyStage) {
      stg.stageRenderer.draw(ctx, camera.scrollX, camera.scrollY, performance.now() / 1000);
    } else {
      const compScale = activeComposite._bakeScale || stageBakeScale;
      ctx.drawImage(
        activeComposite,
        Math.round(-600 - camera.scrollX * 0.9),
        Math.round(-350 - camera.scrollY * 0.9),
        Math.round(activeComposite.width / compScale),
        Math.round(activeComposite.height / compScale)
      );
    }

    ctx.save();
    ctx.translate(Math.round(-camera.scrollX + __tfxShake.x), Math.round(-camera.scrollY + __tfxShake.y));
    if (girlfriend) girlfriend.draw(ctx);
    if (opponentChar && activeOpponentId === 'super-keith' && window.__drawSuperKeithAura) window.__drawSuperKeithAura(ctx, opponentChar, __tfxNow);
    if (window.__drawTransformFxWorld) window.__drawTransformFxWorld(ctx, __tfxNow, 'behind');
    if (opponentChar) opponentChar.draw(ctx);
    if (opponentPartner) opponentPartner.draw(ctx);
    if (boyfriendPartner) boyfriendPartner.draw(ctx);
    if (activePlayerId === 'super-bf') {
      let auraCanvas = window.__superBfAuraCanvas;
      if (!auraCanvas) {
        auraCanvas = document.createElement('canvas');
        auraCanvas.width = 512;
        auraCanvas.height = 512;
        const actx = auraCanvas.getContext('2d');
        const g = actx.createRadialGradient(256, 256, 30, 256, 256, 250);
        g.addColorStop(0, 'rgba(255, 232, 96, 0.36)');
        g.addColorStop(0.55, 'rgba(255, 196, 28, 0.19)');
        g.addColorStop(1, 'rgba(255, 150, 0, 0)');
        actx.fillStyle = g;
        actx.fillRect(0, 0, 512, 512);
        window.__superBfAuraCanvas = auraCanvas;
      }
      const auraPulse = 0.88 + 0.12 * Math.sin(performance.now() * 0.0085);
      const auraX = boyfriend.anchorBottomCenter ? boyfriend.x : (boyfriend.x + 210);
      const auraY = boyfriend.anchorBottomCenter ? (boyfriend.y - 205) : (boyfriend.y + 205);
      const w = 460 * auraPulse;
      const h = 550 * auraPulse;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(auraCanvas, auraX - w * 0.5, auraY - h * 0.5, w, h);
      ctx.restore();
    }
    if (superBfBrightness > 1.01 && !superBfSwapped && window.__drawTransformBuildup) window.__drawTransformBuildup(ctx, boyfriend, superBfBrightness, __tfxNow);
    boyfriend.draw(ctx);
    if (window.__drawTransformFxWorld) window.__drawTransformFxWorld(ctx, __tfxNow, 'front');
    drawOnlineEmotesWorld();
    ctx.restore();

    if (usingBaseStage) {
      const lightScale = 1.15;
      drawStageLayer(stageLight, -180, -100, 0.9, false, lightScale, lightScale);
      drawStageLayer(stageLight, 1280, -100, 0.9, true, lightScale, lightScale);

      const curtainScaleX = fullCoverScale * 0.96;
      const curtainW = stageCurtains.width * curtainScaleX;
      const curtainX = CANVAS_WIDTH / 2 - curtainW / 2 + 150;
      drawStageLayer(stageCurtains, curtainX, -320, 1.3, false, curtainScaleX, 1.05);
    }

    ctx.restore();
    if (window.__drawTransformFxScreen) window.__drawTransformFxScreen(ctx, __tfxNow);
  }

  function renderGameOverScreen(dt, now) {
    hoverBoxes = [];
    gameOverState.timer += dt;

    if (!gameOverState.musicStarted && !gameOverState.confirmed && gameOverState.timer >= 1.8) {
      gameOverState.musicStarted = true;
      const loopBuffer = gameOverAudio[gameOverState.variant]?.loop || gameOverAudio.bf.loop;
      if (loopBuffer) playLoopBuffer(loopBuffer, 0, 0.65);
      if (boyfriend.animations.has('deathLoop')) {
        boyfriend.playAnim('deathLoop', true, false);
      }
    }

    if (gameOverState.confirmed) {
      gameOverState.confirmTimer -= dt;
      if (gameOverState.confirmTimer <= 0) {
        startSong({
          songId: activeSongMeta.id,
          diffName: activeDiffName,
          charVariation: activeCharVariation,
          returnMode: fpReturnMode,
        });
        return;
      }
    }

    boyfriend.update(dt, false, false);

    // Pure black background with subtle radial blue/crimson spotlight
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const grad = ctx.createRadialGradient(CANVAS_WIDTH / 2, 430, 40, CANVAS_WIDTH / 2, 430, 420);
    grad.addColorStop(0, gameOverState.confirmed ? 'rgba(49, 176, 209, 0.24)' : 'rgba(249, 57, 63, 0.20)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Draw player character centered on screen
    if (boyfriend.anchorBottomCenter) {
      boyfriend.draw(ctx, CANVAS_WIDTH / 2, 565, boyfriend.scale);
    } else if (boyfriend.currentAnim && boyfriend.currentAnim.frames[0]) {
      const f = boyfriend.currentAnim.frames[boyfriend.frameIndex] || boyfriend.currentAnim.frames[0];
      const w = f.frameWidth * boyfriend.scale;
      const h = f.frameHeight * boyfriend.scale;
      boyfriend.draw(ctx, CANVAS_WIDTH / 2 - w / 2, 565 - h, boyfriend.scale);
    }

    alphabetRenderer.drawText(ctx, 'GAME OVER', CANVAS_WIDTH / 2, 68, {
      scale: 0.92,
      align: 'center',
      timeNow: now,
      fallbackColor: '#F9393F',
    });

    ctx.textAlign = 'center';
    ctx.font = 'bold 20px "VCR OSD Mono", "Segoe UI", sans-serif';
    drawShadowText(
      `${activeSongMeta.title.toUpperCase()} [${activeDiffName.toUpperCase()}] - SCORE: ${score}`,
      CANVAS_WIDTH / 2,
      168,
      '#94A3B8',
      2
    );

    if (!gameOverState.confirmed) {
      const pulse = 0.85 + Math.sin(now / 180) * 0.15;
      if (fpReturnMode === 'online') {
        hoverBoxes.push({ x: CANVAS_WIDTH / 2 - 250, y: 590, w: 500, h: 52, action: 'exit' });
        drawRoundedRect(CANVAS_WIDTH / 2 - 250, 590, 500, 52, 10);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.15)';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
        ctx.stroke();
        ctx.font = 'bold 20px "VCR OSD Mono", "Segoe UI", sans-serif';
        drawShadowText('RETURN TO LOBBY (ENTER)', CANVAS_WIDTH / 2, 623, '#38BDF8', 2);
      } else {
        hoverBoxes.push({ x: CANVAS_WIDTH / 2 - 260, y: 590, w: 245, h: 52, action: 'retry' });
        hoverBoxes.push({ x: CANVAS_WIDTH / 2 + 15, y: 590, w: 245, h: 52, action: 'exit' });

        drawRoundedRect(CANVAS_WIDTH / 2 - 260, 590, 245, 52, 10);
        ctx.fillStyle = 'rgba(18, 250, 5, 0.15)';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = `rgba(18, 250, 5, ${pulse})`;
        ctx.stroke();
        ctx.font = 'bold 20px "VCR OSD Mono", "Segoe UI", sans-serif';
        drawShadowText('RETRY (ENTER)', CANVAS_WIDTH / 2 - 137, 623, '#12FA05', 2);

        drawRoundedRect(CANVAS_WIDTH / 2 + 15, 590, 245, 52, 10);
        ctx.fillStyle = 'rgba(249, 57, 63, 0.15)';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#F9393F';
        ctx.stroke();
        drawShadowText('EXIT (ESC)', CANVAS_WIDTH / 2 + 137, 623, '#F9393F', 2);
      }
    } else {
      ctx.font = 'bold 26px "VCR OSD Mono", "Segoe UI", sans-serif';
      drawShadowText('RETRYING...', CANVAS_WIDTH / 2, 625, '#38BDF8', 2);
    }
  }

  function renderLoadingScreen(now) {
    hoverBoxes = [];
    const isPico = activeCharVariation === 'pico';

    ctx.fillStyle = '#0B0A14';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.save();
    ctx.fillStyle = isPico ? 'rgba(163, 230, 53, 0.08)' : 'rgba(255, 216, 56, 0.08)';
    ctx.beginPath();
    ctx.moveTo(0, CANVAS_HEIGHT);
    ctx.lineTo(520, 0);
    ctx.lineTo(760, 0);
    ctx.lineTo(240, CANVAS_HEIGHT);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const iconKey = isPico ? 'pico-playable' : 'boyfriend';
    const pulse = 1.0 + Math.sin(now / 140) * 0.06;
    drawHealthIcon(iconKey, CANVAS_WIDTH / 2, 225, 1.15 * pulse, true, false);

    alphabetRenderer.drawText(ctx, loadState.songTitle, CANVAS_WIDTH / 2, 305, {
      scale: 0.78,
      align: 'center',
      timeNow: now,
      fallbackColor: '#FFFFFF',
    });

    ctx.textAlign = 'center';
    ctx.font = 'bold 22px "VCR OSD Mono", "Segoe UI", sans-serif';
    drawShadowText(
      `${loadState.diffLabel} - CHAR: ${loadState.charLabel}`,
      CANVAS_WIDTH / 2,
      395,
      isPico ? '#A3E635' : '#38BDF8',
      2
    );

    const barW = 680;
    const barH = 26;
    const barX = (CANVAS_WIDTH - barW) / 2;
    const barY = 445;

    drawRoundedRect(barX - 4, barY - 4, barW + 8, barH + 8, 12);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = loadState.lockInReady ? '#12FA05' : (isPico ? '#A3E635' : '#FFD838');
    ctx.stroke();

    const fillRatio = loadState.lockInReady
      ? Math.max(0, Math.min(1, loadState.lockInTimer))
      : Math.max(0.05, Math.min(1, loadState.progress));

    drawRoundedRect(barX, barY, barW * fillRatio, barH, 8);
    ctx.fillStyle = loadState.lockInReady ? '#12FA05' : (isPico ? '#A3E635' : '#FFD838');
    ctx.fill();

    ctx.font = 'bold 24px "VCR OSD Mono", "Segoe UI", sans-serif';
    const statusLabel = loadState.lockInReady
      ? `LOCK IN! STARTING IN ${loadState.lockInTimer.toFixed(1)}S...`
      : loadState.stepText;
    drawShadowText(statusLabel, CANVAS_WIDTH / 2, 515, loadState.lockInReady ? '#12FA05' : '#FFFFFF', 2);
  }

  function renderCountdownPopup() {
    if (!countdownState.active || countdownState.popupAlpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = countdownState.popupAlpha;
    ctx.translate(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 40);
    ctx.scale(countdownState.popupScale, countdownState.popupScale);

    if (countdownState.popupImg) {
      const img = countdownState.popupImg;
      const s = 0.88;
      ctx.drawImage(img, (-img.width * s) / 2, (-img.height * s) / 2, img.width * s, img.height * s);
    } else if (countdownState.popupText) {
      const colors = { '3': '#38BDF8', 'READY?': '#FACC15', 'SET!': '#FB923C', 'GO!': '#12FA05' };
      ctx.textAlign = 'center';
      ctx.font = 'bold 92px "VCR OSD Mono", "Segoe UI", sans-serif';
      drawShadowText(countdownState.popupText, 0, 28, colors[countdownState.popupText] || '#FFFFFF', 5);
    }

    ctx.restore();
  }

  function renderTitleScreen(now) {
    hoverBoxes = [{ x: 0, y: 0, w: CANVAS_WIDTH, h: CANVAS_HEIGHT, index: 0 }];
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const gfFrames = getAtlasAnimFramesMulti(gfTitleAtlas, ['gfDance', 'GF Dancing']);
    if (gfFrames.length > 0) {
      const gfIdx = Math.floor((now / 1000) * 24) % gfFrames.length;
      drawSparrowFrame(ctx, gfTitleAtlas, gfFrames[gfIdx], 530, 50, { scale: 0.95 });
    } else if (girlfriend) {
      girlfriend.draw(ctx, 560, 60, 0.95);
    }

    const logoFrames = getAtlasAnimFramesMulti(logoAtlas, ['logo bumpin', 'logo']);
    if (logoFrames.length > 0) {
      const beatProgress = (now % 588) / 588;
      const logoIdx = Math.min(logoFrames.length - 1, Math.floor(beatProgress * logoFrames.length));
      drawSparrowFrame(ctx, logoAtlas, logoFrames[logoIdx], -40, -35, { scale: 0.95 });
    }

    const enterFrames = getAtlasAnimFramesMulti(titleEnterAtlas, [
      titleEntered ? 'ENTER PRESSED' : 'Press Enter to Begin',
      'Press Enter',
      'titleEnter',
    ]);
    if (enterFrames.length > 0) {
      const idx = Math.floor((now / 1000) * 24) % enterFrames.length;
      drawSparrowFrame(ctx, titleEnterAtlas, enterFrames[idx], 130, 585, { scale: 0.92 });
    } else {
      alphabetRenderer.drawText(ctx, 'PRESS ENTER TO BEGIN', CANVAS_WIDTH / 2, 595, {
        scale: 0.72,
        align: 'center',
        timeNow: now,
      });
    }

    ctx.save();
    ctx.textAlign = 'right';
    ctx.font = 'bold 16px "Quantico", "VCR OSD Mono", sans-serif';
    drawShadowText('POWERED BY MF ENGINE v1.0', CANVAS_WIDTH - 20, CANVAS_HEIGHT - 16, '#94A3B8', 2);
    ctx.restore();
  }

  function renderMainMenu(dt, now) {
    hoverBoxes = [];
    if (menuConfirmTimer > 0) menuConfirmTimer = Math.max(0, menuConfirmTimer - dt);

    const targetBgScrollY = (menuSelection - (menuButtonSets.length - 1) / 2) * 44;
    menuBgScrollY += (targetBgScrollY - menuBgScrollY) * Math.min(1, dt * 7.5);

    const bgImg = (menuConfirmTimer > 0 && Math.floor(now / 60) % 2 === 0 && menuBgMagentaImg)
      ? menuBgMagentaImg
      : (menuBgImg || stageBack);

    ctx.drawImage(bgImg, -56, -56 - menuBgScrollY, CANVAS_WIDTH + 112, CANVAS_HEIGHT + 112);

    menuButtonSets.forEach((btn, idx) => {
      const selected = menuSelection === idx;
      const y = 30 + idx * 170;
      const boxW = 620;
      const boxH = 135;
      const boxX = (CANVAS_WIDTH - boxW) / 2;
      hoverBoxes.push({ x: boxX, y, w: boxW, h: boxH, index: idx });

      const frames = selected ? btn.selected : btn.idle;
      if (btn.atlas && frames.length > 0) {
        const frame = frames[Math.floor((now / 1000) * 24) % frames.length];
        drawSparrowFrame(ctx, btn.atlas, frame, CANVAS_WIDTH / 2, y + boxH / 2, {
          scale: selected ? (btn.selectedScale ?? 0.82) : (btn.idleScale ?? 0.78),
          center: true,
        });
      } else {
        alphabetRenderer.drawText(ctx, btn.label, CANVAS_WIDTH / 2, y + 32, {
          scale: selected ? 1.0 : 0.85,
          align: 'center',
          timeNow: now,
          fallbackColor: selected ? '#FACC15' : '#FFFFFF',
        });
      }
    });

    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = 'bold 16px "VCR OSD Mono", "Segoe UI", sans-serif';
    drawShadowText('MF ENGINE v1.0  •  V-SLICE + PSYCH WEB ENGINE', 16, CANVAS_HEIGHT - 16, '#FFFFFF', 2);
    ctx.restore();
  }

  function drawOnlinePlayerCard(player, sideLabel, cardX, cardY) {
    const cardW = 295;
    const cardH = 104;
    ctx.save();
    drawRoundedRect(cardX, cardY, cardW, cardH, 12);
    ctx.fillStyle = 'rgba(12, 15, 26, 0.78)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = player?.lobbyReady ? '#12FA05' : 'rgba(148, 163, 184, 0.45)';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = 'bold 20px "VCR OSD Mono", "Segoe UI", sans-serif';
    if (!player) {
      drawShadowText('WAITING FOR PLAYER...', cardX + 16, cardY + 34, '#94A3B8', 2);
      ctx.font = '16px "5by7", "VCR OSD Mono", sans-serif';
      drawShadowText(`SIDE: ${sideLabel}`, cardX + 16, cardY + 62, '#CBD5E1', 2);
      ctx.font = 'bold 18px "VCR OSD Mono", sans-serif';
      drawShadowText('EMPTY SLOT', cardX + 16, cardY + 88, '#FACC15', 2);
      ctx.restore();
      return;
    }

    const skinName = onlineSkinLabels[player.skin] || 'BF';
    drawShadowText(`${player.username} - ${skinName}`, cardX + 16, cardY + 32, '#FFFFFF', 2);
    ctx.font = '16px "5by7", "VCR OSD Mono", sans-serif';
    drawShadowText(`SIDE: ${sideLabel}  |  PING: LIVE`, cardX + 16, cardY + 58, '#38BDF8', 2);
    ctx.font = 'bold 20px "VCR OSD Mono", sans-serif';
    drawShadowText(
      player.lobbyReady ? 'READY' : 'NOT READY',
      cardX + 16,
      cardY + 88,
      player.lobbyReady ? '#12FA05' : '#F9393F',
      2
    );
    ctx.restore();
  }

  function renderOnlineMenu(dt, now) {
    hoverBoxes = [];
    onlineLobbyBeatTimer += dt;
    if (onlineLobbyBeatTimer >= 0.5) {
      onlineLobbyBeatTimer -= 0.5;
      if (girlfriend) girlfriend.dance(false);
      if (boyfriend) boyfriend.dance(false);
      if (boyfriendPartner) boyfriendPartner.dance(false);
      if (opponentChar) opponentChar.dance(false);
      if (opponentPartner) opponentPartner.dance(false);
    }
    if (girlfriend) girlfriend.update(dt, false);
    if (boyfriend) boyfriend.update(dt, false);
    if (boyfriendPartner) boyfriendPartner.update(dt, false);
    if (opponentChar) opponentChar.update(dt, false);
    if (opponentPartner) opponentPartner.update(dt, false);

    renderWorld(dt);

    if (!onlineSession || !onlineLobbyData) {
      if (menuBgImg) {
        ctx.drawImage(menuBgImg, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        ctx.fillStyle = 'rgba(10, 12, 24, 0.35)';
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      } else {
        ctx.fillStyle = 'rgba(5, 8, 18, 0.42)';
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      }
      return;
    }

    const norm = getNormalizedOnlinePlayers(onlineLobbyData);
    const mode = onlineLobbyData.mode || '1v1';
    const left0 = norm.find((p) => p.side === 'opponent' && p.slot === 0) || null;
    const left1 = norm.find((p) => p.side === 'opponent' && p.slot === 1) || null;
    const right0 = norm.find((p) => p.side === 'player' && p.slot === 0) || null;
    const right1 = norm.find((p) => p.side === 'player' && p.slot === 1) || null;

    drawOnlinePlayerCard(left0, 'LEFT 1', 24, 118);
    if (mode === '2v1' || mode === '2v2') {
      drawOnlinePlayerCard(left1, 'LEFT 2', 24, 234);
    }
    drawOnlinePlayerCard(right0, 'RIGHT 1', 336, 118);
    if (mode === '1v2' || mode === '2v2') {
      drawOnlinePlayerCard(right1, 'RIGHT 2', 336, 234);
    }

    ctx.save();
    drawRoundedRect(24, 22, 470, 82, 12);
    ctx.fillStyle = 'rgba(10, 12, 22, 0.82)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#38BDF8';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = 'bold 24px "VCR OSD Mono", sans-serif';
    drawShadowText(`ROOM CODE: ${onlineSession.lobbyId}`, 42, 54, '#7DD3FC', 2);
    ctx.font = 'bold 18px "VCR OSD Mono", sans-serif';
    drawShadowText(getOnlineSongLabel(onlineLobbyData.songId, onlineLobbyData.diffName), 42, 84, '#FACC15', 2);
    ctx.restore();
    void now;
  }
  let lastStoryRenderTime = performance.now();
  let smoothStoryWeekFloat = 0;
  let smoothStoryDiffScale = 1.0;
  let prevStoryDiffIdx = -1;

  function renderStoryMenu(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastStoryRenderTime) / 1000));
    lastStoryRenderTime = now;
    const lerpFactor = Math.min(1, dt * 14);
    smoothStoryWeekFloat += (storyWeekIdx - smoothStoryWeekFloat) * lerpFactor;

    if (prevStoryDiffIdx !== storyDiffIdx) {
      prevStoryDiffIdx = storyDiffIdx;
      smoothStoryDiffScale = 1.24;
    }
    smoothStoryDiffScale += (1.0 - smoothStoryDiffScale) * Math.min(1, dt * 16);

    hoverBoxes = [];
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const curWeek = STORY_WEEKS[storyWeekIdx];
    const diffNames = ['EASY', 'NORMAL', 'HARD'];
    const diffColors = ['#12FA05', '#00FFFF', '#F9393F'];

    ctx.fillStyle = '#F9CF51';
    ctx.fillRect(0, 56, CANVAS_WIDTH, 386);

    const charPrefixes = [
      { prefix: 'M_Dad', x: 310, y: 255, scale: 0.55 },
      { prefix: 'M_BF', x: 640, y: 265, scale: 0.58 },
      { prefix: 'M_GF', x: 965, y: 255, scale: 0.55 },
    ];
    charPrefixes.forEach((c) => {
      const frames = getAtlasAnimFrames(storyCharsAtlas, c.prefix);
      if (frames.length > 0) {
        const f = frames[Math.floor((now / 1000) * 24) % frames.length];
        drawSparrowFrame(ctx, storyCharsAtlas, f, c.x, c.y, { scale: c.scale, center: true });
      }
    });

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, CANVAS_WIDTH, 56);
    ctx.font = 'bold 28px "VCR OSD Mono", "Segoe UI", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.fillText(`WEEK SCORE: ${storyWeekScore}`, 24, 38);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(curWeek.title, CANVAS_WIDTH - 24, 38);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 442, CANVAS_WIDTH, CANVAS_HEIGHT - 442);
    ctx.clip();

    STORY_WEEKS.forEach((wk, idx) => {
      const offset = idx - smoothStoryWeekFloat;
      const y = 485 + offset * 95;
      if (y < 410 || y > CANVAS_HEIGHT + 20) return;

      const dist = Math.abs(offset);
      const selected = idx === storyWeekIdx;
      const itemAlpha = Math.max(0.28, 1.0 - Math.min(1, dist) * 0.58);
      const itemScale = 1.0 - Math.min(1, dist) * 0.08;

      hoverBoxes.push({ x: 380, y: y - 10, w: 520, h: 80, action: 'week', index: idx });

      ctx.save();
      ctx.globalAlpha = itemAlpha;
      const wImg = weekImages[wk.id];
      if (wImg) {
        const w = wImg.width * 0.92 * itemScale;
        const h = wImg.height * 0.92 * itemScale;
        ctx.drawImage(wImg, CANVAS_WIDTH / 2 - w / 2, y + (wImg.height * 0.92 - h) / 2, w, h);
      } else {
        alphabetRenderer.drawText(ctx, wk.id.toUpperCase(), CANVAS_WIDTH / 2, y + 10, {
          scale: 0.78 * itemScale,
          align: 'center',
          timeNow: now,
          fallbackColor: selected ? '#FFD838' : '#FFFFFF',
        });
      }
      ctx.restore();
    });
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.font = 'bold 26px "VCR OSD Mono", "Segoe UI", sans-serif';
    ctx.fillStyle = '#E55777';
    ctx.fillText('TRACKS', 190, 495);

    ctx.font = 'bold 21px "VCR OSD Mono", "Segoe UI", sans-serif';
    ctx.fillStyle = '#E55777';
    curWeek.tracks.forEach((trackId, i) => {
      const meta = SONG_CATALOG.find((s) => s.id === trackId);
      const label = meta ? meta.title.toUpperCase() : trackId.toUpperCase();
      ctx.fillText(label, 190, 535 + i * 32);
    });

    const diffX = 1075;
    const diffY = 530;
    hoverBoxes.push({ x: diffX - 150, y: diffY - 35, w: 55, h: 70, action: 'diffLeft' });
    hoverBoxes.push({ x: diffX + 95, y: diffY - 35, w: 55, h: 70, action: 'diffRight' });

    const leftArrow = getAtlasAnimFrames(storyUiAtlas, 'arrow left')[0];
    const rightArrow = getAtlasAnimFrames(storyUiAtlas, 'arrow right')[0];
    const hasStoryHell = (STORY_WEEKS[storyWeekIdx]?.tracks || []).includes('dadbattle');
    const maxStoryDiffs = hasStoryHell ? 4 : 3;
    if (storyDiffIdx >= maxStoryDiffs) storyDiffIdx = maxStoryDiffs - 1;
    const storyDiffImgs = [storyDiffEasyImg, storyDiffNormalImg, storyDiffHardImg, storyDiffHellImg];
    const storyDiffLabels = ['EASY', 'NORMAL', 'HARD', 'HELL'];
    const storyDiffFallbackColors = ['#12FA05', '#FFFF00', '#FF0000', '#9E003D'];
    const activeDiffImg = storyDiffImgs[storyDiffIdx];

    if (leftArrow) drawSparrowFrame(ctx, storyUiAtlas, leftArrow, diffX - 135, diffY, { center: true });
    if (rightArrow) drawSparrowFrame(ctx, storyUiAtlas, rightArrow, diffX + 135, diffY, { center: true });

    ctx.save();
    ctx.translate(diffX, diffY);
    ctx.scale(smoothStoryDiffScale, smoothStoryDiffScale);
    if (activeDiffImg && activeDiffImg.width > 4) {
      const targetH = 56;
      const scale = targetH / activeDiffImg.height;
      const dw = activeDiffImg.width * scale;
      const dh = targetH;
      ctx.drawImage(activeDiffImg, -dw / 2, -dh / 2, dw, dh);
    } else {
      ctx.font = 'bold 34px "VCR OSD Mono", "Segoe UI", sans-serif';
      ctx.fillStyle = storyDiffFallbackColors[storyDiffIdx] || '#FFFFFF';
      ctx.fillText(storyDiffLabels[storyDiffIdx] || 'HARD', 0, 12);
    }
    ctx.restore();

    hoverBoxes.push({ x: 1110, y: 656, w: 146, h: 44, action: 'back' });
    drawRoundedRect(1110, 656, 146, 44, 10);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    ctx.strokeStyle = '#FFF';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = 'bold 18px "VCR OSD Mono", "Segoe UI", sans-serif';
    ctx.fillStyle = '#FFF';
    ctx.fillText('BACK (ESC)', 1183, 685);
  }

  const __bofDjCanvasCache = new WeakMap();
  let __bofDjAnimateRenderer = null;
  function getActiveDjAnimateRenderer() {
    if (fpPlayableChar !== 'bof' || !djAnimateRenderer || !fpDjSpriteImg) return djAnimateRenderer;
    if (!__bofDjAnimateRenderer) {
      const recolored = getBofRecoloredDjSource(fpDjSpriteImg);
      if (recolored && recolored !== fpDjSpriteImg) {
        __bofDjAnimateRenderer = new AnimateAtlasRenderer(fpDjAnimJson, fpDjSpriteJson, recolored);
      }
    }
    return __bofDjAnimateRenderer || djAnimateRenderer;
  }

  const __bofDjAtlasCache = new WeakMap();
  function getBofRecoloredDjAtlas(atlas) {
    const srcImg = atlas?.img || atlas?.image || atlas?.spritemap; if (!atlas || !srcImg) return atlas;
    if (__bofDjAtlasCache.has(atlas)) return __bofDjAtlasCache.get(atlas);
    const recoloredImg = getBofRecoloredDjSource(srcImg);
    if (!recoloredImg || recoloredImg === srcImg) return atlas;
    const cloned = { ...atlas, ...(atlas.img ? { img: recoloredImg } : {}), ...(atlas.image ? { image: recoloredImg } : {}), ...(atlas.spritemap ? { spritemap: recoloredImg } : {}) };
    __bofDjAtlasCache.set(atlas, cloned);
    return cloned;
  }
  function getBofRecoloredDjSource(img) {
    if (!img) return img;
    const w = img.naturalWidth || img.width || 0;
    const h = img.naturalHeight || img.height || 0;
    if (!w || !h) return img;
    if (__bofDjCanvasCache.has(img)) return __bofDjCanvasCache.get(img);
    try {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const cctx = c.getContext('2d');
      cctx.drawImage(img, 0, 0);
      const imgData = cctx.getImageData(0, 0, w, h);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 10) continue;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        // Target BF's cyan/blue hair & cap-strap pixels without touching skin, red hat, or turntables
        if (b > 115 && (b - r) > 38 && b >= g) {
          d[i]     = Math.min(255, Math.round(r * 0.45 + b * 0.62));
          d[i + 1] = Math.max(0,   Math.round(g * 0.28));
          d[i + 2] = Math.min(255, Math.round(b * 0.96 + 12));
        }
      }
      cctx.putImageData(imgData, 0, 0);
      __bofDjCanvasCache.set(img, c);
      return c;
    } catch {
      return img;
    }
  }
  function renderFreeplayScreen(dt, now) {
    hoverBoxes = [];
    if (fpCharSwitchFlash > 0) fpCharSwitchFlash = Math.max(0, fpCharSwitchFlash - dt * 2.8);

    const isPicoMode = fpPlayableChar === 'pico';
    const list = getFilteredFreeplayItems();
    if (fpSelected >= list.length) fpSelected = 0;
    fpSelectedFloat += (fpSelected - fpSelectedFloat) * Math.min(1, dt * 12);

    const curItem = list[fpSelected] || list[0];
    const curDiff = getEffectiveFreeplayDiff(curItem, FREEPLAY_DIFFS[fpDiffIdx]);
    const scoreKey = getFreeplayScoreKey(curItem, curDiff, isPicoMode);
    const saved = cachedScores[scoreKey] || { score: 0, accuracy: 0 };

    fpLerpScore += (saved.score - fpLerpScore) * Math.min(1, dt * 10);
    fpLerpCompletion += (saved.accuracy - fpLerpCompletion) * Math.min(1, dt * 10);

    ctx.drawImage(isPicoMode ? fpCardCanvasPico : fpCardCanvasBf, 0, 0);

    const drawTiledMarquee = (img, y, speedPx) => {
      if (!img || img.width <= 4) return;
      const w = img.width;
      const h = img.height;
      const offset = ((now / 1000) * speedPx) % w;
      for (let x = -w - offset; x < 500; x += w) {
        ctx.drawImage(img, x, y, w, h);
      }
    };

    // Clip weapon blueprints to the yellow left panel so they sit above yellow and behind the dark cutout
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(475, 0);
    ctx.lineTo(355, CANVAS_HEIGHT);
    ctx.lineTo(0, CANVAS_HEIGHT);
    ctx.closePath();
    ctx.clip();
    ctx.globalAlpha = 0.85;
    drawTiledMarquee(fpTopLoopImg, 185, 36);
    drawTiledMarquee(fpMiddleLoopImg, 275, -48);
    drawTiledMarquee(fpLowerLoopImg, 365, 32);
    ctx.restore();

    if (!isPicoMode && getActiveDjAnimateRenderer().valid) {
      getActiveDjAnimateRenderer().drawAtBottomCenter(ctx, 215, 718, 435, now / 1000);
    } else if (isPicoMode && loadedCharCache.has('pico')) {
      const pCache = loadedCharCache.get('pico');
      const idleFrames = getAtlasAnimFrames(pCache.atlas, 'Pico Idle Dance');
      if (idleFrames.length > 0) {
        const f = idleFrames[Math.floor((now / 1000) * 24) % idleFrames.length];
        drawSparrowFrame(ctx, pCache.atlas, f, 215, 495, { scale: 0.98, flipX: false, center: true });
      }
    } else {
      boyfriend.draw(ctx, 40, 260, 0.95);
    }

    const diffColors = {
      easy: '#12FA05',
      normal: '#00FFFF',
      hard: '#F9393F',
      erect: '#FF2E93',
      nightmare: '#A855F7',
    };
    const diffX = 240;
    const diffY = 122;

    hoverBoxes.push({ x: diffX - 185, y: diffY - 32, w: 60, h: 64, action: 'diffLeft' });
    hoverBoxes.push({ x: diffX + 125, y: diffY - 32, w: 60, h: 64, action: 'diffRight' });

    const starCount = fpStarsImg ? Math.min(15, fpDifficultyRating) : 0;
    const starSize = 14;
    const starGap = 2;
    const starsWidth = starCount * starSize + Math.max(0, starCount - 1) * starGap;
    const startX = diffX - starsWidth / 2;
    const starY = diffY + 45;

    if (starCount > 0 && fpDifficultyRating >= 2) {
      const firstStarCenterX = startX + starSize / 2;
      const flameScale = 0.15;
      if (diffFlameAtlas && diffFlameAtlas.frames.length > 0) {
        const ff = diffFlameAtlas.frames[Math.floor((now / 1000) * 24) % diffFlameAtlas.frames.length];
        drawSparrowFrame(ctx, diffFlameAtlas, ff, firstStarCenterX, starY + starSize / 2, {
          scale: flameScale,
          center: true,
        });
      } else if (diffFlameImg) {
        const flameW = diffFlameImg.width * flameScale;
        const flameH = diffFlameImg.height * flameScale;
        ctx.drawImage(diffFlameImg, firstStarCenterX - flameW / 2, starY + starSize / 2 - flameH / 2, flameW, flameH);
      }
    }

    if (starCount > 0) {
      for (let i = 0; i < starCount; i++) {
        ctx.drawImage(
          (fpPlayableChar === 'bof' ? getBofRecoloredDjSource(fpStarsImg) : fpStarsImg),
          0, 75, 58, 57,
          startX + i * (starSize + starGap), starY, starSize, starSize
        );
      }
    }

    const activeSelAtlas = (isPicoMode && fpSelectorPicoAtlas) ? fpSelectorPicoAtlas : fpSelectorAtlas;
    const selFrames = getAtlasAnimFrames(activeSelAtlas, 'arrow pointer');
    const selFrame = selFrames.length > 0 ? selFrames[Math.floor(now / 42) % selFrames.length] : null;

    if (selFrame) {
      drawSparrowFrame(ctx, activeSelAtlas, selFrame, diffX - 155, diffY, { scale: 1.0, center: true, flipX: false });
      drawSparrowFrame(ctx, activeSelAtlas, selFrame, diffX + 155, diffY, { scale: 1.0, center: true, flipX: true });
    } else {
      ctx.textAlign = 'center';
      ctx.font = 'bold 42px "VCR OSD Mono", "Segoe UI", sans-serif';
      drawShadowText('<', diffX - 155, diffY + 12, '#FFFFFF', 3);
      drawShadowText('>', diffX + 155, diffY + 12, '#FFFFFF', 3);
    }

    let drewDiffSprite = false;
    if (curDiff === 'easy' && diffEasyImg) {
      ctx.drawImage(diffEasyImg, diffX - diffEasyImg.width * 0.45, diffY - diffEasyImg.height * 0.45, diffEasyImg.width * 0.9, diffEasyImg.height * 0.9);
      drewDiffSprite = true;
    } else if (curDiff === 'normal' && diffNormalImg) {
      ctx.drawImage(diffNormalImg, diffX - diffNormalImg.width * 0.45, diffY - diffNormalImg.height * 0.45, diffNormalImg.width * 0.9, diffNormalImg.height * 0.9);
      drewDiffSprite = true;
    } else if (curDiff === 'hard' && diffHardImg) {
      ctx.drawImage(diffHardImg, diffX - diffHardImg.width * 0.45, diffY - diffHardImg.height * 0.45, diffHardImg.width * 0.9, diffHardImg.height * 0.9);
      drewDiffSprite = true;
    } else if (curDiff === 'erect' && diffErectImg) {
      ctx.drawImage(diffErectImg, diffX - diffErectImg.width * 0.45, diffY - diffErectImg.height * 0.45, diffErectImg.width * 0.9, diffErectImg.height * 0.9);
      drewDiffSprite = true;
    } else if (curDiff === 'nightmare' && diffNightmareAtlas && diffNightmareAtlas.frames.length > 0) {
      const f = diffNightmareAtlas.frames[Math.floor((now / 1000) * 24) % diffNightmareAtlas.frames.length];
      drawSparrowFrame(ctx, diffNightmareAtlas, f, diffX, diffY, { scale: 0.9, center: true });
      drewDiffSprite = true;
    } else if (curDiff === 'hell' && diffHellAtlas && diffHellAtlas.frames.length > 0) { const f = diffHellAtlas.frames[Math.floor((now / 1000) * 24) % diffHellAtlas.frames.length]; drawSparrowFrame(ctx, diffHellAtlas, f, diffX, diffY, { scale: 0.56, center: true }); drewDiffSprite = true; } else if (curDiff === 'hell' && diffHellImg) {
      const targetH = 68;
      const scale = targetH / diffHellImg.height;
      const dw = diffHellImg.width * scale;
      const dh = targetH;
      ctx.drawImage(diffHellImg, diffX - dw / 2, diffY - dh / 2, dw, dh);
      drewDiffSprite = true;
    } else if (curDiff === 'nightmare' && diffNightmareImg) {
      ctx.drawImage(diffNightmareImg, diffX - diffNightmareImg.width * 0.45, diffY - diffNightmareImg.height * 0.45, diffNightmareImg.width * 0.9, diffNightmareImg.height * 0.9);
      drewDiffSprite = true;
    }

    if (!drewDiffSprite) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 38px "VCR OSD Mono", "Segoe UI", sans-serif';
      drawShadowText(curDiff.toUpperCase(), diffX, diffY + 12, diffColors[curDiff] || '#FFFFFF', 3);
    }

    getAllowedFreeplayDiffs(curItem).forEach((dName, idx) => {
      const isActive = dName === curDiff;
      const isHellDot = dName === 'hell'; const isErectDot = dName === 'erect' || dName === 'nightmare';
      ctx.beginPath();
      ctx.arc(diffX - 60 + idx * 30, diffY + 70, isActive ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = isActive
        ? (isHellDot ? '#9E003D' : (isErectDot ? '#FF2E93' : '#FFFFFF'))
        : (isHellDot ? 'rgba(158, 0, 61, 0.55)' : (isErectDot ? 'rgba(255, 46, 147, 0.45)' : 'rgba(0,0,0,0.45)'));
      ctx.fill();
    });

    const catStartX = 490;
    const catY = 82;
    if (fpMiniArrowImg) {
      ctx.drawImage(fpMiniArrowImg, catStartX - 24, catY, 16, 20);
    }
    getFreeplayCategories().forEach((catLabel, cIdx) => {
      const cx = catStartX + cIdx * 82;
      const active = cIdx === fpCategoryIdx;
      hoverBoxes.push({ x: cx - 6, y: catY - 6, w: 74, h: 32, action: 'cat', index: cIdx });

      ctx.font = active ? 'bold 20px "VCR OSD Mono", "Segoe UI", sans-serif' : 'bold 17px "VCR OSD Mono", "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      drawShadowText(catLabel, cx, catY + 16, active ? '#FFD838' : '#FFFFFF', 2);
    });

    const activeCapAtlas = (isPicoMode && fpCapsulePicoAtlas) ? fpCapsulePicoAtlas : fpCapsuleAtlas;
    const activeCapFrames = (isPicoMode && fpCapsuleFramesPico.length > 0) ? fpCapsuleFramesPico : fpCapsuleFramesBf;
    const capFrame = activeCapFrames[0] || null;

    list.forEach((song, idx) => {
      const offset = idx - fpSelectedFloat;
      if (Math.abs(offset) > 4.2) return;

      const selected = idx === fpSelected;
      const capW = 560;
      const capH = 98;
      const capX = 480 + Math.abs(offset) * 26 - (selected ? 22 : 0);
      const capY = 235 + offset * 116;

      hoverBoxes.push({ x: capX, y: capY, w: capW, h: capH, action: 'capsule', index: idx });

      ctx.save();
      ctx.globalAlpha = selected ? 1.0 : 0.65;

      if (capFrame) {
        drawSparrowFrame(ctx, activeCapAtlas, capFrame, capX, capY, {
          scale: capW / capFrame.frameWidth,
        });
      } else {
        drawRoundedRect(capX, capY, capW, capH, 44);
        ctx.fillStyle = selected ? '#FFFFFF' : '#2C2744';
        ctx.fill();
        ctx.lineWidth = selected ? 6 : 3;
        ctx.strokeStyle = selected ? (isPicoMode ? '#A3E635' : '#31B0D1') : '#0F0D1A';
        ctx.stroke();
      }

      if (song.isRandom || !iconImages[song.opp]) {
        ctx.beginPath();
        ctx.arc(capX + 54, capY + capH / 2, 30, 0, Math.PI * 2);
        ctx.fillStyle = isPicoMode ? '#84CC16' : '#FF5992';
        ctx.fill();
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 26px "VCR OSD Mono", "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('?', capX + 54, capY + capH / 2 + 9);
      } else {
        drawHealthIcon(song.opp, capX + 56, capY + capH / 2, 0.52, false, false);
      }

      const songDiff = getEffectiveFreeplayDiff(song, FREEPLAY_DIFFS[fpDiffIdx]);
      const displayTitle = getFreeplayDisplayTitle(song, fpPlayableChar, songDiff);

      ctx.textAlign = 'left';
      ctx.font = 'bold 26px "VCR OSD Mono", "Segoe UI", sans-serif';
      drawShadowText(displayTitle, capX + 104, capY + 46, (selected && !capFrame) ? '#111827' : '#FFFFFF', 2);

      const subTag = song.isRandom
        ? 'SHUFFLE ANY TRACK'
        : `${song.week === 0 ? 'TUTORIAL' : `WEEK ${song.week}`} - ${song.album}`;
      ctx.font = '16px "5by7", "VCR OSD Mono", "Segoe UI", sans-serif';
      ctx.fillStyle = (selected && !capFrame) ? '#475569' : '#CBD5E1';
      ctx.fillText(subTag, capX + 106, capY + 72);

      const songScoreKey = getFreeplayScoreKey(song, songDiff, isPicoMode);
      const songScore = cachedScores[songScoreKey] || { score: 0, accuracy: 0 };
      const rank = !song.isRandom && songScore.accuracy > 0 ? getFreeplayRank(songScore.accuracy, Boolean(songScore.fc)) : null;
      if (rank) {
        drawRankBadge(rank, capX + capW - 58, capY + 49, now, 1.08, true);
      }
      ctx.restore();
    });

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, CANVAS_WIDTH, 62);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 36px "VCR OSD Mono", "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(onlineSongPickMode ? 'PICK SONG' : 'FREEPLAY', 24, 44);

    if (!onlineSongPickMode) {
      hoverBoxes.push({ x: 250, y: 12, w: 320, h: 38, action: 'toggleChar' });
    }
    drawRoundedRect(250, 12, 320, 38, 10);
    ctx.fillStyle = onlineSongPickMode ? '#164E63' : isPicoMode ? '#365314' : '#1E293B';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = onlineSongPickMode ? '#67E8F9' : isPicoMode ? '#A3E635' : (fpPlayableChar === 'bof' ? '#C084FC' : (fpPlayableChar === 'super-bf' ? '#FFD838' : '#38BDF8'));
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = 'bold 17px "VCR OSD Mono", "Segoe UI", sans-serif';
    ctx.fillStyle = onlineSongPickMode ? '#A5F3FC' : isPicoMode ? '#BEF264' : (fpPlayableChar === 'bof' ? '#C084FC' : (fpPlayableChar === 'super-bf' ? '#FFD838' : '#7DD3FC'));
    ctx.fillText(
      onlineSongPickMode ? 'ENTER: PICK SONG / MIX' : `[TAB] CHAR: ${(fpPlayableChar === 'pico' ? 'PICO' : (fpPlayableChar === 'bof' ? 'BOBFRIEND' : (fpPlayableChar === 'super-bf' ? 'SUPER BF' : 'BOYFRIEND')))}`,
      410,
      37,
    );

    ctx.textAlign = 'right';
    ctx.font = 'bold 28px "VCR OSD Mono", "Segoe UI", sans-serif';
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText('OFFICIAL OST', CANVAS_WIDTH - 24, 43);

    const hsFrames = getAtlasAnimFrames(fpHighscoreAtlas, 'highscore');
    const hsFrame = hsFrames.length > 0 ? hsFrames[Math.floor(now / 60) % hsFrames.length] : null;

    if (hsFrame) {
      drawSparrowFrame(ctx, fpHighscoreAtlas, hsFrame, 845, 72, { scale: 0.85 });
    } else {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFD838';
      ctx.font = 'bold 20px "VCR OSD Mono", "Segoe UI", sans-serif';
      ctx.fillText('HIGHSCORE', 855, 96);
    }

    drawBigScoreDigits(fpLerpScore, 855, 114, 0.58);

    if (fpClearBoxImg) {
      ctx.drawImage(fpClearBoxImg, 1138, 72, 122, 82);
    } else {
      drawRoundedRect(1138, 72, 122, 82, 12);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
      ctx.fill();
      ctx.strokeStyle = '#FF5992';
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FF5992';
      ctx.font = 'bold 14px "VCR OSD Mono", "Segoe UI", sans-serif';
      ctx.fillText('CLEARED', 1199, 96);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 28px "VCR OSD Mono", "Segoe UI", sans-serif';
    ctx.fillText(`${Math.round(fpLerpCompletion)}%`, 1199, 141);

    const isVol2 = curItem.album === 'FNF OST VOL 2';
    const coverImg = isVol2 ? (albumVol2Img || albumVol1Img) : albumVol1Img;
    if (coverImg) {
      ctx.save();
      ctx.translate(1152, 468);
      ctx.rotate(0.07);
      drawRoundedRect(-116, -116, 232, 232, 12);
      ctx.fillStyle = '#090B14';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = isPicoMode ? '#A3E635' : '#38BDF8';
      ctx.stroke();
      ctx.drawImage(coverImg, -108, -108, 216, 216);
      ctx.restore();
    }

    hoverBoxes.push({ x: 1110, y: 664, w: 146, h: 42, action: 'back' });
    drawRoundedRect(1110, 664, 146, 42, 10);
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fill();
    ctx.strokeStyle = '#FFF';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = 'bold 18px "VCR OSD Mono", "Segoe UI", sans-serif';
    ctx.fillStyle = '#FFF';
    ctx.fillText('BACK (ESC)', 1183, 691);

    if (fpCharSwitchFlash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${fpCharSwitchFlash * 0.45})`;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }
  }

  let lastPauseRenderTime = performance.now();
  let smoothPauseSelection = 0;
  let smoothPauseRowX = [];
  let smoothPauseRowScale = [];
  let smoothPauseRowAlpha = [];

  function renderPauseMenu(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastPauseRenderTime) / 1000));
    lastPauseRenderTime = now;
    const lerpFactor = Math.min(1, dt * 16);

    hoverBoxes = [];
    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.save();
    ctx.textAlign = 'right';
    ctx.font = 'bold 34px "Quantico", "VCR OSD Mono Bold", sans-serif';
    drawShadowText(activeSongMeta.title.toUpperCase(), CANVAS_WIDTH - 32, 54, '#FFFFFF', 3);
    ctx.font = 'bold 22px "5by7 Bold", "VCR OSD Mono", sans-serif';
    const diffLabel = activeCharVariation === 'pico'
      ? `${activeDiffName.toUpperCase()} (PICO MIX)`
      : activeDiffName.toUpperCase();
    drawShadowText(diffLabel, CANVAS_WIDTH - 32, 86, '#FFD838', 2);
    ctx.restore();

    const items = fpReturnMode === 'online'
      ? ['RESUME', 'OPTIONS', 'EXIT TO MENU']
      : [
          'RESUME',
          'RESTART SONG',
          'CHANGE DIFFICULTY',
          'OPTIONS',
          'EXIT TO MENU',
        ];

    smoothPauseSelection += (pauseSelection - smoothPauseSelection) * lerpFactor;
    const highlightY = 175 + smoothPauseSelection * 92;

    ctx.save();
    const barGrad = ctx.createLinearGradient(55, 0, 680, 0);
    barGrad.addColorStop(0, 'rgba(255, 216, 56, 0.24)');
    barGrad.addColorStop(1, 'rgba(255, 216, 56, 0.0)');
    drawRoundedRect(55, highlightY - 12, 625, 76, 12);
    ctx.fillStyle = barGrad;
    ctx.fill();
    ctx.fillStyle = '#FFD838';
    ctx.fillRect(55, highlightY - 6, 6, 64);
    ctx.restore();

    items.forEach((label, idx) => {
      const selected = pauseSelection === idx;
      const targetX = selected ? 132 : 88;
      const targetScale = selected ? 0.86 : 0.74;
      const targetAlpha = selected ? 1.0 : 0.52;

      if (smoothPauseRowX[idx] === undefined) {
        smoothPauseRowX[idx] = targetX;
        smoothPauseRowScale[idx] = targetScale;
        smoothPauseRowAlpha[idx] = targetAlpha;
      } else {
        smoothPauseRowX[idx] += (targetX - smoothPauseRowX[idx]) * lerpFactor;
        smoothPauseRowScale[idx] += (targetScale - smoothPauseRowScale[idx]) * lerpFactor;
        smoothPauseRowAlpha[idx] += (targetAlpha - smoothPauseRowAlpha[idx]) * lerpFactor;
      }

      const y = 175 + idx * 92;
      hoverBoxes.push({ x: 55, y: y - 12, w: 660, h: 76, index: idx });

      alphabetRenderer.drawText(ctx, label, smoothPauseRowX[idx], y, {
        scale: smoothPauseRowScale[idx],
        align: 'left',
        timeNow: now,
        alpha: smoothPauseRowAlpha[idx],
        fallbackColor: selected ? '#FFD838' : '#FFFFFF',
      });
    });
  }

  let lastOptionsRenderTime = performance.now();
  let smoothOptionCenter = 0;
  let smoothOptionRowX = [];

  function renderOptionsMenu(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastOptionsRenderTime) / 1000));
    lastOptionsRenderTime = now;
    hoverBoxes = [];

    if (menuBgImg || menuDesatImg) {
      ctx.drawImage(menuBgImg || menuDesatImg, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.fillStyle = 'rgba(12, 10, 24, 0.36)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    } else {
      ctx.fillStyle = '#1E1B38';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }

    const layoutLabels = {
      vslice: 'V-SLICE',
      middlescroll: 'MIDDLESCROLL',
      classic: 'CLASSIC',
    };

    const scrollLabel = prefs.layout === 'vslice'
      ? 'DOWNSCROLL LOCKED'
      : (prefs.downscroll ? 'DOWNSCROLL' : 'UPSCROLL');

    const oppLabel = prefs.opponentId === 'auto'
      ? 'AUTO'
      : (CHARACTER_REGISTRY[prefs.opponentId]?.label || 'DAD').toUpperCase();

    const rows = [
      { type: 'choice', name: 'NOTE LAYOUT', value: layoutLabels[prefs.layout] },
      { type: 'choice', name: 'SCROLL DIRECTION', value: scrollLabel, locked: prefs.layout === 'vslice' },
      { type: 'toggle', key: 'showOpponentNotes', name: 'OPPONENT NOTES', checked: Boolean(prefs.showOpponentNotes) },
      { type: 'toggle', key: 'ghostTapping', name: 'GHOST TAPPING', checked: Boolean(prefs.ghostTapping) },
      { type: 'choice', name: 'STAGE OPPONENT', value: oppLabel },
      { type: 'choice', name: 'OFFSETS', value: `${prefs.noteOffset} MS` },
      { type: 'choice', name: 'KEY COUNT', value: `${Math.max(1, Math.min(9, Number(prefs.keyCount) || 4))}K` },
      ...(() => {
        const kc = Math.max(1, Math.min(9, Number(prefs.keyCount) || 4));
        const preset = MULTIKEY_PRESETS[kc] || MULTIKEY_PRESETS[4];
        const binds = getActiveKeybinds(prefs);
        return preset.labels.map((lbl, kIdx) => ({
          type: 'choice',
          name: lbl,
          value: rebindingDir === kIdx ? 'PRESS KEY' : formatKeyCode(binds[kIdx] || 'Space'),
        }));
      })(),
      { type: 'toggle', key: 'botplay', name: 'BOTPLAY', checked: Boolean(prefs.botplay) },
      { type: 'choice', name: 'BOTPLAY KEY', value: rebindingBotplayKey ? '0-9 OR F1-F12' : (prefs.botplayKey === 'F5' ? 'F5 OR F9' : formatKeyCode(prefs.botplayKey)) },
      { type: 'choice', name: 'FPS CAP', value: Number(prefs.fpsCap) > 0 ? `${prefs.fpsCap} FPS` : 'UNLIMITED' },
      { type: 'toggle', key: 'showFps', name: 'FPS COUNTER', checked: Boolean(prefs.showFps) },
      { type: 'choice', name: 'PLAY AS', value: (prefs.playAs || 'player').toUpperCase() },
      { type: 'toggle', key: 'upsideDown', name: 'UPSIDE DOWN', checked: Boolean(prefs.upsideDown) },
      { type: 'choice', name: 'NOTE SCALE', value: `${(Number(prefs.noteScale) || 1).toFixed(2)}X` },
      { type: 'toggle', key: 'squishNotes', name: 'SQUISH NOTES', checked: Boolean(prefs.squishNotes) },
      { type: 'toggle', key: 'bouncyNotes', name: 'BOUNCY NOTES', checked: Boolean(prefs.bouncyNotes) },
      { type: 'choice', name: 'PLAYBACK RATE', value: `${(Number(prefs.playbackRate) || 1).toFixed(2)}X` },
      { type: 'choice', name: 'SCROLL SPEED', value: `${(Number(prefs.scrollSpeed) || 1).toFixed(1)}X` },
      { type: 'toggle', key: 'mirrorMode', name: 'MIRROR MODE', checked: Boolean(prefs.mirrorMode) },
      { type: 'toggle', key: 'instakill', name: 'INSTAKILL', checked: Boolean(prefs.instakill) },
      { type: 'toggle', key: 'practiceMode', name: 'PRACTICE MODE', checked: Boolean(prefs.practiceMode) },
      { type: 'choice', name: 'MODCHART', value: ({ off: 'OFF', tipsy: 'TIPSY', drunk: 'DRUNK', beatswap: 'BEAT SWAP', tornado: 'TORNADO' }[prefs.modchart] || 'OFF') },
      { type: 'toggle', key: 'randomizer', name: 'RANDOMIZER', checked: Boolean(prefs.randomizer) },
      { type: 'toggle', key: 'healthDrain', name: 'HEALTH DRAIN', checked: Boolean(prefs.healthDrain) },
      { type: 'toggle', key: 'hitsounds', name: 'HITSOUNDS', checked: Boolean(prefs.hitsounds) },
      { type: 'toggle', key: 'discoNotes', name: 'DISCO NOTES', checked: Boolean(prefs.discoNotes) },
      { type: 'toggle', key: 'potatoMode', name: 'POTATO MODE', checked: Boolean(prefs.potatoMode) },
      { type: 'choice', name: 'CUSTOMIZE NOTES', value: '>' },
      { type: 'choice', name: 'COSTUMES', value: '>' },
      { type: 'choice', name: optionsReturnState === 'paused' ? 'BACK TO SONG' : 'BACK TO MENU', value: 'ESC' },
    ];

    const visibleRows = 7;
    const halfWindow = Math.floor(visibleRows / 2);
    const targetCenter = Math.max(halfWindow, Math.min(rows.length - 1 - halfWindow, optionSelection));
    const lerpFactor = 1 - Math.exp(-15 * dt);
    if (!Number.isFinite(smoothOptionCenter)) smoothOptionCenter = targetCenter;
    smoothOptionCenter += (targetCenter - smoothOptionCenter) * lerpFactor;
    if (Math.abs(targetCenter - smoothOptionCenter) < 0.002) smoothOptionCenter = targetCenter;

    if (smoothOptionRowX.length !== rows.length) {
      smoothOptionRowX = rows.map((_, i) => (i === optionSelection ? 118 : 85));
    }

    for (let idx = 0; idx < rows.length; idx++) {
      const row = rows[idx];
      const selected = optionSelection === idx;
      const targetX = selected ? 118 : 85;
      smoothOptionRowX[idx] += (targetX - smoothOptionRowX[idx]) * lerpFactor;
      const x = smoothOptionRowX[idx];

      const relSlot = idx - (smoothOptionCenter - halfWindow);
      const y = 96 + relSlot * 84;
      if (y < -60 || y > CANVAS_HEIGHT - 36) continue;

      const edgeFade = Math.min(1, Math.max(0, (y + 30) / 70), Math.max(0, (CANVAS_HEIGHT - 44 - y) / 70));
      const alpha = (row.locked ? 0.45 : (selected ? 1.0 : 0.65)) * edgeFade;

      hoverBoxes.push({ x: 65, y: y - 10, w: CANVAS_WIDTH - 130, h: 72, index: idx });

      if (row.type === 'toggle') {
        alphabetRenderer.drawText(ctx, row.name, x, y, {
          scale: selected ? 0.68 : 0.62,
          align: 'left',
          timeNow: now,
          alpha,
          fallbackColor: selected ? '#FFD838' : '#FFFFFF',
        });
        drawOptionCheckbox(row.key, row.checked, CANVAS_WIDTH - 135, y + 24, dt);
      } else {
        const displayLine = `${row.name}: ${row.value}`;
        alphabetRenderer.drawText(ctx, displayLine, x, y, {
          scale: selected ? 0.68 : 0.62,
          align: 'left',
          timeNow: now,
          alpha,
          fallbackColor: selected ? '#FFD838' : '#FFFFFF',
        });
      }
    }

    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px "VCR OSD Mono", "Segoe UI", sans-serif';
    drawShadowText(`UP / DOWN TO SCROLL (${optionSelection + 1}/${rows.length})  |  ENTER / CLICK TO CHANGE  |  ESC TO EXIT`, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 18, '#FFFFFF', 2);
    ctx.restore();
  }
  function renderOffsetCalibrator() {
    hoverBoxes = [];

    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, 46);
    hoverBoxes.push({ x: 0, y: 0, w: CANVAS_WIDTH, h: 46, action: 'toggleMode' });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px "VCR OSD Mono", "Segoe UI", sans-serif';
    const modeTitle = onComboMenu
      ? '< COMBO OFFSET (PRESS ENTER OR CLICK BAR TO SWITCH) >'
      : '< NOTE / BEAT DELAY (PRESS ENTER OR CLICK BAR TO SWITCH) >';
    ctx.fillText(modeTitle, CANVAS_WIDTH / 2, 31);

    hoverBoxes.push({ x: 1120, y: 660, w: 140, h: 42, action: 'back' });
    drawRoundedRect(1120, 660, 140, 42, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fill();
    ctx.strokeStyle = '#FFF';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = 'bold 17px "VCR OSD Mono", "Segoe UI", sans-serif';
    ctx.fillStyle = '#FFF';
    ctx.fillText('BACK (ESC)', 1190, 687);

    if (onComboMenu) {
      const baseX = CANVAS_WIDTH * 0.35;
      const baseY = CANVAS_HEIGHT * 0.5;
      const ratingX = baseX - 40 + prefs.comboOffset[0];
      const ratingY = baseY - 60 - prefs.comboOffset[1];
      const numsX = baseX - 90 + prefs.comboOffset[2];
      const numsY = baseY + 80 - prefs.comboOffset[3];

      drawRatingAndCombo('SICK!!', 420, ratingX, ratingY, numsX, numsY, 1.0);

      ctx.save();
      ctx.textAlign = 'left';
      ctx.font = 'bold 20px "VCR OSD Mono", "Segoe UI", sans-serif';
      const lines = [
        'Rating Offset (Drag or Arrows):',
        `[${prefs.comboOffset[0]}, ${prefs.comboOffset[1]}]`,
        '',
        'Numbers Offset (Drag or WASD):',
        `[${prefs.comboOffset[2]}, ${prefs.comboOffset[3]}]`,
        '',
        'Hold SHIFT for 10px  |  R to Reset',
      ];
      lines.forEach((line, i) => {
        if (!line) return;
        drawShadowText(line, 20, 82 + i * 28, '#FFFFFF', 2);
      });
      ctx.restore();
    } else {
      if (beatHitBanner.alpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = beatHitBanner.alpha;
        ctx.textAlign = 'center';
        ctx.font = 'bold 42px "VCR OSD Mono", "Segoe UI", sans-serif';
        drawShadowText('BEAT HIT!', CANVAS_WIDTH / 2 + 120, beatHitBanner.y, '#12FA05', 3);
        ctx.restore();
      }

      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 26px "VCR OSD Mono", "Segoe UI", sans-serif';
      const label = `Current offset: ${prefs.noteOffset} ms   (Left/Right to adjust, R to reset)`;
      drawShadowText(label, CANVAS_WIDTH / 2, 585, '#FFFFFF', 2);

      const barW = 600;
      const barH = 20;
      const barX = (CANVAS_WIDTH - barW) / 2;
      const barY = 605;
      const ratio = (prefs.noteOffset + 500) / 1000;

      ctx.fillStyle = '#000';
      ctx.fillRect(barX - 4, barY - 4, barW + 8, barH + 8);
      ctx.fillStyle = '#334155';
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = '#12FA05';
      ctx.fillRect(barX, barY, barW * ratio, barH);

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(barX + barW / 2 - 2, barY - 6, 4, barH + 12);
      ctx.restore();
    }
  }

  function renderGameplayHUD(dt) {
    const pDownscroll = isPlayerDownscroll(prefs);
    iconBeatScale += (1.0 - iconBeatScale) * Math.min(1, dt * 10);

    const hasTouchScreen = ('ontouchstart' in window) && navigator.maxTouchPoints > 0;
    if (hasTouchScreen) {
      drawRoundedRect(CANVAS_WIDTH - 82, 16, 64, 52, 12);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(CANVAS_WIDTH - 60, 29, 7, 26);
      ctx.fillRect(CANVAS_WIDTH - 45, 29, 7, 26);
    }

    const onlineMatch = fpReturnMode === 'online' && onlineSession;
    const isOfflineMode = !onlineMatch;
    const localPlaySide = getLocalSide();
    const activeModchart = isOfflineMode ? (prefs.modchart || 'off') : 'off';
    const curSecBpm = Number(activeChart?.sections?.[secScanStart]?.bpm) || Number(activeChart?.bpm) || 120;
    const beatPos = Math.max(0, songTime) / (60 / curSecBpm);

    for (const strumSet of [opponentStrums, playerStrums]) {
      const recs = strumSet.receptors;
      for (let rIdx = 0; rIdx < recs.length; rIdx++) {
        const r = recs[rIdx];
        if (typeof r.baseX !== 'number') r.baseX = r.x;
        if (typeof r.baseY !== 'number') r.baseY = r.y;
        if (r.squishTimer > 0) r.squishTimer = Math.max(0, r.squishTimer - dt);
        if (activeModchart === 'off' || gameState !== 'playing') {
          r.x = r.baseX;
          r.y = r.baseY;
        } else if (activeModchart === 'tipsy') {
          r.x = r.baseX;
          r.y = r.baseY + Math.sin(beatPos * Math.PI + rIdx * Math.PI) * 28;
        } else if (activeModchart === 'drunk') {
          r.x = r.baseX + Math.sin(songTime * 2.5 + rIdx * 0.85) * 46;
          r.y = r.baseY + Math.cos(songTime * 3.1 + rIdx * 1.1) * 18;
        } else if (activeModchart === 'beatswap') {
          const cycle = Math.floor(beatPos / 2) % 4;
          const phase = Math.min(1, (beatPos % 2) * 3.5);
          const smooth = phase * phase * (3 - 2 * phase);
          const maps = [[0, 1, 2, 3], [1, 0, 3, 2], [3, 2, 1, 0], [2, 3, 0, 1]];
          const prevMap = maps[(cycle + 3) % 4];
          const nextMap = maps[cycle];
          const fromX = recs[prevMap[rIdx]]?.baseX ?? r.baseX;
          const toX = recs[nextMap[rIdx]]?.baseX ?? r.baseX;
          r.x = fromX + (toX - fromX) * smooth;
          r.y = r.baseY;
        } else if (activeModchart === 'tornado') {
          const angle = songTime * 3.4 + rIdx * (Math.PI / 2);
          r.x = r.baseX + Math.cos(angle) * 34;
          r.y = r.baseY + Math.sin(angle) * 24;
        }
      }
    }

    const useDisco = isOfflineMode && Boolean(prefs.discoNotes);
    if (useDisco) {
      ctx.save();
      const hueDeg = Math.round((beatPos * 90) % 360);
      if (!isMobileDevice && !prefs.potatoMode) ctx.filter = `hue-rotate(${hueDeg}deg) saturate(1.4)`;
    }

    const nScaleMult = isOfflineMode ? (Number(prefs.noteScale) || 1.0) : 1.0;
    const useSquish = isOfflineMode && Boolean(prefs.squishNotes);
    const drawStrumSetWithFx = (strumSet) => {
      const recs = strumSet.receptors;
      const needsPerReceptorFx = Math.abs(nScaleMult - 1) > 0.001 || (useSquish && recs.some((r) => r.squishTimer > 0));
      if (!needsPerReceptorFx) {
        strumSet.draw(ctx);
        return;
      }
      for (let rIdx = 0; rIdx < recs.length; rIdx++) {
        const r = recs[rIdx];
        const env = (useSquish && r.squishTimer > 0) ? Math.sin((r.squishTimer / 0.18) * Math.PI) : 0;
        const sx = nScaleMult * (1 + 0.44 * env);
        const sy = nScaleMult * (1 - 0.36 * env);
        const leftBound = rIdx === 0 ? r.x - 160 : (recs[rIdx - 1].x + r.x) * 0.5;
        const rightBound = rIdx === recs.length - 1 ? r.x + 160 : (r.x + recs[rIdx + 1].x) * 0.5;
        ctx.save();
        ctx.beginPath();
        ctx.rect(leftBound, 0, rightBound - leftBound, CANVAS_HEIGHT);
        ctx.clip();
        ctx.translate(r.x, r.y);
        ctx.scale(sx, sy);
        ctx.translate(-r.x, -r.y);
        strumSet.draw(ctx);
        ctx.restore();
      }
    };

    const showOpponentNotes = prefs.showOpponentNotes || Boolean(onlineMatch) || (isOfflineMode && prefs.playAs === 'opponent');
    if (showOpponentNotes) drawStrumSetWithFx(opponentStrums);
    drawStrumSetWithFx(playerStrums);

    const speedMult = onlineMatch ? 1.0 : (Number(prefs.scrollSpeed) || 1.0);
    const scrollSpeed = (activeChart ? activeChart.speed : 2.3) * 450 * speedMult;
    const useBouncy = isOfflineMode && Boolean(prefs.bouncyNotes);

    if (activeChart) {
      const notes = activeChart.notes;
      if (typeof noteRenderStart !== 'number' || noteRenderStart < noteScanStart) noteRenderStart = noteScanStart;
      while (noteRenderStart < notes.length) {
        const first = notes[noteRenderStart];
        if ((first.hit && first.sustain <= 0.05) || (first.hit && songTime > first.time + first.sustain) || (first.time + first.sustain < songTime - 0.35)) {
          noteRenderStart++;
        } else {
          break;
        }
      }
      for (let i = noteRenderStart; i < notes.length; i++) {
        const note = notes[i];
        if (note.time > songTime + 2.5) break;
        if (note.side === 'opponent' && !showOpponentNotes) continue;
        if (note.missed) continue;
        if (note.hit && note.sustain <= 0.05) continue;
        if (note.hit && songTime > note.time + note.sustain) continue;

        const strum = getStrumsForSide(note.side);
        if (!strum || !Array.isArray(strum.receptors)) continue;
        const noteDownscroll = (strum === playerStrums) ? pDownscroll : false;
        const scrollDir = noteDownscroll ? -1 : 1;
        const receptor = strum.receptors[note.dir];
        if (!receptor) {
          if (!window.__warnedMissingReceptor) {
            window.__warnedMissingReceptor = true;
            console.warn('[HUD] Missing receptor for note:', { dir: note.dir, side: note.side, count: strum.receptors.length });
          }
          continue;
        }

        const effectiveTime = note.holding ? Math.max(note.time, songTime) : note.time;
        const timeDelta = effectiveTime - songTime;
        const bounceOffset = (useBouncy && !note.holding && timeDelta > 0)
          ? Math.abs(Math.sin(beatPos * Math.PI + note.dir * 0.6)) * Math.min(60, timeDelta * 180)
          : 0;
        const headY = receptor.y + (timeDelta * scrollSpeed + bounceOffset) * scrollDir;
        const tailY = receptor.y + ((note.time + note.sustain - songTime) * scrollSpeed + bounceOffset) * scrollDir;

        const minY = Math.min(headY, tailY);
        const maxY = Math.max(headY, tailY);

        if (note.time > songTime && (maxY < -140 || minY > CANVAS_HEIGHT + 140)) {
          break;
        }
        if (maxY < -140 || minY > CANVAS_HEIGHT + 140) continue;

        const drawScale = strum.scale * nScaleMult;
        const trailAlpha = note.holdReleased ? 0.35 : 0.88;
        if (note.sustain > 0.05) {
          noteRenderer.drawHoldTrail(
            ctx,
            receptor.dir,
            receptor.x,
            headY,
            tailY,
            drawScale,
            noteDownscroll,
            trailAlpha
          );
        }

        if (!note.hit) {
          noteRenderer.drawNote(ctx, receptor.dir, receptor.x, headY, drawScale, 1);
        }
      }
    }

    if (useDisco) {
      ctx.restore();
    }

    const barY = prefs.layout === 'vslice' ? 48 : (pDownscroll ? 52 : 642);
    const barW = 540;
    const barH = 16;
    const barX = (CANVAS_WIDTH - barW) / 2;
    const playerRatio = (isOfflineMode && localPlaySide === 'opponent')
      ? Math.max(0, Math.min(1, 1 - health / 2))
      : Math.max(0, Math.min(1, health / 2));
    const seamX = Math.round(barX + barW * (1 - playerRatio));

    const oppBarColor = CHARACTER_REGISTRY[activeOpponentId]?.color || '#AF66CE';
    const playerBarColor = CHARACTER_REGISTRY[activePlayerId]?.color || '#31B0D1';

    ctx.fillStyle = '#000';
    ctx.fillRect(barX - 4, barY - 4, barW + 8, barH + 8);

    ctx.fillStyle = oppBarColor;
    ctx.fillRect(barX, barY, seamX - barX, barH);

    ctx.fillStyle = playerBarColor;
    ctx.fillRect(seamX, barY, (barX + barW) - seamX, barH);

    drawHealthIcon(activeOpponentId, seamX - 42, barY + barH / 2, 0.65 * iconBeatScale, false, playerRatio > 0.8);
    drawHealthIcon(activePlayerId, seamX + 42, barY + barH / 2, 0.65 * iconBeatScale, true, playerRatio < 0.2);

    const hudKey = `${activeSongMeta.id}_${activeDiffName}_${activeCharVariation}_${score}_${misses}_${totalNotesJudged}`;
    if (hudKey !== cachedHudKey) {
      cachedHudKey = hudKey;
      const acc = totalNotesJudged > 0 ? ((accuracySum / totalNotesJudged) * 100).toFixed(1) : '100.0';
      const tag = activeCharVariation === 'pico' ? `${activeDiffName.toUpperCase()} - PICO` : activeDiffName.toUpperCase();
      cachedHudText = `${activeSongMeta.title} [${tag}] - Score: ${score}  |  Misses: ${misses}  |  Accuracy: ${acc}%`;
      hudTextCtx.clearRect(0, 0, hudTextCanvas.width, hudTextCanvas.height);
      hudTextCtx.font = 'bold 17px "VCR OSD Mono", "Segoe UI", sans-serif';
      hudTextCtx.textAlign = 'center';
      hudTextCtx.fillStyle = '#000000';
      hudTextCtx.fillText(cachedHudText, hudTextCanvas.width / 2 + 2, 24);
      hudTextCtx.fillStyle = '#FFFFFF';
      hudTextCtx.fillText(cachedHudText, hudTextCanvas.width / 2, 22);
    }

    ctx.drawImage(hudTextCanvas, (CANVAS_WIDTH - hudTextCanvas.width) / 2, barY + 20);

    const isBotplayActive = Boolean(prefs.botplay) && isOfflineMode;
    const hudBadges = [];
    if (isBotplayActive) hudBadges.push('BOTPLAY');
    if (isOfflineMode && prefs.playAs && prefs.playAs !== 'player') hudBadges.push(`PLAY AS: ${prefs.playAs.toUpperCase()}`);
    if (isOfflineMode && prefs.upsideDown) hudBadges.push('UPSIDE DOWN');
    if (isOfflineMode && prefs.squishNotes) hudBadges.push('SQUISH');
    if (isOfflineMode && prefs.bouncyNotes) hudBadges.push('BOUNCY');
    if (isOfflineMode && prefs.practiceMode) hudBadges.push('PRACTICE');
    if (isOfflineMode && prefs.instakill && !prefs.practiceMode) hudBadges.push('INSTAKILL');
    if (isOfflineMode && prefs.mirrorMode) hudBadges.push('MIRROR');
    if (isOfflineMode && prefs.randomizer) hudBadges.push('RANDOM');
    if (isOfflineMode && prefs.healthDrain) hudBadges.push('DRAIN');
    if (isOfflineMode && prefs.modchart && prefs.modchart !== 'off') hudBadges.push(`MOD: ${prefs.modchart.toUpperCase()}`);
    if (isOfflineMode && Math.abs((Number(prefs.playbackRate) || 1) - 1) > 0.01) {
      hudBadges.push(`${(Number(prefs.playbackRate) || 1).toFixed(2)}X RATE`);
    }
    if (hudBadges.length > 0) {
      ctx.save();
      ctx.globalAlpha = 0.82 + 0.18 * Math.sin(performance.now() / 220);
      ctx.font = 'bold 19px "VCR OSD Mono", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      drawShadowText(hudBadges.join('  |  '), CANVAS_WIDTH / 2, barY + 74, '#38BDF8', 2);
      ctx.restore();
    }

    if (ratingPopup && ratingPopup.timer > 0) {
      const baseX = CANVAS_WIDTH * 0.35;
      const baseY = CANVAS_HEIGHT * 0.5;
      const rX = baseX - 40 + prefs.comboOffset[0];
      const rY = baseY - 60 - prefs.comboOffset[1];
      const cX = baseX - 90 + prefs.comboOffset[2];
      const cY = baseY + 80 - prefs.comboOffset[3];
      const popupAlpha = Math.min(1, ratingPopup.timer * 2.2);

      drawRatingAndCombo(ratingPopup.text, combo, rX, rY, cX, cY, popupAlpha);
    }
  }

  let resultsAnimStart = 0;

  function renderResultsScreen(now) {
    if (!resultsAnimStart || now - resultsAnimStart > 120000) {
      resultsAnimStart = now;
    }
    const elapsed = (now - resultsAnimStart) / 1000;
    const countT = Math.min(1, elapsed / 0.85);
    const easeOut = 1 - Math.pow(1 - countT, 3);

    hoverBoxes = [{ x: 0, y: 0, w: CANVAS_WIDTH, h: CANVAS_HEIGHT, index: 0 }];

    ctx.save();
    ctx.fillStyle = 'rgba(7, 9, 18, 0.86)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Subtle arcade diagonal stripe accent
    ctx.fillStyle = 'rgba(49, 176, 209, 0.06)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, 165);

    const rawAcc = totalNotesJudged > 0 ? (accuracySum / totalNotesJudged) * 100 : 100;
    const animScore = Math.round(score * easeOut);
    const animAcc = (rawAcc * easeOut).toFixed(2);
    const rank = getFreeplayRank(rawAcc, misses === 0);

    const rankColors = {
      P_GOLD: '#FFD838',
      P: '#FF66D9',
      E: '#FDE047',
      G_GREAT: '#FB923C',
      G_GOOD: '#E2E8F0',
      L: '#60A5FA',
    };
    const rankColor = rankColors[rank] || '#FFFFFF';

    // 1. Header: You're Gone
    ctx.textAlign = 'center';
    ctx.font = '74px "You\'re Gone", "VCR OSD Mono Bold", sans-serif';
    drawShadowText('STAGE CLEAR!', CANVAS_WIDTH / 2, 102, '#38BDF8', 4);

    // 2. Track & Difficulty Subtitle: Quantico + 5by7 Bold
    const mixSuffix = activeCharVariation === 'pico' ? '  //  PICO MIX' : '';
    ctx.font = 'bold 26px "Quantico", "VCR OSD Mono Bold", sans-serif';
    drawShadowText(
      `${activeSongMeta.title.toUpperCase()}  •  ${activeDiffName.toUpperCase()}${mixSuffix}`,
      CANVAS_WIDTH / 2,
      146,
      '#E2E8F0',
      2,
    );

    // 3. Main Scorecard Container
    const cardX = 220;
    const cardY = 180;
    const cardW = 840;
    const cardH = 380;

    drawRoundedRect(cardX, cardY, cardW, cardH, 18);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.stroke();

    // Left Column: Rank Badge Box
    const badgeX = cardX + 36;
    const badgeY = cardY + 34;
    const badgeW = 240;
    const badgeH = 312;

    drawRoundedRect(badgeX, badgeY, badgeW, badgeH, 14);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = rankColor;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = 'bold 20px "5by7 Bold", "VCR OSD Mono", sans-serif';
    drawShadowText('CLEAR RANK', badgeX + badgeW / 2, badgeY + 42, '#94A3B8', 2);

    const pulse = 1 + Math.sin(now / 260) * 0.03;
    ctx.save();
    ctx.translate(badgeX + badgeW / 2, badgeY + 174);
    ctx.scale(pulse, pulse);
    drawRankBadge(rank, 0, 0, now, 3.3, true);
    ctx.restore();

    const clearTag = misses === 0 ? 'FULL COMBO!' : 'SONG COMPLETE';
    ctx.font = 'bold 18px "5by7 Bold", "VCR OSD Mono", sans-serif';
    drawShadowText(clearTag, badgeX + badgeW / 2, badgeY + 286, misses === 0 ? '#FFD838' : '#38BDF8', 2);

    // Right Column: Digital Score & Stats
    const rightX = badgeX + badgeW + 44;
    const rightW = cardX + cardW - rightX - 36;

    // Score Readout (DS-Digital)
    ctx.textAlign = 'left';
    ctx.font = 'bold 20px "Quantico", sans-serif';
    drawShadowText('FINAL SCORE', rightX, cardY + 62, '#94A3B8', 2);

    ctx.font = '68px "DS-Digital", "VCR OSD Mono Bold", monospace';
    drawShadowText(String(animScore).padStart(7, '0'), rightX, cardY + 124, '#FFD838', 3);

    // Divider line
    ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.fillRect(rightX, cardY + 144, rightW, 2);

    // Accuracy Readout (DS-Digital)
    ctx.font = 'bold 20px "Quantico", sans-serif';
    drawShadowText('ACCURACY', rightX, cardY + 182, '#94A3B8', 2);

    ctx.font = '56px "DS-Digital", "VCR OSD Mono Bold", monospace';
    drawShadowText(`${animAcc}%`, rightX, cardY + 234, '#38BDF8', 3);

    // Bottom Sub-stats (Quantico + 5by7 Bold)
    const subY = cardY + 282;
    drawRoundedRect(rightX, subY, rightW / 2 - 10, 64, 10);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
    ctx.fill();
    ctx.font = 'bold 16px "Quantico", sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('MAX COMBO', rightX + 16, subY + 24);
    ctx.font = 'bold 26px "5by7 Bold", "VCR OSD Mono", sans-serif';
    drawShadowText(`${maxCombo}x`, rightX + 16, subY + 52, '#4ADE80', 2);

    const missBoxX = rightX + rightW / 2 + 10;
    drawRoundedRect(missBoxX, subY, rightW / 2 - 10, 64, 10);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
    ctx.fill();
    ctx.font = 'bold 16px "Quantico", sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('MISSES', missBoxX + 16, subY + 24);
    ctx.font = 'bold 26px "5by7 Bold", "VCR OSD Mono", sans-serif';
    drawShadowText(`${misses}`, missBoxX + 16, subY + 52, misses === 0 ? '#4ADE80' : '#F87171', 2);

    // 4. Footer Prompt: VCR OSD Mono Bold
    const blinkAlpha = 0.6 + 0.4 * Math.sin(now / 320);
    ctx.globalAlpha = blinkAlpha;
    ctx.textAlign = 'center';
    ctx.font = '22px "VCR OSD Mono Bold", "VCR OSD Mono", sans-serif';
    drawShadowText('PRESS ENTER OR CLICK ANYWHERE TO CONTINUE', CANVAS_WIDTH / 2, 628, '#E2E8F0', 2);
    ctx.restore();
  }

  // ==========================================================================
  // MAIN ANIMATION LOOP
  // ==========================================================================

  const loopToken = (window.__mfLoopToken = (window.__mfLoopToken || 0) + 1);
  let lastTime = performance.now();
  const fpsRing = new Float64Array(512);
  let fpsHead = 0;
  let fpsTail = 0;
  let currentFps = 60;
  let cachedFpsLabel = 'FPS: 60';
  let cachedFpsWidth = 96;
  let lastFpsTextUpdate = 0;

  function renderFpsCounter() {
    if (!prefs.showFps) return;
    ctx.fillStyle = 'rgba(10, 12, 20, 0.72)';
    ctx.fillRect(10, 10, cachedFpsWidth, 26);
    ctx.font = 'bold 15px "VCR OSD Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = currentFps >= 50 ? '#4ADE80' : (currentFps >= 28 ? '#FACC15' : '#F87171');
    ctx.fillText(cachedFpsLabel, 18, 15);
    ctx.textBaseline = 'alphabetic';
  }

  function loop(now) {
    if (window.__mfLoopToken !== loopToken) return;
    if (gameState === 'cutscene') {
      lastTime = now;
      requestAnimationFrame(loop);
      return;
    }

    const cap = Number(prefs.fpsCap) || 0;
    const elapsed = now - lastTime;
    if (cap > 0) {
      const minInterval = Math.max(4, (1000 / cap) - 1.5);
      if (elapsed < minInterval) {
        requestAnimationFrame(loop);
        return;
      }
    }

    const frameStart = performance.now();
    const dt = Math.min(elapsed / 1000, 0.05);
    lastTime = now;

    fpsRing[fpsHead & 511] = now;
    fpsHead++;
    const cutoff = now - 1000;
    while (fpsTail < fpsHead && fpsRing[fpsTail & 511] < cutoff) {
      fpsTail++;
    }
    currentFps = fpsHead - fpsTail;




    if (gameState === 'title') {
      renderTitleScreen(now);
    } else if (gameState === 'menu') {
      renderMainMenu(dt, now);
    } else if (gameState === 'online') {
      renderOnlineMenu(dt, now);
    } else if (gameState === 'story') {
      renderStoryMenu(now);
        } else if (gameState === 'costumes_hub') {
      renderCostumesHubMenu();
    } else if (gameState === 'costume_editor') {
      renderCostumeEditorMenu();
    } else if (gameState === 'note_colors_hub') {
      renderNoteColorsHubMenu();
    } else if (gameState === 'note_colors_advanced') {
      renderNoteColorsAdvancedMenu();
    } else if (gameState === 'note_colors') {
      renderNoteColorsMenu();} else if (gameState === 'options') {
      renderOptionsMenu(now);
    } else if (gameState === 'freeplay') {
      renderFreeplayScreen(dt, now);
    } else if (gameState === 'gameover') {
      renderGameOverScreen(dt, now);
    } else if (gameState === 'loading') {
      if (loadState.lockInReady) {
        loadState.lockInTimer -= dt;
        if (loadState.lockInTimer <= 0 && loadState.pendingStartFn) {
          const fn = loadState.pendingStartFn;
          loadState.pendingStartFn = null;
          fn();
        }
      }
      renderLoadingScreen(now);
    } else if (gameState === 'countdown') {
      countdownState.timer += dt;
      const step = Math.floor(countdownState.timer / countdownState.beatSec);
      songTime = -countdownState.beatSec * 4 + countdownState.timer;

      if (step > countdownState.lastStep && step < 4) {
        countdownState.lastStep = step;
        playCountdownCue(step);
        iconBeatScale = 1.18;

        if (girlfriend && !gfActsAsOpponent) girlfriend.dance(false);
        if (step % 2 === 0) {
          boyfriend.dance(false);
          if (opponentChar) opponentChar.dance(false);
        }

        const texts = ['3', 'READY?', 'SET!', 'GO!'];
        const imgs = [null, readyImg, setImg, goImg];
        countdownState.popupText = texts[step];
        countdownState.popupImg = imgs[step];
        countdownState.popupAlpha = 1.0;
        countdownState.popupScale = 1.18;
      }

      if (countdownState.popupAlpha > 0) {
        countdownState.popupAlpha = Math.max(0, countdownState.popupAlpha - dt * (1 / Math.max(0.25, countdownState.beatSec)));
        countdownState.popupScale += (1.0 - countdownState.popupScale) * Math.min(1, dt * 14);
      }

      boyfriend.update(dt, false);
      if (opponentChar) opponentChar.update(dt, false);
      if (girlfriend) girlfriend.update(dt, false);
      if (boyfriendPartner) boyfriendPartner.update(dt, false);
      if (opponentPartner) opponentPartner.update(dt, false);
      opponentStrums.update(dt);
      playerStrums.update(dt);

      renderWorld(dt);
      renderGameplayHUD(dt);
      if (gameState === 'paused' && fpReturnMode === 'online') renderPauseMenu(now);
      renderCountdownPopup();

      if (countdownState.timer >= countdownState.beatSec * 4) {
        countdownState.active = false;
        launchPreparedAudio(activeStateAudioPkg);
      }
    } else if (gameState === 'offsets') {
      const elapsedOffsetSong = audioCtx.currentTime - offsetAudioStart;
      const curBeat = Math.floor(elapsedOffsetSong / (60 / 180));
      if (curBeat > lastBeat) {
        lastBeat = curBeat;
        if (girlfriend) girlfriend.dance(false);
        if (curBeat % 2 === 0) {
          boyfriend.dance(false);
          if (boyfriendPartner) boyfriendPartner.dance(false);
          if (opponentChar) opponentChar.dance(false);
          if (opponentPartner) opponentPartner.dance(false);
        }
        if (curBeat % 4 === 2 && !onComboMenu) {
          camera.zoom = 1.12;
          beatHitBanner = { alpha: 1, y: 320, vy: -150 };
        }
      }

      if (beatHitBanner.alpha > 0) {
        beatHitBanner.y += beatHitBanner.vy * dt;
        beatHitBanner.vy += 250 * dt;
        beatHitBanner.alpha = Math.max(0, beatHitBanner.alpha - dt);
      }

      boyfriend.update(dt, false);
      if (opponentChar) opponentChar.update(dt, false);
      if (girlfriend) girlfriend.update(dt, false);
      renderWorld(dt);
      renderOffsetCalibrator();
    } else if (gameState === 'paused' && fpReturnMode !== 'online') {
      renderWorld(0);
      renderGameplayHUD(0);
      renderPauseMenu(now);
    } else if ((gameState === 'playing' || (gameState === 'paused' && fpReturnMode === 'online')) && activeChart) {
      const activePlaybackRate = (fpReturnMode === 'online' && onlineSession) ? 1.0 : (Number(prefs.playbackRate) || 1.0);
      songTime = (audioCtx.currentTime - audioStartTime) * activePlaybackRate - (prefs.noteOffset / 1000);

      while (
        secScanStart < activeChart.sections.length - 1 &&
        songTime >= activeChart.sections[secScanStart].endTime
      ) {
        secScanStart++;
      }
      const currentSec = activeChart.sections[secScanStart] || activeChart.sections[0];

      if (currentSec && !camera.eventFocusActive) {
        const stageCharacters = loadedStages.get(activeStageId)?.characters;
        const followsPlayer = Boolean(currentSec.mustHitSection);
        const cameraKey = followsPlayer ? 'boyfriend' : 'opponent';
        const stageFocus = activeSongMeta?.blazin
          ? getBlazinBrawlFocus(null)
          : (stageCharacters
            ? getCameraActorFocus(followsPlayer ? boyfriend : opponentChar, cameraKey, null)
            : null);
        if (stageFocus) {
          camera.targetScrollX = stageFocus.x;
          camera.targetScrollY = stageFocus.y;
        } else {
          const isMall = activeStageId === 'mall' || activeStageId === 'mallEvil';
          const localSide = getLocalSide();
          const localMustHitSection = currentSec.mustHitSection === (localSide === 'player');
          if (localMustHitSection) {
            camera.targetScrollX = isMall ? 210 : 160;
            camera.targetScrollY = 135;
          } else {
            camera.targetScrollX = isMall ? -135 : 20;
            camera.targetScrollY = 120;
          }
        }
      }

      const activeBpm = currentSec ? currentSec.bpm : activeChart.bpm;
      triggerChartEvents(songTime * 1000, activeBpm);
      const swapMs = Number(activeChart?.superBfSwapMs ?? activeSongMeta?.superBfSwapMs) || 0;
      if (swapMs > 0 && (activePlayerId !== 'super-bf' || superBfSwapped)) {
        const swapSec = swapMs / 1000;
        const swapBarSec = (4 * 60) / Math.max(1, activeBpm || 165);
        const rampStartSec = swapSec - swapBarSec;
        if (!superBfSwapped) {
          if (songTime >= rampStartSec) {
            if (!loadedCharCache.has('super-bf')) ensureCharacterLoaded('super-bf').catch(() => {});
            const p = Math.max(0, Math.min(1, (songTime - rampStartSec) / swapBarSec));
            superBfBrightness = 1 + Math.pow(p, 1.8) * 99;
            if (songTime >= swapSec && typeof superBfSwapHelper === 'function' && loadedCharCache.has('super-bf')) {
              if (superBfSwapHelper('super-bf')) {
                superBfSwapped = true;
                superBfBrightness = 100;
                if (window.__triggerTransformFx) window.__triggerTransformFx('super-bf', boyfriend);
              }
            }
          } else {
            superBfBrightness = 1;
          }
        } else {
          const afterSwap = songTime - swapSec;
          if (afterSwap >= 0 && afterSwap < 0.45) {
            const fade = 1 - (afterSwap / 0.45);
            superBfBrightness = 1 + (fade * fade) * 99;
          } else {
            superBfBrightness = 1;
          }
        }
      } else {
        superBfBrightness = 1;
      }
      const curBeat = Math.floor(songTime / (60 / activeBpm));
      if (curBeat > lastBeat) {
        lastBeat = curBeat;
        iconBeatScale = 1.18;
        camera.pulseBop(curBeat);
        if (girlfriend && !gfActsAsOpponent) girlfriend.dance(false);
        if (curBeat % 2 === 0) {
          boyfriend.dance(false);
          if (boyfriendPartner) boyfriendPartner.dance(false);
          if (opponentChar) opponentChar.dance(false);
          if (opponentPartner) opponentPartner.dance(false);
        }
      }

      let oppSingingNow = false;
      let oppPartnerSingingNow = false;
      let boyfriendSingingNow = false;
      const notes = activeChart.notes;
      const onlineMatch = fpReturnMode === 'online' && onlineSession;
      const localSide = getLocalSide();
      const localStrums = getStrumsForSide(localSide);
      const localSinger = onlineMatch ? getCharacterForSideAndSlot(localSide, onlineSession.slot || 0) : getSingerForSide(localSide);

      while (
        noteScanStart < notes.length &&
        notes[noteScanStart].time + notes[noteScanStart].sustain < songTime - 1.2
      ) {
        noteScanStart++;
      }

      for (let i = noteScanStart; i < notes.length; i++) {
        const n = notes[i];
        if (n.time > songTime + 2.5) break;

        if (onlineMatch && n.side !== localSide) {
          if (n.holding && songTime >= n.time + n.sustain) {
            n.holding = false;
          }
          if (n.hit && songTime <= n.time + n.sustain) {
            if (n.side === 'player') boyfriendSingingNow = true;
            else oppSingingNow = true;
          }
        } else if (n.side !== localSide && !onlineMatch) {
          if (!n.oppTriggered && songTime >= n.time) {
            n.oppTriggered = true;
            n.hit = true;
            if (n.sustain > 0.05) n.holding = true;
            const singer = getSingerForSide(n.side);
            if (n.side === 'opponent' && opponentPartner) {
              const tagRole = getOppTagTeamMode(n.time);
              n._oppTagRole = tagRole;
              if (tagRole !== 'keith' && singer) singer.playAnim(dirToSingAnim[getSingAnimIndexForLane(n.dir)], true, false);
              if (tagRole !== 'bof') opponentPartner.playAnim(dirToSingAnim[getSingAnimIndexForLane(n.dir)], true, false);
            } else if (singer) {
              singer.playAnim(dirToSingAnim[getSingAnimIndexForLane(n.dir)], true, false);
            }
            triggerBlazinBrawlAnimations(n, n.side);
            const cpuStrums = getStrumsForSide(n.side);
            if (prefs.showOpponentNotes || n.side === 'player') {
              cpuStrums.setState(n.dir, 'confirm', Math.max(0.11, n.sustain));
              if (cpuStrums.receptors[n.dir]) cpuStrums.receptors[n.dir].squishTimer = 0.18;
            }
          }
          if (n.holding && songTime >= n.time + n.sustain) {
            n.holding = false;
          }
          if (n.oppTriggered && songTime <= n.time + n.sustain) {
            if (n.side === 'player') boyfriendSingingNow = true;
            else if (opponentPartner && n._oppTagRole) {
              if (n._oppTagRole !== 'keith') oppSingingNow = true;
              if (n._oppTagRole !== 'bof') oppPartnerSingingNow = true;
            } else oppSingingNow = true;
          }
        } else {
          const isBotplayActive = Boolean(prefs.botplay) && !onlineMatch && fpReturnMode !== 'online';
          if (isBotplayActive && n.side === localSide) {
            if (!n.hit && !n.missed && songTime >= n.time) {
              n.hit = true;
              if (n.sustain > 0.05) n.holding = true;
              if (playerVoiceGain) {
                playerVoiceGain.gain.setValueAtTime(1.0, audioCtx.currentTime);
              }
              localStrums.setState(n.dir, 'confirm', Math.max(0.11, n.sustain));
              if (localStrums.receptors[n.dir]) localStrums.receptors[n.dir].squishTimer = 0.18;
              if (!onlineMatch && prefs.playAs === 'both') {
                const oppSinger = getSingerForSide('opponent');
                if (n.bothSides) {
                  if (boyfriend) boyfriend.playAnim(dirToSingAnim[getSingAnimIndexForLane(n.dir)], true, false);
                  if (oppSinger) oppSinger.playAnim(dirToSingAnim[getSingAnimIndexForLane(n.dir)], true, false); if (!onlineMatch && opponentPartner) opponentPartner.playAnim(dirToSingAnim[getSingAnimIndexForLane(n.dir)], true, false);
                } else if (n.origSide === 'opponent') {
                  if (oppSinger) oppSinger.playAnim(dirToSingAnim[getSingAnimIndexForLane(n.dir)], true, false); if (!onlineMatch && opponentPartner) opponentPartner.playAnim(dirToSingAnim[getSingAnimIndexForLane(n.dir)], true, false);
                } else if (boyfriend) {
                  boyfriend.playAnim(dirToSingAnim[getSingAnimIndexForLane(n.dir)], true, false);
                }
              } else if (localSinger) {
                localSinger.playAnim(dirToSingAnim[getSingAnimIndexForLane(n.dir)], true, false);
              }
              triggerBlazinBrawlAnimations(n, localSide);
              combo++;
              if (combo > maxCombo) maxCombo = combo;
              totalNotesJudged++;
              score += 350;
              accuracySum += 1.0;
              health = Math.min(2, health + 0.045);
              ratingPopup = { text: 'SICK!!', timer: 0.65 };
            }
            if (n.holding && songTime >= n.time + n.sustain) {
              n.holding = false;
            }
            if (n.hit && songTime <= n.time + n.sustain) {
              boyfriendSingingNow = true;
            }
          }
          if (!n.hit && !n.missed && songTime > n.time + 0.175) {
            n.missed = true;
            misses++;
            combo = 0;
            totalNotesJudged++;
            score -= 10;
            if (fpReturnMode !== 'online') { if (prefs.instakill && !prefs.practiceMode && !isBotplayActive) health = 0; else health = Math.max(prefs.practiceMode ? 0.05 : 0, health - 0.08); } else health = Math.max(0.04, Math.min(1.96, health - 0.055 * (localSide === 'opponent' ? -1 : 1)));
            if (localSinger) localSinger.playAnim(dirToMissAnim[getSingAnimIndexForLane(n.dir)], true, false);
            if (playerVoiceGain) {
              playerVoiceGain.gain.setValueAtTime(0, audioCtx.currentTime);
            }
          }

          if (n.holding) {
            const endTime = n.time + n.sustain;
            if (songTime >= endTime) {
              n.holding = false;
              localStrums.setState(n.dir, heldDirs[n.dir] ? 'press' : 'static');
            } else if (heldDirs[n.dir]) {
              localStrums.setState(n.dir, 'confirm');
              if (localSinger) localSinger.playAnim(dirToSingAnim[getSingAnimIndexForLane(n.dir)], false, false);
              score += Math.round(250 * dt);
              health = Math.min(2, health + 0.08 * dt);
            } else if (songTime < endTime - 0.12) {
              n.holding = false;
              n.holdReleased = true;
            }
          }
        }
      }

      if (prefs.healthDrain && !onlineMatch && fpReturnMode !== 'online' && !prefs.botplay && songTime > 0) {
        health = Math.max(prefs.practiceMode ? 0.05 : 0, health - 0.035 * dt);
      }

      if (health <= 0 && !prefs.practiceMode && fpReturnMode !== 'online') {
        triggerGameOver();
        requestAnimationFrame(loop);
        return;
      }

      if (ratingPopup && ratingPopup.timer > 0) {
        ratingPopup.timer -= dt;
      }

      const anyDirHeld = heldDirs.some(Boolean);
      boyfriend.update(
        dt,
        localSide === 'opponent' ? boyfriendSingingNow : anyDirHeld,
      );
      if (opponentChar) {
        opponentChar.update(
          dt,
          localSide === 'opponent' && !gfActsAsOpponent
            ? anyDirHeld
            : oppSingingNow,
        );
      }
      if (boyfriendPartner) {
        boyfriendPartner.update(dt, onlineMatch && localSide === 'player' && (onlineSession.slot || 0) === 1 ? anyDirHeld : false);
      }
      if (opponentPartner) {
        opponentPartner.update(
          dt,
          onlineMatch
            ? (localSide === 'opponent' && (onlineSession.slot || 0) === 1 ? anyDirHeld : false)
            : (localSide === 'opponent' ? anyDirHeld : oppPartnerSingingNow),
        );
      }
      if (girlfriend) {
        girlfriend.update(
          dt,
          gfActsAsOpponent
            ? localSide === 'opponent'
              ? anyDirHeld
              : oppSingingNow
            : false,
        );
      }
      opponentStrums.update(dt);
      playerStrums.update(dt);

      renderWorld(dt);
      renderGameplayHUD(dt);
      if (gameState === 'paused' && fpReturnMode === 'online') renderPauseMenu(now);

      if (songTime >= activeDuration + 0.25) {
        const finalAcc = totalNotesJudged > 0 ? Math.round((accuracySum / totalNotesJudged) * 100) : 100;
        const canSaveScore = !prefs.practiceMode && !prefs.botplay && activePlaybackRate >= 1.0 && prefs.playAs === 'player';
        if (canSaveScore) {
          saveSongScore(activeSongMeta.id, activeDiffName, score, finalAcc, activeCharVariation);
        }
        stopAllAudio();

        if (fpReturnMode === 'story' && storyPlaylist.length > 0) {
          storyWeekScore += score;
          const nextSongId = storyPlaylist.shift();
          const isGoodRun = getCutsceneAccuracy() > 75;
          if (__activeStoryWeekId === 'nonsense' && nextSongId === 'highlights') {
            __pendingCutsceneSrc = isGoodRun
              ? './cutscenes/nonsense/highlights/Cutscene2.webm'
              : './cutscenes/nonsense/highlights/Cutscene2_bad.webm';
          } else if (__activeStoryWeekId === 'nonsense' && nextSongId === 'context') {
            __pendingCutsceneSrc = isGoodRun
              ? './cutscenes/nonsense/context/Cutscene3.webm'
              : './cutscenes/nonsense/context/Cutscene3_bad.webm';
          } else if (__activeStoryWeekId === 'nonsense' && nextSongId === 'nonsense') {
            __pendingCutsceneSrc = isGoodRun
              ? './cutscenes/nonsense/nonsense/Cutscene4.webm'
              : './cutscenes/nonsense/nonsense/Cutscene4_badOP.webm';
          } else if (__activeStoryWeekId === 'whitty' && (nextSongId === 'overhead' || nextSongId === 'ballistic')) {
            __pendingCutsceneSrc = 'whitty:' + nextSongId;
          } else {
            __pendingCutsceneSrc = null;
          }
          startSong({
            songId: nextSongId,
            diffName: activeDiffName,
            charVariation: activeCharVariation,
            returnMode: 'story',
          });
        } else {
          if (fpReturnMode === 'story') storyWeekScore += score;
          if (fpReturnMode === 'story' && __activeStoryWeekId === 'nonsense') {
            playCutscene('./cutscenes/nonsense/credits/Credits_good.webm', () => {
              gameState = 'results';
            });
          } else {
            gameState = 'results';
          }
        }
      }
    } else if (gameState === 'results') {
      renderWorld(dt);
      renderResultsScreen(now);
    }

    if (statusBanner.timer > 0) {
      statusBanner.timer = Math.max(0, statusBanner.timer - dt);
      ctx.save();
      drawRoundedRect(CANVAS_WIDTH / 2 - 280, CANVAS_HEIGHT - 56, 560, 40, 10);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.88)';
      ctx.fill();
      ctx.strokeStyle = statusBanner.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = 'bold 18px "VCR OSD Mono", "Segoe UI", sans-serif';
      ctx.fillStyle = statusBanner.color;
      ctx.fillText(statusBanner.text, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 30);
      ctx.restore();
    }

    if (titleFlashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${titleFlashAlpha})`;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      titleFlashAlpha = Math.max(0, titleFlashAlpha - dt * 2.5);
    }

    if (now - lastFpsTextUpdate >= 150) {
      lastFpsTextUpdate = now;
      const capText = cap > 0 ? ` / ${cap}` : '';
      const frameMs = (performance.now() - frameStart).toFixed(1);
      cachedFpsLabel = `FPS: ${currentFps}${capText} (${frameMs}ms)`;
      cachedFpsWidth = cachedFpsLabel.length * 9.5 + 18;
    }

    if (typeof drawVSliceTouchOverlay === 'function') drawVSliceTouchOverlay();
    drawFullscreenButton();
    drawOnlineEmoteButton();
    ctx.imageSmoothingEnabled = !prefs.potatoMode;
    renderFpsCounter();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}



// =========================================================================
// Global Master Volume Control (+ / - / 0) with Classic FNF Volume HUD
// =========================================================================
(() => {
  if (window.__fnfMasterVolumeInstalled) return;
  window.__fnfMasterVolumeInstalled = true;

  const STORAGE_KEY = 'fnf_master_volume_v1';
  let volume = 1.0;
  let muted = false;
  let lastNonZeroVolume = 1.0;

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && typeof saved.volume === 'number') {
      volume = Math.max(0, Math.min(1, saved.volume));
      muted = Boolean(saved.muted);
      if (volume > 0) lastNonZeroVolume = volume;
    }
  } catch {}

  const masterGains = new Set();
  const hookedContexts = new WeakMap();

  const getEffectiveVolume = () => (muted ? 0 : volume);

  const getMasterGainForContext = (ctx) => {
    if (!ctx || !ctx.destination) return null;
    if (hookedContexts.has(ctx)) return hookedContexts.get(ctx);
    const gain = rawCreateGain.call(ctx);
    gain.gain.value = getEffectiveVolume();
    rawConnect.call(gain, ctx.destination);
    hookedContexts.set(ctx, gain);
    masterGains.add(gain);
    return gain;
  };

  // Route any WebAudio node connecting to ctx.destination through our Master Gain
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const rawCreateGain = AudioCtx ? AudioCtx.prototype.createGain : null;
  const rawConnect = window.AudioNode ? window.AudioNode.prototype.connect : null;

  if (AudioCtx && rawCreateGain && rawConnect) {
    AudioNode.prototype.connect = function patchedConnect(dest, ...rest) {
      if (dest && this.context && dest === this.context.destination) {
        const master = getMasterGainForContext(this.context);
        if (master && this !== master) {
          return rawConnect.call(this, master, ...rest);
        }
      }
      return rawConnect.call(this, dest, ...rest);
    };
  }

  // Also scale any HTML5 <audio> / <video> tags if used
  const syncMediaElements = () => {
    const eff = getEffectiveVolume();
    document.querySelectorAll('audio, video').forEach((el) => {
      el.volume = eff;
      el.muted = muted;
    });
  };

  const applyVolume = () => {
    const eff = getEffectiveVolume();
    for (const g of masterGains) {
      try {
        g.gain.setTargetAtTime(eff, g.context.currentTime, 0.01);
      } catch {
        g.gain.value = eff;
      }
    }
    syncMediaElements();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ volume, muted }));
    } catch {}
  };

  // Classic FNF Top Volume Bar HUD
  let hudEl = null;
  let bars = [];
  let labelEl = null;
  let hideTimer = null;

  const ensureHud = () => {
    if (hudEl || !document.body) return;
    hudEl = document.createElement('div');
    hudEl.id = 'fnf-volume-hud';
    Object.assign(hudEl.style, {
      position: 'fixed',
      top: '14px',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: '999999',
      background: 'rgba(10, 10, 16, 0.86)',
      border: '2px solid rgba(255, 255, 255, 0.25)',
      borderRadius: '10px',
      padding: '10px 16px 8px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '6px',
      fontFamily: 'monospace, sans-serif',
      color: '#ffffff',
      pointerEvents: 'none',
      opacity: '0',
      transition: 'opacity 0.18s ease',
      boxShadow: '0 6px 20px rgba(0,0,0,0.45)',
    });

    const barRow = document.createElement('div');
    Object.assign(barRow.style, {
      display: 'flex',
      alignItems: 'flex-end',
      gap: '4px',
      height: '26px',
    });

    bars = [];
    for (let i = 1; i <= 10; i++) {
      const b = document.createElement('div');
      Object.assign(b.style, {
        width: '10px',
        height: `${6 + i * 2}px`,
        borderRadius: '2px',
        background: '#ffffff',
        transition: 'opacity 0.08s ease, background 0.08s ease',
      });
      bars.push(b);
      barRow.appendChild(b);
    }

    labelEl = document.createElement('div');
    Object.assign(labelEl.style, {
      fontSize: '12px',
      fontWeight: 'bold',
      letterSpacing: '1px',
    });

    hudEl.appendChild(barRow);
    hudEl.appendChild(labelEl);
    document.body.appendChild(hudEl);
  };

  const showHud = () => {
    ensureHud();
    if (!hudEl) return;
    const eff = getEffectiveVolume();
    const activeBars = Math.round(eff * 10);

    bars.forEach((b, idx) => {
      const lit = idx < activeBars;
      b.style.opacity = lit ? '1' : '0.22';
      b.style.background = muted ? '#ff5566' : '#ffffff';
    });

    labelEl.textContent = muted || activeBars === 0 ? 'VOLUME: MUTED (0)' : `VOLUME: ${activeBars * 10}%`;
    labelEl.style.color = muted || activeBars === 0 ? '#ff6b7a' : '#ffffff';

    hudEl.style.opacity = '1';
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (hudEl) hudEl.style.opacity = '0';
    }, 1400);
  };

  // Play a short click feedback beep when changing volume (if unmuted)
  let uiCtx = null;
  const playTick = (pitch = 660) => {
    const eff = getEffectiveVolume();
    if (eff <= 0 || !AudioCtx) return;
    try {
      if (!uiCtx) uiCtx = new AudioCtx();
      if (uiCtx.state === 'suspended') uiCtx.resume();
      const osc = uiCtx.createOscillator();
      const g = uiCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = pitch;
      g.gain.setValueAtTime(0.12, uiCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, uiCtx.currentTime + 0.055);
      osc.connect(g);
      g.connect(uiCtx.destination);
      osc.start();
      osc.stop(uiCtx.currentTime + 0.06);
    } catch {}
  };

  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const key = e.key;
    const code = e.code;

    if (key === '+' || key === '=' || code === 'Equal' || code === 'NumpadAdd') {
      e.preventDefault();
      if (muted) {
        muted = false;
        volume = Math.max(0.1, lastNonZeroVolume);
      } else {
        volume = Math.min(1, Math.round((volume + 0.1) * 10) / 10);
        if (volume > 0) lastNonZeroVolume = volume;
      }
      applyVolume();
      showHud();
      playTick(520 + Math.round(getEffectiveVolume() * 320));
    } else if (key === '-' || key === '_' || code === 'Minus' || code === 'NumpadSubtract') {
      e.preventDefault();
      muted = false;
      volume = Math.max(0, Math.round((volume - 0.1) * 10) / 10);
      if (volume > 0) lastNonZeroVolume = volume;
      applyVolume();
      showHud();
      playTick(520 + Math.round(getEffectiveVolume() * 320));
    } else if (key === '0' || code === 'Digit0' || code === 'Numpad0') {
      e.preventDefault();
      muted = !muted;
      if (!muted && volume === 0) {
        volume = lastNonZeroVolume > 0 ? lastNonZeroVolume : 0.5;
      }
      applyVolume();
      showHud();
      if (!muted) playTick(680);
    }
  });
})();











