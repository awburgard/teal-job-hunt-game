// Hand-crafted 16-bit Pixel Art Renderer matching the Teal Banner aesthetic
window.Sprites = (() => {
  const PALETTE = {
    skyTop: "#061f1c",
    skyMid: "#0c312b",
    skyLow: "#13473e",
    horizonStep: "#17544a",
    mountainFar: "#103b34",
    mountainNear: "#0a2a25",
    pineDark: "#061d19",
    mintTop: "#6ce8c6",
    mintBright: "#a3ffe3",
    mintShade: "#35a98b",
    brickDark: "#123834",
    brickMid: "#1e514b",
    brickLight: "#2c6d64",
    brickMortar: "#081c1a",
    vine: "#4eb879",
    vineDark: "#2b7a52",
    cream: "#f8f7f2",
    creamShade: "#d9dfd8",
    gold: "#ffd23f",
    goldBright: "#fff099",
    goldDark: "#c78512",
    coral: "#ff5a5f",
    coralDark: "#b52b35",
    wood: "#996030",
    woodDark: "#5e3616",
    outline: "#071d1a",
  };

  function pxRect(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  // Multi-layer 16-bit parallax background
  function drawBackground(ctx, width, height, camX, time, stars) {
    // 1. Deep emerald-teal twilight sky gradient
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.52, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle 16-bit sky dither bands
    ctx.fillStyle = "rgba(108, 232, 198, 0.03)";
    for (let y = 120; y < 290; y += 44) {
      ctx.fillRect(0, y, width, 18);
    }

    // 2. Crescent pixel moon (very slow parallax)
    const moonX = Math.round(720 - (camX * 0.03) % 1200);
    const mx = ((moonX % (width + 200)) + (width + 200)) % (width + 200) - 80;
    const my = 72;
    ctx.fillStyle = "rgba(182, 236, 224, 0.25)";
    ctx.beginPath();
    ctx.arc(mx, my, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#082521";
    ctx.beginPath();
    ctx.arc(mx - 7, my - 4, 17, 0, Math.PI * 2);
    ctx.fill();

    // 3. Twinkling 4-point pixel stars
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const sx = ((s.x - camX * s.parallax) % (width + 120) + (width + 120)) % (width + 120) - 40;
      const pulse = 0.45 + 0.55 * Math.sin(time * s.speed + s.phase);
      ctx.globalAlpha = pulse;
      if (s.kind === "gold") {
        pxRect(ctx, sx, s.y, 4, 4, PALETTE.gold);
        pxRect(ctx, sx - 3, s.y + 1, 2, 2, "rgba(255,210,63,0.65)");
        pxRect(ctx, sx + 5, s.y + 1, 2, 2, "rgba(255,210,63,0.65)");
        pxRect(ctx, sx + 1, s.y - 3, 2, 2, "rgba(255,210,63,0.65)");
        pxRect(ctx, sx + 1, s.y + 5, 2, 2, "rgba(255,210,63,0.65)");
      } else {
        pxRect(ctx, sx, s.y, s.size, s.size, PALETTE.cream);
      }
    }
    ctx.globalAlpha = 1;

    // 4. Slow drifting 16-bit pixel clouds
    for (let i = 0; i < 7; i++) {
      const baseW = 76 + (i % 3) * 28;
      const cx = ((i * 220 - camX * 0.09 + time * 4) % (width + 260) + (width + 260)) % (width + 260) - 130;
      const cy = 62 + (i % 3) * 52;
      drawPixelCloud(ctx, cx, cy, baseW);
    }

    // 5. Blocky pixel horizon terraces (matching banner midground!)
    const blockW = 48;
    const offset = Math.floor(camX * 0.16);
    const startCol = Math.floor(offset / blockW) - 1;
    const heights = [120, 146, 134, 162, 138, 118, 152, 170, 142, 126, 156, 132];
    ctx.fillStyle = PALETTE.horizonStep;
    for (let c = startCol; c < startCol + Math.ceil(width / blockW) + 3; c++) {
      const h = heights[((c % heights.length) + heights.length) % heights.length];
      const bx = c * blockW - offset;
      ctx.fillRect(bx, height - h - 75, blockW + 1, h + 80);
    }

    // 6. Misty distant mountain ridges
    const mOffset = camX * 0.25;
    ctx.fillStyle = PALETTE.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = -40; x <= width + 80; x += 24) {
      const worldX = x + mOffset;
      const ridge =
        Math.sin(worldX * 0.0055) * 44 +
        Math.cos(worldX * 0.013) * 24 +
        118;
      ctx.lineTo(x, height - ridge);
    }
    ctx.lineTo(width + 80, height);
    ctx.closePath();
    ctx.fill();

    // Subtle glowing emerald valley mist
    const mist = ctx.createLinearGradient(0, height - 150, 0, height);
    mist.addColorStop(0, "rgba(108, 232, 198, 0)");
    mist.addColorStop(0.55, "rgba(70, 180, 155, 0.13)");
    mist.addColorStop(1, "rgba(6, 29, 25, 0.55)");
    ctx.fillStyle = mist;
    ctx.fillRect(0, height - 150, width, 150);

    // 7. Silhouette pixel pine trees (parallax layer)
    const pOffset = camX * 0.36;
    const pineSpacing = 115;
    const pStart = Math.floor(pOffset / pineSpacing) - 1;
    for (let p = pStart; p < pStart + Math.ceil(width / pineSpacing) + 3; p++) {
      const seed = Math.abs(Math.sin(p * 12.9898) * 43758.5453) % 1;
      const px = p * pineSpacing - pOffset + seed * 35;
      const ph = 54 + Math.floor(seed * 58);
      drawPixelPine(ctx, px, height - 16, ph);
    }
  }

  function drawPixelCloud(ctx, x, y, w) {
    const h = 16;
    pxRect(ctx, x + 14, y, w - 28, h, "rgba(38, 108, 98, 0.42)");
    pxRect(ctx, x + 26, y - 8, w - 52, 10, "rgba(56, 140, 126, 0.38)");
    pxRect(ctx, x, y + 6, w, 10, "rgba(24, 78, 71, 0.45)");
  }

  function drawPixelPine(ctx, cx, baseY, h) {
    const tiers = 4;
    for (let t = 0; t < tiers; t++) {
      const ratio = t / tiers;
      const tierY = baseY - h + ratio * (h * 0.72);
      const tierW = 10 + ratio * (h * 0.48);
      const tierH = h * 0.3;
      pxRect(ctx, cx - tierW / 2, tierY + tierH * 0.4, tierW, tierH * 0.6, PALETTE.pineDark);
      pxRect(ctx, cx - tierW * 0.3, tierY, tierW * 0.6, tierH * 0.5, PALETTE.pineDark);
    }
    pxRect(ctx, cx - 3, baseY - 12, 6, 20, "#041411");
  }

  // 16-bit Mossy Masonry Pillar / Ground Platform
  function drawMasonryPlatform(ctx, x, y, w, h, seed = 0) {
    // Drop shadow inside pit
    pxRect(ctx, x - 3, y + 6, w + 6, h, "rgba(0,0,0,0.32)");

    // Main stone body
    pxRect(ctx, x, y + 8, w, h - 8, PALETTE.brickMortar);

    const bw = 24;
    const bh = 14;
    const rows = Math.ceil((h - 8) / bh);
    for (let r = 0; r < rows; r++) {
      const by = y + 10 + r * bh;
      const rowOffset = (r % 2) * (bw / 2);
      const cols = Math.ceil((w + bw) / bw);
      for (let c = 0; c < cols; c++) {
        const bx = x + c * bw - rowOffset;
        const clipLeft = Math.max(bx + 1, x + 2);
        const clipRight = Math.min(bx + bw - 2, x + w - 2);
        const clipBot = Math.min(by + bh - 2, y + h);
        if (clipRight <= clipLeft || clipBot <= by) continue;

        const shade = ((r * 7 + c * 13 + seed) % 5 === 0) ? PALETTE.brickDark : PALETTE.brickMid;
        pxRect(ctx, clipLeft, by, clipRight - clipLeft, clipBot - by, shade);
        // Beveled 16-bit top highlight
        pxRect(ctx, clipLeft, by, clipRight - clipLeft, 2, PALETTE.brickLight);
        // Bottom dark edge
        if (clipBot - by > 4) {
          pxRect(ctx, clipLeft, clipBot - 2, clipRight - clipLeft, 2, PALETTE.brickDark);
        }
      }
    }

    // Crisp dark outer stone border
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2;
    ctx.strokeRect(Math.round(x) + 1, Math.round(y) + 8, Math.round(w) - 2, Math.round(h) - 8);

    // Glowing mint-teal grass top turf ledge
    pxRect(ctx, x - 3, y, w + 6, 10, PALETTE.outline);
    pxRect(ctx, x - 1, y + 1, w + 2, 7, PALETTE.mintTop);
    pxRect(ctx, x, y + 1, w, 2, PALETTE.mintBright);
    pxRect(ctx, x - 1, y + 6, w + 2, 3, PALETTE.mintShade);

    // Cute pixel grass tufts & hanging mossy vines
    const tufts = Math.floor(w / 32);
    for (let i = 0; i < tufts; i++) {
      const tx = x + 12 + i * 32 + ((i * 11 + seed) % 10);
      if (tx > x + w - 16) continue;
      // Grass blades
      pxRect(ctx, tx, y - 4, 3, 4, PALETTE.mintTop);
      pxRect(ctx, tx + 5, y - 3, 3, 3, PALETTE.mintShade);
      // Hanging vine on every other tuft
      if ((i + seed) % 2 === 0 && h > 44) {
        const vineLen = 16 + ((i * 17 + seed) % 28);
        pxRect(ctx, tx + 2, y + 9, 4, vineLen, PALETTE.vineDark);
        pxRect(ctx, tx + 3, y + 9, 2, vineLen - 2, PALETTE.vine);
        pxRect(ctx, tx, y + 15, 3, 4, PALETTE.vine);
        if (vineLen > 24) {
          pxRect(ctx, tx + 5, y + 24, 3, 4, PALETTE.vine);
        }
      }
    }
  }

  // Floating 16-bit Brick Block (Mario style)
  function drawBrickBlock(ctx, x, y, size) {
    pxRect(ctx, x, y, size, size, PALETTE.outline);
    pxRect(ctx, x + 2, y + 2, size - 4, size - 4, PALETTE.brickMid);
    pxRect(ctx, x + 2, y + 2, size - 4, 3, PALETTE.mintShade);
    // Brick seams
    pxRect(ctx, x + 2, y + size / 2 - 1, size - 4, 2, PALETTE.brickMortar);
    pxRect(ctx, x + size / 2 - 1, y + 2, 2, size / 2 - 2, PALETTE.brickMortar);
    pxRect(ctx, x + size / 4, y + size / 2, 2, size / 2 - 2, PALETTE.brickMortar);
    pxRect(ctx, x + (size * 3) / 4, y + size / 2, 2, size / 2 - 2, PALETTE.brickMortar);
  }

  // Glowing Mystery '?' Block
  function drawQuestionBlock(ctx, x, y, size, used, time, bumpY = 0) {
    const dy = y + bumpY;
    if (used) {
      pxRect(ctx, x, dy, size, size, PALETTE.outline);
      pxRect(ctx, x + 2, dy + 2, size - 4, size - 4, "#1b443e");
      pxRect(ctx, x + 4, dy + 4, 3, 3, "#0d2622");
      pxRect(ctx, x + size - 7, dy + 4, 3, 3, "#0d2622");
      pxRect(ctx, x + 4, dy + size - 7, 3, 3, "#0d2622");
      pxRect(ctx, x + size - 7, dy + size - 7, 3, 3, "#0d2622");
      return;
    }

    const shimmer = Math.sin(time * 6 + x * 0.05) > 0.25;
    // Soft golden aura
    ctx.fillStyle = "rgba(255, 210, 63, 0.16)";
    ctx.fillRect(x - 3, dy - 3, size + 6, size + 6);

    pxRect(ctx, x, dy, size, size, PALETTE.outline);
    pxRect(ctx, x + 2, dy + 2, size - 4, size - 4, shimmer ? "#ffde59" : PALETTE.gold);
    pxRect(ctx, x + 2, dy + 2, size - 4, 3, PALETTE.goldBright);
    pxRect(ctx, x + 2, dy + size - 5, size - 4, 3, PALETTE.goldDark);
    // Corner rivets
    pxRect(ctx, x + 5, dy + 5, 2, 2, PALETTE.goldDark);
    pxRect(ctx, x + size - 7, dy + 5, 2, 2, PALETTE.goldDark);
    pxRect(ctx, x + 5, dy + size - 7, 2, 2, PALETTE.goldDark);
    pxRect(ctx, x + size - 7, dy + size - 7, 2, 2, PALETTE.goldDark);

    // Pixel '?' glyph
    ctx.fillStyle = PALETTE.outline;
    ctx.font = 'bold 17px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", x + size / 2 + 1, dy + size / 2 + 2);
    ctx.fillStyle = "#fffbe0";
    ctx.fillText("?", x + size / 2, dy + size / 2 + 1);
  }

  // Bouncy Referral Spring Pad
  function drawSpringPad(ctx, x, y, w, h, compress = 0) {
    const ch = Math.max(8, h - compress * 8);
    const cy = y + (h - ch);
    // Base
    pxRect(ctx, x + 2, y + h - 5, w - 4, 5, PALETTE.brickDark);
    // Spring coils
    pxRect(ctx, x + 8, cy + 6, w - 16, ch - 10, PALETTE.goldDark);
    pxRect(ctx, x + 10, cy + 8, w - 20, 3, PALETTE.goldBright);
    // Top bouncy cap
    pxRect(ctx, x, cy, w, 8, PALETTE.outline);
    pxRect(ctx, x + 2, cy + 2, w - 4, 4, PALETTE.mintTop);
    pxRect(ctx, x + 4, cy + 2, w - 8, 2, PALETTE.mintBright);
  }

  // Spinning 16-bit Gold Role Coin / Star
  function drawCoin(ctx, x, y, time) {
    const bob = Math.sin(time * 4.5 + x * 0.04) * 3;
    const cy = y + bob;
    const spin = Math.abs(Math.cos(time * 5 + x * 0.03));
    const w = Math.max(4, Math.round(14 * spin));

    // Glow
    ctx.fillStyle = "rgba(255, 210, 63, 0.22)";
    ctx.beginPath();
    ctx.arc(x, cy, 12, 0, Math.PI * 2);
    ctx.fill();

    // Coin body
    pxRect(ctx, x - w / 2 - 1, cy - 8, w + 2, 16, PALETTE.outline);
    pxRect(ctx, x - w / 2, cy - 7, w, 14, PALETTE.gold);
    if (w >= 8) {
      pxRect(ctx, x - w / 2 + 2, cy - 5, Math.max(2, w - 6), 10, PALETTE.goldBright);
      pxRect(ctx, x + w / 2 - 2, cy - 5, 2, 10, PALETTE.goldDark);
    }
  }

  // Power-Up Items (Teal Shield Resume / Warm Referral Star / Heart)
  function drawPowerUp(ctx, item, time) {
    const bob = Math.sin(time * 6) * 2.5;
    const x = item.x;
    const y = item.y + bob;

    if (item.kind === "shield") {
      // Glowing Mint Teal Resume Shield Badge
      ctx.fillStyle = "rgba(108, 232, 198, 0.28)";
      ctx.beginPath();
      ctx.arc(x + 13, y + 13, 17, 0, Math.PI * 2);
      ctx.fill();

      pxRect(ctx, x + 2, y + 1, 22, 24, PALETTE.outline);
      pxRect(ctx, x + 4, y + 3, 18, 20, PALETTE.cream);
      pxRect(ctx, x + 4, y + 3, 18, 5, PALETTE.mintTop);
      pxRect(ctx, x + 7, y + 11, 12, 2, PALETTE.brickMid);
      pxRect(ctx, x + 7, y + 15, 9, 2, PALETTE.brickMid);
      pxRect(ctx, x + 7, y + 19, 11, 2, PALETTE.mintShade);
    } else if (item.kind === "star") {
      // Warm Referral Invincibility Star
      const hue = (time * 360) % 360;
      ctx.fillStyle = `hsla(${hue}, 95%, 65%, 0.35)`;
      ctx.beginPath();
      ctx.arc(x + 13, y + 13, 19, 0, Math.PI * 2);
      ctx.fill();

      pxRect(ctx, x + 9, y + 1, 8, 24, PALETTE.gold);
      pxRect(ctx, x + 1, y + 9, 24, 8, PALETTE.gold);
      pxRect(ctx, x + 5, y + 5, 16, 16, PALETTE.goldBright);
      pxRect(ctx, x + 9, y + 10, 2, 4, PALETTE.outline);
      pxRect(ctx, x + 15, y + 10, 2, 4, PALETTE.outline);
    } else if (item.kind === "heart") {
      drawPixelHeart(ctx, x + 2, y + 4, 22, true);
    }
  }

  // Iconic Playable Hero: 16-Bit Teal Logo Bird!
  function drawTealBird(ctx, player, time) {
    ctx.save();

    // Blink during invulnerability frames
    if (player.invulnTimer > 0 && Math.floor(time * 22) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2;

    // Squash & stretch around bottom center
    ctx.translate(cx, player.y + player.h);
    ctx.scale(player.facing * player.scaleX, player.scaleY);
    ctx.translate(-player.w / 2, -player.h);

    // Warm Referral Star aura
    if (player.starTimer > 0) {
      const hue = (time * 480) % 360;
      ctx.fillStyle = `hsla(${hue}, 95%, 65%, 0.35)`;
      ctx.beginPath();
      ctx.arc(player.w / 2, player.h / 2 - 2, 26, 0, Math.PI * 2);
      ctx.fill();
    }

    // Teal Shield aura
    if (player.hasShield) {
      ctx.strokeStyle = "rgba(108, 232, 198, 0.85)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.w / 2, player.h / 2 - 1, 23 + Math.sin(time * 8) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    const bodyCol = player.starTimer > 0
      ? (Math.floor(time * 16) % 2 === 0 ? "#fff3a3" : "#99ffe5")
      : PALETTE.cream;
    const shadeCol = player.starTimer > 0 ? PALETTE.gold : PALETTE.creamShade;

    // Animated tiny running pixel feet
    const runPhase = player.onGround && Math.abs(player.vx) > 20 ? Math.sin(time * 24) : 0;
    const leftFootY = player.h - 4 + (runPhase > 0 ? -2 : 0);
    const rightFootY = player.h - 4 + (runPhase < 0 ? -2 : 0);
    pxRect(ctx, 8, leftFootY, 7, 4, PALETTE.gold);
    pxRect(ctx, 20, rightFootY, 7, 4, PALETTE.gold);

    // Outer 16-bit dark outline matching exact Teal bird silhouette
    // Main rounded square bird head + iconic right ribbon beak/tail flare
    pxRect(ctx, 4, 2, 24, 28, PALETTE.outline);
    pxRect(ctx, 2, 4, 28, 24, PALETTE.outline);
    // Right ribbon/beak points (just like Teal's iconic bird icon!)
    pxRect(ctx, 26, 16, 11, 10, PALETTE.outline);
    pxRect(ctx, 30, 14, 7, 4, PALETTE.outline);

    // Cream/white main body fill
    pxRect(ctx, 6, 4, 20, 24, bodyCol);
    pxRect(ctx, 4, 6, 24, 20, bodyCol);
    // Lower shading for crisp 16-bit depth
    pxRect(ctx, 6, 24, 20, 4, shadeCol);
    // Iconic ribbon flare extending right
    pxRect(ctx, 24, 18, 11, 6, bodyCol);
    pxRect(ctx, 28, 16, 7, 3, bodyCol);
    pxRect(ctx, 26, 22, 8, 2, shadeCol);

    // Wing flutter pixels when airborne / double jumping!
    if (!player.onGround) {
      const flap = Math.sin(time * 32) > 0 ? -3 : 1;
      pxRect(ctx, -3, 13 + flap, 7, 6, PALETTE.outline);
      pxRect(ctx, -1, 14 + flap, 5, 4, PALETTE.mintTop);
    }

    // Iconic Teal bird dark-teal inner square eye cutout
    pxRect(ctx, 10, 8, 13, 13, "#0b2e29");
    pxRect(ctx, 11, 9, 11, 11, "#13473e");

    // Expressive pixel pupil (blinks occasionally, looks slightly up/down with vy!)
    const blinking = (time % 4.2) > 4.08;
    const lookY = player.vy < -80 ? -1 : player.vy > 120 ? 1 : 0;
    if (blinking) {
      pxRect(ctx, 14, 14, 6, 2, bodyCol);
    } else {
      pxRect(ctx, 15, 12 + lookY, 5, 5, bodyCol);
      pxRect(ctx, 18, 12 + lookY, 2, 2, "#ffffff");
    }

    ctx.restore();
  }

  // Cute Glowing Pixel Ghost ("GHOSTED" enemy)
  function drawGhost(ctx, e, time) {
    const hover = Math.sin(time * 4.2 + e.phase) * 5;
    const x = e.x;
    const y = e.y + hover;

    // Ethereal mint-white glow
    ctx.fillStyle = "rgba(215, 255, 248, 0.2)";
    ctx.beginPath();
    ctx.arc(x + e.w / 2, y + e.h / 2, 22, 0, Math.PI * 2);
    ctx.fill();

    // Outline
    pxRect(ctx, x + 4, y, e.w - 8, e.h - 2, PALETTE.outline);
    pxRect(ctx, x + 1, y + 4, e.w - 2, e.h - 6, PALETTE.outline);

    // Body
    pxRect(ctx, x + 5, y + 2, e.w - 10, e.h - 6, "#eefcf9");
    pxRect(ctx, x + 3, y + 5, e.w - 6, e.h - 10, "#eefcf9");
    // Wavy bottom tentacles
    const wave = Math.floor(time * 6) % 2;
    for (let i = 0; i < 3; i++) {
      const tx = x + 4 + i * 8;
      pxRect(ctx, tx, y + e.h - 6 + ((i + wave) % 2) * 2, 6, 5, "#d4f5ee");
    }

    // Dark pixel eyes looking toward facing direction
    const eyeOff = e.vx >= 0 ? 1 : -1;
    pxRect(ctx, x + 9 + eyeOff, y + 10, 4, 6, "#092420");
    pxRect(ctx, x + 17 + eyeOff, y + 10, 4, 6, "#092420");

    // Crisp miniature "GHOSTED" label underneath (just like the banner!)
    ctx.fillStyle = "rgba(235, 252, 248, 0.85)";
    ctx.font = '7px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("GHOSTED", x + e.w / 2, y + e.h + 5);
  }

  // Auto-Reject Bot (Goomba-style patrolling ATS envelope enemy)
  function drawRejectBot(ctx, e, time) {
    const x = e.x;
    const y = e.y;

    if (e.squashed > 0) {
      pxRect(ctx, x, y + e.h - 10, e.w, 10, PALETTE.outline);
      pxRect(ctx, x + 2, y + e.h - 8, e.w - 4, 6, PALETTE.coral);
      return;
    }

    // Animated stubby legs
    const step = Math.sin(time * 16 + e.phase) > 0 ? 0 : 2;
    pxRect(ctx, x + 5, y + e.h - 5 + step, 6, 5, PALETTE.outline);
    pxRect(ctx, x + e.w - 11, y + e.h - 5 + (2 - step), 6, 5, PALETTE.outline);

    // Body (angry coral-red ATS rejection envelope bot)
    pxRect(ctx, x + 1, y + 2, e.w - 2, e.h - 6, PALETTE.outline);
    pxRect(ctx, x + 3, y + 4, e.w - 6, e.h - 10, PALETTE.coral);
    pxRect(ctx, x + 3, y + 4, e.w - 6, 4, "#ff8b8e");
    pxRect(ctx, x + 3, y + e.h - 9, e.w - 6, 3, PALETTE.coralDark);

    // Envelope flap lines
    pxRect(ctx, x + 5, y + 7, 4, 2, PALETTE.coralDark);
    pxRect(ctx, x + e.w - 9, y + 7, 4, 2, PALETTE.coralDark);

    // Angry pixel eyes
    pxRect(ctx, x + 7, y + 11, 5, 5, "#ffffff");
    pxRect(ctx, x + e.w - 12, y + 11, 5, 5, "#ffffff");
    const look = e.vx >= 0 ? 2 : 0;
    pxRect(ctx, x + 7 + look, y + 12, 3, 4, "#130a0c");
    pxRect(ctx, x + e.w - 12 + look, y + 12, 3, 4, "#130a0c");
    // Angry slanted brows
    pxRect(ctx, x + 6, y + 9, 6, 2, PALETTE.outline);
    pxRect(ctx, x + e.w - 12, y + 9, 6, 2, PALETTE.outline);

    // Tiny "ATS" label above
    ctx.fillStyle = "rgba(255, 160, 164, 0.85)";
    ctx.font = '6px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("ATS BOT", x + e.w / 2, y - 3);
  }

  // Checkpoint / Stage Signpost (RESUME ✓, INTRO ✓, INTERVIEW, OFFER)
  function drawSignpost(ctx, sign, time) {
    const x = sign.x;
    const y = sign.y;
    const isOffer = sign.style === "gold";
    const isCream = sign.style === "cream" && !sign.reached;

    // Wooden post
    pxRect(ctx, x - 5, y - 28, 10, 30, PALETTE.outline);
    pxRect(ctx, x - 3, y - 26, 6, 26, PALETTE.wood);
    pxRect(ctx, x + 1, y - 26, 2, 26, PALETTE.woodDark);

    const label = sign.reached && !isOffer ? `${sign.label} ✓` : sign.label;
    ctx.font = 'bold 10px "Press Start 2P", monospace';
    const textW = Math.max(82, ctx.measureText(label).width + 22);
    const boardH = 26;
    const bx = x - textW / 2;
    const by = y - 52;

    // Subtle celebration glow when reached or OFFER
    if (sign.reached || isOffer) {
      ctx.fillStyle = isOffer ? "rgba(255, 210, 63, 0.22)" : "rgba(108, 232, 198, 0.22)";
      ctx.fillRect(bx - 4, by - 4, textW + 8, boardH + 8);
    }

    const bg = isOffer
      ? PALETTE.gold
      : isCream
      ? PALETTE.cream
      : PALETTE.mintTop;
    const topHi = isOffer ? PALETTE.goldBright : isCream ? "#ffffff" : PALETTE.mintBright;

    pxRect(ctx, bx - 2, by - 2, textW + 4, boardH + 4, PALETTE.outline);
    pxRect(ctx, bx, by, textW, boardH, bg);
    pxRect(ctx, bx, by, textW, 3, topHi);

    ctx.fillStyle = "#08211d";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x, by + boardH / 2 + 1);

    // Floating sparkle if activated
    if (sign.reached && Math.sin(time * 7 + x) > 0.2) {
      pxRect(ctx, bx + textW - 2, by - 6, 4, 4, PALETTE.gold);
    }
  }

  // Tall Classic Platformer Victory Flagpole (coral-red flag!)
  function drawFlagpole(ctx, flag, time) {
    const x = flag.x;
    const topY = flag.topY;
    const baseY = flag.baseY;

    // Pedestal
    pxRect(ctx, x - 10, baseY - 10, 20, 10, PALETTE.outline);
    pxRect(ctx, x - 8, baseY - 8, 16, 6, PALETTE.brickLight);

    // Pole
    pxRect(ctx, x - 4, topY, 8, baseY - topY - 8, PALETTE.outline);
    pxRect(ctx, x - 2, topY + 2, 4, baseY - topY - 12, PALETTE.cream);

    // Golden finial ball with glow
    ctx.fillStyle = "rgba(255, 210, 63, 0.3)";
    ctx.beginPath();
    ctx.arc(x, topY, 14, 0, Math.PI * 2);
    ctx.fill();
    pxRect(ctx, x - 6, topY - 6, 12, 12, PALETTE.outline);
    pxRect(ctx, x - 4, topY - 4, 8, 8, PALETTE.gold);
    pxRect(ctx, x - 3, topY - 3, 3, 3, PALETTE.goldBright);

    // Waving coral-red pixel pennant flag
    const fy = flag.flagY;
    const wave = Math.sin(time * 7) * 3;
    pxRect(ctx, x - 48, fy + 2 + wave * 0.4, 44, 28, PALETTE.outline);
    pxRect(ctx, x - 46, fy + 4 + wave * 0.4, 42, 24, PALETTE.coral);
    pxRect(ctx, x - 46, fy + 4 + wave * 0.4, 42, 5, "#ff878b");
    pxRect(ctx, x - 46, fy + 23 + wave * 0.4, 42, 5, PALETTE.coralDark);
    // Pennant notch on left
    pxRect(ctx, x - 48, fy + 11 + wave * 0.4, 8, 10, PALETTE.skyMid);

    // Tiny sparkles around flagpole
    const sp = Math.sin(time * 5) > 0;
    if (sp) {
      pxRect(ctx, x - 60, topY + 22, 4, 4, PALETTE.gold);
      pxRect(ctx, x + 14, topY + 42, 4, 4, PALETTE.goldBright);
    } else {
      pxRect(ctx, x - 52, topY + 54, 4, 4, PALETTE.goldBright);
      pxRect(ctx, x + 18, topY + 12, 4, 4, PALETTE.gold);
    }
  }

  // Pixel Heart (for HUD & pickups)
  function drawPixelHeart(ctx, x, y, size = 16, filled = true) {
    const s = size / 8;
    const map = [
      "01100110",
      "11111111",
      "11111111",
      "11111111",
      "01111110",
      "00111100",
      "00011000",
    ];
    for (let r = 0; r < map.length; r++) {
      for (let c = 0; c < map[r].length; c++) {
        if (map[r][c] === "1") {
          ctx.fillStyle = filled
            ? (r === 1 && c === 1 ? "#ff9ea1" : PALETTE.coral)
            : "rgba(255, 90, 95, 0.22)";
          ctx.fillRect(Math.round(x + c * s), Math.round(y + r * s), Math.ceil(s), Math.ceil(s));
        }
      }
    }
  }

  // Retro In-Canvas HUD (exact banner aesthetic: LVL + XP bar + Hearts + ROLES X##)
  function drawHUD(ctx, state) {
    // Semi-transparent sleek dark-teal HUD pill in top-left
    pxRect(ctx, 14, 14, 470, 50, "rgba(6, 26, 23, 0.82)");
    ctx.strokeStyle = "rgba(108, 232, 198, 0.38)";
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, 470, 50);

    // LVL label
    ctx.font = '11px "Press Start 2P", monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = PALETTE.mintTop;
    ctx.fillText(`LVL ${state.level}`, 26, 39);

    // Segmented XP bar (10 segments just like the banner!)
    const barX = 102;
    const barY = 30;
    const segCount = 10;
    const segW = 9;
    const segGap = 2;
    const barW = segCount * (segW + segGap) + 6;
    pxRect(ctx, barX - 2, barY - 2, barW + 4, 20, PALETTE.cream);
    pxRect(ctx, barX, barY, barW, 16, "#071d1a");
    const filledSegs = Math.min(segCount, Math.round(state.xpProgress * segCount));
    for (let i = 0; i < filledSegs; i++) {
      pxRect(ctx, barX + 3 + i * (segW + segGap), barY + 3, segW, 10, PALETTE.mintTop);
      pxRect(ctx, barX + 3 + i * (segW + segGap), barY + 3, segW, 3, PALETTE.mintBright);
    }

    // Pixel Red Hearts
    for (let h = 0; h < state.maxHearts; h++) {
      drawPixelHeart(ctx, 234 + h * 24, 31, 18, h < state.hearts);
    }

    // ROLES X## counter
    ctx.fillStyle = PALETTE.cream;
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.fillText("ROLES", 318, 39);
    ctx.fillStyle = PALETTE.mintTop;
    ctx.fillText(`X${String(state.roles).padStart(2, "0")}`, 382, 39);

    // Active mode / stage pill below HUD
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.fillStyle = state.mode === "easy" ? PALETTE.gold : PALETTE.coral;
    ctx.fillText(
      state.mode === "easy" ? "EASY MODE · WING BOOST READY" : "HARD MODE · SOLO HUNT",
      24,
      78
    );

    if (state.hasShield) {
      ctx.fillStyle = PALETTE.mintTop;
      ctx.fillText("★ TEAL SHIELD", 300, 78);
    }
    if (state.starTimer > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(`⚡ WARM INTRO ${Math.ceil(state.starTimer)}s`, 300, 94);
    }

    // Progress mini-bar kept left of the top-right Achievement Toast zone (x=496..656)
    const progW = 160;
    const progX = 496;
    const progY = 26;
    pxRect(ctx, progX, progY, progW, 26, "rgba(6, 26, 23, 0.78)");
    ctx.strokeStyle = "rgba(108, 232, 198, 0.28)";
    ctx.strokeRect(progX, progY, progW, 26);

    pxRect(ctx, progX + 12, progY + 12, progW - 24, 4, "#133f38");
    const pct = Math.max(0, Math.min(1, state.progress));
    pxRect(ctx, progX + 12, progY + 12, Math.round((progW - 24) * pct), 4, PALETTE.gold);

    // Tiny bird progress dot
    const dotX = progX + 12 + Math.round((progW - 24) * pct);
    pxRect(ctx, dotX - 4, progY + 8, 8, 8, PALETTE.cream);
    pxRect(ctx, dotX - 2, progY + 10, 4, 4, "#12423a");

    // Flag dot at right end
    pxRect(ctx, progX + progW - 14, progY + 7, 5, 9, PALETTE.coral);
  }

  return {
    PALETTE,
    drawBackground,
    drawMasonryPlatform,
    drawBrickBlock,
    drawQuestionBlock,
    drawSpringPad,
    drawCoin,
    drawPowerUp,
    drawTealBird,
    drawGhost,
    drawRejectBot,
    drawSignpost,
    drawFlagpole,
    drawHUD,
  };
})();
