const canvas = document.getElementById('projectileCanvas');
const ctx = canvas.getContext('2d');

// DOM Elements
const velocityInput = document.getElementById('param-velocity');
const velocityValue = document.getElementById('val-velocity');
const angleInput = document.getElementById('param-angle');
const angleValue = document.getElementById('val-angle');
const gravityInput = document.getElementById('param-gravity');
const gravityValue = document.getElementById('val-gravity');

const btnStart = document.getElementById('btn-start');
const btnReset = document.getElementById('btn-reset');

const statTime = document.getElementById('stat-time');
const statRange = document.getElementById('stat-range');
const statHeight = document.getElementById('stat-height');

// Simulator State
let running = false;
let time = 0;
const dt = 0.05; // Time step
let trajectory = []; // Array of points {x, y}
let animationFrameId = null;

// Initial physics parameters
let v0 = parseFloat(velocityInput.value);
let theta = parseFloat(angleInput.value);
let g = parseFloat(gravityInput.value);

// Canvas Padding
const padLeft = 60;
const padBottom = 50;

// Set canvas dimensions
function resizeCanvas() {
  const container = canvas.parentElement;
  canvas.width = container.clientWidth;
  draw();
}

// Calculate dynamic scaling factor (meters to pixels)
function getScale() {
  const thetaRad = (theta * Math.PI) / 180;
  
  // Theoretical projectile properties
  const thRange = theta === 90 ? 0 : (v0 * v0 * Math.sin(2 * thetaRad)) / g;
  const thHeight = (v0 * v0 * Math.sin(thetaRad) * Math.sin(thetaRad)) / (2 * g);
  
  // Bounds we want to fit on the screen (in meters)
  const maxMetersX = Math.max(80, thRange * 1.2);
  const maxMetersY = Math.max(40, thHeight * 1.4);
  
  // Width and height available for drawing
  const drawWidth = canvas.width - padLeft - 40;
  const drawHeight = canvas.height - padBottom - 40;
  
  const scaleX = drawWidth / maxMetersX;
  const scaleY = drawHeight / maxMetersY;
  
  // Use the smaller scale to ensure everything fits
  return Math.min(scaleX, scaleY);
}

// Coordinate conversions
function toCanvasCoords(xMeters, yMeters, scale) {
  return {
    x: padLeft + xMeters * scale,
    y: canvas.height - padBottom - yMeters * scale
  };
}

