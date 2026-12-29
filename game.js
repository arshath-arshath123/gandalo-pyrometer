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

const FILAMENT_ORDER = ['blue', 'green', 'yellow', 'red'];

function getRandomFilamentName(exclude) {
  const choices = FILAMENT_ORDER.filter((f) => f !== exclude);
  return choices[Math.floor(Math.random() * choices.length)];
}

function getFilamentByName(name) {
  return FILAMENT_STATES[name.toUpperCase()] || FILAMENT_STATES.BLUE;
}

const sheaveMechanisms = [
  { id: 1, x: 200, y: 465, radius: 28, temperature: 180, maxTemp: 1000, wheelAngle: 0, active: false, selectedColor: 'blue', targetColor: 'green', regulation: 0 },
  { id: 2, x: 480, y: 465, radius: 28, temperature: 360, maxTemp: 1000, wheelAngle: 0, active: false, selectedColor: 'green', targetColor: 'yellow', regulation: 0 },
  { id: 3, x: 760, y: 465, radius: 28, temperature: 620, maxTemp: 1000, wheelAngle: 0, active: false, selectedColor: 'yellow', targetColor: 'red', regulation: 0 }
];

function resetSheaveMechanisms() {
  sheaveMechanisms[0].temperature = 180;
  sheaveMechanisms[0].selectedColor = 'blue';
  sheaveMechanisms[0].targetColor = 'green';

  sheaveMechanisms[1].temperature = 360;
  sheaveMechanisms[1].selectedColor = 'green';
  sheaveMechanisms[1].targetColor = 'yellow';

  sheaveMechanisms[2].temperature = 620;
  sheaveMechanisms[2].selectedColor = 'yellow';
  sheaveMechanisms[2].targetColor = 'red';

  for (const m of sheaveMechanisms) {
    m.wheelAngle = 0;
    m.active = false;
    m.regulation = 0;
  }
}

// ----------------------------------------------------------------------------
// Phase 5: Solid Colliders (Platforms, Conveyor Belts, Kiln, Obstacles)
// ----------------------------------------------------------------------------
const conveyorBelt = {
  x: 560,
  y: 520,
  width: 170,
  height: 22,
  offset: 0,
  speed: 45
};

const solidObstacles = [
  // Gondola boarding platform (left)
  { id: 'gondola_platform', x: 35, y: 390, width: 110, height: 24, color: '#3b475e', label: 'GONDOLA PLATFORM' },
  // Conveyor belt
  { id: 'conveyor_belt', x: conveyorBelt.x, y: conveyorBelt.y, width: conveyorBelt.width, height: conveyorBelt.height, color: '#2b3342', label: 'CONVEYOR' },
  // Industrial kiln station (right)
  { id: 'kiln_station', x: 775, y: 400, width: 145, height: 110, color: '#2b3342', label: 'KILN STATION' },
  // Environmental rocky obstacle
  { id: 'rock_obstacle', x: 320, y: 535, width: 64, height: 34, color: '#2e3748', label: 'ROCK' }
];

