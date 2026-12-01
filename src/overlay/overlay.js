'use strict';

const canvas = document.getElementById('weather');
const ctx = canvas.getContext('2d', { alpha: true });
const defaults = {
  enabled: true, mode: 'snow', theme: 'midnight', density: 42, speed: 38,
  flakeSize: 48, glow: 34, reflection: 46, wind: 22, showGlow: true,
  showReflections: true, reducedMotion: false, windowFog: true, aurora: true,
  stars: true, autoDayNight: false, dynamicSky: true, seasonalEffects: true,
  season: 'auto', parallax: 65, performanceMode: false, showFps: true,
  fireflies: true, shootingStars: true, driftingClouds: true
};
const palette = {
  midnight: [164, 207, 238], candle: [255, 211, 163],
  frost: [221, 235, 244], lavender: [208, 191, 246]
};
const random = (min, max) => min + Math.random() * (max - min);
const color = () => palette[config.theme] || palette.midnight;

let config = { ...defaults };
let width = 1, height = 1, dpr = 1;
let particles = [], stars = [], fireflies = [], seasonalParticles = [], clouds = [], glassDrops = [], meteors = [];
let lastTime = 0, lastFrame = 0, fps = 0, fpsFrames = 0, fpsStart = 0;
let rafId = 0, nextMeteor = 0;

function resize() {
  const rect = canvas.getBoundingClientRect();
  width = Math.max(1, rect.width);
  height = Math.max(1, rect.height);
  dpr = config.performanceMode ? 1 : Math.min(window.devicePixelRatio || 1, 1.35);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  buildScene();
}

function buildScene() {
  const eco = config.performanceMode;
  const amount = config.mode === 'glow' ? 8 + config.density * 0.18 : 8 + config.density * (eco ? 0.44 : 0.84);
  particles = Array.from({ length: Math.round(amount) }, () => {
    const depth = Math.random();
    const rain = config.mode === 'rain' || (config.mode === 'mix' && Math.random() < 0.5);
    const snow = config.mode === 'snow' || (config.mode === 'mix' && !rain);
    return {
      x: random(0, width), y: random(-height, height), depth,
      size: (rain ? random(1, 2.2) : random(1.2, 3.8)) * (0.36 + depth * 0.95),
      speed: random(22, 52) * (0.36 + depth * 0.95),
      alpha: 0.2 + depth * 0.62, phase: random(0, Math.PI * 2),
      rotation: random(0, Math.PI * 2), spin: random(-0.3, 0.3),
      rain, snow, trail: random(10, 25), wobble: random(0.5, 1.7)
    };
  });
  stars = Array.from({ length: eco ? 24 : 56 }, () => ({
    x: random(0, width), y: random(0, height * 0.78),
    radius: random(0.35, 1.35), alpha: random(0.2, 0.8), phase: random(0, 6.28)
  }));
  fireflies = Array.from({ length: eco ? 7 : 16 }, () => ({
    x: random(0, width), y: random(0, height),
    radius: random(1.3, 3.2), phase: random(0, 6.28),
    drift: random(6, 28), alpha: random(0.25, 0.7)
  }));
  const seasonCount = eco ? 7 : 15;
  seasonalParticles = Array.from({ length: seasonCount }, () => ({
    x: random(0, width), y: random(0, height), depth: Math.random(),
    size: random(2, 5), speed: random(5, 15), phase: random(0, 6.28),
    rotation: random(0, 6.28), spin: random(-0.45, 0.45)
  }));
  clouds = Array.from({ length: eco ? 3 : 5 }, (_, i) => ({
    x: width * (i / 4) + random(-60, 60), y: height * random(0.12, 0.55),
    scale: random(0.7, 1.5), speed: random(2, 7), phase: random(0, 6.28)
  }));
  glassDrops = Array.from({ length: eco ? 8 : 18 }, () => ({
    x: random(0, width), y: random(0, height), radius: random(2, 7),
    length: random(8, 24), speed: random(3, 9), alpha: random(0.12, 0.34)
  }));
  meteors = [];
  nextMeteor = performance.now() + random(3500, 8500);
}

function nightFactor() {
  if (!config.autoDayNight) return 1;
  const now = new Date();
  const hour = now.getHours() + now.getMinutes() / 60;
  if (hour < 6 || hour >= 21) return 1;
  if (hour < 8) return (8 - hour) / 2;
  if (hour < 18) return 0;
  return (hour - 18) / 3;
}

