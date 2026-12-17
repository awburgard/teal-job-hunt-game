// Zero-dependency Node.js 20+ Server for Teal 16-Bit Platformer
// Serves static game files + Global Leaderboard API + Weekly Teal Pro Giveaway + Resend Auto-Email + Private Admin Panel
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 8765);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "leaderboard.json");
const ROUND_DURATION_MS = Number(process.env.CONTEST_DURATION_HOURS || 168) * 60 * 60 * 1000; // Default 7 days (168h)
const PRIZE_TEXT = process.env.TEAL_PRO_PRIZE_TEXT || "1 Month of Teal Pro Credits";
const PRIZE_URL = process.env.TEAL_PRO_CREDITS_URL || "https://www.tealhq.com/pricing";
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || "";
const RESEND_API_KEY = process.env.RESEND_API_KEY || "";
const RESEND_FROM = process.env.RESEND_FROM || "Teal Arcade <arcade@tealhq.com>";
const GAME_PUBLIC_URL = process.env.GAME_PUBLIC_URL || "https://awburgard.github.io/teal-job-hunt-game/";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

// Simple in-memory IP rate limiter (max 25 score submissions per 15 min)
const rateBuckets = new Map();
function isRateLimited(ip) {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const arr = (rateBuckets.get(ip) || []).filter((ts) => now - ts < windowMs);
  if (arr.length >= 25) return true;
  arr.push(now);
  rateBuckets.set(ip, arr);
  return false;
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function createFreshRound(roundNumber = 1) {
  const now = Date.now();
  return {
    roundNumber,
    id: `week-${roundNumber}-${now}`,
    prize: PRIZE_TEXT,
    startsAt: new Date(now).toISOString(),
    endsAt: new Date(now + ROUND_DURATION_MS).toISOString(),
    status: "active",
    winner: null,
    emailStatus: null,
  };
}

function loadDB() {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const initial = {
      currentRound: createFreshRound(1),
      pastRounds: [],
      scores: [],
    };
    saveDB(initial);
    return initial;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    if (!parsed.currentRound) parsed.currentRound = createFreshRound(1);
    if (!Array.isArray(parsed.pastRounds)) parsed.pastRounds = [];
    if (!Array.isArray(parsed.scores)) parsed.scores = [];
    return parsed;
  } catch (err) {
    console.error("Failed reading DB, resetting:", err);
    const fallback = { currentRound: createFreshRound(1), pastRounds: [], scores: [] };
    saveDB(fallback);
    return fallback;
  }
}

function saveDB(db) {
  ensureDataDir();
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmp, DB_FILE);
}

let db = loadDB();

function sanitizePublicScore(entry) {
  return {
    id: entry.id,
    roundId: entry.roundId,
    name: entry.name,
    score: entry.score,
    roles: entry.roles,
    level: entry.level,
    stomped: entry.stomped,
    worldCode: entry.worldCode,
    worldsCleared: entry.worldsCleared,
    mode: entry.mode,
    timeSec: entry.timeSec,
    enteredGiveaway: Boolean(entry.email),
    createdAt: entry.createdAt,
  };
}

function sortScores(list) {
  return [...list].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.timeSec - b.timeSec;
  });
}

