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

// Player / Cable Sheave Pyrometer Operator
const player = {
  x: CANVAS_WIDTH / 2,
  y: CANVAS_HEIGHT - 95,
  width: 32,
  height: 52,
  radius: 20,
  speed: 260,
  facing: 1,         // 1 = right, -1 = left
  animState: 'idle', // 'idle' | 'walking' | 'interacting'
  animTimer: 0,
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
// Phase 4: Cable Sheave Pyrometer Mechanisms
// ----------------------------------------------------------------------------
const FILAMENT_STATES = Object.freeze({
  BLUE: { name: 'blue', color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.55)', label: 'BLUE' },
  GREEN: { name: 'green', color: '#4ade80', glow: 'rgba(74, 222, 128, 0.55)', label: 'GREEN' },
  YELLOW: { name: 'yellow', color: '#facc15', glow: 'rgba(250, 204, 21, 0.65)', label: 'YELLOW' },
  RED: { name: 'red', color: '#f87171', glow: 'rgba(248, 113, 113, 0.75)', label: 'RED' }
});

function getFilamentState(temp) {
  if (temp >= 750) return FILAMENT_STATES.RED;
  if (temp >= 500) return FILAMENT_STATES.YELLOW;
  if (temp >= 250) return FILAMENT_STATES.GREEN;
  return FILAMENT_STATES.BLUE;
}

const sheaveMechanisms = [
  { id: 1, x: 200, y: 465, radius: 28, temperature: 180, maxTemp: 1000, wheelAngle: 0, active: false },
  { id: 2, x: 480, y: 465, radius: 28, temperature: 360, maxTemp: 1000, wheelAngle: 0, active: false },
  { id: 3, x: 760, y: 465, radius: 28, temperature: 620, maxTemp: 1000, wheelAngle: 0, active: false }
];

function resetSheaveMechanisms() {
  sheaveMechanisms[0].temperature = 180;
  sheaveMechanisms[1].temperature = 360;
  sheaveMechanisms[2].temperature = 620;
  for (const m of sheaveMechanisms) {
    m.wheelAngle = 0;
    m.active = false;
  }
}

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
  player.y = CANVAS_HEIGHT - 95;
  player.facing = 1;
  player.animState = 'idle';
  player.animTimer = 0;
  player.angle = 0;

  resetSheaveMechanisms();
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

  const isMoving = moveX !== 0 || moveY !== 0;
  const isInteracting = input.mouse.isDown || input.keys[' '] || input.keys['e'];

  if (isMoving) {
    const length = Math.hypot(moveX, moveY);
    player.x += (moveX / length) * player.speed * dt;
    player.y += (moveY / length) * player.speed * dt;
    if (moveX !== 0) {
      player.facing = moveX > 0 ? 1 : -1;
    }
  }

  // Keep player inside the playable screen
  const halfW = player.width / 2 + 4;
  const halfH = player.height / 2 + 4;
  player.x = Math.max(halfW, Math.min(CANVAS_WIDTH - halfW, player.x));
  player.y = Math.max(halfH, Math.min(CANVAS_HEIGHT - halfH, player.y));

  // Update character animation state (idle, walking, interacting)
  player.animTimer += dt;
  if (isInteracting) {
    player.animState = 'interacting';
  } else if (isMoving) {
    player.animState = 'walking';
  } else {
    player.animState = 'idle';
  }

  // Aim pyrometer toward mouse cursor
  player.angle = Math.atan2(input.mouse.y - player.y, input.mouse.x - player.x);

  // Update cable sheave pyrometer mechanisms
  let totalTemp = 0;
  for (const mech of sheaveMechanisms) {
    const distToPlayer = Math.hypot(player.x - mech.x, player.y - mech.y);
    const distToMouse = Math.hypot(input.mouse.x - mech.x, input.mouse.y - mech.y);
    const playerInRange = distToPlayer <= 80;
    const mouseOnMech = distToMouse <= mech.radius + 16;

    mech.active = playerInRange || mouseOnMech;

    if (mech.active && isInteracting) {
      // Hold Space/E/Left-Click to heat up; hold Shift to cool/vent
      if (input.keys['shift']) {
        mech.temperature = Math.max(25, mech.temperature - 220 * dt);
      } else {
        mech.temperature = Math.min(mech.maxTemp, mech.temperature + 220 * dt);
        gameVars.score += Math.round(40 * dt);
      }
    } else {
      // Gradual ambient cooling
      mech.temperature = Math.max(25, mech.temperature - 18 * dt);
    }

    mech.wheelAngle += (0.8 + (mech.temperature / mech.maxTemp) * 5.5) * dt;
    totalTemp += mech.temperature;
  }

  gameVars.temperature = totalTemp / sheaveMechanisms.length;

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

function drawSheaveMechanisms() {
  for (const mech of sheaveMechanisms) {
    const filament = getFilamentState(mech.temperature);
    const tempRatio = Math.max(0, Math.min(1, mech.temperature / mech.maxTemp));

    ctx.save();
    ctx.translate(mech.x, mech.y);

    // Pedestal base
    ctx.fillStyle = '#1e2636';
    ctx.strokeStyle = mech.active ? '#ffd166' : '#3b475e';
    ctx.lineWidth = mech.active ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.roundRect(-34, 18, 68, 28, 5);
    ctx.fill();
    ctx.stroke();

    // Filament glow behind sheave wheel
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, mech.radius + 14);
    glow.addColorStop(0, filament.glow);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, mech.radius + 14, 0, Math.PI * 2);
    ctx.fill();

    // Spinning cable sheave wheel
    ctx.save();
    ctx.rotate(mech.wheelAngle);
    ctx.strokeStyle = '#9aa8bd';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, mech.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Spokes
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * -mech.radius, Math.sin(a) * -mech.radius);
      ctx.lineTo(Math.cos(a) * mech.radius, Math.sin(a) * mech.radius);
      ctx.stroke();
    }
    ctx.restore();

    // Center filament color indicator bulb
    ctx.fillStyle = filament.color;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0d111a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Clearly visible temperature indicator bar & readout
    const barW = 76;
    const barH = 10;
    const barX = -barW / 2;
    const barY = -mech.radius - 28;

    ctx.fillStyle = 'rgba(10, 14, 22, 0.88)';
    ctx.fillRect(barX - 4, barY - 18, barW + 8, 34);
    ctx.strokeStyle = '#3b475e';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX - 4, barY - 18, barW + 8, 34);

    ctx.fillStyle = '#1b2230';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = filament.color;
    ctx.fillRect(barX, barY, barW * tempRatio, barH);

    ctx.fillStyle = '#f3f5f8';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(mech.temperature)}°C [${filament.label}]`, 0, barY - 5);

    // Interactive prompt when player or cursor is near
    if (mech.active) {
      ctx.fillStyle = '#ffd166';
      ctx.font = '10px monospace';
      ctx.fillText('HOLD E/SPACE/CLICK (+HEAT) | SHIFT (-COOL)', 0, 60);
    }

    ctx.restore();
  }
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);

  const bob =
    player.animState === 'idle'
      ? Math.sin(player.animTimer * 3) * 1.5
      : player.animState === 'walking'
        ? Math.abs(Math.sin(player.animTimer * 12)) * -3
        : Math.sin(player.animTimer * 18) * 1;

  const legSwing =
    player.animState === 'walking' ? Math.sin(player.animTimer * 12) * 7 : 0;

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 24, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.strokeStyle = '#2b3448';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-5, 8);
  ctx.lineTo(-5 - legSwing, 22);
  ctx.moveTo(5, 8);
  ctx.lineTo(5 + legSwing, 22);
  ctx.stroke();

  // Torso (insulated operator jacket)
  ctx.save();
  ctx.translate(0, bob);
  ctx.fillStyle = player.color;
  ctx.beginPath();
  ctx.roundRect(-11, -10, 22, 22, 5);
  ctx.fill();

  // Head + safety helmet
  ctx.fillStyle = '#f4d3b2';
  ctx.beginPath();
  ctx.arc(0, -18, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(0, -20, 9, Math.PI, 0);
  ctx.fill();

  // Goggles
  ctx.fillStyle = '#4cc9f0';
  ctx.fillRect(player.facing > 0 ? 1 : -7, -20, 6, 3);

  // Pyrometer / sheave operating arm
  ctx.save();
  ctx.rotate(player.angle);
  ctx.fillStyle = '#8b99ad';
  ctx.fillRect(6, -3, 18, 6);

  if (player.animState === 'interacting') {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(26, 0, 5 + Math.sin(player.animTimer * 24) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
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
    drawSheaveMechanisms();
    drawPlayer();
    drawReticle();
    drawHUD();
  } else if (gameState === GAME_STATES.PAUSED) {
    drawSheaveMechanisms();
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