// Draw grids, axes, labels, and graphs
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  const scale = getScale();
  
  // Draw Grid Lines (spaced every 10 meters)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1;
  ctx.font = '10px JetBrains Mono';
  ctx.fillStyle = '#64748b';
  
  const maxGridX = Math.ceil((canvas.width - padLeft) / (10 * scale)) * 10;
  const maxGridY = Math.ceil((canvas.height - padBottom) / (10 * scale)) * 10;

  for (let x = 10; x <= maxGridX; x += 10) {
    const c = toCanvasCoords(x, 0, scale);
    ctx.beginPath();
    ctx.moveTo(c.x, 0);
    ctx.lineTo(c.x, canvas.height - padBottom);
    ctx.stroke();
    // X label
    if (c.x < canvas.width - 20) {
      ctx.fillText(`${x}m`, c.x - 10, canvas.height - padBottom + 20);
    }
  }

  for (let y = 10; y <= maxGridY; y += 10) {
    const c = toCanvasCoords(0, y, scale);
    ctx.beginPath();
    ctx.moveTo(padLeft, c.y);
    ctx.lineTo(canvas.width, c.y);
    ctx.stroke();
    // Y label
    ctx.fillText(`${y}m`, padLeft - 35, c.y + 4);
  }

  // Draw Ground Line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padLeft - 20, canvas.height - padBottom);
  ctx.lineTo(canvas.width, canvas.height - padBottom);
  ctx.stroke();

  // Draw Y Axis Line
  ctx.beginPath();
  ctx.moveTo(padLeft, 0);
  ctx.lineTo(padLeft, canvas.height - padBottom + 10);
  ctx.stroke();

  // Draw Trajectory Path
  if (trajectory.length > 1) {
    ctx.strokeStyle = '#00f2fe';
    ctx.lineWidth = 3;
    ctx.shadowBlur = 10;
    ctx.shadowColor = 'rgba(0, 242, 254, 0.5)';
    ctx.beginPath();
    const start = toCanvasCoords(trajectory[0].x, trajectory[0].y, scale);
    ctx.moveTo(start.x, start.y);
    for (let i = 1; i < trajectory.length; i++) {
      const pt = toCanvasCoords(trajectory[i].x, trajectory[i].y, scale);
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
    // reset shadow
    ctx.shadowBlur = 0;
  }

  // Calculate current projectile coordinates
  const thetaRad = (theta * Math.PI) / 180;
  let currX = 0;
  let currY = 0;
  
  if (running || time > 0) {
    currX = v0 * Math.cos(thetaRad) * time;
    currY = v0 * Math.sin(thetaRad) * time - 0.5 * g * time * time;
    
    // Clamp to ground
    if (currY < 0) {
      currY = 0;
      currX = v0 * Math.cos(thetaRad) * ( (v0 * Math.sin(thetaRad) + Math.sqrt(v0*v0*Math.sin(thetaRad)*Math.sin(thetaRad))) / g ); // landing time range
      // Find actual landing position
      const tLanding = (2 * v0 * Math.sin(thetaRad)) / g;
      currX = v0 * Math.cos(thetaRad) * tLanding;
    }
  }

  // Draw Projectile Bob
  const bobCoord = toCanvasCoords(currX, currY, scale);
  
  ctx.fillStyle = '#e100ff';
  ctx.shadowBlur = 15;
  ctx.shadowColor = '#e100ff';
  ctx.beginPath();
  ctx.arc(bobCoord.x, bobCoord.y, 8, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.shadowBlur = 0; // Reset
}

// Update simulation state
function updatePhysics() {
  if (!running) return;

  const thetaRad = (theta * Math.PI) / 180;
  time += dt;

  const currX = v0 * Math.cos(thetaRad) * time;
  const currY = v0 * Math.sin(thetaRad) * time - 0.5 * g * time * time;

  // Add to trajectory
  if (currY >= 0) {
    trajectory.push({ x: currX, y: currY });
    
    // Update Stats live
    statTime.textContent = time.toFixed(2);
    statRange.textContent = currX.toFixed(1);
    
    // Live max height
    const currentMaxH = Math.max(...trajectory.map(p => p.y));
    statHeight.textContent = currentMaxH.toFixed(1);
  } else {
    // Reached ground, stop simulation
    running = false;
    btnStart.innerHTML = '<i class="fa-solid fa-play"></i> Launch';
    
    // Final stats calculation
    const tLanding = (2 * v0 * Math.sin(thetaRad)) / g;
    const finalRange = v0 * Math.cos(thetaRad) * tLanding;
    const finalHeight = (v0 * v0 * Math.sin(thetaRad) * Math.sin(thetaRad)) / (2 * g);
    
    // Push exact final impact point
    trajectory.push({ x: finalRange, y: 0 });
    
    statTime.textContent = tLanding.toFixed(2);
    statRange.textContent = finalRange.toFixed(1);
    statHeight.textContent = finalHeight.toFixed(1);
  }

  draw();

  if (running) {
    animationFrameId = requestAnimationFrame(updatePhysics);
  }
}

// Event Listeners for Parameter inputs
velocityInput.addEventListener('input', (e) => {
  v0 = parseFloat(e.target.value);
  velocityValue.textContent = v0;
  if (!running && time === 0) draw();
});

angleInput.addEventListener('input', (e) => {
  theta = parseFloat(e.target.value);
  angleValue.textContent = theta;
  if (!running && time === 0) draw();
});

gravityInput.addEventListener('input', (e) => {
  g = parseFloat(e.target.value);
  gravityValue.textContent = g;
  if (!running && time === 0) draw();
});

// Button Controls
btnStart.addEventListener('click', () => {
  if (running) {
    // Pause
    running = false;
    btnStart.innerHTML = '<i class="fa-solid fa-play"></i> Resume';
    cancelAnimationFrame(animationFrameId);
  } else {
    // Start or Resume
    if (time === 0) {
      trajectory = [{ x: 0, y: 0 }];
    }
    running = true;
    btnStart.innerHTML = '<i class="fa-solid fa-pause"></i> Pause';
    updatePhysics();
  }
});

btnReset.addEventListener('click', () => {
  running = false;
  cancelAnimationFrame(animationFrameId);
  time = 0;
  trajectory = [];
  btnStart.innerHTML = '<i class="fa-solid fa-play"></i> Launch';
  
  // Reset Stats display
  statTime.textContent = "0.00";
  statRange.textContent = "0.0";
  statHeight.textContent = "0.0";
  
  draw();
});

// Setup
window.addEventListener('resize', resizeCanvas);
resizeCanvas();
draw();