// Send automated winner email via Resend API when configured
async function sendWinnerEmail(winnerEntry, round) {
  if (!RESEND_API_KEY) {
    return { status: "pending_resend_key", detail: "Set RESEND_API_KEY in Railway env vars to auto-send." };
  }
  if (!winnerEntry || !winnerEntry.email) {
    return { status: "no_eligible_email", detail: "No signed-up email entries in this round." };
  }

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 560px; margin: 0 auto; background: #071e1b; color: #f8f7f2; padding: 28px; border-radius: 12px; border: 2px solid #6ce8c6;">
      <div style="font-size: 12px; letter-spacing: 1.5px; color: #ffd23f; font-weight: 700; margin-bottom: 8px;">🏆 ACHIEVEMENT UNLOCKED</div>
      <h1 style="margin: 0 0 12px; font-size: 24px; color: #f8f7f2;">You topped the Teal Arcade Leaderboard!</h1>
      <p style="color: #cde8e2; line-height: 1.6; margin: 0 0 18px;">
        Congrats <strong>${escapeHtml(winnerEntry.name)}</strong>! You finished <strong>#1</strong> in Weekly Round #${round.roundNumber} of <em>Teal: Job Hunting on Easy Mode</em> with a score of <strong style="color:#ffd23f;">${winnerEntry.score.toLocaleString()} pts</strong> (${winnerEntry.roles} Roles · ${winnerEntry.worldCode}).
      </p>
      <div style="background: #0d322c; border: 1px solid #2c6d64; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
        <div style="font-size: 13px; color: #6ce8c6; font-weight: 700; margin-bottom: 6px;">YOUR PRIZE</div>
        <div style="font-size: 18px; font-weight: 800; color: #ffd23f;">${escapeHtml(round.prize)}</div>
        <p style="margin: 8px 0 0; font-size: 13px; color: #cde8e2;">
          Sign up or log into Teal with this email address (<strong>${escapeHtml(winnerEntry.email)}</strong>) and reply to this email or claim via the link below so our team can apply your credits!
        </p>
      </div>
      <a href="${PRIZE_URL}" style="display: inline-block; background: #ffd23f; color: #0a221e; font-weight: 800; text-decoration: none; padding: 12px 22px; border-radius: 6px;">Claim Teal Pro Credits →</a>
      <p style="margin-top: 22px; font-size: 12px; color: #8cb8af;">
        Want to defend your crown in Round #${round.roundNumber + 1}? Play again at <a href="${GAME_PUBLIC_URL}" style="color:#6ce8c6;">${GAME_PUBLIC_URL}</a>.
      </p>
    </div>
  `;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: RESEND_FROM,
        to: [winnerEntry.email],
        subject: `🏆 You won ${round.prize} on the Teal Arcade Leaderboard!`,
        html,
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { status: "error", detail: body.message || `HTTP ${res.status}` };
    }
    return { status: "sent", id: body.id || null, sentAt: new Date().toISOString() };
  } catch (err) {
    return { status: "error", detail: err.message };
  }
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function finalizeCurrentRoundIfEnded(force = false) {
  const round = db.currentRound;
  if (!round) return null;
  const endsMs = new Date(round.endsAt).getTime();
  if (!force && Date.now() < endsMs) return null;

  const roundScores = sortScores(db.scores.filter((s) => s.roundId === round.id));
  const eligibleWinner = roundScores.find((s) => Boolean(s.email)) || null;
  const overallTop = roundScores[0] || null;

  const emailResult = eligibleWinner
    ? await sendWinnerEmail(eligibleWinner, round)
    : { status: "no_eligible_email", detail: "No players submitted an email in this round." };

  const archived = {
    ...round,
    status: "completed",
    completedAt: new Date().toISOString(),
    totalEntries: roundScores.length,
    topOverall: overallTop ? sanitizePublicScore(overallTop) : null,
    winner: eligibleWinner ? sanitizePublicScore(eligibleWinner) : null,
    winnerEmailPrivate: eligibleWinner ? eligibleWinner.email : null,
    emailStatus: emailResult,
  };

  db.pastRounds.unshift(archived);
  db.pastRounds = db.pastRounds.slice(0, 24);
  db.currentRound = createFreshRound((round.roundNumber || 1) + 1);
  saveDB(db);
  console.log(`[Giveaway] Finalized Round #${archived.roundNumber}. Email status:`, emailResult);
  return archived;
}

// Check contest expiration every 60 seconds
setInterval(() => {
  finalizeCurrentRoundIfEnded(false).catch((err) => console.error("Round check error:", err));
}, 60 * 1000);

function setCors(req, res) {
  const origin = req.headers.origin || "*";
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Admin-Token");
}

function sendJson(req, res, statusCode, payload) {
  setCors(req, res);
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 32 * 1024) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function isAdminAuthorized(req, urlObj) {
  if (!ADMIN_TOKEN) return false;
  const headerToken = req.headers["x-admin-token"] || (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const queryToken = urlObj.searchParams.get("token") || "";
  const candidate = headerToken || queryToken;
  if (!candidate || candidate.length !== ADMIN_TOKEN.length) return false;
  return crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(ADMIN_TOKEN));
}

