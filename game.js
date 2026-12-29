// ============================================================================
// Gandalo Pyrometer - Phase 1 Core Engine
// ============================================================================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Canvas logical dimensions
const CANVAS_WIDTH = canvas.width;   // 960
const CANVAS_HEIGHT = canvas.height; // 600

// Custom state variable
const GAME_STATES = Object.freeze({
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  GAME_OVER: 'GAME_OVER'
});

let gameState = GAME_STATES.MENU;

// Core game variables
const gameVars = {
  score: 0,
  level: 1,
  lives: 3,
  temperature: 25,     // Current pyrometer reading (°C)
  maxTemperature: 1000,
  elapsedTime: 0,
  fps: 0
};

// Player / Pyrometer probe variables
const player = {
  x: CANVAS_WIDTH / 2,
  y: CANVAS_HEIGHT / 2,
  radius: 18,
  speed: 320,
  angle: 0,
  color: '#ff6b35'
};

// Keyboard & Mouse input state
const input = {
  keys: {},
  mouse: {
    x: CANVAS_WIDTH / 2,
    y: CANVAS_HEIGHT / 2,
    isDown: false,
    clicked: false
  }
};

// ----------------------------------------------------------------------------
// Input Listeners (Keyboard & Mouse)
// ----------------------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  input.keys[key] = true;

  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
    e.preventDefault();
  }

  if (key === 'enter' || key === ' ') {
    if (gameState === GAME_STATES.MENU || gameState === GAME_STATES.GAME_OVER) {
      startGame();
    }
  } else if (key === 'p' || key === 'escape') {
    if (gameState === GAME_STATES.PLAYING) {
      setState(GAME_STATES.PAUSED);
    } else if (gameState === GAME_STATES.PAUSED) {
      setState(GAME_STATES.PLAYING);
    }
  }
});

window.addEventListener('keyup', (e) => {
  input.keys[e.key.toLowerCase()] = false;
});

function updateMousePosition(e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = CANVAS_WIDTH / rect.width;
  const scaleY = CANVAS_HEIGHT / rect.height;
  input.mouse.x = (e.clientX - rect.left) * scaleX;
  input.mouse.y = (e.clientY - rect.top) * scaleY;
}

canvas.addEventListener('mousemove', updateMousePosition);

canvas.addEventListener('mousedown', (e) => {
  updateMousePosition(e);
  input.mouse.isDown = true;
  input.mouse.clicked = true;

  if (gameState === GAME_STATES.MENU || gameState === GAME_STATES.GAME_OVER) {
    startGame();
  }
});

window.addEventListener('mouseup', () => {
  input.mouse.isDown = false;
});

// ----------------------------------------------------------------------------
// State Management
// ----------------------------------------------------------------------------
function setState(nextState) {
  gameState = nextState;
}

function resetGameVariables() {
  gameVars.score = 0;
  gameVars.level = 1;
  gameVars.lives = 3;
  gameVars.temperature = 25;
  gameVars.elapsedTime = 0;

  player.x = CANVAS_WIDTH / 2;
  player.y = CANVAS_HEIGHT / 2;
  player.angle = 0;
}

function startGame() {
  resetGameVariables();
  setState(GAME_STATES.PLAYING);
}

// ----------------------------------------------------------------------------
// Update Logic
// ----------------------------------------------------------------------------
function update(dt) {
  if (gameState !== GAME_STATES.PLAYING) {
    input.mouse.clicked = false;
    return;
  }

  gameVars.elapsedTime += dt;

  // Keyboard movement (WASD or Arrow keys)
  let moveX = 0;
  let moveY = 0;

  if (input.keys['w'] || input.keys['arrowup']) moveY -= 1;
  if (input.keys['s'] || input.keys['arrowdown']) moveY += 1;
  if (input.keys['a'] || input.keys['arrowleft']) moveX -= 1;
  if (input.keys['d'] || input.keys['arrowright']) moveX += 1;

  if (moveX !== 0 || moveY !== 0) {
    const length = Math.hypot(moveX, moveY);
    player.x += (moveX / length) * player.speed * dt;
    player.y += (moveY / length) * player.speed * dt;
  }

  // Clamp player inside canvas bounds
  player.x = Math.max(player.radius, Math.min(CANVAS_WIDTH - player.radius, player.x));
  player.y = Math.max(player.radius, Math.min(CANVAS_HEIGHT - player.radius, player.y));

  // Aim pyrometer toward mouse cursor
  player.angle = Math.atan2(input.mouse.y - player.y, input.mouse.x - player.x);

  // Sample interaction: holding mouse or spacebar heats the pyrometer
  if (input.mouse.isDown || input.keys[' ']) {
    gameVars.temperature = Math.min(gameVars.maxTemperature, gameVars.temperature + 180 * dt);
    gameVars.score += Math.round(50 * dt);
  } else {
    gameVars.temperature = Math.max(25, gameVars.temperature - 90 * dt);
  }

  input.mouse.clicked = false;
}

