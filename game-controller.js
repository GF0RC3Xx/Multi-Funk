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
import {
  cachedScores,
  activeChartState,
  canvas,
  ctx,
  drawShadowText,
  formatKeyCode,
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
      const bg = await loadOptionalImage('./stages/halloween/halloween_bg.png');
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
  const noteRenderer = new NoteRenderer(noteAtlas);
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
  let girlfriend = null;
  let boyfriendPartner = null;
  let opponentChar = null;
  let opponentPartner = null;
  let activeOpponentId = 'dad';
  let gfActsAsOpponent = false;
  let activeSongMeta = SONG_CATALOG[0];
  const skySkinKeys = ['sky_classic', 'sky_redux', 'sky_manifest'];
    const boyfriendSkinKeys = ['boyfriend', 'bf26', 'bf-christmas', 'bf-car', 'bf-pixel', 'bfmii', 'boxing_bf', 'sky_classic', 'sky_redux', 'sky_manifest'];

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
      .then(({ watchLobby, watchLobbyNotes, scheduleLobbyStart }) => {
        if (onlineSession !== session) return;
        onlineLobbyUnsubscribe = watchLobby(
          session.lobbyId,
          (lobby) => {
            if (!lobby) {
              const wasInOnlineMatch = fpReturnMode === 'online' && gameState !== 'online';
              if (onlineLobbyUnsubscribe) onlineLobbyUnsubscribe();
              for (const unsub of onlineNotesUnsubscribers.values()) unsub();
              onlineNotesUnsubscribers.clear();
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
    const key = `${fpPlayableChar}_${fpCategoryIdx}`;
    if (key === cachedFpKey) return cachedFpList;

    const cat = getFreeplayCategories()[fpCategoryIdx] || 'ALL';
    cachedFpList = FREEPLAY_ITEMS.filter((i) => {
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

  const heldDirs = [false, false, false, false];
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

  async function toggleFullscreenMode() {
    try {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (!fsEl) {
        const target = document.documentElement;
        if (target.requestFullscreen) await target.requestFullscreen();
        else if (target.webkitRequestFullscreen) target.webkitRequestFullscreen();
        if (screen.orientation?.lock) {
          screen.orientation.lock('landscape').catch(() => {});
        }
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
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    if (!isMobileDevice || isFs || fsPromptDismissed) {
      mobileFsModal.hidden = true;
    } else {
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

    function getDirectTouchLane(mx, my) {
    const localStrums = getStrumsForSide(getLocalSide());
    if (localStrums && Array.isArray(localStrums.receptors) && localStrums.receptors.length === 4) {
      const halfW = 54;
      const halfH = 58;
      let bestLane = -1;
      let bestDist = Infinity;
      for (let i = 0; i < 4; i++) {
        const rec = localStrums.receptors[i];
        if (!rec) continue;
        const dx = Math.abs(mx - rec.x);
        const dy = Math.abs(my - rec.y);
        if (dx <= halfW && dy <= halfH && dx < bestDist) {
          bestDist = dx;
          bestLane = i;
        }
      }
      return bestLane;
    }
    return -1;
  }

  function releaseTouchLaneIfUnused(lane, ignorePointerId = null) {
    for (const [pid, activeLane] of activeTouches.entries()) {
      if (pid !== ignorePointerId && activeLane === lane) return;
    }
    heldDirs[lane] = false;
    getStrumsForSide(getLocalSide()).setState(lane, 'static');
  }

  function drawFullscreenButton() {
    const rect = getFullscreenButtonRect();
    if (!rect) return;
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    ctx.save();
    drawRoundedRect(rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fill();
    ctx.strokeStyle = isFs ? '#4ADE80' : 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    const b = 9;
    ctx.strokeStyle = isFs ? '#4ADE80' : '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    if (!isFs) {
      ctx.moveTo(cx - b - 4, cy - b + 2); ctx.lineTo(cx - b - 4, cy - b - 3); ctx.lineTo(cx - b + 1, cy - b - 3);
      ctx.moveTo(cx + b - 1, cy - b - 3); ctx.lineTo(cx + b + 4, cy - b - 3); ctx.lineTo(cx + b + 4, cy - b + 2);
      ctx.moveTo(cx - b - 4, cy + b - 2); ctx.lineTo(cx - b - 4, cy + b + 3); ctx.lineTo(cx - b + 1, cy + b + 3);
      ctx.moveTo(cx + b - 1, cy + b + 3); ctx.lineTo(cx + b + 4, cy + b + 3); ctx.lineTo(cx + b + 4, cy + b - 2);
    } else {
      ctx.moveTo(cx - b + 1, cy - b - 3); ctx.lineTo(cx - b + 1, cy - b + 2); ctx.lineTo(cx - b - 4, cy - b + 2);
      ctx.moveTo(cx + b - 1, cy - b - 3); ctx.lineTo(cx + b - 1, cy - b + 2); ctx.lineTo(cx + b + 4, cy - b + 2);
      ctx.moveTo(cx - b + 1, cy + b + 3); ctx.lineTo(cx - b + 1, cy + b - 2); ctx.lineTo(cx - b - 4, cy + b - 2);
      ctx.moveTo(cx + b - 1, cy + b + 3); ctx.lineTo(cx + b - 1, cy + b - 2); ctx.lineTo(cx + b + 4, cy + b - 2);
    }
    ctx.stroke();
    ctx.restore();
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

  function triggerGameOver() {
    if (fpReturnMode === 'online') return;
    if (gameState === 'gameover') return;
    stopAllAudio();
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
      const stems = useBfMix
        ? ['Inst-bf', 'Inst']
        : (wantsErect
          ? ['Inst-erect', 'Inst']
          : (wantsPico ? ['Inst-pico', 'Inst-Pico', 'Inst'] : ['Inst']));
      const buf = await loadSongStem(audioCtx, item.id, stems);
      if (token !== fpPreviewToken || gameState !== 'freeplay') return;
      if (buf) playLoopBuffer(buf, 12, 0.65);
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
        ? (isHellDiff ? ['chart-hell', 'hell', 'chart-erect', 'chart'] : ['chart-erect', 'chart'])
        : (wantsPico
          ? ['chart-pico', 'pico-chart', 'pico', 'chart']
          : ['chart', effectiveDiff, 'hard', 'legacy']));
    const metadataSuffixes = useBfMix
      ? ['metadata-bf', 'metadata']
      : (wantsErect
        ? ['metadata-erect', 'metadata']
        : (wantsPico ? ['metadata-pico', 'pico-metadata', 'metadata'] : ['metadata']));
    const chartCandidates = chartSuffixes.flatMap((suffix) =>
      chartNames.map((name) => `./charts/${id}/${name}-${suffix}.json`)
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

    const [instBuf, pVoxBuf, oVoxBuf] = await Promise.all([
      loadSongStem(audioCtx, id, instStems),
      loadSongStem(audioCtx, id, playerVoxStems),
      loadSongStem(audioCtx, id, oppVoxStems),
    ]);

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
      const songStartAt = onlineScheduledStartAt + 5000;
      const countdownStartAt = songStartAt - beatSec * 4 * 1000;
      const waitSeconds = Math.max(0, (countdownStartAt - serverNowEstimate) / 1000);
      const pkg = onlinePreparedPkg;
      onlinePreparedPkg = null;
      beginSongCountdown(pkg, waitSeconds);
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
    activeSongMeta = songMeta;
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
      charLabel: charVariation === 'pico' || isBlazin ? 'PICO' : 'BOYFRIEND',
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
        const preKeep = new Set([targetBf, targetGf, targetOpp].filter(Boolean));
        for (const k of Array.from(loadedCharCache.keys())) {
          if (!preKeep.has(k)) loadedCharCache.delete(k);
        }
      }

      await loadStageBundle(activeStageId);
      if (token !== loadState.token) return;
      camera.setVerticalBounds(loadedStages.get(activeStageId)?.cameraBounds || null);
      loadState.progress = 0.35;
      loadState.stepText = 'LOADING CHARACTERS...';

      await setStageCast(targetBf, DEVICE_PROFILE.skipGf ? null : targetGf, targetOpp, hideOpp, onlineSkins?.playerPartner || null, onlineSkins?.opponentPartner || null);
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
      opponentStrums.configureLayout(prefs.layout, pDownscroll);
      playerStrums.configureLayout(prefs.layout, pDownscroll);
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
        const keepChars = isMobileDevice
          ? new Set([targetBf, targetGf, targetOpp, activePlayerId, equippedSkin].filter(Boolean))
          : new Set(['boyfriend', 'gf', 'dad', 'pico', targetBf, targetGf, targetOpp, activePlayerId, equippedSkin].filter(Boolean));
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
        if (boyfriend?.atlas) boyfriend.atlas.useTrimmedCache = true;
        if (opponentChar?.atlas) opponentChar.atlas.useTrimmedCache = true;
        if (girlfriend?.atlas) girlfriend.atlas.useTrimmedCache = true;
        boyfriend.prebakeFrames();
        if (opponentChar) opponentChar.prebakeFrames();
        if (girlfriend) girlfriend.prebakeFrames();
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
        loadState.pendingStartFn = () => beginSongCountdown(pkg);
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

  function getDirFromCode(code) {
    const customIdx = prefs.keybinds.indexOf(code);
    if (customIdx !== -1) return customIdx;
    const arrowMap = { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };
    return code in arrowMap ? arrowMap[code] : -1;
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
          if (boyfriend) boyfriend.playAnim(dirToSingAnim[dir], true, false);
          if (oppSinger) oppSinger.playAnim(dirToSingAnim[dir], true, false);
        } else if (targetNote.origSide === 'opponent') {
          if (oppSinger) oppSinger.playAnim(dirToSingAnim[dir], true, false);
        } else if (boyfriend) {
          boyfriend.playAnim(dirToSingAnim[dir], true, false);
        }
      } else if (localSinger) {
        localSinger.playAnim(dirToSingAnim[dir], true, false);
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
        if (localSinger) localSinger.playAnim(dirToMissAnim[dir], true, false);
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
        prefs.keybinds[rebindingDir] = e.code;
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
      if (e.code === 'Tab' && !onlineSongPickMode) {
        e.preventDefault();
        fpPlayableChar = fpPlayableChar === 'bf' ? 'pico' : 'bf';
        fpCategoryIdx = Math.min(fpCategoryIdx, getFreeplayCategories().length - 1);
        fpCharSwitchFlash = 1.0;
        const updatedList = getFilteredFreeplayItems();
        fpSelected = Math.min(fpSelected, updatedList.length - 1);
        fpSelectedFloat = fpSelected;
        updateFreeplayPreview();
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
      const totalOptions = 33;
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
      opponentStrums.configureLayout(prefs.layout, pDownscroll);
      playerStrums.configureLayout(prefs.layout, pDownscroll);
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
    storyPlaylist = [...wk.tracks];
    const firstId = storyPlaylist.shift();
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
    if (!Array.isArray(prefs.noteColors)) {
      prefs.noteColors = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
    }
    const cur = prefs.noteColors[noteColorLane] || [0, 0, 0];
    if (noteColorProp === 0) {
      cur[0] = Math.max(-180, Math.min(180, cur[0] + delta * 5));
    } else if (noteColorProp === 1) {
      cur[1] = Math.max(-100, Math.min(100, cur[1] + delta * 5));
    } else {
      cur[2] = Math.max(-100, Math.min(100, cur[2] + delta * 5));
    }
    prefs.noteColors[noteColorLane] = cur;
    prefs.noteColorMode = 'simple';
    scheduleNotePreviewSync(false);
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
      if (fullBake && typeof noteRenderer !== 'undefined' && noteRenderer?.rebuildColoredSprites) {
        noteRenderer.rebuildColoredSprites(prefs.noteColors, prefs.noteColorMode, prefs.notePartColors, false);
      }
    }, 140);
  }

  function flushNoteColorChanges() {
    if (notePrefsSaveTimer) {
      clearTimeout(notePrefsSaveTimer);
      notePrefsSaveTimer = null;
    }
    savePrefs(prefs);
    if (typeof noteRenderer !== 'undefined' && noteRenderer?.rebuildColoredSprites) {
      noteRenderer.rebuildColoredSprites(prefs.noteColors, prefs.noteColorMode, prefs.notePartColors, false);
    }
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

  function hasCustomSimpleColors() {
    return Array.isArray(prefs.noteColors) && prefs.noteColors.some((c) => c[0] !== 0 || c[1] !== 0 || c[2] !== 0);
  }

  function hasCustomAdvancedColors() {
    if (!Array.isArray(prefs.notePartColors)) return false;
    for (let i = 0; i < 4; i++) {
      const p = prefs.notePartColors[i];
      const d = ADV_DEFAULT_PARTS[i];
      if (!p) continue;
      for (const k of ADV_PART_KEYS) {
        if (p[k][0] !== d[k][0] || p[k][1] !== d[k][1] || p[k][2] !== d[k][2]) return true;
      }
    }
    return false;
  }

  function resetAllNoteColorsToDefault() {
    prefs.noteColors = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
    prefs.notePartColors = ADV_DEFAULT_PARTS.map((d) => ({
      inner: [...d.inner],
      highlight: [...d.highlight],
      outline: [...d.outline],
    }));
    savePrefs(prefs);
    if (typeof noteRenderer !== 'undefined' && noteRenderer?.rebuildColoredSprites) {
      noteRenderer.rebuildColoredSprites(prefs.noteColors, prefs.noteColorMode, prefs.notePartColors);
    }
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
      noteRenderer.rebuildColoredSprites(prefs.noteColors, prefs.noteColorMode, prefs.notePartColors);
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
    if (!Array.isArray(prefs.notePartColors)) {
      prefs.notePartColors = ADV_DEFAULT_PARTS.map((d) => ({ inner: [...d.inner], highlight: [...d.highlight], outline: [...d.outline] }));
    }
    const key = ADV_PART_KEYS[advNotePart];
    return prefs.notePartColors[advNoteLane][key];
  }

    let _advPendingRaf = false;
  let _advDirtySave = false;

  function scheduleNotePreviewSync(isDragging = false) {
    _advDirtySave = true;
    if (!isDragging) {
      savePrefs(prefs);
      _advDirtySave = false;
      if (typeof noteRenderer !== 'undefined' && noteRenderer?.rebuildColoredSprites) {
        noteRenderer.rebuildColoredSprites(prefs.noteColors, prefs.noteColorMode, prefs.notePartColors, false);
      }
      return;
    }
    if (_advPendingRaf) return;
    _advPendingRaf = true;
    requestAnimationFrame(() => {
      _advPendingRaf = false;
      if (typeof noteRenderer !== 'undefined' && noteRenderer?.rebuildColoredSprites) {
        noteRenderer.rebuildColoredSprites(prefs.noteColors, prefs.noteColorMode, prefs.notePartColors, true);
      }
    });
  }

  function flushNoteColorSave() {
    if (!_advDirtySave) return;
    _advDirtySave = false;
    savePrefs(prefs);
    if (typeof noteRenderer !== 'undefined' && noteRenderer?.rebuildColoredSprites) {
      noteRenderer.rebuildColoredSprites(prefs.noteColors, prefs.noteColorMode, prefs.notePartColors, false);
    }
  }

  function setAdvCurrentRgb(rgb, isDragging = false) {
    if (!Array.isArray(prefs.notePartColors)) {
      prefs.notePartColors = ADV_DEFAULT_PARTS.map((d) => ({ inner: [...d.inner], highlight: [...d.highlight], outline: [...d.outline] }));
    }
    const key = ADV_PART_KEYS[advNotePart];
    prefs.notePartColors[advNoteLane][key] = rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))));
    prefs.noteColorMode = 'advanced';
    scheduleNotePreviewSync(isDragging);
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

    // 4 Arrow Lane Buttons
    for (let i = 0; i < 4; i++) {
      const lx = 115 + i * 142;
      const ly = 240;
      const isLaneSel = advNoteLane === i;
      ctx.fillStyle = isLaneSel ? 'rgba(30, 26, 16, 0.65)' : 'rgba(30, 26, 16, 0.28)';
      ctx.fillRect(lx - 56, ly - 56, 112, 112);
      ctx.strokeStyle = isLaneSel ? '#FFFFFF' : 'rgba(30, 26, 16, 0.65)';
      ctx.lineWidth = isLaneSel ? 4 : 2;
      ctx.strokeRect(lx - 56, ly - 56, 112, 112);

      if (typeof noteRenderer !== 'undefined' && noteRenderer?.drawNote) {
        noteRenderer.drawNote(ctx, previewDirs[i], lx, ly, isLaneSel ? 0.56 : 0.48, 1);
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
      noteRenderer.drawNote(ctx, previewDirs[advNoteLane], leftCenterX, bigY - 12, 1.25, 1);
    }
    drawFnfOutlinedText(
      NOTE_LANE_NAMES[advNoteLane] + ' - ' + ADV_PART_LABELS[advNotePart],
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
        advNoteLane = (advNoteLane + 3) % 4;
      } else if (e.code === 'KeyE') {
        advNoteLane = (advNoteLane + 1) % 4;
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
      // 4 Arrow Lane Boxes
      for (let i = 0; i < 4; i++) {
        const lx = 115 + i * 142;
        if (Math.abs(mx - lx) <= 58 && Math.abs(my - 240) <= 58) {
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

    const startX = CANVAS_WIDTH / 2 - 255;
    const previewY = 235;
    const previewDirs = ['left', 'down', 'up', 'right'];
    for (let i = 0; i < 4; i++) {
      const px = startX + i * 170;
      const selected = i === noteColorLane;

      ctx.fillStyle = selected ? 'rgba(30, 26, 16, 0.48)' : 'rgba(30, 26, 16, 0.24)';
      ctx.fillRect(px - 68, previewY - 68, 136, 136);
      ctx.strokeStyle = selected ? '#FFFFFF' : 'rgba(30, 26, 16, 0.65)';
      ctx.lineWidth = selected ? 4 : 2;
      ctx.strokeRect(px - 68, previewY - 68, 136, 136);

      if (typeof noteRenderer !== 'undefined' && noteRenderer?.drawNote) {
        noteRenderer.drawNote(ctx, previewDirs[i], px, previewY, selected ? 0.72 : 0.62, 1);
      }

      drawFnfOutlinedText(NOTE_LANE_NAMES[i], px, previewY + 98, 24, selected ? '#FFFFFF' : '#E8DCA8', 'center');
    }

    const curVals = prefs.noteColors[noteColorLane] || [0, 0, 0];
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
      noteColorLane = (noteColorLane + 3) % 4;
    } else if (e.code === 'KeyE') {
      noteColorLane = (noteColorLane + 1) % 4;
    } else if (e.code === 'KeyR') {
      prefs.noteColors[noteColorLane] = [0, 0, 0];
      savePrefs(prefs);
      if (typeof noteRenderer !== 'undefined' && noteRenderer?.rebuildColoredSprites) noteRenderer.rebuildColoredSprites(prefs.noteColors, prefs.noteColorMode, prefs.notePartColors);
    }
  }, true);

  canvas.addEventListener('pointerdown', (e) => {
    if (gameState !== 'note_colors') return;
    if (/^F([1-9]|1[0-2])$/.test(e.code)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const { mx, my } = getCanvasLogicalPos(e);

    // Back button (bottom-left)
    if (mx <= 290 && my >= CANVAS_HEIGHT - 80) {
      gameState = 'note_colors_hub';
      return;
    }
    // Reset button (bottom-right)
    if (mx >= CANVAS_WIDTH - 310 && my >= CANVAS_HEIGHT - 80) {
      prefs.noteColors[noteColorLane] = [0, 0, 0];
      savePrefs(prefs);
      if (typeof noteRenderer !== 'undefined' && noteRenderer?.rebuildColoredSprites) noteRenderer.rebuildColoredSprites(prefs.noteColors, prefs.noteColorMode, prefs.notePartColors);
      return;
    }
    // 4 Note lane boxes
    const startX = CANVAS_WIDTH / 2 - 240;
    const previewY = 235;
    if (Math.abs(my - previewY) <= 85) {
      for (let i = 0; i < 4; i++) {
        if (Math.abs(mx - (startX + i * 160)) <= 72) {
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
    } else if (idx >= 6 && idx <= 9 && dir === 0) {
      rebindingBotplayKey = false;
      rebindingDir = idx - 6;
    } else if (idx === 10) {
      prefs.botplay = !prefs.botplay;
      savePrefs(prefs);
    } else if (idx === 11 && dir === 0) {
      rebindingDir = -1;
      rebindingBotplayKey = true;
    } else if (idx === 12) {
      const caps = [30, 45, 60, 75, 90, 120, 0];
      const cur = Math.max(0, caps.indexOf(Number(prefs.fpsCap)));
      prefs.fpsCap = caps[(cur + step + caps.length) % caps.length];
      savePrefs(prefs);
    } else if (idx === 13) {
      prefs.showFps = !prefs.showFps;
      savePrefs(prefs);
    } else if (idx === 14) {
      const playOrder = ['player', 'opponent', 'both'];
      const curPlay = Math.max(0, playOrder.indexOf(prefs.playAs || 'player'));
      prefs.playAs = playOrder[(curPlay + step + playOrder.length) % playOrder.length];
      savePrefs(prefs);
    } else if (idx === 15) {
      prefs.upsideDown = !prefs.upsideDown;
      savePrefs(prefs);
    } else if (idx === 16) {
      const curScale = Number(prefs.noteScale) || 1.0;
      const nextScale = Math.round((curScale + step * 0.25) * 4) / 4;
      prefs.noteScale = nextScale > 1.5 ? 0.5 : (nextScale < 0.5 ? 1.5 : nextScale);
      savePrefs(prefs);
    } else if (idx === 17) {
      prefs.squishNotes = !prefs.squishNotes;
      savePrefs(prefs);
    } else if (idx === 18) {
      prefs.bouncyNotes = !prefs.bouncyNotes;
      savePrefs(prefs);
    } else if (idx === 19) {
      const curRate = Number(prefs.playbackRate) || 1.0;
      const nextRate = Math.round((curRate + step * 0.05) * 20) / 20;
      prefs.playbackRate = nextRate > 2.0 ? 0.5 : (nextRate < 0.5 ? 2.0 : nextRate);
      savePrefs(prefs);
    } else if (idx === 20) {
      const curSpeed = Number(prefs.scrollSpeed) || 1.0;
      const nextSpeed = Math.round((curSpeed + step * 0.1) * 10) / 10;
      prefs.scrollSpeed = nextSpeed > 3.0 ? 0.5 : (nextSpeed < 0.5 ? 3.0 : nextSpeed);
      savePrefs(prefs);
    } else if (idx === 21) {
      prefs.mirrorMode = !prefs.mirrorMode;
      savePrefs(prefs);
    } else if (idx === 22) {
      prefs.instakill = !prefs.instakill;
      if (prefs.instakill) prefs.practiceMode = false;
      savePrefs(prefs);
    } else if (idx === 23) {
      prefs.practiceMode = !prefs.practiceMode;
      if (prefs.practiceMode) prefs.instakill = false;
      savePrefs(prefs);
    } else if (idx === 24) {
      const modOrder = ['off', 'tipsy', 'drunk', 'beatswap', 'tornado'];
      const curMod = Math.max(0, modOrder.indexOf(prefs.modchart || 'off'));
      prefs.modchart = modOrder[(curMod + step + modOrder.length) % modOrder.length];
      savePrefs(prefs);
    } else if (idx === 25) {
      prefs.randomizer = !prefs.randomizer;
      savePrefs(prefs);
    } else if (idx === 26) {
      prefs.healthDrain = !prefs.healthDrain;
      savePrefs(prefs);
    } else if (idx === 27) {
      prefs.hitsounds = !prefs.hitsounds;
      savePrefs(prefs);
    } else if (idx === 28) {
      prefs.discoNotes = !prefs.discoNotes;
      savePrefs(prefs);
    } else if (idx === 29) {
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
    } else if (idx === 30 && dir === 0) {
      noteColorHubSelection = 0;
      gameState = 'note_colors_hub';
    } else if (idx === 31 && dir === 0) {
      openCostumesHub();
    } else if (idx === 32 && dir === 0) {
      rebindingBotplayKey = false;
      exitOptionsMenu();
    }
  }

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

    const fsRect = getFullscreenButtonRect();
    if (fsRect && mx >= fsRect.x && mx <= fsRect.x + fsRect.w && my >= fsRect.y && my <= fsRect.y + fsRect.h) {
      suppressNextClick = true;
      toggleFullscreenMode();
      return;
    }

    if (gameState === 'title') {
      titleEntered = true;
      titleFlashAlpha = 1.0;
      enterMainMenu();
      return;
    }

    const isTouchInput = e.pointerType === 'touch' || e.pointerType === 'pen' || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
    if ((gameState === 'playing' || gameState === 'countdown') && (prefs.layout === 'vslice' || isTouchInput)) {
      // Top-right mobile pause button hit area
      if (isTouchInput && mx >= CANVAS_WIDTH - 96 && my <= 84) {
        pauseGameplay();
        return;
      }
      const lane = getDirectTouchLane(mx, my);
      if (lane === -1) return;
      activeTouches.set(e.pointerId, lane);
      heldDirs[lane] = true;
      if (gameState === 'playing') triggerNoteHit(lane);
      else getStrumsForSide(getLocalSide()).setState(lane, 'press');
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
            fpPlayableChar = fpPlayableChar === 'bf' ? 'pico' : 'bf';
            fpCategoryIdx = Math.min(fpCategoryIdx, getFreeplayCategories().length - 1);
            fpCharSwitchFlash = 1.0;
            const updatedList = getFilteredFreeplayItems();
            fpSelected = Math.min(fpSelected, updatedList.length - 1);
            fpSelectedFloat = fpSelected;
            updateFreeplayPreview();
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
      const d0 = Math.floor(comboCount / 100) % 10;
      const d1 = Math.floor(comboCount / 10) % 10;
      const d2 = comboCount % 10;
      const img0 = numImgs[d0];
      const img1 = numImgs[d1];
      const img2 = numImgs[d2];

      if (img0 && img1 && img2) {
        const numScale = 0.52;
        const digitW = 46 * numScale * 1.9;
        const totalW = 3 * digitW;
        const imgs = [img0, img1, img2];
        for (let idx = 0; idx < 3; idx++) {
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

  function renderWorld(dt) {
    camera.update(dt);

    ctx.fillStyle = '#1b1528';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const flipWorld = Boolean(prefs.upsideDown) && !(fpReturnMode === 'online' && onlineSession) && (gameState === 'playing' || gameState === 'countdown' || gameState === 'paused');
    ctx.save();
    ctx.translate(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
    ctx.scale(flipWorld ? -camera.drawZoom : camera.drawZoom, flipWorld ? -camera.drawZoom : camera.drawZoom);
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
    ctx.translate(Math.round(-camera.scrollX), Math.round(-camera.scrollY));
    if (girlfriend) girlfriend.draw(ctx);
    if (opponentPartner) opponentPartner.draw(ctx);
    if (opponentChar) opponentChar.draw(ctx);
    if (boyfriendPartner) boyfriendPartner.draw(ctx);
    boyfriend.draw(ctx);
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

    if (!isPicoMode && djAnimateRenderer.valid) {
      djAnimateRenderer.drawAtBottomCenter(ctx, 215, 718, 435, now / 1000);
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
          fpStarsImg,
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
    ctx.strokeStyle = onlineSongPickMode ? '#67E8F9' : isPicoMode ? '#A3E635' : '#38BDF8';
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = 'bold 17px "VCR OSD Mono", "Segoe UI", sans-serif';
    ctx.fillStyle = onlineSongPickMode ? '#A5F3FC' : isPicoMode ? '#BEF264' : '#7DD3FC';
    ctx.fillText(
      onlineSongPickMode ? 'ENTER: PICK SONG / MIX' : `[TAB] CHAR: ${isPicoMode ? 'PICO' : 'BOYFRIEND'}`,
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
      { type: 'choice', name: 'LEFT', value: rebindingDir === 0 ? 'PRESS KEY' : formatKeyCode(prefs.keybinds[0]) },
      { type: 'choice', name: 'DOWN', value: rebindingDir === 1 ? 'PRESS KEY' : formatKeyCode(prefs.keybinds[1]) },
      { type: 'choice', name: 'UP', value: rebindingDir === 2 ? 'PRESS KEY' : formatKeyCode(prefs.keybinds[2]) },
      { type: 'choice', name: 'RIGHT', value: rebindingDir === 3 ? 'PRESS KEY' : formatKeyCode(prefs.keybinds[3]) },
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
    const showVsliceTouchLanes = prefs.layout === 'vslice' || hasTouchScreen;
    if (showVsliceTouchLanes) {
      const laneW = CANVAS_WIDTH >> 2;
      if (heldDirs[0]) { ctx.fillStyle = 'rgba(194, 75, 153, 0.16)'; ctx.fillRect(0, 0, laneW, CANVAS_HEIGHT); }
      if (heldDirs[1]) { ctx.fillStyle = 'rgba(0, 255, 255, 0.16)'; ctx.fillRect(laneW, 0, laneW, CANVAS_HEIGHT); }
      if (heldDirs[2]) { ctx.fillStyle = 'rgba(18, 250, 5, 0.16)'; ctx.fillRect(laneW * 2, 0, laneW, CANVAS_HEIGHT); }
      if (heldDirs[3]) { ctx.fillStyle = 'rgba(249, 57, 63, 0.16)'; ctx.fillRect(laneW * 3, 0, laneW, CANVAS_HEIGHT); }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(laneW, 0); ctx.lineTo(laneW, CANVAS_HEIGHT);
      ctx.moveTo(laneW * 2, 0); ctx.lineTo(laneW * 2, CANVAS_HEIGHT);
      ctx.moveTo(laneW * 3, 0); ctx.lineTo(laneW * 3, CANVAS_HEIGHT);
      ctx.stroke();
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
      ctx.filter = `hue-rotate(${hueDeg}deg) saturate(1.4)`;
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
        const noteDownscroll = (strum === playerStrums) ? pDownscroll : false;
        const scrollDir = noteDownscroll ? -1 : 1;
        const receptor = strum.receptors[note.dir];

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
            if (singer) singer.playAnim(dirToSingAnim[n.dir], true, false);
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
            else oppSingingNow = true;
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
                  if (boyfriend) boyfriend.playAnim(dirToSingAnim[n.dir], true, false);
                  if (oppSinger) oppSinger.playAnim(dirToSingAnim[n.dir], true, false);
                } else if (n.origSide === 'opponent') {
                  if (oppSinger) oppSinger.playAnim(dirToSingAnim[n.dir], true, false);
                } else if (boyfriend) {
                  boyfriend.playAnim(dirToSingAnim[n.dir], true, false);
                }
              } else if (localSinger) {
                localSinger.playAnim(dirToSingAnim[n.dir], true, false);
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
            if (localSinger) localSinger.playAnim(dirToMissAnim[n.dir], true, false);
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
              if (localSinger) localSinger.playAnim(dirToSingAnim[n.dir], false, false);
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

      const anyDirHeld = heldDirs[0] || heldDirs[1] || heldDirs[2] || heldDirs[3];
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
        opponentPartner.update(dt, onlineMatch && localSide === 'opponent' && (onlineSession.slot || 0) === 1 ? anyDirHeld : false);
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
          startSong({
            songId: nextSongId,
            diffName: activeDiffName,
            charVariation: activeCharVariation,
            returnMode: 'story',
          });
        } else {
          if (fpReturnMode === 'story') storyWeekScore += score;
          gameState = 'results';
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

    drawFullscreenButton();
    ctx.imageSmoothingEnabled = !prefs.potatoMode;
    renderFpsCounter();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}