function activeSeason() {
  if (['spring', 'summer', 'autumn', 'winter'].includes(config.season)) return config.season;
  const month = new Date().getMonth();
  if (month >= 2 && month <= 4) return 'spring';
  if (month >= 5 && month <= 7) return 'summer';
  if (month >= 8 && month <= 10) return 'autumn';
  return 'winter';
}

function drawDynamicSky(time) {
  if (!config.dynamicSky) return;
  const now = new Date();
  const hour = now.getHours() + now.getMinutes() / 60;
  const season = activeSeason();
  let top, horizon, strength;
  if (hour < 5 || hour >= 21) {
    top = [29, 43, 76]; horizon = [87, 83, 139]; strength = 0.105;
  } else if (hour < 8) {
    top = [103, 105, 154]; horizon = [232, 164, 151]; strength = 0.09;
  } else if (hour < 17) {
    top = [104, 164, 202]; horizon = [174, 207, 220]; strength = 0.052;
  } else if (hour < 21) {
    top = [102, 91, 145]; horizon = [235, 153, 125]; strength = 0.095;
  } else {
    top = [29, 43, 76]; horizon = [87, 83, 139]; strength = 0.105;
  }
  const seasonalTint = {
    spring: [13, 9, 17], summer: [15, 13, 0],
    autumn: [22, 10, -5], winter: [-7, 4, 17]
  }[season];
  const pulse = config.reducedMotion ? 0 : Math.sin(time * 0.00008) * 2;
  const tint = value => Math.max(0, Math.min(255, Math.round(value)));
  const a = top.map((v, i) => tint(v + seasonalTint[i] + pulse));
  const b = horizon.map((v, i) => tint(v + seasonalTint[i] + pulse));
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.78);
  sky.addColorStop(0, 'rgba(' + a.join(',') + ',' + strength + ')');
  sky.addColorStop(0.62, 'rgba(' + b.join(',') + ',' + (strength * 0.62) + ')');
  sky.addColorStop(1, 'rgba(' + b.join(',') + ',0)');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height * 0.78);
  ctx.restore();
}

