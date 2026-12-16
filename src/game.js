// Teal: Job Hunting on Easy Mode — Main 16-Bit Platformer Engine
(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;   // 960
  const H = canvas.height;  // 540

  // UI DOM elements
  const screenTitle = document.getElementById("screen-title");
  const screenPause = document.getElementById("screen-pause");
  const screenGameOver = document.getElementById("screen-gameover");
  const screenVictory = document.getElementById("screen-victory");
  const toastEl = document.getElementById("achievement-toast");
  const toastTitleEl = document.getElementById("achievement-title");
  const gameoverStatsEl = document.getElementById("gameover-stats");
  const victoryStatsEl = document.getElementById("victory-stats");
  const btnSound = document.getElementById("btn-sound");
  const btnPause = document.getElementById("btn-pause");
  const btnRestart = document.getElementById("btn-restart");
  const btnStart = document.getElementById("btn-start");
  const btnResume = document.getElementById("btn-resume");
  const btnPauseTitle = document.getElementById("btn-pause-title");
  const btnRetryCheckpoint = document.getElementById("btn-retry-checkpoint");
  const btnRetryFull = document.getElementById("btn-retry-full");
  const btnPlayAgain = document.getElementById("btn-play-again");
  const btnSwitchMode = document.getElementById("btn-switch-mode");
  const modeButtons = document.querySelectorAll(".mode-option");

  const audio = new window.RetroAudio();

  // Procedural starfield for parallax sky
  const stars = Array.from({ length: 58 }, (_, i) => {
    const s1 = Math.abs(Math.sin(i * 19.19) * 10000) % 1;
    const s2 = Math.abs(Math.cos(i * 73.73) * 10000) % 1;
    return {
      x: s1 * 1400,
      y: 18 + s2 * 235,
      size: i % 5 === 0 ? 3 : 2,
      kind: i % 7 === 0 ? "gold" : "cream",
      parallax: 0.04 + (i % 4) * 0.02,
      speed: 1.8 + (i % 5) * 0.7,
      phase: i * 1.1,
    };
  });

  // Physics constants (tight Mario feel)
  const GRAVITY = 1360;
  const MOVE_ACCEL = 2200;
  const MOVE_DECEL = 2000;
  const MAX_SPEED = 295;
  const JUMP_VEL = -550;
  const DOUBLE_JUMP_VEL = -485;
  const COYOTE_TIME = 0.11;
  const JUMP_BUFFER_TIME = 0.13;

  // Input state
  const keys = { left: false, right: false, jumpHeld: false };
  let jumpBuffer = 0;

  // Game state
  let mode = "easy"; // "easy" | "hard"
  let phase = "title"; // "title" | "playing" | "paused" | "flagslide" | "victory" | "gameover"
  let world = window.LevelBuilder.buildWorld1(mode);
  let time = 0;
  let elapsedRun = 0;
  let camX = 0;
  let shakeTimer = 0;
  let shakeMag = 0;

  let player = createPlayer(80, 360);
  let checkpoint = { x: 80, y: 360 };
  let powerups = [];
  let particles = [];
  let jumpTrail = [];
  let popups = [];
  let fireworks = [];

  let roles = 0;
  let xp = 0;
  let level = 1;
  let stompedCount = 0;
  let unlockedAchievements = new Set();
  let toastQueue = [];
  let toastActiveTimer = 0;

  function createPlayer(x, y) {
    const maxHearts = mode === "easy" ? 3 : 2;
    return {
      x,
      y,
      w: 34,
      h: 32,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      coyoteTimer: 0,
      jumpsLeft: mode === "easy" ? 2 : 1,
      hearts: maxHearts,
      maxHearts,
      hasShield: false,
      starTimer: 0,
      invulnTimer: 0,
      scaleX: 1,
      scaleY: 1,
      trailCooldown: 0,
      ridingPlatform: null,
    };
  }

  function showScreen(target) {
    [screenTitle, screenPause, screenGameOver, screenVictory].forEach((el) => {
      el.classList.toggle("active", el === target);
    });
  }

  function queueAchievement(title) {
    if (unlockedAchievements.has(title)) return;
    unlockedAchievements.add(title);
    toastQueue.push(title);
    audio.achievement();
  }

  function updateToast(dt) {
    if (toastActiveTimer > 0) {
      toastActiveTimer -= dt;
      if (toastActiveTimer <= 0) {
        toastEl.classList.remove("visible");
      }
    } else if (toastQueue.length > 0) {
      const next = toastQueue.shift();
      toastTitleEl.textContent = next;
      toastEl.classList.add("visible");
      toastActiveTimer = 2.9;
    }
  }

  function addPopup(x, y, text, color = "#ffd23f") {
    popups.push({ x, y, text, color, life: 1.05, vy: -46 });
  }

  function spawnParticles(x, y, color, count = 8, speed = 130) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = speed * (0.45 + Math.random() * 0.75);
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        size: 3 + Math.floor(Math.random() * 4),
        color,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
      });
    }
  }

  function addXp(amount) {
    xp += amount;
    // Level 1..7 progression matching LVL 7 in the banner!
    const newLevel = Math.min(7, 1 + Math.floor(xp / 180));
    if (newLevel > level) {
      level = newLevel;
      addPopup(player.x + player.w / 2, player.y - 18, `LEVEL UP! LVL ${level}`, "#6ce8c6");
      spawnParticles(player.x + player.w / 2, player.y + player.h / 2, "#6ce8c6", 14, 170);
      if (level === 7) {
        queueAchievement("MAX LEVEL · LVL 7");
      }
    }
  }

  function startNewRun(selectedMode = mode) {
    mode = selectedMode;
    world = window.LevelBuilder.buildWorld1(mode);
    checkpoint = { x: 80, y: 360 };
    player = createPlayer(checkpoint.x, checkpoint.y);
    powerups = [];
    particles = [];
    jumpTrail = [];
    popups = [];
    fireworks = [];
    roles = 0;
    xp = 0;
    level = 1;
    stompedCount = 0;
    elapsedRun = 0;
    camX = 0;
    unlockedAchievements.clear();
    toastQueue = [];
    toastActiveTimer = 0;
    toastEl.classList.remove("visible");

    phase = "playing";
    showScreen(null);
    audio.starMode = false;
    audio.ensureContext();
    audio.startBgm();
  }

  function respawnAtCheckpoint() {
    player.x = checkpoint.x;
    player.y = checkpoint.y;
    player.vx = 0;
    player.vy = 0;
    player.hearts = player.maxHearts;
    player.invulnTimer = 1.6;
    player.starTimer = 0;
    player.jumpsLeft = mode === "easy" ? 2 : 1;
    audio.starMode = false;
    phase = "playing";
    showScreen(null);
    audio.startBgm();
  }

  function hurtPlayer(fromPit = false) {
    if (phase !== "playing") return;
    if (!fromPit && (player.invulnTimer > 0 || player.starTimer > 0)) return;

    if (!fromPit && player.hasShield) {
      player.hasShield = false;
      player.invulnTimer = 1.6;
      player.vy = -310;
      shakeTimer = 0.2;
      shakeMag = 6;
      audio.hurt();
      addPopup(player.x + player.w / 2, player.y - 10, "SHIELD SAVED YOU!", "#6ce8c6");
      spawnParticles(player.x + player.w / 2, player.y + player.h / 2, "#6ce8c6", 12, 160);
      return;
    }

    player.hearts -= 1;
    audio.hurt();
    shakeTimer = 0.25;
    shakeMag = 8;
    spawnParticles(player.x + player.w / 2, player.y + player.h / 2, "#ff5a5f", 14, 175);

    if (player.hearts <= 0) {
      phase = "gameover";
      audio.gameover();
      gameoverStatsEl.textContent = `Reached LVL ${level} · ${roles} Roles collected · ${stompedCount} Rejections stomped.`;
      showScreen(screenGameOver);
      return;
    }

    if (fromPit) {
      player.x = checkpoint.x;
      player.y = checkpoint.y;
      player.vx = 0;
      player.vy = 0;
      player.invulnTimer = 1.8;
      addPopup(player.x + player.w / 2, player.y - 12, "BACK AT CHECKPOINT!", "#ffd23f");
    } else {
      player.invulnTimer = 1.6;
      player.vy = -340;
      player.vx = -player.facing * 170;
      addPopup(player.x + player.w / 2, player.y - 12, "OUCH!", "#ff5a5f");
    }
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function getSolids() {
    const solids = [];
    for (const p of world.platforms) {
      solids.push({ x: p.x, y: p.y, w: p.w, h: p.h, ref: p, kind: "platform" });
    }
    for (const mp of world.movingPlatforms) {
      solids.push({ x: mp.x, y: mp.y, w: mp.w, h: mp.h, ref: mp, kind: "moving" });
    }
    for (const b of world.blocks) {
      solids.push({ x: b.x, y: b.y, w: b.size, h: b.size, ref: b, kind: "block" });
    }
    return solids;
  }

  function triggerQuestionBlock(b) {
    if (b.kind !== "question" || b.used) {
      audio.bump();
      b.bump = -7;
      return;
    }
    b.used = true;
    b.bump = -11;
    audio.bump();
    addPopup(b.x + b.size / 2, b.y - 14, b.label, "#ffd23f");

    if (b.reward === "coins") {
      roles += 5;
      addXp(95);
      audio.coin();
      spawnParticles(b.x + b.size / 2, b.y, "#ffd23f", 12, 160);
    } else if (b.reward === "shield") {
      powerups.push({ x: b.x + 4, y: b.y - 30, w: 26, h: 26, kind: "shield", vx: 75, vy: -180 });
      audio.powerup();
      queueAchievement("ATS OPTIMIZED");
    } else if (b.reward === "star") {
      powerups.push({ x: b.x + 4, y: b.y - 30, w: 26, h: 26, kind: "star", vx: 110, vy: -240 });
      audio.powerup();
    } else if (b.reward === "heart") {
      powerups.push({ x: b.x + 4, y: b.y - 30, w: 26, h: 26, kind: "heart", vx: 55, vy: -170 });
      audio.powerup();
    }
  }

  function updatePlaying(dt) {
    elapsedRun += dt;

    // 1. Update moving platforms & carry player if standing on one
    for (const mp of world.movingPlatforms) {
      const prevX = mp.x;
      mp.x += mp.vx * dt;
      if (mp.x < mp.minX) {
        mp.x = mp.minX;
        mp.vx = Math.abs(mp.vx);
      } else if (mp.x > mp.maxX) {
        mp.x = mp.maxX;
        mp.vx = -Math.abs(mp.vx);
      }
      if (player.ridingPlatform === mp) {
        player.x += mp.x - prevX;
      }
    }

    // 2. Horizontal acceleration & friction
    const moveDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (moveDir !== 0) {
      player.facing = moveDir;
      player.vx += moveDir * MOVE_ACCEL * dt;
      const topSpeed = player.starTimer > 0 ? MAX_SPEED * 1.25 : MAX_SPEED;
      player.vx = Math.max(-topSpeed, Math.min(topSpeed, player.vx));
    } else {
      const decel = MOVE_DECEL * dt;
      if (Math.abs(player.vx) <= decel) player.vx = 0;
      else player.vx -= Math.sign(player.vx) * decel;
    }

    // 3. Coyote time, jump buffering & variable jump height
    if (player.onGround) {
      player.coyoteTimer = COYOTE_TIME;
      player.jumpsLeft = mode === "easy" ? 2 : 1;
    } else {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }

    if (jumpBuffer > 0) {
      jumpBuffer = Math.max(0, jumpBuffer - dt);
      if (player.coyoteTimer > 0) {
        player.vy = JUMP_VEL;
        player.onGround = false;
        player.coyoteTimer = 0;
        player.jumpsLeft = mode === "easy" ? 1 : 0;
        player.scaleX = 0.84;
        player.scaleY = 1.2;
        jumpBuffer = 0;
        audio.jump();
        spawnParticles(player.x + player.w / 2, player.y + player.h, "#f8f7f2", 5, 75);
      } else if (player.jumpsLeft > 0) {
        // Teal Wing Boost double jump!
        player.vy = DOUBLE_JUMP_VEL;
        player.jumpsLeft -= 1;
        player.scaleX = 0.82;
        player.scaleY = 1.24;
        jumpBuffer = 0;
        audio.doubleJump();
        spawnParticles(player.x + player.w / 2, player.y + player.h, "#6ce8c6", 9, 120);
      }
    }

    // Cut upward velocity early if player releases jump button (classic Mario crisp hop!)
    if (!keys.jumpHeld && player.vy < -210) {
      player.vy += GRAVITY * 1.65 * dt;
    }

    // Gravity
    player.vy = Math.min(820, player.vy + GRAVITY * dt);

    // 4. Collisions with solid platforms & blocks
    const solids = getSolids();

    // Horizontal move
    player.x += player.vx * dt;
    if (player.x < 0) {
      player.x = 0;
      player.vx = 0;
    }
    if (player.x + player.w > world.width) {
      player.x = world.width - player.w;
      player.vx = 0;
    }
    for (const s of solids) {
      if (rectsOverlap(player, s)) {
        if (player.vx > 0) {
          player.x = s.x - player.w;
          player.vx = 0;
        } else if (player.vx < 0) {
          player.x = s.x + s.w;
          player.vx = 0;
        }
      }
    }

    // Vertical move
    const wasOnGround = player.onGround;
    player.onGround = false;
    player.ridingPlatform = null;
    player.y += player.vy * dt;

    for (const s of solids) {
      if (rectsOverlap(player, s)) {
        if (player.vy > 0) {
          player.y = s.y - player.h;
          if (!wasOnGround && player.vy > 220) {
            player.scaleX = 1.2;
            player.scaleY = 0.82;
            spawnParticles(player.x + player.w / 2, player.y + player.h, "#6ce8c6", 4, 65);
          }
          player.vy = 0;
          player.onGround = true;
          if (s.kind === "moving") player.ridingPlatform = s.ref;
        } else if (player.vy < 0) {
          player.y = s.y + s.h;
          player.vy = 20;
          if (s.kind === "block") {
            triggerQuestionBlock(s.ref);
          }
        }
      }
    }

    // Recover squash & stretch smoothly
    player.scaleX += (1 - player.scaleX) * Math.min(1, dt * 14);
    player.scaleY += (1 - player.scaleY) * Math.min(1, dt * 14);

    // Dotted jump trajectory trail (iconic homage to the Teal banner!)
    player.trailCooldown -= dt;
    if (!player.onGround && player.trailCooldown <= 0) {
      jumpTrail.push({
        x: player.x + player.w / 2,
        y: player.y + player.h / 2 + 4,
        life: 0.55,
      });
      player.trailCooldown = 0.055;
    }

    // Timers
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    if (player.starTimer > 0) {
      player.starTimer = Math.max(0, player.starTimer - dt);
      if (player.starTimer === 0) audio.starMode = false;
    }

    // Block bump springback
    for (const b of world.blocks) {
      if ((b.bump || 0) < 0) {
        b.bump = Math.min(0, b.bump + 75 * dt);
      }
    }

    // 5. Referral Spring Pads
    for (const sp of world.springs) {
      if (sp.compress > 0) sp.compress = Math.max(0, sp.compress - dt * 5);
      const spBox = { x: sp.x, y: sp.y, w: sp.w, h: sp.h };
      if (rectsOverlap(player, spBox) && player.vy >= 0) {
        player.vy = sp.power;
        player.onGround = false;
        player.jumpsLeft = mode === "easy" ? 1 : 0;
        player.scaleX = 0.78;
        player.scaleY = 1.28;
        sp.compress = 1;
        audio.spring();
        addPopup(sp.x + sp.w / 2, sp.y - 16, "REFERRAL BOOST!", "#6ce8c6");
        spawnParticles(sp.x + sp.w / 2, sp.y, "#ffd23f", 10, 150);
      }
    }

    // 6. Coins (Roles)
    for (const c of world.coins) {
      if (c.collected) continue;
      const cBox = { x: c.x - 10, y: c.y - 10, w: 20, h: 20 };
      if (rectsOverlap(player, cBox)) {
        c.collected = true;
        roles += 1;
        addXp(32);
        audio.coin();
        spawnParticles(c.x, c.y, "#ffd23f", 6, 95);
        if (roles === 37) {
          queueAchievement("ROLES X37 CLUB!");
        }
      }
    }

    // 7. Power-ups
    for (let i = powerups.length - 1; i >= 0; i--) {
      const p = powerups[i];
      p.vy = Math.min(600, p.vy + GRAVITY * 0.75 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      for (const s of solids) {
        if (rectsOverlap(p, s)) {
          if (p.vy > 0) {
            p.y = s.y - p.h;
            p.vy = p.kind === "star" ? -280 : 0;
          } else {
            p.vx = -p.vx;
          }
        }
      }
      if (rectsOverlap(player, p)) {
        if (p.kind === "shield") {
          player.hasShield = true;
          addXp(110);
          addPopup(player.x + player.w / 2, player.y - 14, "TEAL SHIELD ACTIVE!", "#6ce8c6");
        } else if (p.kind === "star") {
          player.starTimer = 7.5;
          audio.starMode = true;
          addXp(140);
          addPopup(player.x + player.w / 2, player.y - 14, "WARM REFERRAL STAR!", "#ffd23f");
          queueAchievement("WARM INTRO BOOST");
        } else if (p.kind === "heart") {
          player.hearts = Math.min(player.maxHearts, player.hearts + 1);
          addPopup(player.x + player.w / 2, player.y - 14, "+1 HEART!", "#ff5a5f");
        }
        audio.powerup();
        spawnParticles(p.x + p.w / 2, p.y + p.h / 2, "#ffd23f", 14, 160);
        powerups.splice(i, 1);
      } else if (p.y > H + 80) {
        powerups.splice(i, 1);
      }
    }

    // 8. Checkpoints & Signposts
    for (const s of world.signposts) {
      if (!s.reached && player.x + player.w / 2 >= s.x - 10) {
        s.reached = true;
        checkpoint = { x: s.respawnX, y: s.respawnY };
        audio.checkpoint();
        addXp(120);
        spawnParticles(s.x, s.y - 38, "#6ce8c6", 14, 150);
        addPopup(s.x, s.y - 62, `${s.label} ✓`, "#6ce8c6");
        if (s.achievement) {
          queueAchievement(s.achievement);
        }
      }
    }

    // 9. Enemies (ATS Bots & GHOSTED Spirits)
    for (const e of world.enemies) {
      if (!e.alive) {
        if (e.squashed > 0) e.squashed -= dt;
        continue;
      }

      e.x += e.vx * dt;
      if (e.x < e.minX) {
        e.x = e.minX;
        e.vx = Math.abs(e.vx);
      } else if (e.x > e.maxX) {
        e.x = e.maxX;
        e.vx = -Math.abs(e.vx);
      }

      const hoverOffset = e.type === "ghost" ? Math.sin(time * 4.2 + e.phase) * 5 : 0;
      const eBox = { x: e.x + 3, y: e.y + hoverOffset + 3, w: e.w - 6, h: e.h - 6 };

      if (rectsOverlap(player, eBox)) {
        // Warm Referral Star blasts right through enemies!
        if (player.starTimer > 0) {
          e.alive = false;
          e.squashed = 0.35;
          stompedCount++;
          addXp(85);
          audio.stomp();
          addPopup(e.x + e.w / 2, e.y - 10, "REFERRED PAST! +200", "#ffd23f");
          spawnParticles(e.x + e.w / 2, e.y + e.h / 2, "#ffd23f", 12, 165);
          continue;
        }

        // Classic Mario stomp check: falling downward and feet above enemy's vertical midline
        const playerBottom = player.y + player.h;
        const enemyMidY = eBox.y + eBox.h * 0.58;
        if (player.vy > 0 && playerBottom - player.vy * dt <= enemyMidY + 12) {
          e.alive = false;
          e.squashed = 0.45;
          stompedCount++;
          player.vy = keys.jumpHeld ? -480 : -365;
          player.jumpsLeft = mode === "easy" ? 1 : 0;
          player.scaleX = 1.18;
          player.scaleY = 0.84;
          addXp(90);
          audio.stomp();
          const msg = e.type === "ghost" ? "FOLLOWED UP! +200" : "BYPASSED ATS! +150";
          addPopup(e.x + e.w / 2, e.y - 12, msg, "#6ce8c6");
          spawnParticles(e.x + e.w / 2, e.y + e.h / 2, e.type === "ghost" ? "#eefcf9" : "#ff5a5f", 12, 155);
          if (e.type === "ghost") {
            queueAchievement("GHOST BUSTER");
          }
        } else {
          hurtPlayer(false);
        }
      }
    }

    // 10. Pit fall check
    if (player.y > H + 50) {
      hurtPlayer(true);
    }

    // 11. Victory Flagpole trigger!
    const fp = world.flagpole;
    if (!fp.triggered && player.x + player.w >= fp.x - 14 && player.x <= fp.x + 20) {
      fp.triggered = true;
      phase = "flagslide";
      player.vx = 0;
      player.vy = 0;
      player.x = fp.x - player.w + 4;
      player.facing = 1;
      addXp(250);
      audio.flagpole();
      queueAchievement("OFFER ACCEPTED!");
      addPopup(fp.x, fp.topY - 12, "OFFER RECEIVED!!", "#ffd23f");
      spawnParticles(fp.x, player.y, "#ffd23f", 22, 220);
    }
  }

  function updateFlagSlide(dt) {
    const fp = world.flagpole;
    const targetPlayerY = fp.baseY - player.h;
    const targetFlagY = fp.baseY - 44;

    if (player.y < targetPlayerY) {
      player.y = Math.min(targetPlayerY, player.y + 185 * dt);
    }
    if (fp.flagY < targetFlagY) {
      fp.flagY = Math.min(targetFlagY, fp.flagY + 175 * dt);
    }

    // Celebratory pixel fireworks while sliding
    if (Math.random() < dt * 5) {
      const fx = fp.x - 140 + Math.random() * 260;
      const fy = 80 + Math.random() * 140;
      const cols = ["#ffd23f", "#6ce8c6", "#ff5a5f", "#f8f7f2"];
      spawnParticles(fx, fy, cols[Math.floor(Math.random() * cols.length)], 16, 175);
    }

    if (player.y >= targetPlayerY && fp.flagY >= targetFlagY) {
      phase = "victory";
      audio.victory();
      const secs = elapsedRun.toFixed(1);
      victoryStatsEl.innerHTML = `
        <div class="stat-box"><div class="stat-label">LEVEL</div><div class="stat-val">LVL ${level}</div></div>
        <div class="stat-box"><div class="stat-label">ROLES</div><div class="stat-val">X${String(roles).padStart(2, "0")}</div></div>
        <div class="stat-box"><div class="stat-label">STOMPED</div><div class="stat-val">${stompedCount}</div></div>
        <div class="stat-box"><div class="stat-label">TIME</div><div class="stat-val">${secs}s</div></div>
      `;
      btnSwitchMode.textContent = mode === "easy" ? "TRY HARD MODE" : "TRY EASY MODE";
      showScreen(screenVictory);
    }
  }

  function updateEffects(dt) {
    // Camera follow with smooth look-ahead
    const targetCamX = Math.max(0, Math.min(world.width - W, player.x - W * 0.34));
    camX += (targetCamX - camX) * Math.min(1, dt * 8.5);

    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

    // Jump trail dots
    for (let i = jumpTrail.length - 1; i >= 0; i--) {
      jumpTrail[i].life -= dt;
      if (jumpTrail[i].life <= 0) jumpTrail.splice(i, 1);
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.vy += 420 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Floating score/action popups
    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.life -= dt;
      pop.y += pop.vy * dt;
      if (pop.life <= 0) popups.splice(i, 1);
    }

    updateToast(dt);
  }

  function render() {
    ctx.save();

    // Screen shake offset
    if (shakeTimer > 0) {
      const sx = (Math.random() - 0.5) * shakeMag;
      const sy = (Math.random() - 0.5) * shakeMag;
      ctx.translate(sx, sy);
    }

    // 1. Parallax 16-bit Teal Night Background
    window.Sprites.drawBackground(ctx, W, H, camX, time, stars);

    // World space transform
    ctx.save();
    ctx.translate(-Math.round(camX), 0);

    // 2. Ground Masonry Platforms
    for (const p of world.platforms) {
      if (p.x + p.w < camX - 60 || p.x > camX + W + 60) continue;
      window.Sprites.drawMasonryPlatform(ctx, p.x, p.y, p.w, p.h, p.seed);
    }

    // 3. Moving Platforms
    for (const mp of world.movingPlatforms) {
      window.Sprites.drawMasonryPlatform(ctx, mp.x, mp.y, mp.w, mp.h, 7);
    }

    // 4. Mario Brick & '?' Mystery Blocks
    for (const b of world.blocks) {
      if (b.x + b.size < camX - 40 || b.x > camX + W + 40) continue;
      const bump = b.bump || 0;
      if (b.kind === "question") {
        window.Sprites.drawQuestionBlock(ctx, b.x, b.y, b.size, b.used, time, bump);
      } else {
        window.Sprites.drawBrickBlock(ctx, b.x, b.y + bump, b.size);
      }
    }

    // 5. Referral Spring Pads
    for (const sp of world.springs) {
      window.Sprites.drawSpringPad(ctx, sp.x, sp.y, sp.w, sp.h, sp.compress);
    }

    // 6. Checkpoints & Signposts
    for (const s of world.signposts) {
      if (s.x < camX - 120 || s.x > camX + W + 120) continue;
      window.Sprites.drawSignpost(ctx, s, time);
    }

    // 7. Victory Flagpole
    window.Sprites.drawFlagpole(ctx, world.flagpole, time);

    // 8. Golden Role Coins
    for (const c of world.coins) {
      if (c.collected || c.x < camX - 30 || c.x > camX + W + 30) continue;
      window.Sprites.drawCoin(ctx, c.x, c.y, time);
    }

    // 9. Power-ups
    for (const p of powerups) {
      window.Sprites.drawPowerUp(ctx, p, time);
    }

    // 10. Dotted white jump trail (banner signature!)
    for (const t of jumpTrail) {
      ctx.globalAlpha = Math.max(0, t.life / 0.55) * 0.85;
      ctx.fillStyle = "#f8f7f2";
      ctx.fillRect(Math.round(t.x - 2), Math.round(t.y - 2), 4, 4);
    }
    ctx.globalAlpha = 1;

    // 11. Enemies
    for (const e of world.enemies) {
      if (!e.alive && e.squashed <= 0) continue;
      if (e.x + e.w < camX - 60 || e.x > camX + W + 60) continue;
      if (e.type === "ghost") {
        window.Sprites.drawGhost(ctx, e, time);
      } else {
        window.Sprites.drawRejectBot(ctx, e, time);
      }
    }

    // 12. Playable Teal Bird Hero
    window.Sprites.drawTealBird(ctx, player, time);

    // 13. Pixel Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // 14. Floating Action Popups
    ctx.font = 'bold 10px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const pop of popups) {
      ctx.globalAlpha = Math.min(1, pop.life * 1.4);
      ctx.fillStyle = "#061c19";
      ctx.fillText(pop.text, Math.round(pop.x) + 2, Math.round(pop.y) + 2);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // 15. Retro 16-bit HUD Overlay
    if (phase !== "title") {
      window.Sprites.drawHUD(ctx, {
        level,
        xpProgress: level >= 7 ? 1 : (xp % 180) / 180,
        hearts: player.hearts,
        maxHearts: player.maxHearts,
        roles,
        mode,
        hasShield: player.hasShield,
        starTimer: player.starTimer,
        progress: player.x / world.flagpole.x,
      });
    }

    ctx.restore();
  }

  // Main fixed-clamped rAF game loop
  let lastTs = 0;
  function loop(ts) {
    const dt = Math.min(0.033, lastTs ? (ts - lastTs) / 1000 : 0.016);
    lastTs = ts;
    time += dt;

    if (phase === "playing") {
      updatePlaying(dt);
      updateEffects(dt);
    } else if (phase === "flagslide") {
      updateFlagSlide(dt);
      updateEffects(dt);
    } else if (phase === "title") {
      // Gentle living attract-mode camera drift behind title card!
      camX = 240 + Math.sin(time * 0.22) * 240;
    } else if (phase === "victory") {
      // Keep celebratory particles drifting
      updateEffects(dt);
    }

    render();
    requestAnimationFrame(loop);
  }

  // Keyboard Controls
  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(code)) {
      e.preventDefault();
    }

    if (code === "KeyM") {
      const on = audio.toggle();
      btnSound.textContent = on ? "SFX: ON" : "SFX: OFF";
      return;
    }

    if (code === "KeyP" || code === "Escape") {
      if (phase === "playing") {
        phase = "paused";
        audio.stopBgm();
        showScreen(screenPause);
      } else if (phase === "paused") {
        phase = "playing";
        showScreen(null);
        audio.startBgm();
      }
      return;
    }

    if (code === "KeyR" && (phase === "playing" || phase === "gameover" || phase === "paused")) {
      startNewRun(mode);
      return;
    }

    if (code === "Enter" && phase === "title") {
      startNewRun(mode);
      return;
    }

    if (code === "ArrowLeft" || code === "KeyA") keys.left = true;
    if (code === "ArrowRight" || code === "KeyD") keys.right = true;
    if (code === "Space" || code === "ArrowUp" || code === "KeyW") {
      if (!keys.jumpHeld) jumpBuffer = JUMP_BUFFER_TIME;
      keys.jumpHeld = true;
    }
  });

  window.addEventListener("keyup", (e) => {
    const code = e.code;
    if (code === "ArrowLeft" || code === "KeyA") keys.left = false;
    if (code === "ArrowRight" || code === "KeyD") keys.right = false;
    if (code === "Space" || code === "ArrowUp" || code === "KeyW") keys.jumpHeld = false;
  });

  // UI Button Wiring
  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      modeButtons.forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      mode = btn.dataset.mode;
    });
  });

  btnStart.addEventListener("click", () => startNewRun(mode));
  btnSound.addEventListener("click", () => {
    const on = audio.toggle();
    btnSound.textContent = on ? "SFX: ON" : "SFX: OFF";
  });
  btnPause.addEventListener("click", () => {
    if (phase === "playing") {
      phase = "paused";
      audio.stopBgm();
      showScreen(screenPause);
    } else if (phase === "paused") {
      phase = "playing";
      showScreen(null);
      audio.startBgm();
    }
  });
  btnRestart.addEventListener("click", () => startNewRun(mode));
  btnResume.addEventListener("click", () => {
    phase = "playing";
    showScreen(null);
    audio.startBgm();
  });
  btnPauseTitle.addEventListener("click", () => {
    phase = "title";
    audio.stopBgm();
    showScreen(screenTitle);
  });
  btnRetryCheckpoint.addEventListener("click", () => respawnAtCheckpoint());
  btnRetryFull.addEventListener("click", () => startNewRun(mode));
  btnPlayAgain.addEventListener("click", () => startNewRun(mode));
  btnSwitchMode.addEventListener("click", () => {
    const nextMode = mode === "easy" ? "hard" : "easy";
    modeButtons.forEach((b) => b.classList.toggle("selected", b.dataset.mode === nextMode));
    startNewRun(nextMode);
  });

  // Touch Controls Wiring
  document.querySelectorAll(".touch-btn").forEach((btn) => {
    const action = btn.dataset.key;
    const press = (ev) => {
      ev.preventDefault();
      if (action === "left") keys.left = true;
      if (action === "right") keys.right = true;
      if (action === "jump") {
        jumpBuffer = JUMP_BUFFER_TIME;
        keys.jumpHeld = true;
      }
    };
    const release = (ev) => {
      ev.preventDefault();
      if (action === "left") keys.left = false;
      if (action === "right") keys.right = false;
      if (action === "jump") keys.jumpHeld = false;
    };
    btn.addEventListener("pointerdown", press);
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointerleave", release);
    btn.addEventListener("pointercancel", release);
  });

  // Kick off render loop!
  requestAnimationFrame(loop);
})();
