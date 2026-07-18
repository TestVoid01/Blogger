const canvas = document.getElementById('pendulumCanvas');
const ctx = canvas.getContext('2d');

// DOM Elements
const lengthInput = document.getElementById('param-length');
const lengthValue = document.getElementById('val-length');
const massInput = document.getElementById('param-mass');
const massValue = document.getElementById('val-mass');
const dampingInput = document.getElementById('param-damping');
const dampingValue = document.getElementById('val-damping');
const gravityInput = document.getElementById('param-gravity');
const gravityValue = document.getElementById('val-gravity');

const btnStart = document.getElementById('btn-start');
const btnReset = document.getElementById('btn-reset');

const statTime = document.getElementById('stat-time');
const statAngle = document.getElementById('stat-angle');
const statVel = document.getElementById('stat-vel');

// State variables
let running = false;
let isDragging = false;
let time = 0;
const dt = 0.02; // Fixed time step for physics

// Pendulum Physics Parameters
let L = parseFloat(lengthInput.value); // m
let m = parseFloat(massInput.value); // kg
let b = parseFloat(dampingInput.value); // damping coefficient
let g = parseFloat(gravityInput.value); // m/s²

let theta = (45 * Math.PI) / 180; // Angle in radians (default 45 degrees)
let omega = 0.0; // Angular velocity (rad/s)
let alpha = 0.0; // Angular acceleration (rad/s²)

// Visual dimensions
let pivotX, pivotY;
let pixelScale; // pixels per meter
let animationFrameId = null;

function initDimensions() {
  const container = canvas.parentElement;
  canvas.width = container.clientWidth;
  
  pivotX = canvas.width / 2;
  pivotY = 70;
  
  // Fit maximum length of 5.0m inside drawing space
  const availableHeight = canvas.height - pivotY - 70;
  pixelScale = availableHeight / 5.0; // pixels per meter
}

// Convert bob physics position to canvas coordinates
function getBobCoords() {
  const bobX = pivotX + L * pixelScale * Math.sin(theta);
  const bobY = pivotY + L * pixelScale * Math.cos(theta);
  return { x: bobX, y: bobY };
}

// Draw the simulation
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const bob = getBobCoords();
  
  // 1. Draw Angle Guide / Arc (if angle is significant)
  if (Math.abs(theta) > 0.05) {
    ctx.strokeStyle = 'rgba(0, 242, 254, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(pivotX, pivotY + L * pixelScale);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0, 242, 254, 0.2)';
    ctx.beginPath();
    // Arc for angle
    const arcRadius = Math.min(80, L * pixelScale * 0.5);
    ctx.arc(pivotX, pivotY, arcRadius, Math.PI/2, Math.PI/2 + theta, theta < 0);
    ctx.stroke();
  }

  // 2. Draw Pendulum String
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 2;
  if (isDragging) {
    ctx.strokeStyle = '#00f2fe';
  }
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(bob.x, bob.y);
  ctx.stroke();

  // 3. Draw Pivot Point
  ctx.fillStyle = '#4facfe';
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 1;
  ctx.stroke();

  // 4. Draw Pendulum Bob (size depends on mass)
  const bobRadius = 12 + m * 1.5;
  const gradient = ctx.createRadialGradient(bob.x - bobRadius/3, bob.y - bobRadius/3, bobRadius/10, bob.x, bob.y, bobRadius);
  gradient.addColorStop(0, '#e100ff');
  gradient.addColorStop(1, '#7f00ff');
  
  ctx.fillStyle = gradient;
  ctx.shadowBlur = isDragging ? 20 : 12;
  ctx.shadowColor = '#e100ff';
  ctx.beginPath();
  ctx.arc(bob.x, bob.y, bobRadius, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.shadowBlur = 0; // Reset

  // 5. Draw Real-time Energy Bar Chart (Premium Feature!)
  drawEnergyBars();
}