function drawAurora(time, night) {
  if (!config.aurora || night < 0.06) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const hues = ['rgba(94,220,184,', 'rgba(107,151,226,', 'rgba(169,135,220,'];
  for (let band = 0; band < 3; band += 1) {
    const baseY = height * (0.14 + band * 0.075);
    const wave = Math.sin(time * 0.00016 + band * 1.7) * height * 0.035;
    const gradient = ctx.createLinearGradient(0, baseY - 55, 0, baseY + 95);
    gradient.addColorStop(0, hues[band] + '0)');
    gradient.addColorStop(0.5, hues[band] + (0.07 * night) + ')');
    gradient.addColorStop(1, hues[band] + '0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    ctx.bezierCurveTo(width * 0.22, baseY - 40 + wave, width * 0.35, baseY + 60 - wave, width * 0.55, baseY + wave);
    ctx.bezierCurveTo(width * 0.75, baseY - 55 - wave, width * 0.88, baseY + 34 + wave, width, baseY - 6);
    ctx.lineTo(width, baseY + 100);
    ctx.bezierCurveTo(width * 0.72, baseY + 82, width * 0.35, baseY + 125, 0, baseY + 84);
    ctx.closePath();
    ctx.globalAlpha = 0.72;
    ctx.fill();
  }
  ctx.restore();
}

function drawStars(time, night) {
  if (!config.stars || night < 0.04) return;
  ctx.save();
  ctx.fillStyle = '#d9edff';
  for (const star of stars) {
    const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 0.0011 + star.phase));
    ctx.globalAlpha = star.alpha * twinkle * night;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawShootingStars(time, dt, night) {
  if (!config.shootingStars || night < 0.1) return;
  if (time >= nextMeteor && meteors.length < 2) {
    meteors.push({
      x: random(width * 0.48, width * 1.02), y: random(0, height * 0.35),
      vx: -random(260, 440), vy: random(105, 190), life: 0, duration: random(0.55, 0.9)
    });
    nextMeteor = time + random(7000, 14500);
  }
  ctx.save();
  ctx.lineWidth = 1.5;
  for (const meteor of meteors) {
    meteor.life += dt;
    meteor.x += meteor.vx * dt;
    meteor.y += meteor.vy * dt;
    const alpha = Math.max(0, 1 - meteor.life / meteor.duration) * night;
    const trail = ctx.createLinearGradient(meteor.x, meteor.y, meteor.x - meteor.vx * 0.12, meteor.y - meteor.vy * 0.12);
    trail.addColorStop(0, 'rgba(235,247,255,' + alpha + ')');
    trail.addColorStop(1, 'rgba(180,220,255,0)');
    ctx.strokeStyle = trail;
    ctx.beginPath();
    ctx.moveTo(meteor.x, meteor.y);
    ctx.lineTo(meteor.x - meteor.vx * 0.12, meteor.y - meteor.vy * 0.12);
    ctx.stroke();
  }
  ctx.restore();
  meteors = meteors.filter(item => item.life < item.duration);
}

function drawClouds(time, dt) {
  if (!config.driftingClouds) return;
  ctx.save();
  ctx.fillStyle = 'rgba(188,213,231,0.035)';
  for (const cloud of clouds) {
    cloud.x += cloud.speed * dt * (config.reducedMotion ? 0.22 : 1);
    if (cloud.x > width + 180) cloud.x = -180;
    const y = cloud.y + Math.sin(time * 0.00013 + cloud.phase) * 7;
    const w = 115 * cloud.scale, h = 22 * cloud.scale;
    ctx.beginPath();
    ctx.ellipse(cloud.x, y, w, h, 0, 0, Math.PI * 2);
    ctx.ellipse(cloud.x - w * 0.42, y + 3, w * 0.52, h * 0.76, 0, 0, Math.PI * 2);
    ctx.ellipse(cloud.x + w * 0.42, y + 4, w * 0.58, h * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFireflies(time) {
  if (!config.fireflies) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const light of fireflies) {
    const x = light.x + Math.sin(time * 0.00024 + light.phase) * light.drift;
    const y = light.y + Math.cos(time * 0.00019 + light.phase * 1.3) * light.drift * 0.55;
    const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 0.001 + light.phase));
    const radius = light.radius * (1.2 + pulse * 1.4);
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius * 5);
    gradient.addColorStop(0, 'rgba(197,235,174,' + (0.28 * pulse * light.alpha) + ')');
    gradient.addColorStop(1, 'rgba(160,220,170,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius * 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(220,248,194,' + (0.46 * pulse * light.alpha) + ')';
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGlass(dt) {
  const raining = config.mode === 'rain' || config.mode === 'mix';
  if (!config.windowFog || !raining) return;
  const fog = ctx.createLinearGradient(0, 0, width, height);
  fog.addColorStop(0, 'rgba(205,226,239,0.045)');
  fog.addColorStop(0.52, 'rgba(190,218,234,0.018)');
  fog.addColorStop(1, 'rgba(205,226,239,0.035)');
  ctx.fillStyle = fog;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  for (const drop of glassDrops) {
    drop.y += drop.speed * dt * (config.reducedMotion ? 0.18 : 1);
    if (drop.y > height + drop.length) { drop.y = -drop.length; drop.x = random(0, width); }
    const gradient = ctx.createLinearGradient(drop.x, drop.y, drop.x + drop.radius, drop.y + drop.length);
    gradient.addColorStop(0, 'rgba(225,243,252,0)');
    gradient.addColorStop(0.35, 'rgba(225,243,252,' + drop.alpha + ')');
    gradient.addColorStop(1, 'rgba(225,243,252,0.02)');
    ctx.strokeStyle = gradient;
    ctx.lineWidth = Math.max(0.7, drop.radius * 0.34);
    ctx.beginPath();
    ctx.moveTo(drop.x, drop.y);
    ctx.quadraticCurveTo(drop.x - drop.radius, drop.y + drop.length * 0.55, drop.x + drop.radius * 0.25, drop.y + drop.length);
    ctx.stroke();
    ctx.fillStyle = 'rgba(229,245,252,' + (drop.alpha * 0.5) + ')';
    ctx.beginPath();
    ctx.ellipse(drop.x, drop.y, drop.radius * 0.48, drop.radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(dt, time) {
  if (config.mode === 'off') return;
  const rgb = color();
  for (const particle of particles) {
    const slow = config.reducedMotion ? 0.22 : 1;
    const speedScale = 0.2 + config.speed / 65;
    particle.y += particle.speed * speedScale * dt * slow * (particle.rain ? 4.5 : 1);
    particle.x += (config.wind / 100 * 18 + Math.sin(time * 0.0005 + particle.phase) * particle.wobble) * dt * slow;
    if (particle.snow) particle.rotation += particle.spin * dt * slow;
    if (particle.y > height + 30) { particle.y = -25; particle.x = random(0, width); }
    if (particle.x > width + 20) particle.x = -20;
    if (particle.x < -20) particle.x = width + 20;

    ctx.save();
    const parallax = (config.parallax / 100) * (config.reducedMotion ? 0.18 : 1);
    const offsetX = Math.sin(time * 0.00015 + particle.phase) * (particle.depth - 0.5) * 34 * parallax;
    const offsetY = Math.cos(time * 0.00012 + particle.phase) * (particle.depth - 0.5) * 10 * parallax;
    ctx.globalAlpha = particle.alpha * (0.62 + particle.depth * 0.48);
    ctx.translate(particle.x + offsetX, particle.y + offsetY);
    if (particle.snow) {
      ctx.rotate(particle.rotation);
      const size = particle.size * (0.95 + config.flakeSize / 100 * 1.55);
      ctx.strokeStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.92)';
      ctx.lineWidth = Math.max(0.55, particle.depth * 1.15);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let arm = 0; arm < 6; arm += 1) {
        const angle = arm * Math.PI / 3;
        const x = Math.cos(angle) * size;
        const y = Math.sin(angle) * size;
        ctx.moveTo(0, 0); ctx.lineTo(x, y);
        ctx.moveTo(x * 0.58, y * 0.58);
        ctx.lineTo(x * 0.88 + Math.cos(angle + 0.55) * size * 0.24, y * 0.88 + Math.sin(angle + 0.55) * size * 0.24);
        ctx.moveTo(x * 0.58, y * 0.58);
        ctx.lineTo(x * 0.88 + Math.cos(angle - 0.55) * size * 0.24, y * 0.88 + Math.sin(angle - 0.55) * size * 0.24);
      }
      ctx.stroke();
    } else if (particle.rain) {
      ctx.strokeStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.48)';
      ctx.lineWidth = Math.max(0.8, particle.size);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-2, particle.trail * 0.35, 1, particle.trail * 0.72, 0, particle.trail);
      ctx.stroke();
      ctx.fillStyle = 'rgba(225,242,252,0.34)';
      ctx.beginPath();
      ctx.arc(-0.5, 1, particle.size * 0.65, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.68)';
      ctx.beginPath();
      ctx.arc(0, 0, particle.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawSeasonalParticles(dt, time) {
  if (!config.seasonalEffects || config.mode === 'off') return;
  const season = activeSeason();
  const reduced = config.reducedMotion ? 0.2 : 1;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const item of seasonalParticles) {
    item.y += item.speed * dt * reduced;
    item.x += (Math.sin(time * 0.00017 + item.phase) * 5 + config.wind * 0.025) * dt * reduced;
    item.rotation += item.spin * dt * reduced;
    if (item.y > height + 18) { item.y = -18; item.x = random(0, width); }
    if (item.x > width + 15) item.x = -15;
    if (item.x < -15) item.x = width + 15;
    const depthScale = 0.55 + item.depth * 0.85;
    const size = item.size * depthScale;
    const sway = Math.sin(time * 0.0002 + item.phase) * (config.parallax / 100) * (item.depth - 0.5) * 15;
    ctx.save();
    ctx.translate(item.x + sway, item.y);
    ctx.rotate(item.rotation);
    ctx.globalAlpha = 0.22 + item.depth * 0.38;
    if (season === 'spring') {
      ctx.fillStyle = 'rgba(248,180,202,0.82)';
      ctx.beginPath();
      ctx.moveTo(0, -size * 1.5);
      ctx.bezierCurveTo(size * 1.1, -size * 0.7, size * 1.1, size * 0.8, 0, size * 1.35);
      ctx.bezierCurveTo(-size * 0.9, size * 0.55, -size * 1.0, -size * 0.7, 0, -size * 1.5);
      ctx.fill();
    } else if (season === 'autumn') {
      ctx.fillStyle = 'rgba(232,157,83,0.86)';
      ctx.beginPath();
      ctx.moveTo(0, -size * 1.7);
      ctx.quadraticCurveTo(size * 1.9, -size * 0.25, 0, size * 1.7);
      ctx.quadraticCurveTo(-size * 1.7, size * 0.15, 0, -size * 1.7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,219,153,0.48)';
      ctx.lineWidth = 0.55;
      ctx.beginPath(); ctx.moveTo(0, -size * 1.25); ctx.lineTo(0, size * 1.3); ctx.stroke();
    } else if (season === 'summer') {
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 3);
      glow.addColorStop(0, 'rgba(255,229,157,0.8)');
      glow.addColorStop(1, 'rgba(255,204,120,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, size * 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,238,183,0.8)';
      ctx.beginPath(); ctx.arc(0, 0, Math.max(0.7, size * 0.35), 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(202,232,255,0.72)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(-size, 0); ctx.lineTo(size, 0);
      ctx.moveTo(0, -size); ctx.lineTo(0, size);
      ctx.moveTo(-size * 0.58, -size * 0.58); ctx.lineTo(size * 0.58, size * 0.58);
      ctx.moveTo(size * 0.58, -size * 0.58); ctx.lineTo(-size * 0.58, size * 0.58);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawAmbientGlow(time) {
  if (!config.showGlow || config.glow <= 0) return;
  const rgb = color();
  const strength = config.glow / 100;
  const pulse = config.reducedMotion ? 0.82 : 0.72 + Math.sin(time * 0.00024) * 0.1;
  const spots = [
    [width * 0.12, height * 0.78, Math.min(width, height) * 0.28],
    [width * 0.85, height * 0.72, Math.min(width, height) * 0.34]
  ];
  for (const spot of spots) {
    const gradient = ctx.createRadialGradient(spot[0], spot[1], 0, spot[0], spot[1], spot[2]);
    gradient.addColorStop(0, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + (0.06 * strength * pulse) + ')');
    gradient.addColorStop(1, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(spot[0] - spot[2], spot[1] - spot[2], spot[2] * 2, spot[2] * 2);
  }
}

function drawReflections(time) {
  if (!config.showReflections || config.reflection <= 0) return;
  const rgb = color();
  const y = height * 0.9;
  const shimmer = config.reducedMotion ? 0.85 : 0.72 + Math.sin(time * 0.00025) * 0.12;
  const gradient = ctx.createLinearGradient(0, y, 0, height);
  gradient.addColorStop(0, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0)');
  gradient.addColorStop(1, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + (0.04 * config.reflection / 100 * shimmer) + ')');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, y, width, height - y);
}

function drawFps(time) {
  if (!config.showFps) return;
  fpsFrames += 1;
  if (!fpsStart) fpsStart = time;
  if (time - fpsStart >= 650) {
    fps = Math.round(fpsFrames * 1000 / (time - fpsStart));
    fpsFrames = 0;
    fpsStart = time;
  }
  ctx.save();
  ctx.font = '10px Segoe UI';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(220,238,250,0.58)';
  ctx.fillText(fps + ' FPS' + (config.performanceMode ? ' · ECO' : ''), 14, 19);
  ctx.restore();
}

function render(time) {
  rafId = 0;
  if (document.visibilityState === 'hidden') return;
  if (config.performanceMode && lastFrame && time - lastFrame < 32) {
    rafId = requestAnimationFrame(render);
    return;
  }
  if (!lastTime) lastTime = time;
  const dt = Math.min((time - lastTime) / 1000, 0.06);
  lastTime = time;
  lastFrame = time;
  ctx.clearRect(0, 0, width, height);
  if (config.enabled && config.mode !== 'off') {
    const night = nightFactor();
    drawDynamicSky(time);
    drawClouds(time, dt);
    drawAurora(time, night);
    drawStars(time, night);
    drawShootingStars(time, dt, night);
    drawGlass(dt);
    drawAmbientGlow(time);
    drawParticles(dt, time);
    drawSeasonalParticles(dt, time);
    drawFireflies(time);
    drawReflections(time);
  }
  drawFps(time);
  rafId = requestAnimationFrame(render);
}

function applySettings(next) {
  const previous = config;
  config = { ...defaults, ...(next || {}) };
  const rebuild = previous.mode !== config.mode ||
    previous.density !== config.density ||
    previous.flakeSize !== config.flakeSize ||
    previous.season !== config.season ||
    previous.seasonalEffects !== config.seasonalEffects ||
    previous.performanceMode !== config.performanceMode;
  if (previous.performanceMode !== config.performanceMode) resize();
  else if (rebuild) buildScene();
  if (document.visibilityState === 'visible' && !rafId) {
    lastTime = 0;
    rafId = requestAnimationFrame(render);
  }
}

function start() {
  if (document.visibilityState !== 'visible' || rafId) return;
  lastTime = 0;
  rafId = requestAnimationFrame(render);
}
function stop() {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') stop();
  else start();
});
window.addEventListener('resize', resize);
window.cozyOverlay.onSettings(applySettings);
resize();
start();
