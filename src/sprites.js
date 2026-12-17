// Hand-crafted 16-bit Pixel Art Renderer — 4 Distinct Career Worlds + Boss
window.Sprites = (() => {
  const THEMES = {
    emerald: {
      skyTop: "#061f1c",
      skyMid: "#0c312b",
      skyLow: "#13473e",
      horizonStep: "#17544a",
      mountainFar: "#103b34",
      pineDark: "#061d19",
      mistRgba: "rgba(70, 180, 155, 0.13)",
      cloudMain: "rgba(38, 108, 98, 0.42)",
      cloudHi: "rgba(56, 140, 126, 0.38)",
      cloudLow: "rgba(24, 78, 71, 0.45)",
      mintTop: "#6ce8c6",
      mintBright: "#a3ffe3",
      mintShade: "#35a98b",
      brickDark: "#123834",
      brickMid: "#1e514b",
      brickLight: "#2c6d64",
      brickMortar: "#081c1a",
      vine: "#4eb879",
      vineDark: "#2b7a52",
      backdropMode: "forest",
    },
    rooftop: {
      skyTop: "#071124",
      skyMid: "#0e2240",
      skyLow: "#16355c",
      horizonStep: "#132c4d",
      mountainFar: "#0b1c36",
      pineDark: "#071326",
      mistRgba: "rgba(80, 185, 255, 0.13)",
      cloudMain: "rgba(42, 84, 138, 0.36)",
      cloudHi: "rgba(78, 132, 194, 0.32)",
      cloudLow: "rgba(24, 52, 92, 0.42)",
      mintTop: "#5ee4ff",
      mintBright: "#b8f4ff",
      mintShade: "#2499ba",
      brickDark: "#15263d",
      brickMid: "#213a59",
      brickLight: "#335680",
      brickMortar: "#091321",
      vine: "#3bc4d9",
      vineDark: "#1d6e82",
      backdropMode: "city",
    },
    sunset: {
      skyTop: "#1a1129",
      skyMid: "#381e3f",
      skyLow: "#6b3449",
      horizonStep: "#4f2744",
      mountainFar: "#2c1733",
      pineDark: "#190c21",
      mistRgba: "rgba(255, 168, 92, 0.16)",
      cloudMain: "rgba(148, 78, 98, 0.45)",
      cloudHi: "rgba(235, 146, 108, 0.4)",
      cloudLow: "rgba(92, 44, 68, 0.48)",
      mintTop: "#ffd23f",
      mintBright: "#fff0a6",
      mintShade: "#c78512",
      brickDark: "#2b1c36",
      brickMid: "#432c52",
      brickLight: "#5f4073",
      brickMortar: "#160d1f",
      vine: "#6ce8c6",
      vineDark: "#2b8a74",
      backdropMode: "sky",
    },
    castle: {
      skyTop: "#120a14",
      skyMid: "#241221",
      skyLow: "#331a23",
      horizonStep: "#261621",
      mountainFar: "#1a0e18",
      pineDark: "#120911",
      mistRgba: "rgba(255, 90, 95, 0.16)",
      cloudMain: "rgba(92, 38, 52, 0.35)",
      cloudHi: "rgba(138, 56, 68, 0.3)",
      cloudLow: "rgba(56, 22, 34, 0.4)",
      mintTop: "#6ce8c6",
      mintBright: "#b4ffea",
      mintShade: "#2f947a",
      brickDark: "#1c1c26",
      brickMid: "#2c2e3d",
      brickLight: "#42465c",
      brickMortar: "#0c0c12",
      vine: "#ffd23f",
      vineDark: "#996914",
      backdropMode: "castle",
    },
  };

  const PALETTE = {
    cream: "#f8f7f2",
    creamShade: "#d9dfd8",
    gold: "#ffd23f",
    goldBright: "#fff099",
    goldDark: "#c78512",
    coral: "#ff5a5f",
    coralDark: "#b52b35",
    mintTop: "#6ce8c6",
    mintBright: "#a3ffe3",
    mintShade: "#35a98b",
    purple: "#b370ff",
    purpleDark: "#6a32ad",
    wood: "#996030",
    woodDark: "#5e3616",
    outline: "#071d1a",
  };

  function getTheme(name) {
    return THEMES[name] || THEMES.emerald;
  }

  function pxRect(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  // Multi-layer 16-bit parallax background supporting all 4 world atmospheres
  function drawBackground(ctx, width, height, camX, time, stars, themeName = "emerald") {
    const T = getTheme(themeName);

    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, T.skyTop);
    grad.addColorStop(0.54, T.skyMid);
    grad.addColorStop(1, T.skyLow);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "rgba(255, 255, 255, 0.025)";
    for (let y = 115; y < 295; y += 44) {
      ctx.fillRect(0, y, width, 16);
    }

    // Moon / Sunset Sun / Boardroom Chandelier Glow
    const celestialX = ((Math.round(720 - (camX * 0.03) % 1200) % (width + 200)) + (width + 200)) % (width + 200) - 80;
    if (T.backdropMode === "sky") {
      // Glowing pixel sunset orb
      ctx.fillStyle = "rgba(255, 210, 63, 0.16)";
      ctx.beginPath();
      ctx.arc(celestialX, 148, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 174, 88, 0.55)";
      ctx.beginPath();
      ctx.arc(celestialX, 148, 28, 0, Math.PI * 2);
      ctx.fill();
    } else if (T.backdropMode !== "castle") {
      ctx.fillStyle = "rgba(182, 236, 224, 0.25)";
      ctx.beginPath();
      ctx.arc(celestialX, 72, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = T.skyTop;
      ctx.beginPath();
      ctx.arc(celestialX - 7, 68, 17, 0, Math.PI * 2);
      ctx.fill();
    }

    // Twinkling stars (or warm embers in Castle world!)
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const sx = ((s.x - camX * s.parallax) % (width + 120) + (width + 120)) % (width + 120) - 40;
      const sy = T.backdropMode === "castle"
        ? ((s.y - time * 18 * s.speed) % height + height) % height
        : s.y;
      const pulse = 0.42 + 0.58 * Math.sin(time * s.speed + s.phase);
      ctx.globalAlpha = pulse;
      if (T.backdropMode === "castle") {
        pxRect(ctx, sx, sy, s.size, s.size, i % 3 === 0 ? PALETTE.gold : PALETTE.coral);
      } else if (s.kind === "gold") {
        pxRect(ctx, sx, sy, 4, 4, PALETTE.gold);
        pxRect(ctx, sx - 3, sy + 1, 2, 2, "rgba(255,210,63,0.65)");
        pxRect(ctx, sx + 5, sy + 1, 2, 2, "rgba(255,210,63,0.65)");
        pxRect(ctx, sx + 1, sy - 3, 2, 2, "rgba(255,210,63,0.65)");
        pxRect(ctx, sx + 1, sy + 5, 2, 2, "rgba(255,210,63,0.65)");
      } else {
        pxRect(ctx, sx, sy, s.size, s.size, PALETTE.cream);
      }
    }
    ctx.globalAlpha = 1;

    // Drifting pixel clouds (skipped inside castle)
    if (T.backdropMode !== "castle") {
      for (let i = 0; i < 7; i++) {
        const baseW = 76 + (i % 3) * 28;
        const cx = ((i * 220 - camX * 0.09 + time * 4) % (width + 260) + (width + 260)) % (width + 260) - 130;
        const cy = 62 + (i % 3) * 52;
        drawPixelCloud(ctx, cx, cy, baseW, T);
      }
    }

    // World-specific midground architecture!
    if (T.backdropMode === "city") {
      // Midnight Neon Office Skyscrapers with glowing pixel windows!
      const bW = 78;
      const offset = Math.floor(camX * 0.18);
      const startCol = Math.floor(offset / bW) - 1;
      const bHeights = [195, 260, 155, 290, 210, 175, 245, 310, 185, 230];
      for (let c = startCol; c < startCol + Math.ceil(width / bW) + 3; c++) {
        const idx = ((c % bHeights.length) + bHeights.length) % bHeights.length;
        const bh = bHeights[idx];
        const bx = c * bW - offset;
        const by = height - bh - 20;
        pxRect(ctx, bx + 4, by, bW - 8, bh + 30, T.horizonStep);
        // Antenna on tall towers
        if (bh > 250) {
          pxRect(ctx, bx + bW / 2 - 1, by - 26, 2, 26, "#3a6ea5");
          if (Math.sin(time * 4 + c) > 0) {
            pxRect(ctx, bx + bW / 2 - 2, by - 28, 4, 4, PALETTE.coral);
          }
        }
        // Lit office windows
        for (let wy = by + 14; wy < height - 55; wy += 18) {
          for (let wx = bx + 14; wx < bx + bW - 18; wx += 14) {
            const lit = ((c * 13 + wy * 7 + wx) % 5) !== 0;
            if (lit) {
              const col = ((c + wy) % 7 === 0) ? "rgba(255, 210, 63, 0.45)" : "rgba(94, 228, 255, 0.28)";
              pxRect(ctx, wx, wy, 7, 9, col);
            }
          }
        }
      }
    } else if (T.backdropMode === "castle") {
      // Boardroom Castle Pillars & Glowing Wall Torches
      const pSpacing = 170;
      const offset = Math.floor(camX * 0.2);
      const startCol = Math.floor(offset / pSpacing) - 1;
      for (let c = startCol; c < startCol + Math.ceil(width / pSpacing) + 3; c++) {
        const bx = c * pSpacing - offset;
        pxRect(ctx, bx, 0, 34, height, "#1c0e1a");
        pxRect(ctx, bx + 28, 0, 4, height, "#2e172a");
        // Wall sconce torch
        const ty = 170;
        pxRect(ctx, bx + 13, ty, 8, 18, "#4a3328");
        const flicker = Math.sin(time * 16 + c * 2) * 2;
        ctx.fillStyle = "rgba(255, 160, 60, 0.22)";
        ctx.beginPath();
        ctx.arc(bx + 17, ty - 6, 22 + flicker, 0, Math.PI * 2);
        ctx.fill();
        pxRect(ctx, bx + 13, ty - 10 + flicker * 0.5, 8, 10, PALETTE.gold);
        pxRect(ctx, bx + 15, ty - 14 + flicker * 0.5, 4, 6, PALETTE.coral);
      }
      // Bubbling red "LOWBALL LAVA" glow along the very bottom!
      const lavaGrad = ctx.createLinearGradient(0, height - 75, 0, height);
      lavaGrad.addColorStop(0, "rgba(255, 90, 95, 0)");
      lavaGrad.addColorStop(1, "rgba(255, 72, 66, 0.42)");
      ctx.fillStyle = lavaGrad;
      ctx.fillRect(0, height - 75, width, 75);
      // Lava surface waves
      for (let lx = 0; lx < width; lx += 16) {
        const wave = Math.sin(time * 4 + (lx + camX) * 0.05) * 3;
        pxRect(ctx, lx, height - 10 + wave, 16, 14, "#e63946");
        pxRect(ctx, lx + 2, height - 10 + wave, 10, 3, PALETTE.gold);
      }
    } else {
      // Blocky pixel horizon terraces + mountains + pines (Emerald & Sunset worlds)
      const blockW = 48;
      const offset = Math.floor(camX * 0.16);
      const startCol = Math.floor(offset / blockW) - 1;
      const heights = [120, 146, 134, 162, 138, 118, 152, 170, 142, 126, 156, 132];
      ctx.fillStyle = T.horizonStep;
      for (let c = startCol; c < startCol + Math.ceil(width / blockW) + 3; c++) {
        const h = heights[((c % heights.length) + heights.length) % heights.length];
        const bx = c * blockW - offset;
        ctx.fillRect(bx, height - h - 75, blockW + 1, h + 80);
      }

      const mOffset = camX * 0.25;
      ctx.fillStyle = T.mountainFar;
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = -40; x <= width + 80; x += 24) {
        const worldX = x + mOffset;
        const ridge = Math.sin(worldX * 0.0055) * 44 + Math.cos(worldX * 0.013) * 24 + 118;
        ctx.lineTo(x, height - ridge);
      }
      ctx.lineTo(width + 80, height);
      ctx.closePath();
      ctx.fill();

      const mist = ctx.createLinearGradient(0, height - 150, 0, height);
      mist.addColorStop(0, "rgba(0,0,0,0)");
      mist.addColorStop(0.55, T.mistRgba);
      mist.addColorStop(1, "rgba(6, 20, 22, 0.55)");
      ctx.fillStyle = mist;
      ctx.fillRect(0, height - 150, width, 150);

      if (T.backdropMode === "forest") {
        const pOffset = camX * 0.36;
        const pineSpacing = 115;
        const pStart = Math.floor(pOffset / pineSpacing) - 1;
        for (let p = pStart; p < pStart + Math.ceil(width / pineSpacing) + 3; p++) {
          const seed = Math.abs(Math.sin(p * 12.9898) * 43758.5453) % 1;
          const px = p * pineSpacing - pOffset + seed * 35;
          const ph = 54 + Math.floor(seed * 58);
          drawPixelPine(ctx, px, height - 16, ph, T.pineDark);
        }
      }
    }
  }

  function drawPixelCloud(ctx, x, y, w, T) {
    pxRect(ctx, x + 14, y, w - 28, 16, T.cloudMain);
    pxRect(ctx, x + 26, y - 8, w - 52, 10, T.cloudHi);
    pxRect(ctx, x, y + 6, w, 10, T.cloudLow);
  }

  function drawPixelPine(ctx, cx, baseY, h, color) {
    const tiers = 4;
    for (let t = 0; t < tiers; t++) {
      const ratio = t / tiers;
      const tierY = baseY - h + ratio * (h * 0.72);
      const tierW = 10 + ratio * (h * 0.48);
      const tierH = h * 0.3;
      pxRect(ctx, cx - tierW / 2, tierY + tierH * 0.4, tierW, tierH * 0.6, color);
      pxRect(ctx, cx - tierW * 0.3, tierY, tierW * 0.6, tierH * 0.5, color);
    }
    pxRect(ctx, cx - 3, baseY - 12, 6, 20, "#041411");
  }

  // 16-bit Theme-Aware Mossy Masonry Pillar / Ground Platform
  function drawMasonryPlatform(ctx, x, y, w, h, seed = 0, themeName = "emerald") {
    const T = getTheme(themeName);
    pxRect(ctx, x - 3, y + 6, w + 6, h, "rgba(0,0,0,0.32)");
    pxRect(ctx, x, y + 8, w, h - 8, T.brickMortar);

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

        const shade = ((r * 7 + c * 13 + seed) % 5 === 0) ? T.brickDark : T.brickMid;
        pxRect(ctx, clipLeft, by, clipRight - clipLeft, clipBot - by, shade);
        pxRect(ctx, clipLeft, by, clipRight - clipLeft, 2, T.brickLight);
        if (clipBot - by > 4) {
          pxRect(ctx, clipLeft, clipBot - 2, clipRight - clipLeft, 2, T.brickDark);
        }
      }
    }

    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2;
    ctx.strokeRect(Math.round(x) + 1, Math.round(y) + 8, Math.round(w) - 2, Math.round(h) - 8);

    // Top glowing turf / trim ledge
    pxRect(ctx, x - 3, y, w + 6, 10, PALETTE.outline);
    pxRect(ctx, x - 1, y + 1, w + 2, 7, T.mintTop);
    pxRect(ctx, x, y + 1, w, 2, T.mintBright);
    pxRect(ctx, x - 1, y + 6, w + 2, 3, T.mintShade);

    // Grass tufts & hanging vines/cables
    const tufts = Math.floor(w / 32);
    for (let i = 0; i < tufts; i++) {
      const tx = x + 12 + i * 32 + ((i * 11 + seed) % 10);
      if (tx > x + w - 16) continue;
      if (T.backdropMode !== "castle") {
        pxRect(ctx, tx, y - 4, 3, 4, T.mintTop);
        pxRect(ctx, tx + 5, y - 3, 3, 3, T.mintShade);
      }
      if ((i + seed) % 2 === 0 && h > 44) {
        const vineLen = 16 + ((i * 17 + seed) % 26);
        pxRect(ctx, tx + 2, y + 9, 4, vineLen, T.vineDark);
        pxRect(ctx, tx + 3, y + 9, 2, vineLen - 2, T.vine);
        pxRect(ctx, tx, y + 15, 3, 4, T.vine);
      }
    }
  }

  // NEW Obstacle: Crumbling "WAITLIST" Platform (shakes when stepped on, then drops!)
  function drawCrumblePlatform(ctx, c, time) {
    if (c.state === "gone") {
      // Faint dotted outline showing where it will respawn
      ctx.strokeStyle = "rgba(255, 210, 63, 0.25)";
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2);
      ctx.setLineDash([]);
      return;
    }

    const shakeX = c.state === "shaking" ? Math.sin(time * 55) * 3 : 0;
    const x = c.x + shakeX;
    const y = c.y;

    pxRect(ctx, x, y, c.w, c.h, PALETTE.outline);
    pxRect(ctx, x + 2, y + 2, c.w - 4, c.h - 4, c.state === "shaking" ? "#9e5320" : "#6b4423");
    pxRect(ctx, x + 2, y + 2, c.w - 4, 4, c.state === "shaking" ? PALETTE.coral : PALETTE.gold);

    // Pixel cracks
    pxRect(ctx, x + c.w * 0.3, y + 6, 2, 10, PALETTE.outline);
    pxRect(ctx, x + c.w * 0.3 + 2, y + 12, 4, 2, PALETTE.outline);
    pxRect(ctx, x + c.w * 0.68, y + 4, 2, 12, PALETTE.outline);

    ctx.fillStyle = "#fff3d6";
    ctx.font = '6px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("WAITLIST", x + c.w / 2, y + c.h / 2 + 2);
  }

  // NEW Obstacle: Conveyor Belt ("LINKEDIN FEED" pushes left or right!)
  function drawConveyor(ctx, cv, time) {
    pxRect(ctx, cv.x, cv.y, cv.w, cv.h, PALETTE.outline);
    pxRect(ctx, cv.x + 2, cv.y + 2, cv.w - 4, cv.h - 4, "#173c5e");
    pxRect(ctx, cv.x + 2, cv.y + 2, cv.w - 4, 4, "#5ee4ff");

    // Animated chevron arrows scrolling in belt direction
    const dir = Math.sign(cv.pushSpeed);
    const shift = ((time * cv.pushSpeed * 0.55) % 24 + 24) % 24;
    ctx.fillStyle = PALETTE.gold;
    for (let ax = cv.x + 6 + shift; ax < cv.x + cv.w - 10; ax += 24) {
      if (dir > 0) {
        pxRect(ctx, ax, cv.y + 8, 3, 2, PALETTE.gold);
        pxRect(ctx, ax + 3, cv.y + 10, 3, 2, PALETTE.goldBright);
        pxRect(ctx, ax, cv.y + 12, 3, 2, PALETTE.gold);
      } else {
        pxRect(ctx, ax + 3, cv.y + 8, 3, 2, PALETTE.gold);
        pxRect(ctx, ax, cv.y + 10, 3, 2, PALETTE.goldBright);
        pxRect(ctx, ax + 3, cv.y + 12, 3, 2, PALETTE.gold);
      }
    }

    ctx.fillStyle = "rgba(184, 244, 255, 0.9)";
    ctx.font = '6px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(dir > 0 ? "LINKEDIN FEED >>>" : "<<< DOOMSCROLL", cv.x + cv.w / 2, cv.y + cv.h + 4);
  }

  // NEW Hazard: Rhythmic Laser Gate ("5 YRS EXP REQ")
  function drawLaserGate(ctx, lg, time) {
    // Emitter pedestals (top & bottom)
    pxRect(ctx, lg.x - 6, lg.y, 18, 10, PALETTE.outline);
    pxRect(ctx, lg.x - 4, lg.y + 2, 14, 6, "#3b4c5e");
    pxRect(ctx, lg.x - 6, lg.y + lg.h - 10, 18, 10, PALETTE.outline);
    pxRect(ctx, lg.x - 4, lg.y + lg.h - 8, 14, 6, "#3b4c5e");

    if (lg.active) {
      // Glowing red laser beam
      ctx.fillStyle = "rgba(255, 90, 95, 0.32)";
      ctx.fillRect(lg.x - 5, lg.y + 10, 16, lg.h - 20);
      pxRect(ctx, lg.x, lg.y + 10, 6, lg.h - 20, PALETTE.coral);
      pxRect(ctx, lg.x + 2, lg.y + 10, 2, lg.h - 20, "#fff0f0");
    } else if (lg.warning) {
      // Telegraph flicker just before turning on
      if (Math.floor(time * 24) % 2 === 0) {
        pxRect(ctx, lg.x + 2, lg.y + 10, 2, lg.h - 20, "rgba(255, 210, 63, 0.7)");
      }
    }

    // Crisp micro label above emitter
    ctx.fillStyle = lg.active ? PALETTE.coral : "rgba(255, 210, 63, 0.75)";
    ctx.font = '6px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(lg.label || "5 YRS EXP", lg.x + 3, lg.y - 3);
  }

  // Floating 16-bit Brick Block
  function drawBrickBlock(ctx, x, y, size, themeName = "emerald") {
    const T = getTheme(themeName);
    pxRect(ctx, x, y, size, size, PALETTE.outline);
    pxRect(ctx, x + 2, y + 2, size - 4, size - 4, T.brickMid);
    pxRect(ctx, x + 2, y + 2, size - 4, 3, T.mintShade);
    pxRect(ctx, x + 2, y + size / 2 - 1, size - 4, 2, T.brickMortar);
    pxRect(ctx, x + size / 2 - 1, y + 2, 2, size / 2 - 2, T.brickMortar);
    pxRect(ctx, x + size / 4, y + size / 2, 2, size / 2 - 2, T.brickMortar);
    pxRect(ctx, x + (size * 3) / 4, y + size / 2, 2, size / 2 - 2, T.brickMortar);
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
    ctx.fillStyle = "rgba(255, 210, 63, 0.16)";
    ctx.fillRect(x - 3, dy - 3, size + 6, size + 6);

    pxRect(ctx, x, dy, size, size, PALETTE.outline);
    pxRect(ctx, x + 2, dy + 2, size - 4, size - 4, shimmer ? "#ffde59" : PALETTE.gold);
    pxRect(ctx, x + 2, dy + 2, size - 4, 3, PALETTE.goldBright);
    pxRect(ctx, x + 2, dy + size - 5, size - 4, 3, PALETTE.goldDark);
    pxRect(ctx, x + 5, dy + 5, 2, 2, PALETTE.goldDark);
    pxRect(ctx, x + size - 7, dy + 5, 2, 2, PALETTE.goldDark);
    pxRect(ctx, x + 5, dy + size - 7, 2, 2, PALETTE.goldDark);
    pxRect(ctx, x + size - 7, dy + size - 7, 2, 2, PALETTE.goldDark);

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
    pxRect(ctx, x + 2, y + h - 5, w - 4, 5, "#123834");
    pxRect(ctx, x + 8, cy + 6, w - 16, ch - 10, PALETTE.goldDark);
    pxRect(ctx, x + 10, cy + 8, w - 20, 3, PALETTE.goldBright);
    pxRect(ctx, x, cy, w, 8, PALETTE.outline);
    pxRect(ctx, x + 2, cy + 2, w - 4, 4, PALETTE.mintTop);
    pxRect(ctx, x + 4, cy + 2, w - 8, 2, PALETTE.mintBright);
  }

  // Spinning 16-bit Gold Role Coin
  function drawCoin(ctx, x, y, time) {
    const bob = Math.sin(time * 4.5 + x * 0.04) * 3;
    const cy = y + bob;
    const spin = Math.abs(Math.cos(time * 5 + x * 0.03));
    const w = Math.max(4, Math.round(14 * spin));

    ctx.fillStyle = "rgba(255, 210, 63, 0.22)";
    ctx.beginPath();
    ctx.arc(x, cy, 12, 0, Math.PI * 2);
    ctx.fill();

    pxRect(ctx, x - w / 2 - 1, cy - 8, w + 2, 16, PALETTE.outline);
    pxRect(ctx, x - w / 2, cy - 7, w, 14, PALETTE.gold);
    if (w >= 8) {
      pxRect(ctx, x - w / 2 + 2, cy - 5, Math.max(2, w - 6), 10, PALETTE.goldBright);
      pxRect(ctx, x + w / 2 - 2, cy - 5, 2, 10, PALETTE.goldDark);
    }
  }

  // Power-Up Items
  function drawPowerUp(ctx, item, time) {
    const bob = Math.sin(time * 6) * 2.5;
    const x = item.x;
    const y = item.y + bob;

    if (item.kind === "shield") {
      ctx.fillStyle = "rgba(108, 232, 198, 0.28)";
      ctx.beginPath();
      ctx.arc(x + 13, y + 13, 17, 0, Math.PI * 2);
      ctx.fill();

      pxRect(ctx, x + 2, y + 1, 22, 24, PALETTE.outline);
      pxRect(ctx, x + 4, y + 3, 18, 20, PALETTE.cream);
      pxRect(ctx, x + 4, y + 3, 18, 5, PALETTE.mintTop);
      pxRect(ctx, x + 7, y + 11, 12, 2, "#1e514b");
      pxRect(ctx, x + 7, y + 15, 9, 2, "#1e514b");
      pxRect(ctx, x + 7, y + 19, 11, 2, PALETTE.mintShade);
    } else if (item.kind === "star") {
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

  // Iconic Playable Hero: 16-Bit Teal Logo Bird
  function drawTealBird(ctx, player, time) {
    ctx.save();
    if (player.invulnTimer > 0 && Math.floor(time * 22) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    const cx = player.x + player.w / 2;
    ctx.translate(cx, player.y + player.h);
    ctx.scale(player.facing * player.scaleX, player.scaleY);
    ctx.translate(-player.w / 2, -player.h);

    if (player.starTimer > 0) {
      const hue = (time * 480) % 360;
      ctx.fillStyle = `hsla(${hue}, 95%, 65%, 0.35)`;
      ctx.beginPath();
      ctx.arc(player.w / 2, player.h / 2 - 2, 26, 0, Math.PI * 2);
      ctx.fill();
    }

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

    const runPhase = player.onGround && Math.abs(player.vx) > 20 ? Math.sin(time * 24) : 0;
    pxRect(ctx, 8, player.h - 4 + (runPhase > 0 ? -2 : 0), 7, 4, PALETTE.gold);
    pxRect(ctx, 20, player.h - 4 + (runPhase < 0 ? -2 : 0), 7, 4, PALETTE.gold);

    pxRect(ctx, 4, 2, 24, 28, PALETTE.outline);
    pxRect(ctx, 2, 4, 28, 24, PALETTE.outline);
    pxRect(ctx, 26, 16, 11, 10, PALETTE.outline);
    pxRect(ctx, 30, 14, 7, 4, PALETTE.outline);

    pxRect(ctx, 6, 4, 20, 24, bodyCol);
    pxRect(ctx, 4, 6, 24, 20, bodyCol);
    pxRect(ctx, 6, 24, 20, 4, shadeCol);
    pxRect(ctx, 24, 18, 11, 6, bodyCol);
    pxRect(ctx, 28, 16, 7, 3, bodyCol);
    pxRect(ctx, 26, 22, 8, 2, shadeCol);

    if (!player.onGround) {
      const flap = Math.sin(time * 32) > 0 ? -3 : 1;
      pxRect(ctx, -3, 13 + flap, 7, 6, PALETTE.outline);
      pxRect(ctx, -1, 14 + flap, 5, 4, PALETTE.mintTop);
    }

    pxRect(ctx, 10, 8, 13, 13, "#0b2e29");
    pxRect(ctx, 11, 9, 11, 11, "#13473e");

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

  // Enemy 1: GHOSTED Spirit
  function drawGhost(ctx, e, time) {
    const hover = Math.sin(time * 4.2 + e.phase) * 5;
    const x = e.x;
    const y = e.y + hover;

    ctx.fillStyle = "rgba(215, 255, 248, 0.2)";
    ctx.beginPath();
    ctx.arc(x + e.w / 2, y + e.h / 2, 22, 0, Math.PI * 2);
    ctx.fill();

    pxRect(ctx, x + 4, y, e.w - 8, e.h - 2, PALETTE.outline);
    pxRect(ctx, x + 1, y + 4, e.w - 2, e.h - 6, PALETTE.outline);
    pxRect(ctx, x + 5, y + 2, e.w - 10, e.h - 6, "#eefcf9");
    pxRect(ctx, x + 3, y + 5, e.w - 6, e.h - 10, "#eefcf9");

    const wave = Math.floor(time * 6) % 2;
    for (let i = 0; i < 3; i++) {
      pxRect(ctx, x + 4 + i * 8, y + e.h - 6 + ((i + wave) % 2) * 2, 6, 5, "#d4f5ee");
    }

    const eyeOff = e.vx >= 0 ? 1 : -1;
    pxRect(ctx, x + 9 + eyeOff, y + 10, 4, 6, "#092420");
    pxRect(ctx, x + 17 + eyeOff, y + 10, 4, 6, "#092420");

    ctx.fillStyle = "rgba(235, 252, 248, 0.85)";
    ctx.font = '7px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("GHOSTED", x + e.w / 2, y + e.h + 5);
  }

  // Enemy 2: ATS Auto-Reject Bot
  function drawRejectBot(ctx, e, time) {
    const x = e.x;
    const y = e.y;

    if (e.squashed > 0) {
      pxRect(ctx, x, y + e.h - 10, e.w, 10, PALETTE.outline);
      pxRect(ctx, x + 2, y + e.h - 8, e.w - 4, 6, PALETTE.coral);
      return;
    }

    const step = Math.sin(time * 16 + e.phase) > 0 ? 0 : 2;
    pxRect(ctx, x + 5, y + e.h - 5 + step, 6, 5, PALETTE.outline);
    pxRect(ctx, x + e.w - 11, y + e.h - 5 + (2 - step), 6, 5, PALETTE.outline);

    pxRect(ctx, x + 1, y + 2, e.w - 2, e.h - 6, PALETTE.outline);
    pxRect(ctx, x + 3, y + 4, e.w - 6, e.h - 10, PALETTE.coral);
    pxRect(ctx, x + 3, y + 4, e.w - 6, 4, "#ff8b8e");
    pxRect(ctx, x + 3, y + e.h - 9, e.w - 6, 3, PALETTE.coralDark);

    pxRect(ctx, x + 7, y + 11, 5, 5, "#ffffff");
    pxRect(ctx, x + e.w - 12, y + 11, 5, 5, "#ffffff");
    const look = e.vx >= 0 ? 2 : 0;
    pxRect(ctx, x + 7 + look, y + 12, 3, 4, "#130a0c");
    pxRect(ctx, x + e.w - 12 + look, y + 12, 3, 4, "#130a0c");
    pxRect(ctx, x + 6, y + 9, 6, 2, PALETTE.outline);
    pxRect(ctx, x + e.w - 12, y + 9, 6, 2, PALETTE.outline);

    ctx.fillStyle = "rgba(255, 160, 164, 0.88)";
    ctx.font = '6px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(e.tag || "ATS BOT", x + e.w / 2, y - 3);
  }

  // NEW Enemy 3: Flying "UNPAID TAKE-HOME" Winged Clipboard (swoops in sine wave!)
  function drawTakeHome(ctx, e, time) {
    const x = e.x;
    const y = e.y;
    const flap = Math.sin(time * 20 + e.phase) > 0 ? -5 : 3;

    // Flapping bat-like paper wings
    pxRect(ctx, x - 9, y + 8 + flap, 10, 8, PALETTE.outline);
    pxRect(ctx, x - 7, y + 10 + flap, 8, 4, PALETTE.gold);
    pxRect(ctx, x + e.w - 1, y + 8 + flap, 10, 8, PALETTE.outline);
    pxRect(ctx, x + e.w - 1, y + 10 + flap, 8, 4, PALETTE.gold);

    // Clipboard body
    pxRect(ctx, x + 1, y + 2, e.w - 2, e.h - 2, PALETTE.outline);
    pxRect(ctx, x + 3, y + 4, e.w - 6, e.h - 6, "#8c572b");
    pxRect(ctx, x + 6, y + 7, e.w - 12, e.h - 12, PALETTE.cream);
    // Metal top clip
    pxRect(ctx, x + 9, y, e.w - 18, 6, PALETTE.gold);
    // Angry eyes on clipboard sheet
    pxRect(ctx, x + 9, y + 13, 4, 4, PALETTE.coralDark);
    pxRect(ctx, x + e.w - 13, y + 13, 4, 4, PALETTE.coralDark);
    pxRect(ctx, x + 10, y + 21, e.w - 20, 2, "#6b6b6b");

    ctx.fillStyle = "rgba(255, 210, 63, 0.9)";
    ctx.font = '6px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("TAKE-HOME", x + e.w / 2, y - 4);
  }

  // NEW Enemy 4: Hopping "SCOPE CREEP" Purple Folder/Slime
  function drawScopeCreep(ctx, e, time) {
    const x = e.x;
    const y = e.y;

    if (e.squashed > 0) {
      pxRect(ctx, x, y + e.h - 10, e.w, 10, PALETTE.outline);
      pxRect(ctx, x + 2, y + e.h - 8, e.w - 4, 6, PALETTE.purple);
      return;
    }

    const pulse = Math.sin(time * 12 + e.phase) * 1.5;
    pxRect(ctx, x + 2, y + 4, e.w - 4, e.h - 4, PALETTE.outline);
    pxRect(ctx, x + 4, y + 6, e.w - 8, e.h - 8, PALETTE.purple);
    pxRect(ctx, x + 6, y + 2, 10, 5, PALETTE.purple); // Folder tab!
    pxRect(ctx, x + 4, y + e.h - 6, e.w - 8, 4, PALETTE.purpleDark);

    // Wide mischievous eyes
    pxRect(ctx, x + 8, y + 12 + pulse * 0.4, 5, 5, PALETTE.cream);
    pxRect(ctx, x + e.w - 13, y + 12 + pulse * 0.4, 5, 5, PALETTE.cream);
    pxRect(ctx, x + 10, y + 14 + pulse * 0.4, 2, 3, "#140821");
    pxRect(ctx, x + e.w - 11, y + 14 + pulse * 0.4, 2, 3, "#140821");

    ctx.fillStyle = "#d5aaff";
    ctx.font = '6px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("SCOPE CREEP", x + e.w / 2, y - 3);
  }

  // WORLD 1-4 BOSS: "THE LOWBALL OFFER" (Giant Angry Briefcase / Offer Letter Titan!)
  function drawBoss(ctx, boss, time) {
    if (!boss || boss.defeated) return;
    ctx.save();

    if (boss.hurtTimer > 0 && Math.floor(time * 24) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    const x = boss.x;
    const y = boss.y;
    const w = boss.w;
    const h = boss.h;
    const crouch = boss.state === "windup" ? 8 : 0;

    // Menacing dark aura
    ctx.fillStyle = "rgba(255, 90, 95, 0.2)";
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, w * 0.65, 0, Math.PI * 2);
    ctx.fill();

    // Heavy stomping feet
    const step = boss.onGround ? Math.sin(time * 12) * 3 : 0;
    pxRect(ctx, x + 10, y + h - 10 + step, 18, 10, PALETTE.outline);
    pxRect(ctx, x + w - 28, y + h - 10 - step, 18, 10, PALETTE.outline);

    // Briefcase handle crown (stompable gold target!)
    pxRect(ctx, x + w / 2 - 18, y - 8 + crouch, 36, 12, PALETTE.outline);
    pxRect(ctx, x + w / 2 - 14, y - 5 + crouch, 28, 7, PALETTE.gold);
    pxRect(ctx, x + w / 2 - 8, y - 1 + crouch, 16, 4, PALETTE.outline);

    // Main crimson-charcoal boss chassis
    pxRect(ctx, x, y + 4 + crouch, w, h - 12 - crouch, PALETTE.outline);
    pxRect(ctx, x + 4, y + 8 + crouch, w - 8, h - 20 - crouch, boss.hurtTimer > 0 ? "#ff9e9e" : "#781d29");
    pxRect(ctx, x + 4, y + 8 + crouch, w - 8, 8, PALETTE.coral);
    pxRect(ctx, x + 4, y + h - 16, w - 8, 5, "#420d15");

    // Brass briefcase clasps
    pxRect(ctx, x + 14, y + 22 + crouch, 10, 12, PALETTE.gold);
    pxRect(ctx, x + w - 24, y + 22 + crouch, 10, 12, PALETTE.gold);

    // Glowing angry eyes
    const look = boss.facing > 0 ? 4 : -2;
    pxRect(ctx, x + 18, y + 26 + crouch, 14, 12, "#fff5d6");
    pxRect(ctx, x + w - 32, y + 26 + crouch, 14, 12, "#fff5d6");
    pxRect(ctx, x + 22 + look, y + 29 + crouch, 6, 7, "#1a0408");
    pxRect(ctx, x + w - 28 + look, y + 29 + crouch, 6, 7, "#1a0408");
    // Slanted furious eyebrows
    pxRect(ctx, x + 16, y + 22 + crouch, 18, 4, PALETTE.outline);
    pxRect(ctx, x + w - 34, y + 22 + crouch, 18, 4, PALETTE.outline);

    // Lowball badge across chest
    pxRect(ctx, x + 16, y + 46 + crouch, w - 32, 16, "#1a080d");
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 8px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("LOWBALL", x + w / 2, y + 55 + crouch);

    ctx.restore();
  }

  // Boss Projectile ("EXPOSURE" / "PIZZA PARTY" orb!)
  function drawBossProjectile(ctx, p, time) {
    const spin = Math.sin(time * 18) * 2;
    ctx.fillStyle = "rgba(255, 90, 95, 0.32)";
    ctx.beginPath();
    ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 15, 0, Math.PI * 2);
    ctx.fill();

    pxRect(ctx, p.x, p.y, p.w, p.h, PALETTE.outline);
    pxRect(ctx, p.x + 2, p.y + 2, p.w - 4, p.h - 4, PALETTE.coral);
    pxRect(ctx, p.x + 5, p.y + 5 + spin * 0.3, p.w - 10, p.h - 10, PALETTE.gold);

    ctx.fillStyle = "#ffe5e5";
    ctx.font = '6px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(p.label, p.x + p.w / 2, p.y - 3);
  }

  // Boss Health Bar Banner (centered top of screen during Boss fight!)
  function drawBossBar(ctx, boss, canvasWidth) {
    if (!boss || boss.defeated || !boss.active) return;
    const bw = 380;
    const bx = (canvasWidth - bw) / 2;
    const by = 92;

    pxRect(ctx, bx - 4, by - 4, bw + 8, 36, "rgba(18, 8, 14, 0.9)");
    ctx.strokeStyle = PALETTE.coral;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx - 4, by - 4, bw + 8, 36);

    ctx.fillStyle = PALETTE.gold;
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("BOSS: THE LOWBALL OFFER (STOMP HEAD!)", canvasWidth / 2, by + 1);

    const barX = bx + 14;
    const barY = by + 15;
    const barW = bw - 28;
    pxRect(ctx, barX, barY, barW, 11, "#2a0e16");
    const fillW = Math.round(barW * Math.max(0, boss.hp / boss.maxHp));
    pxRect(ctx, barX, barY, fillW, 11, PALETTE.coral);
    pxRect(ctx, barX, barY, fillW, 3, "#ff9aa0");
  }

  // Checkpoint / Stage Signpost
  function drawSignpost(ctx, sign, time) {
    const x = sign.x;
    const y = sign.y;
    const isOffer = sign.style === "gold";
    const isCream = sign.style === "cream" && !sign.reached;

    pxRect(ctx, x - 5, y - 28, 10, 30, PALETTE.outline);
    pxRect(ctx, x - 3, y - 26, 6, 26, PALETTE.wood);
    pxRect(ctx, x + 1, y - 26, 2, 26, PALETTE.woodDark);

    const label = sign.reached && !isOffer ? `${sign.label} ✓` : sign.label;
    ctx.font = 'bold 10px "Press Start 2P", monospace';
    const textW = Math.max(82, ctx.measureText(label).width + 22);
    const boardH = 26;
    const bx = x - textW / 2;
    const by = y - 52;

    if (sign.reached || isOffer) {
      ctx.fillStyle = isOffer ? "rgba(255, 210, 63, 0.22)" : "rgba(108, 232, 198, 0.22)";
      ctx.fillRect(bx - 4, by - 4, textW + 8, boardH + 8);
    }

    const bg = isOffer ? PALETTE.gold : isCream ? PALETTE.cream : PALETTE.mintTop;
    const topHi = isOffer ? PALETTE.goldBright : isCream ? "#ffffff" : PALETTE.mintBright;

    pxRect(ctx, bx - 2, by - 2, textW + 4, boardH + 4, PALETTE.outline);
    pxRect(ctx, bx, by, textW, boardH, bg);
    pxRect(ctx, bx, by, textW, 3, topHi);

    ctx.fillStyle = "#08211d";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x, by + boardH / 2 + 1);

    if (sign.reached && Math.sin(time * 7 + x) > 0.2) {
      pxRect(ctx, bx + textW - 2, by - 6, 4, 4, PALETTE.gold);
    }
  }

  // Tall Classic Victory Flagpole
  function drawFlagpole(ctx, flag, time) {
    const x = flag.x;
    const topY = flag.topY;
    const baseY = flag.baseY;

    pxRect(ctx, x - 10, baseY - 10, 20, 10, PALETTE.outline);
    pxRect(ctx, x - 8, baseY - 8, 16, 6, "#2c6d64");
    pxRect(ctx, x - 4, topY, 8, baseY - topY - 8, PALETTE.outline);
    pxRect(ctx, x - 2, topY + 2, 4, baseY - topY - 12, PALETTE.cream);

    ctx.fillStyle = "rgba(255, 210, 63, 0.3)";
    ctx.beginPath();
    ctx.arc(x, topY, 14, 0, Math.PI * 2);
    ctx.fill();
    pxRect(ctx, x - 6, topY - 6, 12, 12, PALETTE.outline);
    pxRect(ctx, x - 4, topY - 4, 8, 8, PALETTE.gold);
    pxRect(ctx, x - 3, topY - 3, 3, 3, PALETTE.goldBright);

    const fy = flag.flagY;
    const wave = Math.sin(time * 7) * 3;
    pxRect(ctx, x - 48, fy + 2 + wave * 0.4, 44, 28, PALETTE.outline);
    pxRect(ctx, x - 46, fy + 4 + wave * 0.4, 42, 24, PALETTE.coral);
    pxRect(ctx, x - 46, fy + 4 + wave * 0.4, 42, 5, "#ff878b");
    pxRect(ctx, x - 46, fy + 23 + wave * 0.4, 42, 5, PALETTE.coralDark);

    const sp = Math.sin(time * 5) > 0;
    if (sp) {
      pxRect(ctx, x - 60, topY + 22, 4, 4, PALETTE.gold);
      pxRect(ctx, x + 14, topY + 42, 4, 4, PALETTE.goldBright);
    } else {
      pxRect(ctx, x - 52, topY + 54, 4, 4, PALETTE.goldBright);
      pxRect(ctx, x + 18, topY + 12, 4, 4, PALETTE.gold);
    }
  }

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

  // Retro In-Canvas HUD with World Badge + LVL + XP + Hearts + ROLES + Progress Bar
  function drawHUD(ctx, state) {
    pxRect(ctx, 14, 14, 470, 50, "rgba(6, 26, 23, 0.84)");
    ctx.strokeStyle = "rgba(108, 232, 198, 0.38)";
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, 470, 50);

    ctx.font = '11px "Press Start 2P", monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = PALETTE.mintTop;
    ctx.fillText(`LVL ${state.level}`, 26, 39);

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

    for (let h = 0; h < state.maxHearts; h++) {
      drawPixelHeart(ctx, 234 + h * 24, 31, 18, h < state.hearts);
    }

    ctx.fillStyle = PALETTE.cream;
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.fillText("ROLES", 318, 39);
    ctx.fillStyle = PALETTE.mintTop;
    ctx.fillText(`X${String(state.roles).padStart(2, "0")}`, 382, 39);

    // Sub-HUD line: World name + Active buffs
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`${state.worldCode}: ${state.worldTitle}`, 20, 78);

    if (state.hasShield) {
      ctx.fillStyle = PALETTE.mintTop;
      ctx.fillText("★ SHIELD", 336, 78);
    }
    if (state.starTimer > 0) {
      ctx.fillStyle = PALETTE.goldBright;
      ctx.fillText(`⚡ STAR ${Math.ceil(state.starTimer)}s`, 425, 78);
    }

    // Progress mini-bar kept cleanly left of top-right Achievement Toast zone (x=496..656)
    const progW = 160;
    const progX = 496;
    const progY = 26;
    pxRect(ctx, progX, progY, progW, 26, "rgba(6, 26, 23, 0.8)");
    ctx.strokeStyle = "rgba(108, 232, 198, 0.3)";
    ctx.strokeRect(progX, progY, progW, 26);

    pxRect(ctx, progX + 12, progY + 12, progW - 24, 4, "#133f38");
    const pct = Math.max(0, Math.min(1, state.progress));
    pxRect(ctx, progX + 12, progY + 12, Math.round((progW - 24) * pct), 4, PALETTE.gold);

    const dotX = progX + 12 + Math.round((progW - 24) * pct);
    pxRect(ctx, dotX - 4, progY + 8, 8, 8, PALETTE.cream);
    pxRect(ctx, dotX - 2, progY + 10, 4, 4, "#12423a");
    pxRect(ctx, progX + progW - 14, progY + 7, 5, 9, PALETTE.coral);
  }

  return {
    PALETTE,
    drawBackground,
    drawMasonryPlatform,
    drawCrumblePlatform,
    drawConveyor,
    drawLaserGate,
    drawBrickBlock,
    drawQuestionBlock,
    drawSpringPad,
    drawCoin,
    drawPowerUp,
    drawTealBird,
    drawGhost,
    drawRejectBot,
    drawTakeHome,
    drawScopeCreep,
    drawBoss,
    drawBossProjectile,
    drawBossBar,
    drawSignpost,
    drawFlagpole,
    drawHUD,
  };
})();