function getAllSolidColliders() {
  const colliders = [...solidObstacles];
  for (const mech of sheaveMechanisms) {
    colliders.push({
      id: `mech_${mech.id}`,
      x: mech.x - 34,
      y: mech.y + 12,
      width: 68,
      height: 34
    });
  }
  return colliders;
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function getPlayerHitbox() {
  return {
    x: player.x - player.width / 2,
    y: player.y - player.height / 2,
    width: player.width,
    height: player.height
  };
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
  } else if (gameState === GAME_STATES.PLAYING) {
    const activeMech = sheaveMechanisms.find((m) => m.active);
    if (activeMech) {
      if (key === '1') activeMech.selectedColor = 'blue';
      else if (key === '2') activeMech.selectedColor = 'green';
      else if (key === '3') activeMech.selectedColor = 'yellow';
      else if (key === '4') activeMech.selectedColor = 'red';
      else if (key === 'q') {
        const idx = FILAMENT_ORDER.indexOf(activeMech.selectedColor);
        activeMech.selectedColor = FILAMENT_ORDER[(idx + 1) % FILAMENT_ORDER.length];
      }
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

  // Animate conveyor belt
  conveyorBelt.offset = (conveyorBelt.offset + conveyorBelt.speed * dt) % 24;

  // Keyboard movement (WASD or Arrow keys) with axis-separated collision
  let moveX = 0;
  let moveY = 0;

  if (input.keys['w'] || input.keys['arrowup']) moveY -= 1;
  if (input.keys['s'] || input.keys['arrowdown']) moveY += 1;
  if (input.keys['a'] || input.keys['arrowleft']) moveX -= 1;
  if (input.keys['d'] || input.keys['arrowright']) moveX += 1;

  const isMoving = moveX !== 0 || moveY !== 0;
  const isInteracting = input.mouse.isDown || input.keys[' '] || input.keys['e'];
  const colliders = getAllSolidColliders();

  if (isMoving) {
    const length = Math.hypot(moveX, moveY);
    const dx = (moveX / length) * player.speed * dt;
    const dy = (moveY / length) * player.speed * dt;

    // Resolve X axis
    player.x += dx;
    let box = getPlayerHitbox();
    for (const c of colliders) {
      if (rectsOverlap(box, c)) {
        if (dx > 0) player.x = c.x - player.width / 2;
        else if (dx < 0) player.x = c.x + c.width + player.width / 2;
        box = getPlayerHitbox();
      }
    }

    // Resolve Y axis
    player.y += dy;
    box = getPlayerHitbox();
    for (const c of colliders) {
      if (rectsOverlap(box, c)) {
        if (dy > 0) player.y = c.y - player.height / 2;
        else if (dy < 0) player.y = c.y + c.height + player.height / 2;
        box = getPlayerHitbox();
      }
    }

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
      if (mech.selectedColor === mech.targetColor) {
        // Matched filament color: regulate the kiln zone
        mech.regulation = Math.min(1, mech.regulation + 0.75 * dt);
        gameVars.score += Math.round(80 * dt);
        if (mech.regulation >= 1) {
          gameVars.score += 150;
          gameVars.level += 1;
          mech.regulation = 0;
          mech.targetColor = getRandomFilamentName(mech.targetColor);
        }
      } else {
        // Mismatched filament color: temperature rises faster
        mech.temperature = Math.min(mech.maxTemp, mech.temperature + 160 * dt);
      }
    } else {
      // Gradual ambient cooling
      mech.temperature = Math.max(25, mech.temperature - 18 * dt);
      mech.regulation = Math.max(0, mech.regulation - 0.15 * dt);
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

function drawSolidObstacles() {
  // Gondola platform
  const plat = solidObstacles[0];
  ctx.fillStyle = plat.color;
  ctx.fillRect(plat.x, plat.y, plat.width, plat.height);
  ctx.strokeStyle = '#6c7a94';
  ctx.lineWidth = 2;
  ctx.strokeRect(plat.x, plat.y, plat.width, plat.height);

  // Conveyor belt with animated rollers
  ctx.fillStyle = '#222938';
  ctx.fillRect(conveyorBelt.x, conveyorBelt.y, conveyorBelt.width, conveyorBelt.height);
  ctx.strokeStyle = '#4e596e';
  ctx.strokeRect(conveyorBelt.x, conveyorBelt.y, conveyorBelt.width, conveyorBelt.height);

  ctx.fillStyle = '#ffd166';
  for (let rx = conveyorBelt.x + 12 + conveyorBelt.offset; rx < conveyorBelt.x + conveyorBelt.width - 8; rx += 24) {
    ctx.beginPath();
    ctx.arc(rx, conveyorBelt.y + conveyorBelt.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Environmental rock obstacle
  const rock = solidObstacles[3];
  ctx.fillStyle = rock.color;
  ctx.beginPath();
  ctx.moveTo(rock.x, rock.y + rock.height);
  ctx.lineTo(rock.x + 12, rock.y);
  ctx.lineTo(rock.x + rock.width - 10, rock.y + 4);
  ctx.lineTo(rock.x + rock.width, rock.y + rock.height);
  ctx.closePath();
  ctx.fill();
}

function drawSheaveMechanisms() {
  for (const mech of sheaveMechanisms) {
    const filament = getFilamentByName(mech.selectedColor);
    const targetFilament = getFilamentByName(mech.targetColor);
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
    ctx.fillText(`SEL:${filament.label} | TGT:${targetFilament.label}`, 0, barY - 5);

    // Target color badge & regulation progress
    ctx.fillStyle = targetFilament.color;
    ctx.beginPath();
    ctx.arc(barX + barW - 6, barY - 26, 6, 0, Math.PI * 2);
    ctx.fill();

    if (mech.regulation > 0) {
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(barX, barY + barH + 3, barW * mech.regulation, 4);
    }

    // Interactive prompt when player or cursor is near
    if (mech.active) {
      ctx.fillStyle = '#ffd166';
      ctx.font = '10px monospace';
      ctx.fillText('1-4 / Q: SELECT COLOR | HOLD E/SPACE: REGULATE', 0, 60);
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
    drawSolidObstacles();
    drawSheaveMechanisms();
    drawPlayer();
    drawReticle();
    drawHUD();
  } else if (gameState === GAME_STATES.PAUSED) {
    drawSolidObstacles();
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
