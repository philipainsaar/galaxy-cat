'use client';

import { useEffect, useRef } from 'react';

// ===== CLASSIC GLITTER SNOWFALL =========================================
// Snow lives OVER the complete website, but NEVER captures pointer input.
// Jingle bells/tinsel remain in their separate, background-only layer.
const SNOW_ENABLED = true;
const SNOW_DENSITY = 1.0;                  // 0.5 light, 1 normal, 1.5 heavy
const SNOW_SPEED = 0.78;                  // Preserves the previous falling pace
const SNOW_OPACITY = 0.78;                // Brighter, less transparent original PNG glitter snow (0..1)
const SNOW_DESKTOP_COUNT = 76;            // Extra-extra-large snowflakes
// Mobile-only lightweight mode: keep the original PNG art and sunlit highlights.
// The winter scene already runs WebGL; fewer snow redraws leave more GPU time.
const SNOW_MOBILE_COUNT = 18;   // Previously 33; desktop remains 76.
const SNOW_MOBILE_FPS = 20;     // Previously 24; a little lower during intro.
const SNOW_MOBILE_INTRO_FPS = 16;
const SNOW_MOBILE_PIXEL_RATIO = 1.0; // 1 instead of 1.5 = far fewer pixels composited.
const SNOW_MOBILE_BREAKPOINT = 768;
const SNOW_LAYER_Z_INDEX = 32000;        // ABOVE popups, headings, UI & 3D
const SNOW_MIN_SIZE = 15;                 // Original XXL flake radius
const SNOW_MAX_SIZE = 30;
const SNOW_DIAMETER_MULTIPLIER = 3.7;  // 26% smaller; same falling speed and sprinkle motion
const SNOW_SPRINKLES_ENABLED = true;      // Fine falling glitter snow dust
const SNOW_SPRINKLE_DESKTOP_COUNT = 174; // A soft snowstorm of independently moving dots
const SNOW_SPRINKLE_MOBILE_COUNT = 48; // Previously 76; keeps large/rare white dots.
const SNOW_SPRINKLE_OPACITY = 0.83;       // Bright round snow dots with gentle glitter glow
const SNOW_SPRINKLE_MIN_RADIUS = 1.35;  // Radius in screen pixels (roughly 2.7 px across)
const SNOW_SPRINKLE_MAX_RADIUS = 3.15;  // Radius in screen pixels (roughly 6.3 px across)
const SNOW_SPRINKLE_STORM_DRIFT = 1.0;  // 0 = mostly straight down; 1 = gentle snowy gusts
const SNOW_SPRINKLE_LARGE_CHANCE = 0.08;   // Only 8% of dots are large (92% stay normal-sized)
const SNOW_SPRINKLE_LARGE_SCALE = 3.0;     // Rare large circles are exactly 3x bigger
// Winter-sun highlights affect some full PNG snowflakes, NOT the round sprinkles.
const SNOW_SUNLIT_FLAKE_CHANCE = 0.20;      // 20% softly scattered bright white flakes
const SNOW_SUNLIT_BRIGHTNESS = 1.65;        // 1 = original PNG; larger = whiter in sunlight
const SNOW_SUNLIT_OPACITY = 0.94;           // Nearly opaque highlights (0..1)
const SNOW_SUNLIT_GLOW = 0.22;             // Subtle snowy halo; 0 = off
// ========================================================================

// The silver reference is remastered to snowy white and soft ice blue.
const SNOW_SPRITE_PATHS = [
  '/images/amj-glitter-snowflake-snow-white.png',
  '/images/amj-glitter-snowflake-ice-blue.png',
];
// The original snowflake PNGs remain snowy white and ice blue.
const SNOW_COLORS = ['#ffffff', '#b9e4ff'];
// Circular snowstorm sprinkles are all pure white (no blue particles or glow).
const SNOW_SPRINKLE_COLOR = '#ffffff';

const random = (min, max) => min + Math.random() * (max - min);

