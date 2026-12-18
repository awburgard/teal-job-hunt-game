// Zero-dependency Node.js 20+ Server for Teal 16-Bit Platformer (level-up.tealhq.com)
// Serves static game files + Global Leaderboard API + Weekly Teal Pro Giveaway + Postmark Themed Emailer + Private Admin Panel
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
const POSTMARK_SERVER_TOKEN = process.env.POSTMARK_SERVER_TOKEN || "";
const POSTMARK_FROM = process.env.POSTMARK_FROM || "Teal Arcade <arcade@tealhq.com>";
const POSTMARK_MESSAGE_STREAM = process.env.POSTMARK_MESSAGE_STREAM || "outbound";
const GAME_PUBLIC_URL = process.env.GAME_PUBLIC_URL || "https://level-up.tealhq.com";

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

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Retro 16-Bit Teal Arcade Themed HTML Email (table-based inline styles for Gmail / Apple Mail / Outlook)
function buildWinnerEmailHtml(winnerEntry, round) {
  const playerName = escapeHtml(winnerEntry.name || "Champion");
  const playerEmail = escapeHtml(winnerEntry.email || "you@example.com");
  const scoreFormatted = Number(winnerEntry.score || 0).toLocaleString();
  const rolesFormatted = `X${String(winnerEntry.roles || 0).padStart(2, "0")}`;
  const timeFormatted = `${Number(winnerEntry.timeSec || 0).toFixed(1)}s`;
  const levelFormatted = `LVL ${winnerEntry.level || 7}`;
  const modeLabel = (winnerEntry.mode || "easy").toUpperCase();
  const prize = escapeHtml(round.prize || PRIZE_TEXT);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Achievement Unlocked: #1 High Score on Teal Arcade!</title>
</head>
<body style="margin:0;padding:0;background-color:#041412;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f8f7f2;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#041412;padding:28px 14px;">
    <tr>
      <td align="center">
        <!-- Main 16-Bit Arcade Frame -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#071f1c;border:3px solid #6ce8c6;border-radius:12px;overflow:hidden;">

          <!-- Top Header Bar -->
          <tr>
            <td style="background-color:#0a2d28;padding:20px 28px;border-bottom:2px solid #1e514b;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="left" style="vertical-align:middle;">
                    <span style="font-size:26px;font-weight:800;letter-spacing:-1px;color:#f8f7f2;">teal</span>
                    <span style="display:inline-block;margin-left:8px;font-family:Georgia,serif;font-style:italic;font-size:14px;color:#6ce8c6;">Your career companion.</span>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span style="display:inline-block;padding:5px 10px;background-color:#061a17;border:1px solid #ffd23f;border-radius:4px;font-family:'Courier New',Courier,monospace;font-size:11px;font-weight:700;letter-spacing:1px;color:#ffd23f;">
                      ROUND #${round.roundNumber} WINNER
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Golden Achievement Unlocked Banner -->
          <tr>
            <td style="padding:28px 28px 18px;text-align:center;background:linear-gradient(180deg,#0b312b 0%,#071f1c 100%);">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:0 auto 18px;background-color:#071b18;border:2px solid #ffd23f;border-radius:6px;">
                <tr>
                  <td style="padding:10px 18px;font-family:'Courier New',Courier,monospace;">
                    <div style="font-size:11px;font-weight:700;letter-spacing:1.5px;color:#ffd23f;margin-bottom:3px;">🏆 ACHIEVEMENT UNLOCKED</div>
                    <div style="font-size:14px;font-weight:800;letter-spacing:1px;color:#f8f7f2;">#1 LEADERBOARD CHAMPION</div>
                  </td>
                </tr>
              </table>

              <h1 style="margin:0 0 10px;font-size:28px;line-height:1.25;font-weight:800;color:#f8f7f2;">
                JOB HUNTING ON <span style="color:#ffd23f;">EASY MODE.</span>
              </h1>
              <p style="margin:0;font-size:15px;line-height:1.6;color:#cde8e2;">
                Way to go, <strong style="color:#f8f7f2;">${playerName}</strong>! You crushed the competition, cleared the Ghosted chasm, and finished <strong style="color:#ffd23f;">#1 overall</strong> in Round #${round.roundNumber} of Teal Arcade.
              </p>
            </td>
          </tr>

          <!-- Retro 16-Bit Score Card Block -->
          <tr>
            <td style="padding:8px 28px 20px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0a2a25;border:2px solid #2c6d64;border-radius:8px;">
                <tr>
                  <td colspan="4" style="padding:14px 16px 10px;text-align:center;border-bottom:1px solid #1a4d46;">
                    <div style="font-family:'Courier New',Courier,monospace;font-size:11px;letter-spacing:1.5px;color:#6ce8c6;margin-bottom:4px;">WINNING HIGH SCORE (${modeLabel} MODE)</div>
                    <div style="font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:800;color:#ffd23f;letter-spacing:1px;">${scoreFormatted} PTS</div>
                  </td>
                </tr>
                <tr>
                  <td width="25%" align="center" style="padding:12px 6px;border-right:1px solid #1a4d46;">
                    <div style="font-family:'Courier New',Courier,monospace;font-size:10px;color:#6ce8c6;margin-bottom:4px;">STAGE</div>
                    <div style="font-family:'Courier New',Courier,monospace;font-size:14px;font-weight:700;color:#f8f7f2;">${escapeHtml(winnerEntry.worldCode || "W1-4")}</div>
                  </td>
                  <td width="25%" align="center" style="padding:12px 6px;border-right:1px solid #1a4d46;">
                    <div style="font-family:'Courier New',Courier,monospace;font-size:10px;color:#6ce8c6;margin-bottom:4px;">LEVEL</div>
                    <div style="font-family:'Courier New',Courier,monospace;font-size:14px;font-weight:700;color:#f8f7f2;">${levelFormatted}</div>
                  </td>
                  <td width="25%" align="center" style="padding:12px 6px;border-right:1px solid #1a4d46;">
                    <div style="font-family:'Courier New',Courier,monospace;font-size:10px;color:#6ce8c6;margin-bottom:4px;">ROLES</div>
                    <div style="font-family:'Courier New',Courier,monospace;font-size:14px;font-weight:700;color:#ffd23f;">${rolesFormatted}</div>
                  </td>
                  <td width="25%" align="center" style="padding:12px 6px;">
                    <div style="font-family:'Courier New',Courier,monospace;font-size:10px;color:#6ce8c6;margin-bottom:4px;">TIME</div>
                    <div style="font-family:'Courier New',Courier,monospace;font-size:14px;font-weight:700;color:#f8f7f2;">${timeFormatted}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Prize Claim Box -->
          <tr>
            <td style="padding:0 28px 26px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0e3832;border:2px solid #ffd23f;border-radius:8px;">
                <tr>
                  <td style="padding:20px 22px;text-align:center;">
                    <div style="font-family:'Courier New',Courier,monospace;font-size:11px;font-weight:700;letter-spacing:1.4px;color:#6ce8c6;margin-bottom:6px;">🎁 YOUR PRIZE UNLOCKED</div>
                    <div style="font-size:21px;font-weight:800;color:#ffd23f;margin-bottom:10px;">${prize}</div>
                    <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#d6f0ea;">
                      Sign up or log into Teal using <strong style="color:#f8f7f2;">${playerEmail}</strong>, then hit reply to this email (or click below) so our team can apply your extra Teal Pro credits right to your account.
                    </p>
                    <a href="${PRIZE_URL}" style="display:inline-block;padding:13px 26px;background-color:#ffd23f;color:#0a211d;font-family:'Courier New',Courier,monospace;font-size:13px;font-weight:800;letter-spacing:0.6px;text-decoration:none;border-radius:6px;border-bottom:3px solid #a87100;">
                      ▶ CLAIM TEAL PRO CREDITS
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Pixel Grass Accent Strip -->
          <tr>
            <td style="height:6px;background-color:#6ce8c6;font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#061a17;padding:18px 28px;text-align:center;">
              <p style="margin:0 0 8px;font-size:13px;color:#9dc8bf;">
                Think you can defend your crown in Round #${round.roundNumber + 1}?
              </p>
              <p style="margin:0 0 12px;">
                <a href="${GAME_PUBLIC_URL}" style="color:#ffd23f;font-weight:700;text-decoration:none;font-size:13px;">Play again at ${escapeHtml(GAME_PUBLIC_URL.replace(/^https?:\/\//, ""))} →</a>
              </p>
              <p style="margin:0;font-size:11px;color:#5e8c84;">
                You received this email because you entered your email on the Teal Arcade weekly leaderboard giveaway.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildWinnerEmailText(winnerEntry, round) {
  return [
    `ACHIEVEMENT UNLOCKED: #1 LEADERBOARD CHAMPION (Round #${round.roundNumber})`,
    ``,
    `Congrats ${winnerEntry.name}!`,
    `You finished #1 in Teal: Job Hunting on Easy Mode with ${Number(winnerEntry.score || 0).toLocaleString()} PTS (${winnerEntry.worldCode} · LVL ${winnerEntry.level} · X${String(winnerEntry.roles || 0).padStart(2, "0")} Roles · ${Number(winnerEntry.timeSec || 0).toFixed(1)}s).`,
    ``,
    `YOUR PRIZE: ${round.prize || PRIZE_TEXT}`,
    `Sign up or log into Teal with ${winnerEntry.email} and claim your Teal Pro credits here:`,
    PRIZE_URL,
    ``,
    `Defend your crown in Round #${round.roundNumber + 1}: ${GAME_PUBLIC_URL}`,
  ].join("\n");
}

// Send automated winner email via Postmark API
async function sendWinnerEmail(winnerEntry, round, subjectOverride = null) {
  if (!POSTMARK_SERVER_TOKEN) {
    return {
      status: "pending_postmark_token",
      detail: "Set POSTMARK_SERVER_TOKEN in Railway env vars to enable automatic Postmark delivery.",
    };
  }
  if (!winnerEntry || !winnerEntry.email) {
    return { status: "no_eligible_email", detail: "No signed-up email entries in this round." };
  }

  const subject = subjectOverride || `🏆 Achievement Unlocked: You won ${round.prize} on Teal Arcade!`;
  const htmlBody = buildWinnerEmailHtml(winnerEntry, round);
  const textBody = buildWinnerEmailText(winnerEntry, round);

  try {
    const res = await fetch("https://api.postmarkapp.com/email", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Postmark-Server-Token": POSTMARK_SERVER_TOKEN,
      },
      body: JSON.stringify({
        From: POSTMARK_FROM,
        To: winnerEntry.email,
        Subject: subject,
        HtmlBody: htmlBody,
        TextBody: textBody,
        MessageStream: POSTMARK_MESSAGE_STREAM,
        Tag: "teal-arcade-winner",
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { status: "error", detail: body.Message || `HTTP ${res.status}`, code: body.ErrorCode || null };
    }
    return { status: "sent", provider: "postmark", messageId: body.MessageID || null, sentAt: new Date().toISOString() };
  } catch (err) {
    return { status: "error", detail: err.message };
  }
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
  console.log(`[Giveaway] Finalized Round #${archived.roundNumber}. Postmark status:`, emailResult);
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
    button, a.btn { display: inline-block; background: #ffd23f; color: #09211d; border: none; padding: 9px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; margin: 4px 8px 4px 0; text-decoration: none; font-size: 13px; }
    button.sec, a.btn.sec { background: #144a42; color: #f8f7f2; border: 1px solid #6ce8c6; }
    button.danger { background: #781d29; color: #fff; border: 1px solid #ff5a5f; }
    input { background: #061b18; border: 1px solid #2b6e63; color: #f8f7f2; padding: 8px 10px; border-radius: 6px; width: 250px; margin-right: 6px; }
    .pill { display: inline-block; padding: 3px 8px; border-radius: 4px; font-size: 11px; background: #144a42; color: #6ce8c6; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>🏆 Teal Arcade · Giveaway Admin</h1>
    <p id="meta">Loading contest state...</p>
    <div class="card">
      <button onclick="downloadCsv()">⬇ Export Sign-Ups CSV</button>
      <a class="btn sec" href="/admin/email-preview?token=${safeToken}" target="_blank">👁 Preview Themed Email</a>
      <button class="sec" onclick="finalizeRound()">🏁 End Round &amp; Email Winner Now</button>
      <button class="danger" onclick="resetLeaderboard()">🗑 Clear Leaderboard</button>
      <div style="margin-top:12px;">
        <input id="test-email-input" type="email" placeholder="you@tealhq.com (send Postmark test)" />
        <button class="sec" onclick="sendTestEmail()">✉ Send Test Email via Postmark</button>
      </div>
      <div id="action-msg" style="margin-top:10px;color:#6ce8c6;font-size:13px;"></div>
    </div>
    <div class="card">
      <h2 style="margin-top:0;color:#6ce8c6;">Current Round Entries (with Private Emails)</h2>
      <div id="entries"></div>
    </div>
    <div class="card">
      <h2 style="margin-top:0;color:#6ce8c6;">Past Winners &amp; Postmark Delivery Log</h2>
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
        "</strong> · Postmark: <span class='pill'>" + (data.postmarkConfigured ? "CONFIGURED ✓ (" + data.postmarkFrom + ")" : "NOT SET (add POSTMARK_SERVER_TOKEN)") + "</span>";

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
        ? "<table><thead><tr><th>Round</th><th>Winner</th><th>Winner Email</th><th>Postmark Status</th></tr></thead><tbody>" + hRows + "</tbody></table>"
        : "<p>No completed rounds yet.</p>";
    }

    async function finalizeRound() {
      if (!confirm("End the current round now, pick the #1 signed-up winner, and trigger the Postmark winner email?")) return;
      const res = await fetch("/api/admin/finalize-round?token=" + encodeURIComponent(TOKEN), { method: "POST" });
      const data = await res.json();
      document.getElementById("action-msg").textContent = "Finalized Round #" + data.archived.roundNumber + " (" + JSON.stringify(data.archived.emailStatus) + ")";
      load();
    }

    async function resetLeaderboard() {
      if (!confirm("Clear ALL scores and past rounds and start a fresh Round #1?")) return;
      const res = await fetch("/api/admin/reset-leaderboard?token=" + encodeURIComponent(TOKEN), { method: "POST" });
      const data = await res.json();
      document.getElementById("action-msg").textContent = data.ok ? "Leaderboard cleared! Fresh Round #1 started." : "Error resetting.";
      load();
    }

    async function sendTestEmail() {
      const to = document.getElementById("test-email-input").value.trim();
      if (!to) return alert("Enter an email address first.");
      const res = await fetch("/api/admin/test-email?token=" + encodeURIComponent(TOKEN), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to })
      });
      const data = await res.json();
      document.getElementById("action-msg").textContent = "Postmark result: " + JSON.stringify(data.result);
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
      postmarkConfigured: Boolean(POSTMARK_SERVER_TOKEN),
      postmarkFrom: POSTMARK_FROM,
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

  // Private Admin Dashboard & APIs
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

  // Live HTML preview of the themed Postmark Winner Email!
  if (pathname === "/admin/email-preview" && req.method === "GET") {
    if (!isAdminAuthorized(req, urlObj)) {
      res.writeHead(401, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Unauthorized — pass ?token=<ADMIN_TOKEN>.");
      return;
    }
    const sampleWinner = {
      name: "TealChamp",
      email: "winner@tealhq.com",
      score: 21750,
      roles: 148,
      level: 7,
      worldCode: "W1-4",
      mode: "easy",
      timeSec: 138.8,
    };
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(buildWinnerEmailHtml(sampleWinner, db.currentRound));
    return;
  }

  if (pathname === "/api/admin/overview" && req.method === "GET") {
    if (!isAdminAuthorized(req, urlObj)) return sendJson(req, res, 401, { error: "Unauthorized" });
    const currentEntries = sortScores(db.scores.filter((s) => s.roundId === db.currentRound.id));
    return sendJson(req, res, 200, {
      currentRound: db.currentRound,
      currentEntries,
      pastRounds: db.pastRounds,
      postmarkConfigured: Boolean(POSTMARK_SERVER_TOKEN),
      postmarkFrom: POSTMARK_FROM,
    });
  }

  if (pathname === "/api/admin/finalize-round" && req.method === "POST") {
    if (!isAdminAuthorized(req, urlObj)) return sendJson(req, res, 401, { error: "Unauthorized" });
    const archived = await finalizeCurrentRoundIfEnded(true);
    return sendJson(req, res, 200, { ok: true, archived, nextRound: db.currentRound });
  }

  if (pathname === "/api/admin/reset-leaderboard" && req.method === "POST") {
    if (!isAdminAuthorized(req, urlObj)) return sendJson(req, res, 401, { error: "Unauthorized" });
    db = {
      currentRound: createFreshRound(1),
      pastRounds: [],
      scores: [],
    };
    saveDB(db);
    console.log("[Admin] Leaderboard & rounds reset to clean Round #1.");
    return sendJson(req, res, 200, { ok: true, currentRound: db.currentRound, totalScores: 0 });
  }

  if (pathname === "/api/admin/test-email" && req.method === "POST") {
    if (!isAdminAuthorized(req, urlObj)) return sendJson(req, res, 401, { error: "Unauthorized" });
    try {
      const body = await readBody(req);
      const to = String(body.to || "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
        return sendJson(req, res, 400, { error: "Valid 'to' email address is required." });
      }
      const sampleWinner = {
        name: "TealChamp",
        email: to,
        score: 21750,
        roles: 148,
        level: 7,
        worldCode: "W1-4",
        mode: "easy",
        timeSec: 138.8,
      };
      const result = await sendWinnerEmail(
        sampleWinner,
        db.currentRound,
        `[TEST] 🏆 Achievement Unlocked: You won ${db.currentRound.prize} on Teal Arcade!`
      );
      return sendJson(req, res, 200, { ok: result.status === "sent", result });
    } catch (err) {
      return sendJson(req, res, 400, { error: err.message });
    }
  }

  // Static game file serving
  let relPath = pathname === "/" ? "/index.html" : pathname;
  relPath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, "");
  const fullPath = path.join(__dirname, relPath);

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
  console.log(`Data dir: ${DATA_DIR} | Postmark auto-email: ${POSTMARK_SERVER_TOKEN ? "ENABLED" : "WAITING FOR POSTMARK_SERVER_TOKEN"}`);
});
