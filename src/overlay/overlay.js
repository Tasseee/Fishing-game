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
  clouds = Array.from({ length: eco ? 4 : 8 }, () => ({
    x: random(-180, width + 180), y: height * random(0.08, 0.46),
    scale: random(0.72, 1.9), speed: random(1.4, 4.5),
    phase: random(0, 6.28), depth: Math.random(),
    alpha: random(0.34, 0.78)
  })).sort((a, b) => a.depth - b.depth);
  glassDrops = Array.from({ length: eco ? 8 : 18 }, () => ({
    x: random(0, width), y: random(0, height), radius: random(2, 7),
    length: random(8, 24), speed: random(3, 9), alpha: random(0.12, 0.34)
  }));
  meteors = [];
  nextMeteor = performance.now() + random(3500, 8500);
}

function nightFactor() {
  if (!config.autoDayNight && !config.dynamicSky) return 1;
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
  const ribbons = [
    { hue: [83, 230, 190], y: 0.12, width: 0.10, phase: 0.0 },
    { hue: [89, 170, 241], y: 0.18, width: 0.13, phase: 1.8 },
    { hue: [174, 135, 235], y: 0.24, width: 0.09, phase: 3.2 },
    { hue: [113, 220, 204], y: 0.29, width: 0.07, phase: 4.4 }
  ];
  for (const ribbon of ribbons) {
    const wave = Math.sin(time * 0.00012 + ribbon.phase) * height * 0.035;
    const wave2 = Math.cos(time * 0.00009 + ribbon.phase * 1.4) * height * 0.022;
    const y = height * ribbon.y + wave;
    const glow = ctx.createLinearGradient(0, y - 70, 0, y + height * ribbon.width);
    glow.addColorStop(0, 'rgba(' + ribbon.hue.join(',') + ',0)');
    glow.addColorStop(0.32, 'rgba(' + ribbon.hue.join(',') + ',' + (0.12 * night) + ')');
    glow.addColorStop(0.66, 'rgba(' + ribbon.hue.join(',') + ',' + (0.075 * night) + ')');
    glow.addColorStop(1, 'rgba(' + ribbon.hue.join(',') + ',0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.moveTo(-20, y);
    ctx.bezierCurveTo(width * 0.2, y - 58 + wave2, width * 0.37, y + 42 - wave, width * 0.56, y + wave2);
    ctx.bezierCurveTo(width * 0.74, y - 65 - wave2, width * 0.9, y + 35 + wave, width + 20, y - 8);
    ctx.lineTo(width + 20, y + height * ribbon.width);
    ctx.bezierCurveTo(width * 0.7, y + height * ribbon.width * 0.7, width * 0.3, y + height * ribbon.width * 1.05, -20, y + height * ribbon.width * 0.72);
    ctx.closePath();
    ctx.globalAlpha = 0.78;
    ctx.fill();

    // Fine vertical aurora curtains give the broad ribbons a silky texture.
    ctx.globalAlpha = 0.11 * night;
    ctx.strokeStyle = 'rgba(' + ribbon.hue.join(',') + ',0.8)';
    ctx.lineWidth = 0.8;
    const curtainCount = config.performanceMode ? 7 : 13;
    for (let i = 0; i < curtainCount; i += 1) {
      const x = width * (i / curtainCount);
      const drift = Math.sin(time * 0.00017 + i * 0.8 + ribbon.phase) * 24;
      ctx.beginPath();
      ctx.moveTo(x + drift, y - 25);
      ctx.bezierCurveTo(x + drift - 10, y + 15, x + drift + 12, y + 48, x + drift + Math.sin(time * 0.00013 + i) * 18, y + 82);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawStars(time, night) {
  if (!config.stars || night < 0.04) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < stars.length; i += 1) {
    const star = stars[i];
    const twinkle = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(time * (0.00075 + star.radius * 0.00035) + star.phase));
    const alpha = star.alpha * twinkle * night;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#e7f4ff';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius * (0.82 + twinkle * 0.25), 0, Math.PI * 2);
    ctx.fill();
    if (star.radius > 1.05 && twinkle > 0.78) {
      const flare = star.radius * (2.6 + twinkle);
      ctx.globalAlpha = alpha * 0.46;
      ctx.lineWidth = 0.55;
      ctx.strokeStyle = 'rgba(218,239,255,0.9)';
      ctx.beginPath();
      ctx.moveTo(star.x - flare, star.y);
      ctx.lineTo(star.x + flare, star.y);
      ctx.moveTo(star.x, star.y - flare);
      ctx.lineTo(star.x, star.y + flare);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawShootingStars(time, dt, night) {
  if (!config.shootingStars || night < 0.1) return;
  if (time >= nextMeteor && meteors.length < 2) {
    meteors.push({
      x: random(width * 0.42, width * 1.02), y: random(0, height * 0.34),
      vx: -random(290, 480), vy: random(95, 185), life: 0,
      duration: random(0.62, 1.05), brightness: random(0.72, 1)
    });
    nextMeteor = time + random(7200, 15000);
  }
  ctx.save();
  for (const meteor of meteors) {
    meteor.life += dt;
    meteor.x += meteor.vx * dt;
    meteor.y += meteor.vy * dt;
    const fade = Math.max(0, 1 - meteor.life / meteor.duration) * night * meteor.brightness;
    const tailX = meteor.x - meteor.vx * 0.16;
    const tailY = meteor.y - meteor.vy * 0.16;
    const halo = ctx.createLinearGradient(meteor.x, meteor.y, tailX, tailY);
    halo.addColorStop(0, 'rgba(225,244,255,' + (fade * 0.38) + ')');
    halo.addColorStop(0.35, 'rgba(166,214,255,' + (fade * 0.13) + ')');
    halo.addColorStop(1, 'rgba(166,214,255,0)');
    ctx.globalAlpha = 1;
    ctx.strokeStyle = halo;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(meteor.x, meteor.y); ctx.lineTo(tailX, tailY); ctx.stroke();
    ctx.strokeStyle = 'rgba(245,251,255,' + fade + ')';
    ctx.lineWidth = 1.35;
    ctx.beginPath(); ctx.moveTo(meteor.x, meteor.y); ctx.lineTo(tailX, tailY); ctx.stroke();
    const head = ctx.createRadialGradient(meteor.x, meteor.y, 0, meteor.x, meteor.y, 10);
    head.addColorStop(0, 'rgba(255,255,255,' + fade + ')');
    head.addColorStop(0.22, 'rgba(204,231,255,' + (fade * 0.7) + ')');
    head.addColorStop(1, 'rgba(160,205,255,0)');
    ctx.fillStyle = head;
    ctx.beginPath(); ctx.arc(meteor.x, meteor.y, 10, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  meteors = meteors.filter(item => item.life < item.duration);
}

function drawClouds(time, dt) {
  if (!config.driftingClouds) return;
  const hour = new Date().getHours() + new Date().getMinutes() / 60;
  const tint = hour < 5 || hour >= 21 ? [155, 181, 218] :
    hour < 8 ? [255, 207, 199] :
    hour < 17 ? [229, 243, 250] : [255, 195, 175];
  const parallax = (config.parallax / 100) * (config.reducedMotion ? 0.16 : 1);
  ctx.save();
  for (const cloud of clouds) {
    const motion = config.reducedMotion ? 0.16 : 1;
    cloud.x += cloud.speed * dt * motion;
    if (cloud.x > width + 220) cloud.x = -220;
    const drift = Math.sin(time * 0.00007 + cloud.phase) * (1 - cloud.depth) * 24 * parallax;
    const bob = Math.sin(time * 0.00012 + cloud.phase * 1.3) * (2 + cloud.scale * 2) * motion;
    const scale = cloud.scale * (0.62 + cloud.depth * 0.58);
    const opacity = cloud.alpha * (0.18 + cloud.depth * 0.13);
    const x = cloud.x + drift;
    const y = cloud.y + bob;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Low, cool shadow gives each cloud a soft three-dimensional underside.
    ctx.globalAlpha = opacity * 0.62;
    ctx.fillStyle = 'rgba(22,39,62,0.24)';
    ctx.beginPath();
    ctx.ellipse(-9, 8, 92, 19, 0, 0, Math.PI * 2);
    ctx.ellipse(-52, 4, 36, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(-5, -7, 43, 29, 0, 0, Math.PI * 2);
    ctx.ellipse(37, 1, 48, 23, 0, 0, Math.PI * 2);
    ctx.ellipse(75, 8, 29, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    const body = ctx.createLinearGradient(0, -42, 0, 28);
    body.addColorStop(0, 'rgba(' + tint.join(',') + ',0.22)');
    body.addColorStop(0.46, 'rgba(' + tint.join(',') + ',0.12)');
    body.addColorStop(1, 'rgba(92,125,155,0.08)');
    ctx.globalAlpha = opacity;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-91, 13);
    ctx.bezierCurveTo(-105, -2, -88, -22, -63, -20);
    ctx.bezierCurveTo(-57, -48, -19, -53, -3, -29);
    ctx.bezierCurveTo(16, -57, 57, -44, 63, -16);
    ctx.bezierCurveTo(93, -23, 113, 1, 94, 19);
    ctx.bezierCurveTo(72, 29, -67, 29, -91, 13);
    ctx.closePath();
    ctx.fill();

    // One broad radial highlight creates a pearly, back-lit cloud surface.
    const pearl = ctx.createRadialGradient(-27, -26, 2, -12, -16, 112);
    pearl.addColorStop(0, 'rgba(255,255,255,0.21)');
    pearl.addColorStop(0.38, 'rgba(' + tint.join(',') + ',0.09)');
    pearl.addColorStop(1, 'rgba(191,220,239,0)');
    ctx.globalAlpha = opacity * 0.92;
    ctx.fillStyle = pearl;
    ctx.beginPath();
    ctx.ellipse(-8, -8, 94, 40, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fine rim light and wispy streaks make the cloud edges feel less flat.
    ctx.globalAlpha = opacity * 0.46;
    ctx.strokeStyle = 'rgba(235,247,255,0.42)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-81, -2);
    ctx.bezierCurveTo(-80, -28, -55, -34, -35, -25);
    ctx.bezierCurveTo(-22, -51, 15, -48, 24, -23);
    ctx.bezierCurveTo(46, -38, 68, -26, 72, -8);
    ctx.stroke();
    ctx.globalAlpha = opacity * 0.24;
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(-68, 17); ctx.quadraticCurveTo(-15, 25, 30, 16);
    ctx.moveTo(6, 22); ctx.quadraticCurveTo(48, 27, 82, 16);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawFireflies(time) {
  if (!config.fireflies) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const light of fireflies) {
    const x = light.x + Math.sin(time * 0.00022 + light.phase) * light.drift;
    const y = light.y + Math.cos(time * 0.00017 + light.phase * 1.3) * light.drift * 0.58;
    const pulse = 0.22 + 0.78 * (0.5 + 0.5 * Math.sin(time * 0.00115 + light.phase));
    const radius = light.radius * (0.9 + pulse * 1.55);
    ctx.globalAlpha = 1;
    const halo = ctx.createRadialGradient(x, y, 0, x, y, radius * 7);
    halo.addColorStop(0, 'rgba(213,247,179,' + (0.2 * pulse * light.alpha) + ')');
    halo.addColorStop(0.28, 'rgba(180,235,166,' + (0.08 * pulse * light.alpha) + ')');
    halo.addColorStop(1, 'rgba(160,220,170,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(x, y, radius * 7, 0, Math.PI * 2); ctx.fill();

    ctx.globalAlpha = 0.2 + pulse * 0.23;
    ctx.strokeStyle = 'rgba(211,244,175,0.6)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(x - Math.sin(light.phase) * radius * 2.2, y + radius * 1.6);
    ctx.quadraticCurveTo(x, y, x + Math.cos(light.phase) * radius * 1.1, y - radius);
    ctx.stroke();

    ctx.globalAlpha = 0.42 + pulse * 0.52;
    ctx.fillStyle = '#f2ffd7';
    ctx.beginPath(); ctx.arc(x, y, Math.max(0.8, radius * 0.32), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawGlass(dt) {
  const raining = config.mode === 'rain' || config.mode === 'mix';
  if (!config.windowFog || !raining) return;
  const fog = ctx.createLinearGradient(0, 0, width, height);
  fog.addColorStop(0, 'rgba(205,226,239,0.055)');
  fog.addColorStop(0.45, 'rgba(190,218,234,0.014)');
  fog.addColorStop(1, 'rgba(205,226,239,0.045)');
  ctx.fillStyle = fog;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  for (const drop of glassDrops) {
    drop.y += drop.speed * dt * (config.reducedMotion ? 0.16 : 1);
    if (drop.y > height + drop.length) { drop.y = -drop.length; drop.x = random(0, width); }
    const sway = Math.sin(drop.y * 0.018 + drop.radius) * 1.8;
    const x = drop.x + sway;
    const gradient = ctx.createLinearGradient(x - drop.radius, drop.y, x + drop.radius, drop.y + drop.length);
    gradient.addColorStop(0, 'rgba(220,242,252,0)');
    gradient.addColorStop(0.24, 'rgba(225,244,252,' + (drop.alpha * 0.34) + ')');
    gradient.addColorStop(0.42, 'rgba(242,250,255,' + drop.alpha + ')');
    gradient.addColorStop(1, 'rgba(201,229,244,0.025)');
    ctx.strokeStyle = gradient;
    ctx.lineWidth = Math.max(0.8, drop.radius * 0.38);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, drop.y);
    ctx.bezierCurveTo(x - drop.radius * 1.2, drop.y + drop.length * 0.3, x + drop.radius * 0.9, drop.y + drop.length * 0.7, x + sway * 0.3, drop.y + drop.length);
    ctx.stroke();

    const bead = ctx.createRadialGradient(x - drop.radius * 0.22, drop.y + 1, 0.2, x, drop.y + 1, drop.radius * 1.15);
    bead.addColorStop(0, 'rgba(255,255,255,' + (drop.alpha * 0.65) + ')');
    bead.addColorStop(0.3, 'rgba(219,242,253,' + (drop.alpha * 0.35) + ')');
    bead.addColorStop(1, 'rgba(191,225,242,0)');
    ctx.fillStyle = bead;
    ctx.beginPath();
    ctx.ellipse(x, drop.y + 1, drop.radius * 0.58, drop.radius * 0.82, -0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = drop.alpha * 0.56;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(x - drop.radius * 0.25, drop.y + 1);
    ctx.lineTo(x - drop.radius * 0.12, drop.y + drop.length * 0.38);
    ctx.stroke();
    ctx.globalAlpha = 1;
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
    const sparkle = 0.78 + 0.22 * Math.sin(time * 0.0012 + particle.phase);
    ctx.globalAlpha = particle.alpha * (0.58 + particle.depth * 0.5);
    ctx.translate(particle.x + offsetX, particle.y + offsetY);

    if (particle.snow) {
      const size = particle.size * (0.95 + config.flakeSize / 100 * 1.55);
      const haloRadius = size * (2.4 + particle.depth * 1.7);
      if (particle.depth > 0.18) {
        const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, haloRadius);
        halo.addColorStop(0, 'rgba(' + rgb.join(',') + ',' + (0.14 * particle.depth * sparkle) + ')');
        halo.addColorStop(0.42, 'rgba(' + rgb.join(',') + ',' + (0.045 * particle.depth) + ')');
        halo.addColorStop(1, 'rgba(' + rgb.join(',') + ',0)');
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(0, 0, haloRadius, 0, Math.PI * 2); ctx.fill();
      }
      ctx.rotate(particle.rotation);
      ctx.strokeStyle = 'rgba(' + rgb.join(',') + ',' + (0.62 + sparkle * 0.34) + ')';
      ctx.lineWidth = Math.max(0.5, particle.depth * 1.2);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let arm = 0; arm < 6; arm += 1) {
        const angle = arm * Math.PI / 3;
        const x = Math.cos(angle) * size;
        const y = Math.sin(angle) * size;
        ctx.moveTo(0, 0);
        ctx.lineTo(x, y);
        ctx.moveTo(x * 0.56, y * 0.56);
        ctx.lineTo(x * 0.86 + Math.cos(angle + 0.55) * size * 0.24, y * 0.86 + Math.sin(angle + 0.55) * size * 0.24);
        ctx.moveTo(x * 0.56, y * 0.56);
        ctx.lineTo(x * 0.86 + Math.cos(angle - 0.55) * size * 0.24, y * 0.86 + Math.sin(angle - 0.55) * size * 0.24);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,' + (0.22 + particle.depth * 0.35) + ')';
      ctx.beginPath(); ctx.arc(0, 0, Math.max(0.45, size * 0.12), 0, Math.PI * 2); ctx.fill();
    } else if (particle.rain) {
      const lean = config.wind / 100 * 5.5;
      const rainGradient = ctx.createLinearGradient(lean, 0, -lean * 0.3, particle.trail);
      rainGradient.addColorStop(0, 'rgba(230,246,255,0)');
      rainGradient.addColorStop(0.28, 'rgba(' + rgb.join(',') + ',0.34)');
      rainGradient.addColorStop(0.78, 'rgba(215,239,252,0.52)');
      rainGradient.addColorStop(1, 'rgba(215,239,252,0)');
      ctx.strokeStyle = rainGradient;
      ctx.lineWidth = Math.max(0.75, particle.size * (0.62 + particle.depth * 0.55));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lean, 0);
      ctx.bezierCurveTo(-lean, particle.trail * 0.34, lean * 0.5, particle.trail * 0.7, -lean * 0.2, particle.trail);
      ctx.stroke();
      ctx.fillStyle = 'rgba(239,249,255,' + (0.12 + particle.depth * 0.22) + ')';
      ctx.beginPath(); ctx.ellipse(lean, 1, particle.size * 0.48, particle.size * 0.85, -0.2, 0, Math.PI * 2); ctx.fill();
    } else {
      const radius = particle.size * (0.86 + particle.depth * 0.3);
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 3.2);
      glow.addColorStop(0, 'rgba(' + rgb.join(',') + ',' + (0.27 * sparkle) + ')');
      glow.addColorStop(1, 'rgba(' + rgb.join(',') + ',0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, radius * 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(' + rgb.join(',') + ',0.76)';
      ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill();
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
    const sway = Math.sin(time * 0.0002 + item.phase) * (config.parallax / 100) * (item.depth - 0.5) * 18;
    const shimmer = 0.75 + 0.25 * Math.sin(time * 0.001 + item.phase);
    ctx.save();
    ctx.translate(item.x + sway, item.y);
    ctx.rotate(item.rotation);
    ctx.globalAlpha = (0.18 + item.depth * 0.42) * shimmer;

    if (season === 'spring') {
      const petal = ctx.createLinearGradient(-size, -size, size, size);
      petal.addColorStop(0, 'rgba(255,224,237,0.96)');
      petal.addColorStop(0.52, 'rgba(245,166,196,0.9)');
      petal.addColorStop(1, 'rgba(215,130,174,0.76)');
      ctx.fillStyle = petal;
      ctx.beginPath();
      ctx.moveTo(0, -size * 1.65);
      ctx.bezierCurveTo(size * 1.3, -size * 1.05, size * 1.05, size * 0.58, 0, size * 1.45);
      ctx.bezierCurveTo(-size * 1.1, size * 0.65, -size * 1.25, -size * 0.9, 0, -size * 1.65);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,239,247,0.48)';
      ctx.lineWidth = 0.55;
      ctx.beginPath(); ctx.moveTo(0, -size); ctx.quadraticCurveTo(size * 0.1, 0, 0, size * 1.1); ctx.stroke();
    } else if (season === 'autumn') {
      const leaf = ctx.createLinearGradient(-size, -size, size, size);
      leaf.addColorStop(0, 'rgba(255,206,125,0.98)');
      leaf.addColorStop(0.5, 'rgba(228,135,63,0.92)');
      leaf.addColorStop(1, 'rgba(160,88,51,0.82)');
      ctx.fillStyle = leaf;
      ctx.beginPath();
      ctx.moveTo(0, -size * 1.8);
      ctx.bezierCurveTo(size * 1.55, -size * 0.8, size * 1.55, size * 0.7, 0, size * 1.7);
      ctx.bezierCurveTo(-size * 1.45, size * 0.65, -size * 1.4, -size * 0.9, 0, -size * 1.8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,224,169,0.62)';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(0, -size * 1.45); ctx.lineTo(0, size * 1.42);
      ctx.moveTo(0, -size * 0.25); ctx.lineTo(size * 0.72, -size * 0.62);
      ctx.moveTo(0, size * 0.35); ctx.lineTo(-size * 0.7, size * 0.02);
      ctx.stroke();
    } else if (season === 'summer') {
      const radius = size * (2.1 + shimmer);
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
      glow.addColorStop(0, 'rgba(255,250,209,0.94)');
      glow.addColorStop(0.16, 'rgba(255,220,145,0.54)');
      glow.addColorStop(1, 'rgba(255,204,120,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,250,220,0.88)';
      ctx.beginPath(); ctx.arc(0, 0, Math.max(0.7, size * 0.27), 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(218,240,255,0.86)';
      ctx.lineWidth = Math.max(0.55, item.depth * 0.85);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let arm = 0; arm < 6; arm += 1) {
        const angle = arm * Math.PI / 3;
        const x = Math.cos(angle) * size * 1.55;
        const y = Math.sin(angle) * size * 1.55;
        ctx.moveTo(0, 0); ctx.lineTo(x, y);
        ctx.moveTo(x * 0.62, y * 0.62);
        ctx.lineTo(x * 0.86 + Math.cos(angle + 0.58) * size * 0.34, y * 0.86 + Math.sin(angle + 0.58) * size * 0.34);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.74)';
      ctx.beginPath(); ctx.arc(0, 0, Math.max(0.65, size * 0.16), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawAmbientGlow(time) {
  if (!config.showGlow || config.glow <= 0) return;
  const rgb = color();
  const strength = config.glow / 100;
  const slow = config.reducedMotion ? 0.08 : 1;
  const pulse = 0.78 + Math.sin(time * 0.0002) * 0.12;
  const spots = [
    [width * (0.12 + Math.sin(time * 0.000035 * slow) * 0.035), height * 0.77, Math.min(width, height) * 0.3],
    [width * (0.84 + Math.cos(time * 0.00003 * slow) * 0.04), height * 0.7, Math.min(width, height) * 0.34],
    [width * 0.52, height * 0.96, Math.min(width, height) * 0.22]
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < spots.length; i += 1) {
    const spot = spots[i];
    const gradient = ctx.createRadialGradient(spot[0], spot[1], 0, spot[0], spot[1], spot[2]);
    gradient.addColorStop(0, 'rgba(' + rgb.join(',') + ',' + (0.085 * strength * pulse) + ')');
    gradient.addColorStop(0.36, 'rgba(' + rgb.join(',') + ',' + (0.026 * strength) + ')');
    gradient.addColorStop(1, 'rgba(' + rgb.join(',') + ',0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(spot[0] - spot[2], spot[1] - spot[2], spot[2] * 2, spot[2] * 2);
  }
  ctx.restore();
}

function drawReflections(time) {
  if (!config.showReflections || config.reflection <= 0) return;
  const rgb = color();
  const y = height * 0.86;
  const strength = config.reflection / 100;
  const shimmer = config.reducedMotion ? 0.82 : 0.7 + Math.sin(time * 0.00022) * 0.13;
  const gradient = ctx.createLinearGradient(0, y, 0, height);
  gradient.addColorStop(0, 'rgba(' + rgb.join(',') + ',0)');
  gradient.addColorStop(0.42, 'rgba(' + rgb.join(',') + ',' + (0.018 * strength) + ')');
  gradient.addColorStop(1, 'rgba(' + rgb.join(',') + ',' + (0.065 * strength * shimmer) + ')');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, y, width, height - y);

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const ripples = config.performanceMode ? 5 : 10;
  for (let i = 0; i < ripples; i += 1) {
    const progress = i / ripples;
    const lineY = y + 8 + progress * (height - y - 12);
    const drift = Math.sin(time * 0.00018 + i * 1.4) * 42;
    const lineWidth = width * (0.12 + (i % 4) * 0.06);
    const x = width * ((i * 0.173 + 0.08) % 0.82) + drift;
    const alpha = (0.035 + (i % 3) * 0.012) * strength * shimmer;
    ctx.strokeStyle = 'rgba(' + rgb.join(',') + ',' + alpha + ')';
    ctx.lineWidth = i % 3 === 0 ? 1.2 : 0.65;
    ctx.beginPath();
    ctx.moveTo(x, lineY);
    ctx.quadraticCurveTo(x + lineWidth * 0.48, lineY + Math.sin(time * 0.00025 + i) * 2, x + lineWidth, lineY - 0.8);
    ctx.stroke();
  }
  ctx.restore();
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
