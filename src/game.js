// Teal: Job Hunting on Easy Mode — 4-World 16-Bit Platformer + Boss Engine
(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;   // 960
  const H = canvas.height;  // 540

  // DOM elements
  const screenTitle = document.getElementById("screen-title");
  const screenPause = document.getElementById("screen-pause");
  const screenGameOver = document.getElementById("screen-gameover");
  const screenVictory = document.getElementById("screen-victory");
  const screenLeaderboard = document.getElementById("screen-leaderboard");
  const toastEl = document.getElementById("achievement-toast");
  const toastTitleEl = document.getElementById("achievement-title");
  const gameoverStatsEl = document.getElementById("gameover-stats");
  const victoryKickerEl = document.getElementById("victory-kicker");
  const victoryTitleEl = document.getElementById("victory-title");
  const victoryTextEl = document.getElementById("victory-text");
  const victoryStatsEl = document.getElementById("victory-stats");
  const worldDescEl = document.getElementById("world-desc");

  const btnLeaderboard = document.getElementById("btn-leaderboard");
  const btnTitleLeaderboard = document.getElementById("btn-title-leaderboard");
  const btnVictoryLeaderboard = document.getElementById("btn-victory-leaderboard");
  const btnCloseLeaderboard = document.getElementById("btn-close-leaderboard");
  const btnWorlds = document.getElementById("btn-worlds");
  const btnSound = document.getElementById("btn-sound");
  const btnPause = document.getElementById("btn-pause");
  const btnRestart = document.getElementById("btn-restart");
  const btnStart = document.getElementById("btn-start");
  const btnResume = document.getElementById("btn-resume");
  const btnPauseTitle = document.getElementById("btn-pause-title");
  const btnRetryCheckpoint = document.getElementById("btn-retry-checkpoint");
  const btnGameOverSubmit = document.getElementById("btn-gameover-submit");
  const btnRetryFull = document.getElementById("btn-retry-full");
  const btnNextWorld = document.getElementById("btn-next-world");
  const btnPlayAgain = document.getElementById("btn-play-again");
  const modeButtons = document.querySelectorAll(".mode-option");
  const worldChips = document.querySelectorAll(".world-chip");

  // Social / Leaderboard elements
  const scoreSubmitForm = document.getElementById("score-submit-form");
  const inputPlayerName = document.getElementById("input-player-name");
  const inputPlayerEmail = document.getElementById("input-player-email");
  const btnSubmitScore = document.getElementById("btn-submit-score");
  const submitFeedbackEl = document.getElementById("submit-feedback");
  const btnShareLinkedin = document.getElementById("btn-share-linkedin");
  const btnShareX = document.getElementById("btn-share-x");
  const btnShareCopy = document.getElementById("btn-share-copy");
  const btnShareCard = document.getElementById("btn-share-card");
  const lbBodyEl = document.getElementById("lb-body");
  const lbCountdownEl = document.getElementById("lb-countdown");
  const lbContestBannerEl = document.getElementById("lb-contest-banner");
  const lbTabs = document.querySelectorAll(".lb-tab");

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

  // Physics constants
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

  // Campaign & level state
  let mode = "easy";
  let currentWorldIndex = 0;
  let phase = "title"; // "title" | "playing" | "paused" | "flagslide" | "victory" | "gameover"
  let world = window.LevelBuilder.buildWorld(0, mode);
  let time = 0;
  let elapsedRun = 0;
  let camX = 0;
  let shakeTimer = 0;
  let shakeMag = 0;

  let player = createPlayer(80, 360);
  let checkpoint = { x: 80, y: 360 };
  let powerups = [];
  let bossProjectiles = [];
  let particles = [];
  let jumpTrail = [];
  let popups = [];

  let roles = 0;
  let xp = 0;
  let level = 1;
  let stompedCount = 0;
  let worldsCleared = 0;
  let bossDefeatedInRun = false;
  let lastSubmittedId = null;
  let lastRunStats = null;
  let lbScope = "weekly";
  let lbEndsAt = null;
  let lbReturnScreen = null;
  let phaseBeforeLb = "title";
  let unlockedAchievements = new Set();
  let toastQueue = [];
  let toastActiveTimer = 0;

  const BOSS_HIT_LINES = [
    "COUNTER-OFFER! -1 HP",
    "MARKET DATA! -1 HP",
    "EQUITY BUMP! -1 HP",
    "SIGN-ON BONUS! -1 HP",
    "MAX COMP KO!!",
  ];
  const BOSS_PROJ_LABELS = ["EXPOSURE", "PIZZA PARTY", "UNPAID OT", "LOW BAND"];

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
      ridingConveyor: null,
    };
  }

  function showScreen(target) {
    [screenTitle, screenPause, screenGameOver, screenVictory, screenLeaderboard].forEach((el) => {
      el.classList.toggle("active", el === target);
    });
  }

  function currentScore() {
    return window.TealSocial.computeScore({
      roles,
      stomped: stompedCount,
      worldsCleared,
      bossDefeated: bossDefeatedInRun,
      timeSec: elapsedRun,
      mode,
    });
  }

  function buildRunStats() {
    const savedName = (inputPlayerName && inputPlayerName.value.trim()) || localStorage.getItem("teal_arcade_name") || "Teal Player";
    return {
      name: savedName,
      score: currentScore(),
      roles,
      level,
      stomped: stompedCount,
      worldsCleared,
      bossDefeated: bossDefeatedInRun,
      worldCode: world.code,
      mode,
      timeSec: Number(elapsedRun.toFixed(1)),
      weeklyRank: lastRunStats ? lastRunStats.weeklyRank : null,
    };
  }

  function prepareScoreSubmitModal(isGameOverSummary = false) {
    lastRunStats = buildRunStats();
    lastRunStats.weeklyRank = null;
    if (inputPlayerName && !inputPlayerName.value) {
      inputPlayerName.value = localStorage.getItem("teal_arcade_name") || "";
    }
    if (inputPlayerEmail && !inputPlayerEmail.value) {
      inputPlayerEmail.value = localStorage.getItem("teal_arcade_email") || "";
    }
    btnSubmitScore.disabled = false;
    btnSubmitScore.textContent = "SUBMIT";
    submitFeedbackEl.textContent = "";
    submitFeedbackEl.classList.remove("err");

    if (isGameOverSummary) {
      victoryKickerEl.textContent = `🎮 RUN SUMMARY · ${world.code}`;
      victoryTitleEl.textContent = `${lastRunStats.score.toLocaleString()} PTS`;
      victoryTextEl.textContent = "Submit your run to the weekly leaderboard or share your score card!";
      victoryStatsEl.innerHTML = `
        <div class="stat-box"><div class="stat-label">SCORE</div><div class="stat-val">${lastRunStats.score.toLocaleString()}</div></div>
        <div class="stat-box"><div class="stat-label">ROLES</div><div class="stat-val">X${String(roles).padStart(2, "0")}</div></div>
        <div class="stat-box"><div class="stat-label">STAGE</div><div class="stat-val">${world.code}</div></div>
        <div class="stat-box"><div class="stat-label">TIME</div><div class="stat-val">${elapsedRun.toFixed(1)}s</div></div>
      `;
      btnNextWorld.textContent = "↺ RETRY CHECKPOINT";
      btnNextWorld.dataset.action = "retry";
      showScreen(screenVictory);
    }
  }

  async function renderLeaderboard(scope = lbScope) {
    lbScope = scope;
    lbTabs.forEach((t) => t.classList.toggle("active", t.dataset.scope === scope));
    lbBodyEl.innerHTML = '<div class="lb-loading">Loading live global scores...</div>';

    try {
      const apiScope = scope === "alltime" ? "alltime" : "weekly";
      const data = await window.TealSocial.fetchLeaderboard(apiScope);
      lbEndsAt = data.round.endsAt;
      lbContestBannerEl.innerHTML =
        `Round #${data.round.roundNumber} · #1 wins <strong>${data.round.prize}</strong> · Ends in <span id="lb-countdown">${window.TealSocial.formatCountdown(lbEndsAt)}</span>`;

      if (scope === "winners") {
        if (!data.pastWinners || data.pastWinners.length === 0) {
          lbBodyEl.innerHTML = '<div class="lb-empty">Week #1 is live right now! Finish #1 with your email to claim the first Teal Pro credits crown.</div>';
          return;
        }
        const rows = data.pastWinners.map((w) => `
          <tr class="top1">
            <td>Round #${w.roundNumber}</td>
            <td>👑 ${w.winner ? w.winner.name : "TBD"}</td>
            <td>${w.winner ? w.winner.score.toLocaleString() : "—"}</td>
            <td>${w.prize}</td>
          </tr>`).join("");
        lbBodyEl.innerHTML = `<table class="lb-table"><thead><tr><th>Round</th><th>Champion</th><th>Score</th><th>Prize</th></tr></thead><tbody>${rows}</tbody></table>`;
        return;
      }

      if (!data.entries || data.entries.length === 0) {
        lbBodyEl.innerHTML = '<div class="lb-empty">No scores posted yet this week — be the first to claim #1 and enter for Teal Pro credits!</div>';
        return;
      }

      const rows = data.entries.map((e, i) => {
        const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `#${i + 1}`;
        const cls = `${i === 0 ? "top1" : ""} ${e.id === lastSubmittedId ? "me" : ""}`;
        const gift = e.enteredGiveaway ? ' <span title="Entered for Teal Pro giveaway">🎁</span>' : "";
        return `
          <tr class="${cls}">
            <td>${medal}</td>
            <td>${e.name}${gift}</td>
            <td><strong>${e.score.toLocaleString()}</strong></td>
            <td>${e.worldCode} · ${e.mode.toUpperCase()}</td>
            <td>X${String(e.roles).padStart(2, "0")}</td>
            <td>${Number(e.timeSec).toFixed(1)}s</td>
          </tr>`;
      }).join("");
      lbBodyEl.innerHTML = `
        <table class="lb-table">
          <thead><tr><th>Rank</th><th>Player</th><th>Score</th><th>Stage</th><th>Roles</th><th>Time</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>`;
    } catch (err) {
      lbBodyEl.innerHTML = `<div class="lb-empty">Could not reach leaderboard server (${err.message}).</div>`;
    }
  }

  function openLeaderboard() {
    phaseBeforeLb = phase;
    if (screenTitle.classList.contains("active")) lbReturnScreen = screenTitle;
    else if (screenVictory.classList.contains("active")) lbReturnScreen = screenVictory;
    else if (screenGameOver.classList.contains("active")) lbReturnScreen = screenGameOver;
    else if (screenPause.classList.contains("active")) lbReturnScreen = screenPause;
    else lbReturnScreen = null;

    if (phase === "playing") {
      phase = "paused";
      audio.stopBgm();
    }
    showScreen(screenLeaderboard);
    renderLeaderboard("weekly");
  }

  function closeLeaderboard() {
    if (lbReturnScreen) {
      showScreen(lbReturnScreen);
    } else {
      showScreen(null);
      if (phaseBeforeLb === "playing") {
        phase = "playing";
        audio.startBgm();
      }
    }
  }

  // Keep weekly countdown ticking live every second
  setInterval(() => {
    if (lbEndsAt && screenLeaderboard.classList.contains("active")) {
      const el = document.getElementById("lb-countdown");
      if (el) el.textContent = window.TealSocial.formatCountdown(lbEndsAt);
    }
  }, 1000);

  function updateWorldSelectorUI(idx) {
    currentWorldIndex = idx;
    worldChips.forEach((chip) => {
      chip.classList.toggle("selected", Number(chip.dataset.world) === idx);
    });
    const meta = window.LevelBuilder.WORLDS[idx];
    if (meta && worldDescEl) {
      worldDescEl.textContent = `${meta.code}: ${meta.desc}`;
    }
    if (phase === "title") {
      world = window.LevelBuilder.buildWorld(idx, mode);
    }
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
    const newLevel = Math.min(7, 1 + Math.floor(xp / 180));
    if (newLevel > level) {
      level = newLevel;
      addPopup(player.x + player.w / 2, player.y - 18, `LEVEL UP! LVL ${level}`, "#6ce8c6");
      spawnParticles(player.x + player.w / 2, player.y + player.h / 2, "#6ce8c6", 14, 170);
      if (level === 7) queueAchievement("MAX LEVEL · LVL 7");
    }
  }

  function startWorld(worldIdx = currentWorldIndex, keepCampaignStats = false) {
    currentWorldIndex = worldIdx;
    world = window.LevelBuilder.buildWorld(worldIdx, mode);
    checkpoint = { x: 80, y: 360 };

    const carriedShield = keepCampaignStats ? player.hasShield : false;
    player = createPlayer(checkpoint.x, checkpoint.y);
    player.hasShield = carriedShield;

    powerups = [];
    bossProjectiles = [];
    particles = [];
    jumpTrail = [];
    popups = [];
    camX = 0;

    if (!keepCampaignStats) {
      roles = 0;
      xp = 0;
      level = 1;
      stompedCount = 0;
      worldsCleared = 0;
      bossDefeatedInRun = false;
      elapsedRun = 0;
      unlockedAchievements.clear();
    }

    toastQueue = [];
    toastActiveTimer = 0;
    toastEl.classList.remove("visible");

    phase = "playing";
    showScreen(null);
    audio.worldIndex = worldIdx;
    audio.starMode = false;
    audio.bossMode = false;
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
    bossProjectiles = [];

    // Reset boss cleanly if respawning in World 1-4 before beating it
    if (world.boss && !world.boss.defeated) {
      world.boss.active = false;
      world.boss.hp = world.boss.maxHp;
      world.boss.x = 2940;
      world.boss.y = 353;
      world.boss.state = "patrol";
      world.boss.stateTimer = 1.4;
      audio.bossMode = false;
    }

    // Restore any crumbled waitlist platforms
    for (const c of world.crumbles) {
      c.state = "solid";
      c.timer = 0;
    }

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
      gameoverStatsEl.textContent = `${world.code} · Reached LVL ${level} · ${roles} Roles · ${stompedCount} Obstacles stomped.`;
      showScreen(screenGameOver);
      return;
    }

    if (fromPit) {
      player.x = checkpoint.x;
      player.y = checkpoint.y;
      player.vx = 0;
      player.vy = 0;
      player.invulnTimer = 1.8;
      for (const c of world.crumbles) {
        c.state = "solid";
        c.timer = 0;
      }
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
    for (const c of world.crumbles) {
      if (c.state !== "gone") {
        solids.push({ x: c.x, y: c.y, w: c.w, h: c.h, ref: c, kind: "crumble" });
      }
    }
    for (const cv of world.conveyors) {
      solids.push({ x: cv.x, y: cv.y, w: cv.w, h: cv.h, ref: cv, kind: "conveyor" });
    }
    for (const b of world.blocks) {
      solids.push({ x: b.x, y: b.y, w: b.size, h: b.size, ref: b, kind: "block" });
    }
    // Boss arena energy wall while boss is alive
    if (world.boss && world.boss.active && !world.boss.defeated) {
      solids.push({ x: world.boss.arenaRight, y: 0, w: 20, h: H, kind: "wall" });
      solids.push({ x: world.boss.arenaLeft - 20, y: 0, w: 20, h: H, kind: "wall" });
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

  function updateBoss(dt) {
    const boss = world.boss;
    if (!boss || boss.defeated) return;

    if (!boss.active) {
      if (player.x >= boss.triggerX) {
        boss.active = true;
        audio.bossMode = true;
        checkpoint = { x: 2350, y: 365 };
        addPopup(boss.x + boss.w / 2, boss.y - 24, "LOWBALL OFFER APPEARED!", "#ff5a5f");
        shakeTimer = 0.35;
        shakeMag = 7;
      }
      return;
    }

    if (boss.hurtTimer > 0) boss.hurtTimer = Math.max(0, boss.hurtTimer - dt);
    boss.facing = player.x < boss.x + boss.w / 2 ? -1 : 1;

    // Boss AI state machine (Patrol -> Telegraph Windup -> Heavy Leap)
    boss.stateTimer -= dt;
    if (boss.state === "patrol") {
      boss.x += boss.vx * dt;
      if (boss.x < boss.minX) {
        boss.x = boss.minX;
        boss.vx = Math.abs(boss.vx);
      } else if (boss.x > boss.maxX) {
        boss.x = boss.maxX;
        boss.vx = -Math.abs(boss.vx);
      }
      if (boss.stateTimer <= 0) {
        boss.state = "windup";
        boss.stateTimer = 0.48;
      }
    } else if (boss.state === "windup") {
      if (boss.stateTimer <= 0) {
        boss.state = "jump";
        boss.onGround = false;
        boss.vy = -560;
        // Leap generally toward the player
        const dir = player.x + player.w / 2 < boss.x + boss.w / 2 ? -1 : 1;
        boss.vx = dir * (mode === "hard" ? 210 : 170);
      }
    } else if (boss.state === "jump") {
      boss.vy = Math.min(820, boss.vy + GRAVITY * dt);
      boss.x += boss.vx * dt;
      boss.y += boss.vy * dt;
      boss.x = Math.max(boss.minX, Math.min(boss.maxX, boss.x));
      if (boss.y >= 353) {
        boss.y = 353;
        boss.vy = 0;
        boss.onGround = true;
        boss.state = "patrol";
        boss.stateTimer = mode === "hard" ? 1.25 : 1.65;
        boss.vx = boss.facing * (mode === "hard" ? 135 : 105);
        shakeTimer = 0.16;
        shakeMag = 5;
        spawnParticles(boss.x + boss.w / 2, 425, "#ffd23f", 10, 120);
      }
    }

    // Toss Lowball arc projectiles ("EXPOSURE", "PIZZA PARTY", etc.)
    boss.throwTimer -= dt;
    if (boss.throwTimer <= 0) {
      boss.throwTimer = mode === "hard" ? 1.75 : 2.35;
      const dir = player.x + player.w / 2 < boss.x + boss.w / 2 ? -1 : 1;
      const label = BOSS_PROJ_LABELS[Math.floor(Math.random() * BOSS_PROJ_LABELS.length)];
      bossProjectiles.push({
        x: boss.x + boss.w / 2 - 10,
        y: boss.y + 18,
        w: 20,
        h: 20,
        vx: dir * (165 + Math.random() * 90),
        vy: -360 - Math.random() * 80,
        label,
      });
    }

    // Update projectiles
    for (let i = bossProjectiles.length - 1; i >= 0; i--) {
      const p = bossProjectiles[i];
      p.vy += GRAVITY * 0.62 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (rectsOverlap(player, p)) {
        bossProjectiles.splice(i, 1);
        hurtPlayer(false);
        continue;
      }
      if (p.y > 425 || p.x < boss.arenaLeft - 40 || p.x > boss.arenaRight + 40) {
        spawnParticles(p.x + 10, Math.min(p.y, 420), "#ff5a5f", 5, 80);
        bossProjectiles.splice(i, 1);
      }
    }

    // Boss <-> Player collision (Head stomp deals 1 HP!)
    const bossBox = { x: boss.x + 6, y: boss.y + 2, w: boss.w - 12, h: boss.h - 4 };
    if (rectsOverlap(player, bossBox)) {
      const playerBottom = player.y + player.h;
      const stompZoneY = boss.y + 28;
      if (player.vy > 0 && playerBottom - player.vy * dt <= stompZoneY + 14) {
        if (boss.hurtTimer <= 0) {
          boss.hp -= 1;
          boss.hurtTimer = 0.75;
          player.vy = -510;
          player.jumpsLeft = mode === "easy" ? 1 : 0;
          player.scaleX = 1.2;
          player.scaleY = 0.82;
          shakeTimer = 0.24;
          shakeMag = 8;

          const hitIdx = Math.min(BOSS_HIT_LINES.length - 1, boss.maxHp - boss.hp - 1);
          addPopup(boss.x + boss.w / 2, boss.y - 16, BOSS_HIT_LINES[hitIdx], "#6ce8c6");
          spawnParticles(boss.x + boss.w / 2, boss.y + 10, "#ffd23f", 18, 210);

          if (boss.hp <= 0) {
            boss.defeated = true;
            bossDefeatedInRun = true;
            bossProjectiles = [];
            stompedCount += 1;
            roles += 10;
            addXp(300);
            audio.bossMode = false;
            audio.bossDefeat();
            queueAchievement("MAX COMP SECURED!");
            addPopup(boss.x + boss.w / 2, boss.y - 26, "LOWBALL DEFEATED! +10 ROLES", "#ffd23f");
            spawnParticles(boss.x + boss.w / 2, boss.y + boss.h / 2, "#ffd23f", 34, 260);
            spawnParticles(boss.x + boss.w / 2, boss.y + boss.h / 2, "#6ce8c6", 24, 220);
          } else {
            audio.bossHit();
          }
        } else {
          // Bounce safely during boss i-frames
          player.vy = -440;
        }
      } else if (boss.hurtTimer <= 0) {
        hurtPlayer(false);
      }
    }
  }

  function updatePlaying(dt) {
    elapsedRun += dt;

    // 1. Update moving platforms (horizontal & vertical elevators!)
    for (const mp of world.movingPlatforms) {
      const prevX = mp.x;
      const prevY = mp.y;
      if (mp.vx) {
        mp.x += mp.vx * dt;
        if (mp.x < mp.minX) {
          mp.x = mp.minX;
          mp.vx = Math.abs(mp.vx);
        } else if (mp.x > mp.maxX) {
          mp.x = mp.maxX;
          mp.vx = -Math.abs(mp.vx);
        }
      }
      if (mp.vy) {
        mp.y += mp.vy * dt;
        if (mp.y < mp.minY) {
          mp.y = mp.minY;
          mp.vy = Math.abs(mp.vy);
        } else if (mp.y > mp.maxY) {
          mp.y = mp.maxY;
          mp.vy = -Math.abs(mp.vy);
        }
      }
      if (player.ridingPlatform === mp) {
        player.x += mp.x - prevX;
        player.y += mp.y - prevY;
      }
    }

    // 2. Update crumbling WAITLIST platforms
    for (const c of world.crumbles) {
      if (c.state === "shaking") {
        c.timer -= dt;
        if (c.timer <= 0) {
          c.state = "gone";
          c.timer = 2.9;
          audio.crumble();
          spawnParticles(c.x + c.w / 2, c.y + c.h / 2, "#ffd23f", 10, 120);
        }
      } else if (c.state === "gone") {
        c.timer -= dt;
        if (c.timer <= 0) {
          c.state = "solid";
          c.timer = 0;
        }
      }
    }

    // 3. Update rhythmic Laser Gates ("5 YRS EXP")
    for (const lg of world.lasers) {
      const cycle = (time + lg.phase) % lg.period;
      lg.active = cycle < lg.onDuration;
      lg.warning = !lg.active && cycle > lg.period - 0.48;
    }

    // 4. Horizontal acceleration & conveyor push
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

    const conveyorPush = player.ridingConveyor ? player.ridingConveyor.pushSpeed : 0;

    // 5. Coyote time, jump buffering & variable jump height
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
        player.vy = DOUBLE_JUMP_VEL;
        player.jumpsLeft -= 1;
        player.scaleX = 0.82;
        player.scaleY = 1.24;
        jumpBuffer = 0;
        audio.doubleJump();
        spawnParticles(player.x + player.w / 2, player.y + player.h, "#6ce8c6", 9, 120);
      }
    }

    if (!keys.jumpHeld && player.vy < -210) {
      player.vy += GRAVITY * 1.65 * dt;
    }

    player.vy = Math.min(820, player.vy + GRAVITY * dt);

    // 6. Collisions with solids
    const solids = getSolids();

    player.x += (player.vx + conveyorPush) * dt;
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
        if (player.vx + conveyorPush > 0) {
          player.x = s.x - player.w;
          player.vx = 0;
        } else if (player.vx + conveyorPush < 0) {
          player.x = s.x + s.w;
          player.vx = 0;
        }
      }
    }

    const wasOnGround = player.onGround;
    player.onGround = false;
    player.ridingPlatform = null;
    player.ridingConveyor = null;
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
          if (s.kind === "conveyor") player.ridingConveyor = s.ref;
          if (s.kind === "crumble" && s.ref.state === "solid") {
            s.ref.state = "shaking";
            s.ref.timer = mode === "hard" ? 0.48 : 0.7;
          }
        } else if (player.vy < 0) {
          player.y = s.y + s.h;
          player.vy = 20;
          if (s.kind === "block") {
            triggerQuestionBlock(s.ref);
          }
        }
      }
    }

    player.scaleX += (1 - player.scaleX) * Math.min(1, dt * 14);
    player.scaleY += (1 - player.scaleY) * Math.min(1, dt * 14);

    player.trailCooldown -= dt;
    if (!player.onGround && player.trailCooldown <= 0) {
      jumpTrail.push({ x: player.x + player.w / 2, y: player.y + player.h / 2 + 4, life: 0.55 });
      player.trailCooldown = 0.055;
    }

    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    if (player.starTimer > 0) {
      player.starTimer = Math.max(0, player.starTimer - dt);
      if (player.starTimer === 0) audio.starMode = false;
    }

    for (const b of world.blocks) {
      if ((b.bump || 0) < 0) {
        b.bump = Math.min(0, b.bump + 75 * dt);
      }
    }

    // 7. Laser Gate hazard check
    for (const lg of world.lasers) {
      if (!lg.active) continue;
      const beamBox = { x: lg.x, y: lg.y + 10, w: 6, h: lg.h - 20 };
      if (rectsOverlap(player, beamBox)) {
        hurtPlayer(false);
      }
    }

    // 8. Referral Spring Pads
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

    // 9. Coins (Roles)
    for (const c of world.coins) {
      if (c.collected) continue;
      const cBox = { x: c.x - 10, y: c.y - 10, w: 20, h: 20 };
      if (rectsOverlap(player, cBox)) {
        c.collected = true;
        roles += 1;
        addXp(32);
        audio.coin();
        spawnParticles(c.x, c.y, "#ffd23f", 6, 95);
        if (roles === 37) queueAchievement("ROLES X37 CLUB!");
      }
    }

    // 10. Power-ups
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

    // 11. Checkpoints & Signposts
    for (const s of world.signposts) {
      if (!s.reached && player.x + player.w / 2 >= s.x - 10) {
        s.reached = true;
        checkpoint = { x: s.respawnX, y: s.respawnY };
        audio.checkpoint();
        addXp(120);
        spawnParticles(s.x, s.y - 38, "#6ce8c6", 14, 150);
        addPopup(s.x, s.y - 62, `${s.label} ✓`, "#6ce8c6");
        if (s.achievement) queueAchievement(s.achievement);
      }
    }

    // 12. Enemies (Bots, Ghosts, Flying Take-Homes, Hopping Scope Creep)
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

      if (e.type === "takehome") {
        e.y = e.baseY + Math.sin(time * 3.4 + e.phase) * 26;
      } else if (e.type === "scope") {
        e.hopTimer -= dt;
        if (e.y >= e.groundY && e.hopTimer <= 0) {
          e.vy = -385;
          e.hopTimer = mode === "hard" ? 1.15 : 1.5;
        }
        e.vy += GRAVITY * 0.85 * dt;
        e.y += e.vy * dt;
        if (e.y >= e.groundY) {
          e.y = e.groundY;
          e.vy = 0;
        }
      }

      const hoverOffset = e.type === "ghost" ? Math.sin(time * 4.2 + e.phase) * 5 : 0;
      const eBox = { x: e.x + 3, y: e.y + hoverOffset + 3, w: e.w - 6, h: e.h - 6 };

      if (rectsOverlap(player, eBox)) {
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

          const msgMap = {
            ghost: "FOLLOWED UP! +200",
            bot: "BYPASSED ATS! +150",
            takehome: "SCOPED IT DOWN! +250",
            scope: "BOUNDARIES SET! +250",
          };
          addPopup(e.x + e.w / 2, e.y - 12, msgMap[e.type] || "STOMPED! +150", "#6ce8c6");
          spawnParticles(e.x + e.w / 2, e.y + e.h / 2, e.type === "scope" ? "#b370ff" : "#ffd23f", 12, 155);

          if (e.type === "ghost") queueAchievement("GHOST BUSTER");
          if (e.type === "takehome") queueAchievement("TAKE-HOME SLAYER");
          if (e.type === "scope") queueAchievement("BOUNDARIES SET");
        } else {
          hurtPlayer(false);
        }
      }
    }

    // 13. Boss fight update (World 1-4)
    updateBoss(dt);

    // 14. Pit / Lava fall check
    if (player.y > H + 46) {
      hurtPlayer(true);
    }

    // 15. Victory Flagpole trigger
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
      const isFinal = currentWorldIndex === window.LevelBuilder.WORLDS.length - 1;
      queueAchievement(isFinal ? "CAREER QUEST COMPLETE!" : `${world.code} CLEARED!`);
      addPopup(fp.x, fp.topY - 12, isFinal ? "SIGNED OFFER!!" : "STAGE CLEAR!!", "#ffd23f");
      spawnParticles(fp.x, player.y, "#ffd23f", 24, 220);
    }
  }

  function updateFlagSlide(dt) {
    const fp = world.flagpole;
    const targetPlayerY = fp.baseY - player.h;
    const targetFlagY = fp.baseY - 44;

    if (player.y < targetPlayerY) player.y = Math.min(targetPlayerY, player.y + 185 * dt);
    if (fp.flagY < targetFlagY) fp.flagY = Math.min(targetFlagY, fp.flagY + 175 * dt);

    if (Math.random() < dt * 5) {
      const fx = fp.x - 140 + Math.random() * 260;
      const fy = 80 + Math.random() * 140;
      const cols = ["#ffd23f", "#6ce8c6", "#ff5a5f", "#f8f7f2"];
      spawnParticles(fx, fy, cols[Math.floor(Math.random() * cols.length)], 16, 175);
    }

    if (player.y >= targetPlayerY && fp.flagY >= targetFlagY) {
      phase = "victory";
      worldsCleared += 1;
      audio.victory();
      const secs = elapsedRun.toFixed(1);
      const scoreNow = currentScore();
      const hasNext = currentWorldIndex < window.LevelBuilder.WORLDS.length - 1;
      const nextMeta = hasNext ? window.LevelBuilder.WORLDS[currentWorldIndex + 1] : null;

      victoryKickerEl.textContent = hasNext
        ? `🏆 ${world.code} CLEAR · ${scoreNow.toLocaleString()} PTS`
        : `🏆 ALL 4 WORLDS CLEARED · ${scoreNow.toLocaleString()} PTS!`;
      victoryTitleEl.textContent = hasNext ? "STAGE COMPLETE!" : "OFFER SIGNED!";
      victoryTextEl.textContent = hasNext
        ? `Continue to ${nextMeta.code} (${nextMeta.title}) to stack an even bigger score — or submit now!`
        : "You crushed THE LOWBALL OFFER! Submit your score & share your 16-bit card!";

      victoryStatsEl.innerHTML = `
        <div class="stat-box"><div class="stat-label">SCORE</div><div class="stat-val">${scoreNow.toLocaleString()}</div></div>
        <div class="stat-box"><div class="stat-label">ROLES</div><div class="stat-val">X${String(roles).padStart(2, "0")}</div></div>
        <div class="stat-box"><div class="stat-label">STOMPED</div><div class="stat-val">${stompedCount}</div></div>
        <div class="stat-box"><div class="stat-label">TIME</div><div class="stat-val">${secs}s</div></div>
      `;

      btnNextWorld.dataset.action = hasNext ? "next" : "new";
      btnNextWorld.textContent = hasNext ? `▶ NEXT: ${nextMeta.shortName}` : "▶ NEW CAMPAIGN (1-1)";
      prepareScoreSubmitModal(false);
      showScreen(screenVictory);
    }
  }

  function updateEffects(dt) {
    let targetCamX = Math.max(0, Math.min(world.width - W, player.x - W * 0.34));
    // Lock camera cleanly on Boss Arena during the showdown!
    if (world.boss && world.boss.active && !world.boss.defeated) {
      targetCamX = world.boss.arenaLeft - 10;
    }
    camX += (targetCamX - camX) * Math.min(1, dt * 8.5);

    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

    for (let i = jumpTrail.length - 1; i >= 0; i--) {
      jumpTrail[i].life -= dt;
      if (jumpTrail[i].life <= 0) jumpTrail.splice(i, 1);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.vy += 420 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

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

    if (shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * shakeMag, (Math.random() - 0.5) * shakeMag);
    }

    // 1. World-Themed 16-bit Parallax Background
    window.Sprites.drawBackground(ctx, W, H, camX, time, stars, world.theme);

    ctx.save();
    ctx.translate(-Math.round(camX), 0);

    // 2. Ground Masonry Platforms
    for (const p of world.platforms) {
      if (p.x + p.w < camX - 60 || p.x > camX + W + 60) continue;
      window.Sprites.drawMasonryPlatform(ctx, p.x, p.y, p.w, p.h, p.seed, world.theme);
    }

    // 3. Moving Platforms & Elevators
    for (const mp of world.movingPlatforms) {
      window.Sprites.drawMasonryPlatform(ctx, mp.x, mp.y, mp.w, mp.h, 7, world.theme);
    }

    // 4. Crumbling WAITLIST Platforms
    for (const c of world.crumbles) {
      if (c.x + c.w < camX - 40 || c.x > camX + W + 40) continue;
      window.Sprites.drawCrumblePlatform(ctx, c, time);
    }

    // 5. LINKEDIN FEED Conveyors
    for (const cv of world.conveyors) {
      if (cv.x + cv.w < camX - 40 || cv.x > camX + W + 40) continue;
      window.Sprites.drawConveyor(ctx, cv, time);
    }

    // 6. Mario Brick & '?' Blocks
    for (const b of world.blocks) {
      if (b.x + b.size < camX - 40 || b.x > camX + W + 40) continue;
      const bump = b.bump || 0;
      if (b.kind === "question") {
        window.Sprites.drawQuestionBlock(ctx, b.x, b.y, b.size, b.used, time, bump);
      } else {
        window.Sprites.drawBrickBlock(ctx, b.x, b.y + bump, b.size, world.theme);
      }
    }

    // 7. Rhythmic Laser Gates
    for (const lg of world.lasers) {
      if (lg.x < camX - 50 || lg.x > camX + W + 50) continue;
      window.Sprites.drawLaserGate(ctx, lg, time);
    }

    // 8. Boss Arena Barrier Wall (vanishes when boss defeated!)
    if (world.boss && world.boss.active && !world.boss.defeated) {
      const bx = world.boss.arenaRight;
      ctx.fillStyle = "rgba(255, 90, 95, 0.28)";
      ctx.fillRect(bx - 4, 150, 18, 275);
      ctx.fillStyle = "#ff5a5f";
      ctx.fillRect(bx + 2, 150, 6, 275);
    }

    // 9. Referral Spring Pads
    for (const sp of world.springs) {
      window.Sprites.drawSpringPad(ctx, sp.x, sp.y, sp.w, sp.h, sp.compress);
    }

    // 10. Checkpoints & Signposts
    for (const s of world.signposts) {
      if (s.x < camX - 120 || s.x > camX + W + 120) continue;
      window.Sprites.drawSignpost(ctx, s, time);
    }

    // 11. Victory Flagpole
    window.Sprites.drawFlagpole(ctx, world.flagpole, time);

    // 12. Coins
    for (const c of world.coins) {
      if (c.collected || c.x < camX - 30 || c.x > camX + W + 30) continue;
      window.Sprites.drawCoin(ctx, c.x, c.y, time);
    }

    // 13. Power-ups
    for (const p of powerups) {
      window.Sprites.drawPowerUp(ctx, p, time);
    }

    // 14. Jump trail dots
    for (const t of jumpTrail) {
      ctx.globalAlpha = Math.max(0, t.life / 0.55) * 0.85;
      ctx.fillStyle = "#f8f7f2";
      ctx.fillRect(Math.round(t.x - 2), Math.round(t.y - 2), 4, 4);
    }
    ctx.globalAlpha = 1;

    // 15. Enemies
    for (const e of world.enemies) {
      if (!e.alive && e.squashed <= 0) continue;
      if (e.x + e.w < camX - 60 || e.x > camX + W + 60) continue;
      if (e.type === "ghost") window.Sprites.drawGhost(ctx, e, time);
      else if (e.type === "takehome") window.Sprites.drawTakeHome(ctx, e, time);
      else if (e.type === "scope") window.Sprites.drawScopeCreep(ctx, e, time);
      else window.Sprites.drawRejectBot(ctx, e, time);
    }

    // 16. Boss & Boss Projectiles
    if (world.boss) {
      window.Sprites.drawBoss(ctx, world.boss, time);
      for (const proj of bossProjectiles) {
        window.Sprites.drawBossProjectile(ctx, proj, time);
      }
    }

    // 17. Playable Teal Bird Hero
    window.Sprites.drawTealBird(ctx, player, time);

    // 18. Pixel Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // 19. Floating Action Popups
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

    // 20. Retro HUD & Boss Health Bar
    if (phase !== "title") {
      window.Sprites.drawHUD(ctx, {
        level,
        xpProgress: level >= 7 ? 1 : (xp % 180) / 180,
        hearts: player.hearts,
        maxHearts: player.maxHearts,
        roles,
        mode,
        worldCode: world.code,
        worldTitle: world.title,
        hasShield: player.hasShield,
        starTimer: player.starTimer,
        progress: player.x / world.flagpole.x,
      });
      if (world.boss) {
        window.Sprites.drawBossBar(ctx, world.boss, W);
      }
    }

    ctx.restore();
  }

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
      camX = 240 + Math.sin(time * 0.22) * 240;
    } else if (phase === "victory") {
      updateEffects(dt);
    }

    render();
    requestAnimationFrame(loop);
  }

  // Keyboard controls (ignore when typing in name/email form inputs!)
  window.addEventListener("keydown", (e) => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    const code = e.code;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(code)) {
      e.preventDefault();
    }

    if (code === "KeyM") {
      const on = audio.toggle();
      btnSound.textContent = on ? "🔊" : "🔇";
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
      startWorld(currentWorldIndex, false);
      return;
    }

    if (code === "Enter") {
      if (phase === "title") {
        startWorld(currentWorldIndex, false);
        return;
      }
      if (phase === "victory") {
        const hasNext = currentWorldIndex < window.LevelBuilder.WORLDS.length - 1;
        startWorld(hasNext ? currentWorldIndex + 1 : 0, hasNext);
        return;
      }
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

  // UI Wiring
  worldChips.forEach((chip) => {
    chip.addEventListener("click", () => updateWorldSelectorUI(Number(chip.dataset.world)));
  });

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      modeButtons.forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      mode = btn.dataset.mode;
    });
  });

  btnWorlds.addEventListener("click", () => {
    phase = "title";
    audio.stopBgm();
    updateWorldSelectorUI(currentWorldIndex);
    showScreen(screenTitle);
  });

  btnStart.addEventListener("click", () => startWorld(currentWorldIndex, false));
  btnSound.addEventListener("click", () => {
    const on = audio.toggle();
    btnSound.textContent = on ? "🔊" : "🔇";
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
  btnRestart.addEventListener("click", () => startWorld(currentWorldIndex, false));
  btnResume.addEventListener("click", () => {
    phase = "playing";
    showScreen(null);
    audio.startBgm();
  });
  btnPauseTitle.addEventListener("click", () => {
    phase = "title";
    audio.stopBgm();
    updateWorldSelectorUI(currentWorldIndex);
    showScreen(screenTitle);
  });
  btnRetryCheckpoint.addEventListener("click", () => respawnAtCheckpoint());
  btnGameOverSubmit.addEventListener("click", () => prepareScoreSubmitModal(true));
  btnRetryFull.addEventListener("click", () => startWorld(currentWorldIndex, false));

  btnLeaderboard.addEventListener("click", () => openLeaderboard());
  btnTitleLeaderboard.addEventListener("click", () => openLeaderboard());
  btnVictoryLeaderboard.addEventListener("click", () => openLeaderboard());
  btnCloseLeaderboard.addEventListener("click", () => closeLeaderboard());
  lbTabs.forEach((tab) => {
    tab.addEventListener("click", () => renderLeaderboard(tab.dataset.scope));
  });

  btnNextWorld.addEventListener("click", () => {
    const act = btnNextWorld.dataset.action;
    if (act === "retry") {
      respawnAtCheckpoint();
      return;
    }
    const hasNext = currentWorldIndex < window.LevelBuilder.WORLDS.length - 1;
    startWorld(hasNext ? currentWorldIndex + 1 : 0, hasNext);
  });
  btnPlayAgain.addEventListener("click", () => startWorld(currentWorldIndex, false));

  // Score Submit Form (Global Leaderboard + Optional Weekly Teal Pro Giveaway Email)
  scoreSubmitForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = inputPlayerName.value.trim();
    const email = inputPlayerEmail.value.trim();
    if (name.length < 2) {
      submitFeedbackEl.textContent = "Please enter a name (2–18 characters).";
      submitFeedbackEl.classList.add("err");
      return;
    }

    localStorage.setItem("teal_arcade_name", name);
    if (email) localStorage.setItem("teal_arcade_email", email);

    btnSubmitScore.disabled = true;
    btnSubmitScore.textContent = "SAVING...";
    submitFeedbackEl.textContent = "";
    submitFeedbackEl.classList.remove("err");

    try {
      const payload = {
        ...buildRunStats(),
        name,
        email,
      };
      const result = await window.TealSocial.submitScore(payload);
      lastSubmittedId = result.entry.id;
      lastRunStats = {
        ...payload,
        score: result.entry.score,
        weeklyRank: result.weeklyRank,
      };
      btnSubmitScore.textContent = "SAVED ✓";
      const giveawayNote = email
        ? " · 🎁 Entered to win Teal Pro credits!"
        : " · (Add email next time for Teal Pro giveaway!)";
      submitFeedbackEl.textContent = `🏆 Ranked #${result.weeklyRank} of ${result.totalWeekly} this week (${result.entry.score.toLocaleString()} pts)${giveawayNote}`;
      queueAchievement(result.weeklyRank === 1 ? "NEW #1 HIGH SCORE!" : "ON THE LEADERBOARD!");
    } catch (err) {
      btnSubmitScore.disabled = false;
      btnSubmitScore.textContent = "SUBMIT";
      submitFeedbackEl.textContent = err.message || "Could not submit score.";
      submitFeedbackEl.classList.add("err");
    }
  });

  // Viral Social Share Buttons
  btnShareLinkedin.addEventListener("click", () => {
    window.TealSocial.shareOnLinkedIn(lastRunStats || buildRunStats());
    submitFeedbackEl.textContent = "Opening LinkedIn (score text also copied to clipboard)!";
    submitFeedbackEl.classList.remove("err");
  });
  btnShareX.addEventListener("click", () => {
    window.TealSocial.shareOnX(lastRunStats || buildRunStats());
  });
  btnShareCopy.addEventListener("click", async () => {
    await window.TealSocial.copyShareText(lastRunStats || buildRunStats());
    btnShareCopy.textContent = "✓ COPIED!";
    setTimeout(() => { btnShareCopy.textContent = "📋 COPY SCORE"; }, 1800);
  });
  btnShareCard.addEventListener("click", () => {
    window.TealSocial.downloadScoreCard(lastRunStats || buildRunStats());
    btnShareCard.textContent = "✓ SAVED PNG!";
    setTimeout(() => { btnShareCard.textContent = "⬇ SCORE CARD PNG"; }, 1800);
  });

  // Multi-Touch Mobile Controls (supports simultaneous Run + Jump + smooth D-pad thumb sliding!)
  const activeTouches = new Map(); // pointerId -> "left" | "right" | "jump"
  const touchButtons = Array.from(document.querySelectorAll(".touch-btn"));

  function syncTouchInputs() {
    let left = false;
    let right = false;
    let jump = false;
    for (const act of activeTouches.values()) {
      if (act === "left") left = true;
      if (act === "right") right = true;
      if (act === "jump") jump = true;
    }
    keys.left = left;
    keys.right = right;
    keys.jumpHeld = jump;

    touchButtons.forEach((b) => {
      const k = b.dataset.key;
      const isPressed = (k === "left" && left) || (k === "right" && right) || (k === "jump" && jump);
      b.classList.toggle("pressed", isPressed);
    });
  }

  function dpadActionAtPoint(clientX, clientY) {
    const el = document.elementFromPoint(clientX, clientY);
    if (!el) return null;
    const btn = el.closest(".touch-btn");
    if (btn && (btn.dataset.key === "left" || btn.dataset.key === "right")) {
      return btn.dataset.key;
    }
    return null;
  }

  touchButtons.forEach((btn) => {
    const action = btn.dataset.key;
    btn.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      if (btn.setPointerCapture) {
        try { btn.setPointerCapture(ev.pointerId); } catch {}
      }
      if (action === "jump") {
        jumpBuffer = JUMP_BUFFER_TIME;
        if (navigator.vibrate) navigator.vibrate(10);
      }
      activeTouches.set(ev.pointerId, action);
      syncTouchInputs();
    });

    btn.addEventListener("pointermove", (ev) => {
      if (!activeTouches.has(ev.pointerId)) return;
      const prev = activeTouches.get(ev.pointerId);
      if (prev === "left" || prev === "right") {
        const hit = dpadActionAtPoint(ev.clientX, ev.clientY);
        if (hit && hit !== prev) {
          activeTouches.set(ev.pointerId, hit);
          syncTouchInputs();
        }
      }
    });

    const release = (ev) => {
      if (!activeTouches.has(ev.pointerId)) return;
      activeTouches.delete(ev.pointerId);
      syncTouchInputs();
    };
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", release);
  });

  window.addEventListener("blur", () => {
    keys.left = false;
    keys.right = false;
    keys.jumpHeld = false;
    activeTouches.clear();
    syncTouchInputs();
  });

  updateWorldSelectorUI(0);
  requestAnimationFrame(loop);
})();
