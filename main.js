import { CANVAS_HEIGHT, CANVAS_WIDTH } from './game-data.js';
import { ctx } from './game-state.js';
import { init } from './game-controller.js';

init().catch((err) => {
  console.error(err);
  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = '#ff5555';
  ctx.font = '20px monospace';
  ctx.fillText(`Error: ${err.message}`, 40, 60);
});
