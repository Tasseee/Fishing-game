'use strict';

const canvas = document.getElementById('weather');
const ctx = canvas.getContext('2d', { alpha: true });
const defaults = {
  enabled: true, mode: 'snow', theme: 'midnight',
  density: 42, speed: 38, flakeSize: 48, glow: 34, reflection: 46, wind: 22,
  showGlow: true, showReflections: true, reducedMotion: false, startWithWindows: false
};
const colors = {
  midnight: [164, 207, 238],
  candle: [255, 211, 163],
  frost: [221, 235, 244],
  lavender: [208, 191, 246]
};
let config = { ...defaults };
let particles = [];
let width = 0;
let height = 0;
let dpr = 1;
let lastTime = 0;
let frameHandle = null;
let snowflakeSprite = null;
let snowflakeSpriteKey = '';

const random = (min, max) => min + Math.random() * (max - min);
const rgb = () => colors[config.theme] || colors.midnight;

function resize() {
  const rect = canvas.getBoundingClientRect();
  width = Math.max(1, rect.width);
  height = Math.max(1, rect.height);
  // A capped backing scale keeps 4K / high-DPI monitors responsive.
  dpr = Math.min(window.devicePixelRatio || 1, 1.25);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  buildParticles();
}

function buildParticles() {
  const mode = config.mode;
  if (mode === 'off') {
    particles = [];
    return;
  }
  // Snowflake sprites are more detailed than dots, so keep a calm particle budget.
  const count = mode === 'glow'
    ? Math.round(7 + config.density * 0.28)
    : Math.round(7 + config.density * 0.92);
  particles = [];

  for (let i = 0; i < count; i += 1) {
    let rain = mode === 'rain' || (mode === 'mix' && Math.random() < 0.52);
    if (mode === 'snow' || mode === 'glow') rain = false;
    const snow = mode === 'snow' || (mode === 'mix' && !rain);
    const size = rain
      ? random(0.7, 1.3)
      : snow
        ? random(2.2, 4.3) * (0.7 + config.flakeSize / 100 * 0.9)
        : random(1.0, 2.8);
    particles.push({
      x: random(0, width),
      y: random(-height, height),
      size,
      speed: rain ? random(220, 470) : snow ? random(23, 54) : random(5, 15),
      drift: random(-0.3, 0.3),
      length: rain ? random(9, 22) : 0,
      alpha: snow ? random(0.34, 0.82) : random(0.18, 0.62),
      phase: random(0, Math.PI * 2),
      wobble: random(0.2, 1.1),
      glow: random(0.5, 1),
      rotation: random(0, Math.PI * 2),
      spin: random(-0.28, 0.28),
      snow,
      rain
    });
  }
}

function drawAmbientGlow(time) {
  if (!config.showGlow || config.glow <= 0) return;
  const [r, g, b] = rgb();
  const amount = config.glow / 100;
  const pulse = config.reducedMotion ? 0.68 : 0.58 + Math.sin(time * 0.00028) * 0.1;
  const spots = [
    [width * 0.14, height * 0.78, Math.min(width, height) * 0.30],
    [width * 0.84, height * 0.72, Math.min(width, height) * 0.34],
    [width * 0.52, height * 0.12, Math.min(width, height) * 0.20]
  ];

  for (const [x, y, radius] of spots) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',' + (amount * 0.055 * pulse) + ')');
    gradient.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
}

function drawReflections(time) {
  if (!config.showReflections || config.reflection <= 0) return;
  const [r, g, b] = rgb();
  const amount = config.reflection / 100;
  const y = height * 0.91;
  const shimmer = config.reducedMotion ? 0.85 : 0.7 + Math.sin(time * 0.00032) * 0.15;
  const gradient = ctx.createLinearGradient(0, y - height * 0.18, 0, height);
  gradient.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',0)');
  gradient.addColorStop(0.72, 'rgba(' + r + ',' + g + ',' + b + ',' + (0.018 * amount * shimmer) + ')');
  gradient.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',' + (0.04 * amount * shimmer) + ')');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, y - height * 0.18, width, height * 0.18);

  // Stylized atmospheric light streaks; the app never captures the desktop.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 7; i += 1) {
    const x = width * ((i * 0.173 + 0.08) % 0.95);
    const streakWidth = width * (0.035 + (i % 3) * 0.018);
    const yy = y + Math.sin(i * 2.1 + time * 0.00015) * 7;
    const alpha = 0.012 * amount * (config.reducedMotion ? 1 : 0.65 + Math.sin(time * 0.0002 + i) * 0.2);
    ctx.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
    ctx.fillRect(x, yy, streakWidth, 1);
  }
  ctx.restore();
}

