/* green-power-runtime.js — auto-generated for Green Power (Keith -> Super Keith) */
(function (global) {
  const cfg = {
    songId: 'green-power',
    title: 'Green Power',
    bpm: 156,
    powerUpMs: 43076.92,
    powerUpBar: 28,
    keyCountByDiff: { easy: 4, normal: 5, hard: 6 },
    characters: {
      baseOpponent: 'keith',
      superOpponent: 'super-keith',
      player: 'bf',
    },
    audio: {
      inst: 'exports/green-power/Inst.wav',
      voices: 'exports/green-power/Voices.wav',
      voicesBf: 'exports/green-power/Voices-BF.wav',
      voicesKeith: 'exports/green-power/Voices-Keith.wav',
    },
    charts: {
      easy: 'exports/green-power/green-power-easy.json',
      normal: 'exports/green-power/green-power-normal.json',
      hard: 'exports/green-power/green-power-hard.json',
    },
    getKeyCount(diff) {
      const d = String(diff || 'normal').toLowerCase();
      return this.keyCountByDiff[d] || 5;
    },
    isSuperPhase(songTimeMs) {
      return Number(songTimeMs) >= this.powerUpMs;
    },
    drawAuraOverlay(ctx, x, y, w, h, songTimeMs, potatoMode) {
      if (!ctx || potatoMode) return;
      const dt = Number(songTimeMs) - this.powerUpMs;
      if (dt < -1200) return;
      ctx.save();
      if (dt < 0) {
        const p = Math.max(0, Math.min(1, (dt + 1200) / 1200));
        ctx.globalAlpha = 0.28 * p;
        ctx.fillStyle = '#22C55E';
        ctx.fillRect(x, y, w, h);
      } else {
        if (dt < 550) {
          ctx.globalAlpha = (1 - dt / 550) * 0.72;
          ctx.fillStyle = '#4ADE80';
          ctx.fillRect(x, y, w, h);
        }
        const pulse = 0.14 + 0.08 * Math.sin(dt * 0.012);
        ctx.globalAlpha = pulse;
        ctx.strokeStyle = '#22C55E';
        ctx.lineWidth = 10;
        ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
      }
      ctx.restore();
    },
  };
  global.GREEN_POWER_CONFIG = cfg;
})(typeof window !== 'undefined' ? window : globalThis);