function renderAdminHtml(token) {
  const safeToken = escapeHtml(token);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Teal Arcade · Giveaway Admin</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: #061c19; color: #f8f7f2; margin: 0; padding: 28px; }
    .wrap { max-width: 960px; margin: 0 auto; }
    h1 { color: #ffd23f; margin: 0 0 8px; }
    .card { background: #0b2c27; border: 1px solid #2b6e63; border-radius: 10px; padding: 18px; margin-bottom: 18px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid rgba(108,232,198,0.16); }
    th { color: #6ce8c6; }
    button { background: #ffd23f; color: #09211d; border: none; padding: 9px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; margin-right: 8px; }
    button.sec { background: #144a42; color: #f8f7f2; border: 1px solid #6ce8c6; }
    .pill { display: inline-block; padding: 3px 8px; border-radius: 4px; font-size: 11px; background: #144a42; color: #6ce8c6; }
    .warn { color: #ffd23f; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>🏆 Teal Arcade · Giveaway Admin</h1>
    <p id="meta">Loading contest state...</p>
    <div class="card">
      <button onclick="downloadCsv()">⬇ Export Sign-Ups CSV</button>
      <button class="sec" onclick="finalizeRound()">🏁 End Current Round &amp; Pick Winner Now</button>
      <span id="action-msg" style="margin-left:10px;color:#6ce8c6;"></span>
    </div>
    <div class="card">
      <h2 style="margin-top:0;color:#6ce8c6;">Current Round Entries (with Private Emails)</h2>
      <div id="entries"></div>
    </div>
    <div class="card">
      <h2 style="margin-top:0;color:#6ce8c6;">Past Winners &amp; Email Status</h2>
      <div id="history"></div>
    </div>
  </div>
  <script>
    const TOKEN = "${safeToken}";
    let latestData = null;

    async function load() {
      const res = await fetch("/api/admin/overview?token=" + encodeURIComponent(TOKEN));
      const data = await res.json();
      latestData = data;
      document.getElementById("meta").innerHTML =
        "Round <strong>#" + data.currentRound.roundNumber + "</strong> · Prize: <strong>" + data.currentRound.prize +
        "</strong> · Ends: <strong>" + new Date(data.currentRound.endsAt).toLocaleString() +
        "</strong> · Resend Auto-Email: <span class='pill'>" + (data.resendConfigured ? "CONFIGURED ✓" : "NOT SET (add RESEND_API_KEY)") + "</span>";

      const rows = data.currentEntries.map((e, i) =>
        "<tr><td>#" + (i + 1) + "</td><td><strong>" + e.name + "</strong></td><td>" + e.score.toLocaleString() +
        "</td><td>" + e.worldCode + " (" + e.mode + ")</td><td>" + (e.email || "<span style='opacity:0.45'>—</span>") +
        "</td><td>" + new Date(e.createdAt).toLocaleString() + "</td></tr>"
      ).join("");
      document.getElementById("entries").innerHTML = rows
        ? "<table><thead><tr><th>Rank</th><th>Player</th><th>Score</th><th>Stage</th><th>Email</th><th>Time</th></tr></thead><tbody>" + rows + "</tbody></table>"
        : "<p>No entries yet in this round.</p>";

      const hRows = data.pastRounds.map(r =>
        "<tr><td>#" + r.roundNumber + "</td><td>" + (r.winner ? r.winner.name + " (" + r.winner.score.toLocaleString() + ")" : "None") +
        "</td><td>" + (r.winnerEmailPrivate || "—") + "</td><td>" + JSON.stringify(r.emailStatus) + "</td></tr>"
      ).join("");
      document.getElementById("history").innerHTML = hRows
        ? "<table><thead><tr><th>Round</th><th>Winner</th><th>Winner Email</th><th>Email Status</th></tr></thead><tbody>" + hRows + "</tbody></table>"
        : "<p>No completed rounds yet.</p>";
    }

    async function finalizeRound() {
      if (!confirm("End the current round now, pick the #1 signed-up winner, and trigger the winner email?")) return;
      const res = await fetch("/api/admin/finalize-round?token=" + encodeURIComponent(TOKEN), { method: "POST" });
      const data = await res.json();
      document.getElementById("action-msg").textContent = "Finalized Round #" + data.archived.roundNumber + " (" + (data.archived.emailStatus?.status || "done") + ")";
      load();
    }

    function downloadCsv() {
      if (!latestData) return;
      const header = ["rank,name,email,score,roles,level,world,mode,timeSec,createdAt"];
      latestData.currentEntries.forEach((e, i) => {
        if (!e.email) return;
        header.push([i + 1, JSON.stringify(e.name), JSON.stringify(e.email), e.score, e.roles, e.level, e.worldCode, e.mode, e.timeSec, e.createdAt].join(","));
      });
      const blob = new Blob([header.join("\\n")], { type: "text/csv" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "teal-arcade-giveaway-entries.csv";
      a.click();
    }

    load();
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = urlObj.pathname;

  if (req.method === "OPTIONS") {
    setCors(req, res);
    res.writeHead(204);
    res.end();
    return;
  }

  // Healthcheck
  if (pathname === "/api/health") {
    return sendJson(req, res, 200, {
      ok: true,
      roundNumber: db.currentRound.roundNumber,
      endsAt: db.currentRound.endsAt,
      totalScores: db.scores.length,
      resendConfigured: Boolean(RESEND_API_KEY),
    });
  }

  // GET /api/leaderboard?scope=weekly|alltime
  if (pathname === "/api/leaderboard" && req.method === "GET") {
    await finalizeCurrentRoundIfEnded(false);
    const scope = urlObj.searchParams.get("scope") === "alltime" ? "alltime" : "weekly";
    const filtered = scope === "weekly"
      ? db.scores.filter((s) => s.roundId === db.currentRound.id)
      : db.scores;

    const sorted = sortScores(filtered).slice(0, 25).map(sanitizePublicScore);
    const pastWinners = db.pastRounds.slice(0, 6).map((r) => ({
      roundNumber: r.roundNumber,
      prize: r.prize,
      completedAt: r.completedAt,
      winner: r.winner || r.topOverall,
    }));

    return sendJson(req, res, 200, {
      scope,
      round: {
        roundNumber: db.currentRound.roundNumber,
        id: db.currentRound.id,
        prize: db.currentRound.prize,
        startsAt: db.currentRound.startsAt,
        endsAt: db.currentRound.endsAt,
        serverNow: new Date().toISOString(),
      },
      totalEntriesInScope: filtered.length,
      entries: sorted,
      pastWinners,
    });
  }

  // POST /api/scores
  if (pathname === "/api/scores" && req.method === "POST") {
    await finalizeCurrentRoundIfEnded(false);
    const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim();
    if (isRateLimited(ip)) {
      return sendJson(req, res, 429, { error: "Too many submissions — take a quick coffee break!" });
    }

    try {
      const body = await readBody(req);
      const cleanName = String(body.name || "").trim().replace(/[^a-zA-Z0-9 _.-]/g, "").slice(0, 18);
      if (cleanName.length < 2) {
        return sendJson(req, res, 400, { error: "Please enter a display name (2–18 characters)." });
      }

      const rawEmail = String(body.email || "").trim().toLowerCase();
      let cleanEmail = null;
      if (rawEmail) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) || rawEmail.length > 120) {
          return sendJson(req, res, 400, { error: "Please enter a valid email address (or leave it blank)." });
        }
        cleanEmail = rawEmail;
      }

      const roles = Math.max(0, Math.min(400, Math.floor(Number(body.roles) || 0)));
      const level = Math.max(1, Math.min(7, Math.floor(Number(body.level) || 1)));
      const stomped = Math.max(0, Math.min(120, Math.floor(Number(body.stomped) || 0)));
      const worldsCleared = Math.max(0, Math.min(4, Math.floor(Number(body.worldsCleared) || 0)));
      const bossDefeated = Boolean(body.bossDefeated);
      const timeSec = Math.max(1, Math.min(3600, Number(body.timeSec) || 60));
      const mode = body.mode === "hard" ? "hard" : "easy";
      const validWorlds = ["W1-1", "W1-2", "W1-3", "W1-4"];
      const worldCode = validWorlds.includes(body.worldCode) ? body.worldCode : "W1-1";

      // Server-side authoritative score computation (prevents trivial client score tampering!)
      const baseScore =
        roles * 100 +
        stomped * 150 +
        worldsCleared * 500 +
        (bossDefeated ? 1000 : 0) +
        (worldsCleared > 0 ? Math.max(0, Math.round((300 - timeSec) * 5)) : 0);
      const finalScore = Math.round(baseScore * (mode === "hard" ? 1.25 : 1.0));

      const entry = {
        id: crypto.randomBytes(6).toString("hex"),
        roundId: db.currentRound.id,
        name: cleanName,
        email: cleanEmail,
        score: finalScore,
        roles,
        level,
        stomped,
        worldsCleared,
        bossDefeated,
        worldCode,
        mode,
        timeSec: Number(timeSec.toFixed(1)),
        createdAt: new Date().toISOString(),
      };

      db.scores.push(entry);
      // Keep DB lean (retain top 500 entries)
      if (db.scores.length > 500) {
        const currentIds = new Set(db.scores.filter((s) => s.roundId === db.currentRound.id).map((s) => s.id));
        const keptCurrent = db.scores.filter((s) => currentIds.has(s.id));
        const keptOld = sortScores(db.scores.filter((s) => !currentIds.has(s.id))).slice(0, 250);
        db.scores = [...keptCurrent, ...keptOld];
      }
      saveDB(db);

      const weeklySorted = sortScores(db.scores.filter((s) => s.roundId === db.currentRound.id));
      const weeklyRank = weeklySorted.findIndex((s) => s.id === entry.id) + 1;
      const allTimeSorted = sortScores(db.scores);
      const allTimeRank = allTimeSorted.findIndex((s) => s.id === entry.id) + 1;

      return sendJson(req, res, 201, {
        entry: sanitizePublicScore(entry),
        weeklyRank,
        totalWeekly: weeklySorted.length,
        allTimeRank,
        totalAllTime: allTimeSorted.length,
        round: {
          roundNumber: db.currentRound.roundNumber,
          prize: db.currentRound.prize,
          endsAt: db.currentRound.endsAt,
        },
      });
    } catch (err) {
      return sendJson(req, res, 400, { error: err.message || "Bad request" });
    }
  }

  // Private Admin Dashboard & API
  if (pathname === "/admin" && req.method === "GET") {
    if (!isAdminAuthorized(req, urlObj)) {
      res.writeHead(401, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Unauthorized — pass ?token=<ADMIN_TOKEN>.");
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(renderAdminHtml(urlObj.searchParams.get("token") || ""));
    return;
  }

  if (pathname === "/api/admin/overview" && req.method === "GET") {
    if (!isAdminAuthorized(req, urlObj)) {
      return sendJson(req, res, 401, { error: "Unauthorized" });
    }
    const currentEntries = sortScores(db.scores.filter((s) => s.roundId === db.currentRound.id));
    return sendJson(req, res, 200, {
      currentRound: db.currentRound,
      currentEntries,
      pastRounds: db.pastRounds,
      resendConfigured: Boolean(RESEND_API_KEY),
    });
  }

  if (pathname === "/api/admin/finalize-round" && req.method === "POST") {
    if (!isAdminAuthorized(req, urlObj)) {
      return sendJson(req, res, 401, { error: "Unauthorized" });
    }
    const archived = await finalizeCurrentRoundIfEnded(true);
    return sendJson(req, res, 200, { ok: true, archived, nextRound: db.currentRound });
  }

  // Static game file serving
  let relPath = pathname === "/" ? "/index.html" : pathname;
  relPath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, "");
  const fullPath = path.join(__dirname, relPath);

  // Prevent serving server.js, data/, or hidden files
  if (
    relPath.startsWith("/data") ||
    relPath === "/server.js" ||
    relPath === "/package.json" ||
    path.basename(fullPath).startsWith(".")
  ) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  fs.stat(fullPath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not found");
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    fs.createReadStream(fullPath).pipe(res);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Teal Arcade server running on http://0.0.0.0:${PORT}`);
  console.log(`Data dir: ${DATA_DIR} | Resend auto-email: ${RESEND_API_KEY ? "ENABLED" : "WAITING FOR RESEND_API_KEY"}`);
});