function drawEnergyBars() {
  const maxH = 2 * L; // Maximum height change possible
  const maxPE = m * g * maxH;
  // Kinetic energy: 0.5 * m * (L * omega)^2
  const v = L * omega;
  const ke = 0.5 * m * v * v;
  // Potential energy relative to lowest point: m * g * h
  const h = L * (1 - Math.cos(theta));
  const pe = m * g * h;
  const total = ke + pe;

  const barX = 20;
  const barY = canvas.height - 40;
  const barHeight = 12;
  const maxBarWidth = 180;
  
  // Normalise values to width
  const normMax = Math.max(10, maxPE * 0.5); // scaling factor
  const keWidth = Math.min(maxBarWidth, (ke / normMax) * maxBarWidth);
  const peWidth = Math.min(maxBarWidth, (pe / normMax) * maxBarWidth);

  ctx.font = '10px JetBrains Mono';
  ctx.fillStyle = '#94a3b8';
  
  // Kinetic Energy Bar
  ctx.fillText('KE', barX, barY - 18);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fillRect(barX + 25, barY - 26, maxBarWidth, barHeight);
  ctx.fillStyle = '#00f2fe';
  ctx.fillRect(barX + 25, barY - 26, keWidth, barHeight);
  
  // Potential Energy Bar
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('PE', barX, barY - 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fillRect(barX + 25, barY - 10, maxBarWidth, barHeight);
  ctx.fillStyle = '#e100ff';
  ctx.fillRect(barX + 25, barY - 10, peWidth, barHeight);
}

// Physics update loop using Euler-Cromer Integration
function updatePhysics() {
  if (!running) return;

  time += dt;

  // Differential Equation: alpha = - (g/L) * sin(theta) - (b/m) * omega
  alpha = - (g / L) * Math.sin(theta) - (b / m) * omega;
  
  // Euler-Cromer Integration (stable for oscillations)
  omega += alpha * dt;
  theta += omega * dt;

  // Update DOM stats
  statTime.textContent = time.toFixed(2);
  statAngle.textContent = ((theta * 180) / Math.PI).toFixed(1);
  statVel.textContent = omega.toFixed(2);

  draw();

  if (running) {
    animationFrameId = requestAnimationFrame(updatePhysics);
  }
}

// Dragging logic
function getMousePos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top
  };
}

function handleStartDrag(x, y) {
  const bob = getBobCoords();
  const bobRadius = 12 + m * 1.5;
  const dist = Math.hypot(x - bob.x, y - bob.y);
  
  if (dist < bobRadius + 10) {
    isDragging = true;
    running = false;
    btnStart.innerHTML = '<i class="fa-solid fa-play"></i> Start';
    cancelAnimationFrame(animationFrameId);
  }
}

function handleDrag(x, y) {
  if (!isDragging) return;
  
  // Angle relative to vertical pivot line
  const dx = x - pivotX;
  const dy = y - pivotY;
  
  theta = Math.atan2(dx, dy);
  
  // Clamp angle to -90 to +90 degrees for realism
  const maxAngle = (90 * Math.PI) / 180;
  theta = Math.max(-maxAngle, Math.min(maxAngle, theta));
  
  omega = 0.0;
  alpha = 0.0;
  time = 0;

  // Update Stats UI
  statTime.textContent = "0.00";
  statAngle.textContent = ((theta * 180) / Math.PI).toFixed(1);
  statVel.textContent = "0.00";

  draw();
}

function handleEndDrag() {
  isDragging = false;
  draw();
}

// Mouse events
canvas.addEventListener('mousedown', (e) => {
  const pos = getMousePos(e);
  handleStartDrag(pos.x, pos.y);
});

canvas.addEventListener('mousemove', (e) => {
  const pos = getMousePos(e);
  handleDrag(pos.x, pos.y);
});

window.addEventListener('mouseup', handleEndDrag);

// Touch events for mobile support
canvas.addEventListener('touchstart', (e) => {
  if (e.touches.length === 1) {
    const pos = getMousePos(e.touches[0]);
    handleStartDrag(pos.x, pos.y);
  }
});

canvas.addEventListener('touchmove', (e) => {
  if (e.touches.length === 1) {
    const pos = getMousePos(e.touches[0]);
    handleDrag(pos.x, pos.y);
    e.preventDefault(); // Stop scrolling while dragging bob
  }
});

canvas.addEventListener('touchend', handleEndDrag);

// Parameter Event Listeners
lengthInput.addEventListener('input', (e) => {
  L = parseFloat(e.target.value);
  lengthValue.textContent = L.toFixed(1);
  if (!running) draw();
});

massInput.addEventListener('input', (e) => {
  m = parseFloat(e.target.value);
  massValue.textContent = m.toFixed(1);
  if (!running) draw();
});

dampingInput.addEventListener('input', (e) => {
  b = parseFloat(e.target.value);
  dampingValue.textContent = b.toFixed(2);
});

gravityInput.addEventListener('input', (e) => {
  g = parseFloat(e.target.value);
  gravityValue.textContent = g.toFixed(1);
  if (!running) draw();
});

// Control Button Listeners
btnStart.addEventListener('click', () => {
  if (running) {
    running = false;
    btnStart.innerHTML = '<i class="fa-solid fa-play"></i> Start';
    cancelAnimationFrame(animationFrameId);
  } else {
    running = true;
    btnStart.innerHTML = '<i class="fa-solid fa-pause"></i> Pause';
    updatePhysics();
  }
});

btnReset.addEventListener('click', () => {
  running = false;
  cancelAnimationFrame(animationFrameId);
  theta = (45 * Math.PI) / 180; // Reset to 45 deg
  omega = 0.0;
  alpha = 0.0;
  time = 0;
  
  btnStart.innerHTML = '<i class="fa-solid fa-play"></i> Start';
  
  statTime.textContent = "0.00";
  statAngle.textContent = "45.0";
  statVel.textContent = "0.00";
  
  draw();
});

// Init
window.addEventListener('resize', () => {
  initDimensions();
  draw();
});

initDimensions();
draw();