// ----------------------------------------------------------------------------
// Rendering System
// ----------------------------------------------------------------------------
function drawBackgroundGrid() {
  ctx.fillStyle = '#0d111a';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  const gridSize = 40;

  for (let x = 0; x <= CANVAS_WIDTH; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CANVAS_HEIGHT);
    ctx.stroke();
  }

  for (let y = 0; y <= CANVAS_HEIGHT; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CANVAS_WIDTH, y);
    ctx.stroke();
  }
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);

  // Pyrometer body
  ctx.fillStyle = player.color;
  ctx.beginPath();
  ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
  ctx.fill();

  // Pyrometer nozzle / aim indicator
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(player.radius - 4, -4, 14, 8);

  ctx.restore();
}

function drawReticle() {
  const { x, y, isDown } = input.mouse;
  ctx.save();
  ctx.strokeStyle = isDown ? '#ff6b35' : '#4cc9f0';
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x - 15, y);
  ctx.lineTo(x + 15, y);
  ctx.moveTo(x, y - 15);
  ctx.lineTo(x, y + 15);
  ctx.stroke();
  ctx.restore();
}

function drawHUD() {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 22, 0.78)';
  ctx.fillRect(12, 12, 260, 110);
  ctx.strokeStyle = '#2b3448';
  ctx.strokeRect(12, 12, 260, 110);

  ctx.fillStyle = '#f3f5f8';
  ctx.font = '14px monospace';
  ctx.fillText(`STATE: ${gameState}`, 24, 34);
  ctx.fillText(`SCORE: ${gameVars.score}`, 24, 54);
  ctx.fillText(`TEMP : ${Math.round(gameVars.temperature)} °C`, 24, 74);
  ctx.fillText(`LEVEL: ${gameVars.level}  LIVES: ${gameVars.lives}`, 24, 94);
  ctx.fillText(`FPS  : ${gameVars.fps}`, 24, 114);
  ctx.restore();
}

function drawOverlay(title, subtitle) {
  ctx.save();
  ctx.fillStyle = 'rgba(9, 11, 16, 0.75)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6b35';
  ctx.font = 'bold 44px Segoe UI, sans-serif';
  ctx.fillText(title, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 20);

  ctx.fillStyle = '#d0d7e2';
  ctx.font = '18px Segoe UI, sans-serif';
  ctx.fillText(subtitle, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 24);
  ctx.restore();
}

function render() {
  drawBackgroundGrid();

  if (gameState === GAME_STATES.MENU) {
    drawOverlay('GANDALO PYROMETER', 'Press ENTER, SPACE, or Click to Start');
  } else if (gameState === GAME_STATES.PLAYING) {
    drawPlayer();
    drawReticle();
    drawHUD();
  } else if (gameState === GAME_STATES.PAUSED) {
    drawPlayer();
    drawHUD();
    drawOverlay('PAUSED', 'Press P or ESC to Resume');
  } else if (gameState === GAME_STATES.GAME_OVER) {
    drawHUD();
    drawOverlay('GAME OVER', `Final Score: ${gameVars.score} — Press ENTER or Click to Restart`);
  }
}

// ----------------------------------------------------------------------------
// Main Game Loop
// ----------------------------------------------------------------------------
let lastTime = performance.now();

function gameLoop(now) {
  const rawDt = (now - lastTime) / 1000;
  const dt = Math.min(rawDt, 0.1); // Clamp delta time for stability
  lastTime = now;

  if (rawDt > 0) {
    gameVars.fps = Math.round(1 / rawDt);
  }

  update(dt);
  render();

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