function rebuildSnowflakeSprite() {
  const [r, g, b] = rgb();
  const key = [
    config.theme,
    config.showGlow ? 1 : 0,
    config.showGlow ? config.glow : 0
  ].join(':');
  if (key === snowflakeSpriteKey && snowflakeSprite) return;

  // Pre-render the crystal once. Animation frames only rotate and blit this bitmap.
  const sprite = document.createElement('canvas');
  sprite.width = 128;
  sprite.height = 128;
  const flake = sprite.getContext('2d');
  const center = 64;
  const radius = 44;

  flake.translate(center, center);
  flake.lineWidth = 2.65;
  flake.lineCap = 'round';
  flake.lineJoin = 'round';
  flake.strokeStyle = 'rgba(' + r + ',' + g + ',' + b + ',0.96)';
  flake.fillStyle = 'rgba(' + Math.min(255, r + 34) + ',' + Math.min(255, g + 34) + ',' + Math.min(255, b + 34) + ',1)';

  if (config.showGlow && config.glow > 0) {
    flake.shadowBlur = 7 + config.glow * 0.12;
    flake.shadowColor = 'rgba(' + r + ',' + g + ',' + b + ',0.68)';
  }

  for (let arm = 0; arm < 6; arm += 1) {
    flake.save();
    flake.rotate(arm * Math.PI / 3);

    flake.beginPath();
    flake.moveTo(0, 0);
    flake.lineTo(0, -radius);
    flake.stroke();

    for (const branch of [{ at: 0.46, length: 0.25 }, { at: 0.70, length: 0.19 }]) {
      const y = -radius * branch.at;
      const len = radius * branch.length;
      flake.beginPath();
      flake.moveTo(0, y);
      flake.lineTo(-len, y - len * 0.82);
      flake.moveTo(0, y);
      flake.lineTo(len, y - len * 0.82);
      flake.stroke();
    }

    flake.beginPath();
    flake.moveTo(0, -radius * 0.78);
    flake.lineTo(-radius * 0.15, -radius);
    flake.moveTo(0, -radius * 0.78);
    flake.lineTo(radius * 0.15, -radius);
    flake.stroke();
    flake.restore();
  }

  flake.beginPath();
  flake.arc(0, 0, 3.2, 0, Math.PI * 2);
  flake.fill();

  snowflakeSprite = sprite;
  snowflakeSpriteKey = key;
}

function drawSnowflake(particle) {
  if (!snowflakeSprite) rebuildSnowflakeSprite();
  const drawSize = particle.size * 2.9;
  ctx.save();
  ctx.translate(particle.x, particle.y);
  ctx.rotate(particle.rotation);
  ctx.globalAlpha = particle.alpha;
  ctx.drawImage(
    snowflakeSprite,
    -drawSize / 2,
    -drawSize / 2,
    drawSize,
    drawSize
  );
  ctx.restore();
}

function drawParticles(dt, time) {
  if (config.mode === 'off') return;
  const [r, g, b] = rgb();
  for (const particle of particles) {
    if (!config.reducedMotion) {
      const speedScale = 0.2 + config.speed / 65;
      particle.y += particle.speed * speedScale * dt;
      particle.x += (config.wind / 100 * 18 + particle.drift * 28) * dt;
      if (particle.snow && config.wind > 0) {
        particle.x += Math.sin(time * 0.0006 + particle.phase) * particle.wobble * dt * 5;
      }
      if (particle.snow) particle.rotation += particle.spin * dt;
    } else {
      particle.y += (particle.rain ? 14 : particle.snow ? 1.5 : 0.6) * dt;
    }
    if (particle.y > height + 28) {
      particle.y = -22;
      particle.x = random(0, width);
    }
    if (particle.x > width + 20) particle.x = -20;
    if (particle.x < -20) particle.x = width + 20;

    if (particle.rain) {
      ctx.save();
      ctx.strokeStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + (particle.alpha * 0.54) + ')';
      ctx.lineWidth = particle.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(particle.x, particle.y);
      ctx.lineTo(particle.x - 1.7, particle.y + particle.length);
      ctx.stroke();
      ctx.restore();
    } else if (particle.snow) {
      drawSnowflake(particle);
    } else {
      // Ambient Glow remains soft and round; only snow uses crystalline flakes.
      const radius = particle.size * 1.5;
      ctx.save();
      if (config.showGlow && config.glow > 0) {
        ctx.shadowBlur = 5 + config.glow * 0.13;
        ctx.shadowColor = 'rgba(' + r + ',' + g + ',' + b + ',0.55)';
      }
      ctx.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + (particle.alpha * 0.82) + ')';
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function render(time) {
  if (!lastTime) lastTime = time;
  // Keep movement time-based on slower machines without creating huge resume jumps.
  const dt = Math.min((time - lastTime) / 1000, 0.08);
  lastTime = time;
  ctx.clearRect(0, 0, width, height);

  if (config.enabled && config.mode !== 'off') {
    drawAmbientGlow(time);
    drawParticles(dt, time);
    drawReflections(time);
  }
  frameHandle = window.requestAnimationFrame(render);
}

function applySettings(next) {
  const previous = config;
  config = { ...defaults, ...(next || {}) };
  if (
    previous.theme !== config.theme ||
    previous.showGlow !== config.showGlow ||
    previous.glow !== config.glow
  ) {
    snowflakeSpriteKey = '';
    rebuildSnowflakeSprite();
  }
  if (
    previous.mode !== config.mode ||
    previous.density !== config.density ||
    previous.flakeSize !== config.flakeSize ||
    particles.length === 0
  ) {
    buildParticles();
  }
}

window.addEventListener('resize', resize);
window.cozyOverlay.onSettings(applySettings);
rebuildSnowflakeSprite();
resize();
frameHandle = window.requestAnimationFrame(render);