function isMobileSnowDevice() {
  // Portrait phones AND landscape phones (where viewport width can exceed 768).
  return window.innerWidth < SNOW_MOBILE_BREAKPOINT || (
    window.matchMedia('(pointer: coarse)').matches &&
    Math.min(window.innerWidth, window.innerHeight) < 650
  );
}

function makeFallbackSprite(color) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.translate(48, 48);
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = 7;
  for (let arm = 0; arm < 6; arm += 1) {
    ctx.save();
    ctx.rotate((arm * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -28);
    for (const n of [13, 21]) {
      ctx.moveTo(-5, -n + 5);
      ctx.lineTo(0, -n);
      ctx.lineTo(5, -n + 5);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

// Cache the sunlit appearance ONCE per PNG. No expensive brightness filter
// runs every animation frame, and the original photographic glitter is retained.
// PNGs are 640px but the moving flakes are at most ~100px wide.
// Make small reusable copies once, not 640x640 texture sampling every frame.
function makeOptimizedSprite(image, maxSide) {
  const w = image.naturalWidth || image.width;
  const h = image.naturalHeight || image.height;
  const ratio = Math.min(1, maxSide / Math.max(1, w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * ratio));
  canvas.height = Math.max(1, Math.round(h * ratio));
  const ctx = canvas.getContext('2d');
  if (!ctx) return image;
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function makeSunlitSprite(image) {
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth || image.width;
  canvas.height = image.naturalHeight || image.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return image;
  ctx.filter = `brightness(${SNOW_SUNLIT_BRIGHTNESS}) saturate(0.18)`;
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  ctx.filter = 'none';
  return canvas;
}

function makeSunlightHalo() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const glow = ctx.createRadialGradient(48, 48, 0, 48, 48, 47);
  glow.addColorStop(0, 'rgba(255,255,255,0.65)');
  glow.addColorStop(0.28, 'rgba(255,252,239,0.30)');
  glow.addColorStop(0.65, 'rgba(233,247,255,0.11)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 96, 96);
  return canvas;
}

function makeGlitterDot(color) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const glow = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.10, color);
  glow.addColorStop(0.33, 'rgba(255,255,255,0.40)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 32, 32);
  return canvas;
}

// One premultiplied round, bright-white snow-grain sprite instead of drawing
// three overlapping circles + glow for *every* particle on mobile, every frame.
function makeMobileSnowDot() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const gradient = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.65)');
  gradient.addColorStop(0.68, 'rgba(255,255,255,0.13)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(32, 32, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.beginPath();
  ctx.arc(29.5, 29.5, 3.2, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

export default function SnowfallOverlay() {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!SNOW_ENABLED) return undefined;
    const canvas = canvasRef.current;
    // Chrome on some Android GPUs can display desynchronized transparent
    // canvases as an opaque black rectangle above WebGL. Use the regular
    // alpha-enabled 2D context instead; it stays click-through.
    const ctx = canvas?.getContext('2d', { alpha: true });
    if (!canvas || !ctx) return undefined;

    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fallbackSprites = SNOW_COLORS.map(makeFallbackSprite);
    const glitterDot = makeGlitterDot(SNOW_SPRINKLE_COLOR);
    const mobileSnowDot = makeMobileSnowDot();
    const sunHalo = makeSunlightHalo();
    const sunlitFallbackSprites = fallbackSprites.map(makeSunlitSprite);
    const sunlitSprites = new Array(SNOW_SPRITE_PATHS.length).fill(null);
    const normalSprites = new Array(SNOW_SPRITE_PATHS.length).fill(null);
    const sprites = SNOW_SPRITE_PATHS.map((url, index) => {
      const image = new Image();
      image.onload = () => {
        // Pre-scale each snowflake image once. A very large speedup on mobile.
        const optimized = isMobileSnowDevice()
          ? makeOptimizedSprite(image, 160) : image; // Desktop source stays pixel-perfect.
        normalSprites[index] = optimized;
        sunlitSprites[index] = makeSunlitSprite(optimized);
        image.datasetReady = true;
      };
      image.onerror = () => { image.datasetReady = false; };
      image.src = url;
      return image;
    });

    let width = 1;
    let height = 1;
    let pixelRatio = 1;
    let flakes = [];
    let sprinkles = [];
    let frameId = 0;
    let lastFrameTime = 0;
    let minFrameInterval = 1000 / 30;
    let mobileQuality = false;
    let lastIntroCheck = -Infinity;
    let active = false;

    function newFlake(fromTop = false) {
      const radius = random(SNOW_MIN_SIZE, SNOW_MAX_SIZE);
      return {
        x: random(0, width),
        y: fromTop ? random(-height * 0.2 - 60, -24) : random(-30, height + 30),
        radius,
        vx: random(-6, 8),
        vy: random(18, 38) * (0.65 + radius / 13),
        sway: random(7, 24),
        phase: random(0, Math.PI * 2),
        swaySpeed: random(0.35, 1.05),
        rotation: random(0, Math.PI * 2),
        spin: random(-0.25, 0.25),
        alpha: random(0.35, 0.78),
        twinkle: random(0.7, 1.65),
        tone: Math.floor(random(0, SNOW_COLORS.length)),
        tiny: Math.random() < 0.15,
        glint: Math.random() < 0.42,
        sunlit: Math.random() < SNOW_SUNLIT_FLAKE_CHANCE,
        sunPhase: random(0, Math.PI * 2),
        sunTwinkle: random(0.55, 1.15),
      };
    }

    function newSprinkle(fromTop = false) {
      // A mix of near/far circular snow grains makes the motion feel deep,
      // rather than a uniform field of tiny glowing pixels.
      const depth = random(0.72, 1.18);
      // A rare larger ROUND snow dot, not another oversized snowflake PNG.
      // This is chosen only when a dot spawns, so the mix stays random and stable.
      const large = Math.random() < SNOW_SPRINKLE_LARGE_CHANCE;
      const baseRadius = random(SNOW_SPRINKLE_MIN_RADIUS, SNOW_SPRINKLE_MAX_RADIUS);
      return {
        x: random(0, width),
        y: fromTop ? random(-56, -5) : random(-16, height + 16),
        depth,
        radius: baseRadius * depth * (large ? SNOW_SPRINKLE_LARGE_SCALE : 1),
        large,
        vx: random(-9, 9),
        vy: random(10, 25) * depth,
        sway: random(7, 23),
        phase: random(0, Math.PI * 2),
        spin: random(0.28, 0.88),
        opacity: random(0.57, 0.94),
      };
    }

    function resize() {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      const mobile = isMobileSnowDevice();
      mobileQuality = mobile;
      pixelRatio = Math.min(window.devicePixelRatio || 1,
        mobile ? SNOW_MOBILE_PIXEL_RATIO : 1.5);
      // Make intro lighter as its 3D bubble/cat scene is already expensive.
      minFrameInterval = 1000 / (mobile ? SNOW_MOBILE_INTRO_FPS : 30);
      lastIntroCheck = -Infinity;
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      const scale = Math.min(1.22, Math.max(0.75, width / (mobile ? 420 : 1200)));
      const count = Math.max(6, Math.round(
        (mobile ? SNOW_MOBILE_COUNT : SNOW_DESKTOP_COUNT) * scale *
        Math.max(0, SNOW_DENSITY),
      ));
      const sprinkleCount = SNOW_SPRINKLES_ENABLED
        ? Math.round((mobile ? SNOW_SPRINKLE_MOBILE_COUNT : SNOW_SPRINKLE_DESKTOP_COUNT)
          * scale * Math.max(0, SNOW_DENSITY))
        : 0;
      flakes = Array.from({ length: count }, () => newFlake());
      sprinkles = Array.from({ length: sprinkleCount }, () => newSprinkle());
      ctx.clearRect(0, 0, width, height);
    }

    function drawFourPointSparkle(x, y, r, a) {
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.lineTo(x + r, y);
      ctx.moveTo(x, y - r);
      ctx.lineTo(x, y + r);
      ctx.stroke();
    }

    function render(now) {
      if (!active) return;
      frameId = window.requestAnimationFrame(render);
      // Check scene changes only once per second, never on every flake draw.
      if (mobileQuality && now - lastIntroCheck > 1000) {
        lastIntroCheck = now;
        const introVisible = Boolean(document.querySelector('.shoppingIntroSplash'));
        minFrameInterval = 1000 / (introVisible ? SNOW_MOBILE_INTRO_FPS : SNOW_MOBILE_FPS);
      }
      if (lastFrameTime && now - lastFrameTime < minFrameInterval) return;

      const dt = lastFrameTime ? Math.min((now - lastFrameTime) / 1000, 0.07) : 0.03;
      lastFrameTime = now;
      const speed = Math.max(0, SNOW_SPEED);

      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.y += f.vy * dt * speed;
        f.x += f.vx * dt * speed;
        f.phase += f.swaySpeed * dt * speed;
        f.rotation += f.spin * dt * speed;
        const px = f.x + Math.sin(f.phase) * f.sway;
        if (f.y > height + f.radius * SNOW_DIAMETER_MULTIPLIER) {
          flakes[i] = newFlake(true);
          continue;
        }
        if (f.x < -160) f.x = width + 140;
        if (f.x > width + 160) f.x = -140;

        const pulse = 0.78 + 0.22 * Math.sin(f.phase * f.twinkle);
        // About one in five flakes is touched by bright winter sunlight.
        // Their snowy-white PNG is cached, while others retain the original
        // soft, semi-transparent glitter texture and animation.
        const sunlight = f.sunlit
          ? 0.92 + 0.08 * Math.sin(f.sunPhase + f.phase * f.sunTwinkle)
          : 0;
        const baseAlpha = SNOW_OPACITY * f.alpha * pulse;
        const alpha = f.sunlit
          ? Math.min(1, SNOW_SUNLIT_OPACITY * sunlight)
          : Math.min(1, baseAlpha);
        const photoReady = sprites[f.tone].datasetReady;
        const sprite = f.sunlit
          ? (photoReady ? (sunlitSprites[f.tone] || normalSprites[f.tone] || sprites[f.tone])
            : sunlitFallbackSprites[f.tone])
          : (photoReady ? (normalSprites[f.tone] || sprites[f.tone]) : fallbackSprites[f.tone]);
        const diameter = f.radius * SNOW_DIAMETER_MULTIPLIER * (f.tiny ? 0.35 : 1);

        // Omit the second wide alpha-blended glow pass on phones; the bright
        // crystalline PNG still visibly glitters, and the canvas is cheaper.
        if (!mobileQuality && f.sunlit && SNOW_SUNLIT_GLOW > 0 && !f.tiny) {
          const glowDiameter = diameter * 1.30;
          ctx.globalAlpha = SNOW_SUNLIT_GLOW * sunlight;
          ctx.drawImage(sunHalo, px - glowDiameter / 2, f.y - glowDiameter / 2,
            glowDiameter, glowDiameter);
        }
        ctx.globalAlpha = alpha;
        ctx.save();
        ctx.translate(px, f.y);
        ctx.rotate(f.rotation);
        ctx.drawImage(sprite, -diameter / 2, -diameter / 2, diameter, diameter);
        ctx.restore();

        if (!f.tiny && (f.glint || f.sunlit)) {
          const light = Math.max(0, Math.sin(f.phase * 2.7 + f.rotation * 0.4));
          if (light > (f.sunlit ? 0.36 : 0.72)) {
            drawFourPointSparkle(px - diameter * 0.15, f.y - diameter * 0.1,
              Math.min(f.sunlit ? 7 : 5, diameter * (f.sunlit ? 0.09 : 0.07)),
              light * (f.sunlit ? 0.83 : 0.48));
          }
        }
      }

      // Slightly larger, circular snow grains with slow, changing side winds.
      // The gust is global but each dot has its own drift/sway/depth, so they
      // travel like a gentle snowstorm instead of all moving in lockstep.
      const stormWind = SNOW_SPRINKLE_STORM_DRIFT * (
        Math.sin(now * 0.00028) * 7.5 +
        Math.sin(now * 0.00013 + 1.35) * 4.5
      );
      for (let i = 0; i < sprinkles.length; i += 1) {
        const s = sprinkles[i];
        s.y += s.vy * dt * speed;
        s.x += (s.vx + stormWind * s.depth) * dt * speed;
        s.phase += s.spin * dt * speed;
        const px = s.x + Math.sin(s.phase) * s.sway;
        // Let larger halos leave the viewport completely before recycling.
        const outMargin = Math.max(32, s.radius * 2.4);
        if (s.y > height + outMargin) {
          sprinkles[i] = newSprinkle(true);
          continue;
        }
        if (s.x < -outMargin) s.x = width + outMargin;
        if (s.x > width + outMargin) s.x = -outMargin;

        const twinkle = 0.82 + 0.18 * Math.sin(s.phase * 1.8) ** 2;
        const alpha = Math.min(0.94, SNOW_SPRINKLE_OPACITY * s.opacity * twinkle);
        const radius = s.radius;

        if (mobileQuality) {
          // Single cached image per dot, preserving its round white core and
          // icy halo, including the rare 3x larger sprinkles.
          const d = radius * 5.2;
          ctx.globalAlpha = alpha;
          ctx.drawImage(mobileSnowDot, px - d / 2, s.y - d / 2, d, d);
          continue;
        }
        // Higher detail on desktop. A translucent halo and solid white circle.
        ctx.globalAlpha = alpha * 0.48;
        ctx.drawImage(glitterDot, px - radius * 2.4,
          s.y - radius * 2.4, radius * 4.8, radius * 4.8);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = SNOW_SPRINKLE_COLOR;
        ctx.beginPath();
        ctx.arc(px, s.y, radius, 0, Math.PI * 2);
        ctx.fill();

        // A tiny off-centre white glimmer adds a frosted, snowy highlight.
        ctx.globalAlpha = alpha * 0.68;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px - radius * 0.22, s.y - radius * 0.24,
          Math.max(0.45, radius * 0.32), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function stop() {
      active = false;
      if (frameId) window.cancelAnimationFrame(frameId);
      frameId = 0;
      lastFrameTime = 0;
    }

    function syncAnimation() {
      const shouldRun = document.visibilityState === 'visible' && !motionPreference.matches;
      if (!shouldRun) {
        stop();
        ctx.clearRect(0, 0, width, height);
      } else if (!active) {
        active = true;
        frameId = window.requestAnimationFrame(render);
      }
    }

    resize();
    syncAnimation();
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', syncAnimation);
    motionPreference.addEventListener?.('change', syncAnimation);

    return () => {
      stop();
      sprites.forEach((sprite) => { sprite.onload = null; sprite.onerror = null; });
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', syncAnimation);
      motionPreference.removeEventListener?.('change', syncAnimation);
      ctx.clearRect(0, 0, width, height);
    };
  }, []);

  if (!SNOW_ENABLED) return null;
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-snowfall-overlay="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        zIndex: SNOW_LAYER_Z_INDEX,
        // Defensive compositing for mobile browsers: black pixels in a
        // miscomposited 2D surface cannot cover the site's WebGL scene.
        // The white snow/glitter still shines over everything.
        mixBlendMode: 'screen',
        backgroundColor: 'transparent',
        pointerEvents: 'none',
        userSelect: 'none',
        touchAction: 'none',
        display: 'block',
      }}
    />
  );
}
