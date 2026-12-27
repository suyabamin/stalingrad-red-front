import * as THREE from 'three';
import { Game } from './game/core/game';

// =====================
// BOOTSTRAP
// =====================

// Get the canvas element
const canvas = document.querySelector('canvas') as HTMLCanvasElement;
if (!canvas) {
  console.error('No canvas found in document');
  throw new Error('No canvas element found');
}

// Initialize the game
const game = new Game(canvas, 'mosin');

// =====================
// ANIMATION LOOP
// =====================

let lastTime = performance.now();
const fpsStats = { frames: 0, lastSecond: lastTime };

function animate() {
  requestAnimationFrame(animate);

  const now = performance.now();
  const deltaTime = (now - lastTime) / 1000;
  lastTime = now;

  // Update and render game
  game.update(deltaTime);
  game.render();

  // FPS tracking
  fpsStats.frames++;
  if (now - fpsStats.lastSecond > 1000) {
    fpsStats.lastSecond = now;
    fpsStats.frames = 0;
    document.title = `Stalingrad Web Edition — FPS: ${fpsStats.frames}`;
  }
}

animate();

// =====================
// RESIZE HANDLER
// =====================

window.addEventListener('resize', () => {
  game.onResize();
});

// =====================
// KEYBOARD INPUT
// =====================

window.addEventListener('keydown', (e) => {
  // Weapon switching
  if (e.code === 'Key1') {
    game.setWeapon('mosin');
  }
  if (e.code === 'Key2') {
    game.setWeapon('ppsh');
  }
  // Fire
  if (e.code === 'Mouse0') {
    e.preventDefault();
    game.fireWeapon();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Mouse0') {
    // Fire release handled by weapon system
  }
});