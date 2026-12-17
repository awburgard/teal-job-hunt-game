// Social Layer: Global Leaderboard, Weekly Teal Pro Giveaway Sign-Up & 16-Bit Shareable Score Cards
window.TealSocial = (() => {
  // Set automatically to live Railway URL for GitHub Pages cross-origin sync; empty string uses same-origin on Railway/localhost
  const PRODUCTION_API_URL = window.TEAL_LEADERBOARD_API || "https://teal-arcade-production.up.railway.app";
  const PLAY_LINK = "https://teal-arcade-production.up.railway.app";

  function getApiBase() {
    const host = window.location.hostname;
    if (host === "awburgard.github.io" || window.location.protocol === "file:") {
      return PRODUCTION_API_URL;
    }
    return "";
  }

  function computeScore({ roles, stomped, worldsCleared, bossDefeated, timeSec, mode }) {
    const base =
      roles * 100 +
      stomped * 150 +
      worldsCleared * 500 +
      (bossDefeated ? 1000 : 0) +
      (worldsCleared > 0 ? Math.max(0, Math.round((300 - timeSec) * 5)) : 0);
    return Math.round(base * (mode === "hard" ? 1.25 : 1.0));
  }

  function formatCountdown(endsAtIso) {
    const diff = Math.max(0, new Date(endsAtIso).getTime() - Date.now());
    if (diff <= 0) return "PICKING WINNER...";
    const d = Math.floor(diff / (1000 * 60 * 60 * 24));
    const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const m = Math.floor((diff / (1000 * 60)) % 60);
    const s = Math.floor((diff / 1000) % 60);
    return `${d}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
  }

  async function fetchLeaderboard(scope = "weekly") {
    const base = getApiBase();
    const res = await fetch(`${base}/api/leaderboard?scope=${encodeURIComponent(scope)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async function submitScore(payload) {
    const base = getApiBase();
    const res = await fetch(`${base}/api/scores`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  // Generate crisp 800x420 16-bit Teal Score Card PNG on an offscreen canvas
  function renderScoreCardDataUrl(stats) {
    const c = document.createElement("canvas");
    c.width = 800;
    c.height = 420;
    const ctx = c.getContext("2d");

    // Deep emerald twilight gradient
    const g = ctx.createLinearGradient(0, 0, 0, 420);
    g.addColorStop(0, "#061f1c");
    g.addColorStop(0.6, "#0c332d");
    g.addColorStop(1, "#12463d");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 800, 420);

    // Subtle stars
    for (let i = 0; i < 40; i++) {
      const x = Math.round(((Math.sin(i * 41.3) * 10000) % 1 + 1) % 1 * 780) + 10;
      const y = Math.round(((Math.cos(i * 19.7) * 10000) % 1 + 1) % 1 * 240) + 14;
      ctx.fillStyle = i % 5 === 0 ? "#ffd23f" : "rgba(248,247,242,0.65)";
      ctx.fillRect(x, y, i % 5 === 0 ? 4 : 2, i % 5 === 0 ? 4 : 2);
    }

    // Distant blocky hills
    ctx.fillStyle = "#165046";
    const cols = [90, 120, 105, 138, 112, 95, 130, 118, 98, 124, 110, 132, 102, 115];
    cols.forEach((h, i) => ctx.fillRect(i * 60, 345 - h, 62, h + 10));

    // Bottom mossy masonry strip
    ctx.fillStyle = "#081c1a";
    ctx.fillRect(0, 354, 800, 66);
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 26; col++) {
        const bx = col * 34 - (r % 2) * 17;
        const by = 362 + r * 16;
        ctx.fillStyle = (r + col) % 3 === 0 ? "#123834" : "#1e514b";
        ctx.fillRect(bx + 1, by, 31, 13);
        ctx.fillStyle = "#2c6d64";
        ctx.fillRect(bx + 1, by, 31, 2);
      }
    }
    ctx.fillStyle = "#6ce8c6";
    ctx.fillRect(0, 352, 800, 7);
    ctx.fillStyle = "#a3ffe3";
    ctx.fillRect(0, 352, 800, 2);

    // Outer arcade frame
    ctx.strokeStyle = "#6ce8c6";
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 772, 392);

    // Brand lockup top-left
    ctx.fillStyle = "#f8f7f2";
    ctx.font = '800 32px "Plus Jakarta Sans", -apple-system, sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("teal", 38, 56);

    // Pixel Teal Bird icon next to wordmark
    const bx = 112, by = 38;
    ctx.fillStyle = "#f8f7f2";
    ctx.fillRect(bx, by + 2, 24, 24);
    ctx.fillRect(bx + 20, by + 13, 9, 6);
    ctx.fillStyle = "#0b2e29";
    ctx.fillRect(bx + 5, by + 6, 12, 12);
    ctx.fillStyle = "#f8f7f2";
    ctx.fillRect(bx + 9, by + 10, 5, 5);

    // Top-right Rank / Achievement Badge
    const rankLabel = stats.weeklyRank ? `RANK #${stats.weeklyRank} THIS WEEK` : "JOB HUNTING ON EASY MODE";
    ctx.fillStyle = "rgba(7, 28, 25, 0.92)";
    ctx.fillRect(468, 34, 294, 42);
    ctx.strokeStyle = "#ffd23f";
    ctx.lineWidth = 2;
    ctx.strokeRect(468, 34, 294, 42);
    ctx.fillStyle = "#ffd23f";
    ctx.font = 'bold 11px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.fillText(`🏆 ${rankLabel}`, 615, 56);

    // Player Name & Headline
    ctx.textAlign = "left";
    ctx.fillStyle = "#6ce8c6";
    ctx.font = 'bold 13px "Press Start 2P", monospace';
    ctx.fillText(`${(stats.name || "TEAL PLAYER").toUpperCase()} · ${(stats.mode || "easy").toUpperCase()} MODE`, 38, 114);

    // Giant Gold Score
    ctx.fillStyle = "#041411";
    ctx.font = 'bold 48px "Press Start 2P", monospace';
    ctx.fillText(`${Number(stats.score || 0).toLocaleString()} PTS`, 42, 178);
    ctx.fillStyle = "#ffd23f";
    ctx.fillText(`${Number(stats.score || 0).toLocaleString()} PTS`, 38, 174);

    // 4 Stat Pills
    const cards = [
      ["STAGE", stats.worldCode || "W1-1"],
      ["LEVEL", `LVL ${stats.level || 1}`],
      ["ROLES", `X${String(stats.roles || 0).padStart(2, "0")}`],
      ["TIME", `${Number(stats.timeSec || 0).toFixed(1)}s`],
    ];
    cards.forEach(([label, val], idx) => {
      const cx = 38 + idx * 184;
      const cy = 228;
      ctx.fillStyle = "rgba(8, 33, 29, 0.9)";
      ctx.fillRect(cx, cy, 168, 72);
      ctx.strokeStyle = "rgba(108, 232, 198, 0.45)";
      ctx.lineWidth = 2;
      ctx.strokeRect(cx, cy, 168, 72);

      ctx.fillStyle = "#6ce8c6";
      ctx.font = 'bold 10px "Press Start 2P", monospace';
      ctx.textAlign = "center";
      ctx.fillText(label, cx + 84, cy + 24);
      ctx.fillStyle = "#f8f7f2";
      ctx.font = 'bold 16px "Press Start 2P", monospace';
      ctx.fillText(val, cx + 84, cy + 52);
    });

    // Footer CTA
    ctx.fillStyle = "#f8f7f2";
    ctx.font = 'bold 10px "Press Start 2P", monospace';
    ctx.textAlign = "left";
    ctx.fillText("CAN YOU BEAT MY SCORE?  PLAY FREE ->", 38, 330);
    ctx.fillStyle = "#ffd23f";
    ctx.textAlign = "right";
    ctx.fillText("teal-arcade-production.up.railway.app", 762, 330);

    return c.toDataURL("image/png");
  }

  function buildShareText(stats) {
    const rankPart = stats.weeklyRank ? ` (Ranked #${stats.weeklyRank} this week!)` : "";
    const bossPart = stats.bossDefeated ? " and defeated THE LOWBALL OFFER boss" : "";
    return `🏆 I scored ${Number(stats.score || 0).toLocaleString()} pts${rankPart} in Teal: Job Hunting on Easy Mode${bossPart}!\n\n🎮 ${stats.worldCode} (${String(stats.mode || "easy").toUpperCase()} MODE) · LVL ${stats.level} · ${stats.roles} Roles · ${Number(stats.timeSec || 0).toFixed(1)}s\n\nCan you beat my score for this week's Teal Pro credits giveaway?\n${PLAY_LINK}`;
  }

  function shareOnX(stats) {
    const text = buildShareText(stats);
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  }

  function shareOnLinkedIn(stats) {
    // LinkedIn share dialog + also copy crisp score text to clipboard so pasting takes 1 second!
    copyShareText(stats).catch(() => {});
    const url = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(buildShareText(stats))}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function copyShareText(stats) {
    const text = buildShareText(stats);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    }
    return text;
  }

  function downloadScoreCard(stats) {
    const dataUrl = renderScoreCardDataUrl(stats);
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `teal-arcade-score-${stats.score || 0}.png`;
    a.click();
  }

  return {
    computeScore,
    formatCountdown,
    fetchLeaderboard,
    submitScore,
    renderScoreCardDataUrl,
    buildShareText,
    shareOnX,
    shareOnLinkedIn,
    copyShareText,
    downloadScoreCard,
  };
})();
