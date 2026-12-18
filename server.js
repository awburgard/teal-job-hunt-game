// Teal Arcade Server (level-up.tealhq.com)
// Serves 16-bit platformer + Global Leaderboard API + Weekly Teal 4 Credit Auto-Provisioner + Postmark Themed Emailer + @tealhq.com Magic-Link Admin
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const tealCredits = require("./src/teal-credits");

const PORT = Number(process.env.PORT || 8765);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "leaderboard.json");
const ROUND_DURATION_MS = Number(process.env.CONTEST_DURATION_HOURS || 168) * 60 * 60 * 1000;
const GIFT_CREDITS = Math.max(1, Math.floor(Number(process.env.TEAL_GIFT_CREDITS || 1000)));
const GIFT_EXPIRES_DAYS = Math.max(1, Math.floor(Number(process.env.TEAL_GIFT_EXPIRES_DAYS || 30)));
const PRIZE_TEXT = process.env.TEAL_PRO_PRIZE_TEXT || `${GIFT_CREDITS.toLocaleString()} Bonus Teal Credits`;
const TEAL_APP_URL = process.env.TEAL_APP_URL || "https://pro.tealhq.com";
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || "";
const ALLOWED_ADMIN_DOMAINS = (process.env.ALLOWED_ADMIN_DOMAINS || "tealhq.com")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);
const EXTRA_ADMIN_EMAILS = (process.env.ADMIN_EMAILS || "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || ADMIN_TOKEN || crypto.randomBytes(32).toString("hex");
const POSTMARK_SERVER_TOKEN = process.env.POSTMARK_SERVER_TOKEN || "";
const POSTMARK_FROM = process.env.POSTMARK_FROM || "Teal Arcade <assistant@teal-pro.com>";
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

// In-memory rate limiters & one-time magic-link tokens
const rateBuckets = new Map();
const magicTokens = new Map(); // token -> { email, expiresAt }

function isRateLimited(bucketKey, limit = 25, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const arr = (rateBuckets.get(bucketKey) || []).filter((ts) => now - ts < windowMs);
  if (arr.length >= limit) return true;
  arr.push(now);
  rateBuckets.set(bucketKey, arr);
  return false;
}

function isAllowedAdminEmail(email) {
  const clean = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return false;
  if (EXTRA_ADMIN_EMAILS.includes(clean)) return true;
  const domain = clean.split("@")[1];
  return ALLOWED_ADMIN_DOMAINS.includes(domain);
}

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return out;
}

function signSession(email, ttlMs = 7 * 24 * 60 * 60 * 1000) {
  const payload = Buffer.from(JSON.stringify({ email, exp: Date.now() + ttlMs })).toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verifySession(cookieVal) {
  if (!cookieVal || !cookieVal.includes(".")) return null;
  const [payload, sig] = cookieVal.split(".");
  if (!payload || !sig) return null;
  const expected = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!parsed.email || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function getAdminAuth(req, urlObj) {
  // 1. Check signed HttpOnly cookie session
  const cookies = parseCookies(req);
  const sess = verifySession(cookies.teal_arcade_admin);
  if (sess) {
    return { authorized: true, via: "session", email: sess.email, token: "" };
  }
  // 2. Fallback: ADMIN_TOKEN header or query param
  if (ADMIN_TOKEN) {
    const headerToken = req.headers["x-admin-token"] || (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    const queryToken = urlObj.searchParams.get("token") || "";
    const candidate = headerToken || queryToken;
    if (
      candidate &&
      candidate.length === ADMIN_TOKEN.length &&
      crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(ADMIN_TOKEN))
    ) {
      return { authorized: true, via: "token", email: "Admin Token", token: queryToken };
    }
  }
  return { authorized: false };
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
    credits: GIFT_CREDITS,
    startsAt: new Date(now).toISOString(),
    endsAt: new Date(now + ROUND_DURATION_MS).toISOString(),
    status: "active",
    winner: null,
    provisionStatus: null,
    emailStatus: null,
  };
}

function loadDB() {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const initial = {
      currentRound: createFreshRound(1),
      pastRounds: [],
      pendingClaims: [],
      scores: [],
    };
    saveDB(initial);
    return initial;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    if (!parsed.currentRound) parsed.currentRound = createFreshRound(1);
    if (!Array.isArray(parsed.pastRounds)) parsed.pastRounds = [];
    if (!Array.isArray(parsed.pendingClaims)) parsed.pendingClaims = [];
    if (!Array.isArray(parsed.scores)) parsed.scores = [];
    return parsed;
  } catch (err) {
    console.error("Failed reading DB, resetting:", err);
    const fallback = { currentRound: createFreshRound(1), pastRounds: [], pendingClaims: [], scores: [] };
    saveDB(fallback);
    return fallback;
  }
}

function saveDB(data) {
  ensureDataDir();
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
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

// Retro 16-Bit Teal Arcade HTML Email (supports 3 tailored states: "provisioned", "awaiting_signup", "claim_fulfilled")
function buildWinnerEmailHtml(winnerEntry, round, variant = "provisioned") {
  const playerName = escapeHtml(winnerEntry.name || "Champion");
  const playerEmail = escapeHtml(winnerEntry.email || "you@example.com");
  const scoreFormatted = Number(winnerEntry.score || 0).toLocaleString();
  const rolesFormatted = `X${String(winnerEntry.roles || 0).padStart(2, "0")}`;
  const timeFormatted = `${Number(winnerEntry.timeSec || 0).toFixed(1)}s`;
  const levelFormatted = `LVL ${winnerEntry.level || 7}`;
  const modeLabel = (winnerEntry.mode || "easy").toUpperCase();
  const prize = escapeHtml(round.prize || PRIZE_TEXT);
  const isSignupPrompt = variant === "awaiting_signup";
  const isFulfilled = variant === "claim_fulfilled";

  const badgeKicker = isFulfilled ? "🎁 CREDITS UNLOCKED" : "🏆 ACHIEVEMENT UNLOCKED";
  const badgeTitle = isFulfilled ? "BONUS CREDITS LOADED!" : "#1 LEADERBOARD CHAMPION";
  const introLine = isFulfilled
    ? `Welcome to Teal, <strong style="color:#f8f7f2;">${playerName}</strong>! We spotted your new Teal account and automatically loaded your <strong style="color:#ffd23f;">${prize}</strong> from Round #${round.roundNumber}.`
    : `Way to go, <strong style="color:#f8f7f2;">${playerName}</strong>! You crushed the competition, beat The Lowball Offer, and finished <strong style="color:#ffd23f;">#1 overall</strong> in Round #${round.roundNumber} of Teal Arcade.`;

  const prizeKicker = isSignupPrompt
    ? "🎁 SIGN UP TO CLAIM YOUR PRIZE"
    : "🎁 CREDITS ADDED TO YOUR TEAL ACCOUNT";

  const prizeBody = isSignupPrompt
    ? `We checked Teal and didn't see an account for <strong style="color:#f8f7f2;">${playerEmail}</strong> yet. <strong style="color:#ffd23f;">Create your free Teal account</strong> using this exact email address — as soon as you sign up, we'll automatically provision your <strong>${prize}</strong> (valid for ${GIFT_EXPIRES_DAYS} days)!`
    : `Your <strong style="color:#ffd23f;">${prize}</strong> have already been provisioned directly onto your Teal account (<strong style="color:#f8f7f2;">${playerEmail}</strong>) and are ready to use for the next ${GIFT_EXPIRES_DAYS} days!`;

  const ctaLabel = isSignupPrompt ? "▶ SIGN UP ON TEAL TO CLAIM" : "▶ OPEN TEAL &amp; USE CREDITS";

  const scoreCardBlock = isFulfilled
    ? ""
    : `<tr>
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
      </tr>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${badgeKicker}: ${prize} on Teal!</title>
</head>
<body style="margin:0;padding:0;background-color:#041412;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f8f7f2;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#041412;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#071f1c;border:3px solid #6ce8c6;border-radius:12px;overflow:hidden;">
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
          <tr>
            <td style="padding:28px 28px 18px;text-align:center;background:linear-gradient(180deg,#0b312b 0%,#071f1c 100%);">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:0 auto 18px;background-color:#071b18;border:2px solid #ffd23f;border-radius:6px;">
                <tr>
                  <td style="padding:10px 18px;font-family:'Courier New',Courier,monospace;">
                    <div style="font-size:11px;font-weight:700;letter-spacing:1.5px;color:#ffd23f;margin-bottom:3px;">${badgeKicker}</div>
                    <div style="font-size:14px;font-weight:800;letter-spacing:1px;color:#f8f7f2;">${badgeTitle}</div>
                  </td>
                </tr>
              </table>
              <h1 style="margin:0 0 10px;font-size:28px;line-height:1.25;font-weight:800;color:#f8f7f2;">
                JOB HUNTING ON <span style="color:#ffd23f;">EASY MODE.</span>
              </h1>
              <p style="margin:0;font-size:15px;line-height:1.6;color:#cde8e2;">
                ${introLine}
              </p>
            </td>
          </tr>
          ${scoreCardBlock}
          <tr>
            <td style="padding:0 28px 26px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0e3832;border:2px solid #ffd23f;border-radius:8px;">
                <tr>
                  <td style="padding:22px 22px;text-align:center;">
                    <div style="font-family:'Courier New',Courier,monospace;font-size:11px;font-weight:700;letter-spacing:1.4px;color:#6ce8c6;margin-bottom:6px;">${prizeKicker}</div>
                    <div style="font-size:22px;font-weight:800;color:#ffd23f;margin-bottom:10px;">${prize}</div>
                    <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#d6f0ea;">
                      ${prizeBody}
                    </p>
                    <a href="${TEAL_APP_URL}" style="display:inline-block;padding:13px 26px;background-color:#ffd23f;color:#0a211d;font-family:'Courier New',Courier,monospace;font-size:13px;font-weight:800;letter-spacing:0.6px;text-decoration:none;border-radius:6px;border-bottom:3px solid #a87100;">
                      ${ctaLabel}
                    </a>
                    ${isSignupPrompt ? `<p style="margin:12px 0 0;font-size:12px;color:#9dc8bf;">Be sure to sign up with <strong>${playerEmail}</strong> within 30 days so our system matches your win automatically.</p>` : ""}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="height:6px;background-color:#6ce8c6;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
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

function buildWinnerEmailText(winnerEntry, round, variant = "provisioned") {
  const prize = round.prize || PRIZE_TEXT;
  if (variant === "claim_fulfilled") {
    return [
      `CREDITS UNLOCKED: ${prize} loaded into your Teal account!`,
      ``,
      `Welcome to Teal, ${winnerEntry.name}!`,
      `We spotted your new Teal account (${winnerEntry.email}) and automatically added your ${prize} from Teal Arcade Round #${round.roundNumber} (valid for ${GIFT_EXPIRES_DAYS} days).`,
      ``,
      `Open Teal now: ${TEAL_APP_URL}`,
    ].join("\n");
  }

  const actionLine = variant === "awaiting_signup"
    ? `You don't have a Teal account with ${winnerEntry.email} yet. Sign up free at ${TEAL_APP_URL} using this exact email address and we'll automatically provision your ${prize} within a minute!`
    : `Your ${prize} have already been added directly to your Teal account (${winnerEntry.email}) for the next ${GIFT_EXPIRES_DAYS} days! Open Teal here: ${TEAL_APP_URL}`;

  return [
    `ACHIEVEMENT UNLOCKED: #1 LEADERBOARD CHAMPION (Round #${round.roundNumber})`,
    ``,
    `Congrats ${winnerEntry.name}!`,
    `You finished #1 in Teal: Job Hunting on Easy Mode with ${Number(winnerEntry.score || 0).toLocaleString()} PTS (${winnerEntry.worldCode} · LVL ${winnerEntry.level} · X${String(winnerEntry.roles || 0).padStart(2, "0")} Roles · ${Number(winnerEntry.timeSec || 0).toFixed(1)}s).`,
    ``,
    `YOUR PRIZE: ${prize}`,
    actionLine,
    ``,
    `Defend your crown in Round #${round.roundNumber + 1}: ${GAME_PUBLIC_URL}`,
  ].join("\n");
}

async function sendRawPostmark({ to, subject, htmlBody, textBody, tag }) {
  if (!POSTMARK_SERVER_TOKEN) {
    return { status: "pending_postmark_token", detail: "POSTMARK_SERVER_TOKEN not configured." };
  }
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
        To: to,
        Subject: subject,
        HtmlBody: htmlBody,
        TextBody: textBody,
        MessageStream: POSTMARK_MESSAGE_STREAM,
        Tag: tag,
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

async function sendPostmarkEmail(winnerEntry, round, variant = "provisioned", subjectOverride = null) {
  if (!winnerEntry || !winnerEntry.email) {
    return { status: "no_eligible_email", detail: "No email address available." };
  }
  const prize = round.prize || PRIZE_TEXT;
  const defaultSubjects = {
    provisioned: `🏆 You won ${prize} — already loaded in Teal!`,
    awaiting_signup: `🏆 You won ${prize}! Sign up on Teal to claim them`,
    claim_fulfilled: `🎁 Your ${prize} are now live in Teal!`,
  };
  const result = await sendRawPostmark({
    to: winnerEntry.email,
    subject: subjectOverride || defaultSubjects[variant] || defaultSubjects.provisioned,
    htmlBody: buildWinnerEmailHtml(winnerEntry, round, variant),
    textBody: buildWinnerEmailText(winnerEntry, round, variant),
    tag: `teal-arcade-${variant}`,
  });
  return { ...result, variant };
}

async function sendAdminMagicLink(email, verifyUrl) {
  const htmlBody = `<!DOCTYPE html>
<html><body style="margin:0;padding:28px 14px;background:#041412;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#f8f7f2;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#071f1c;border:2px solid #6ce8c6;border-radius:10px;">
    <tr><td style="padding:24px 26px;">
      <div style="font-size:22px;font-weight:800;color:#f8f7f2;margin-bottom:4px;">teal <span style="font-family:Georgia,serif;font-style:italic;font-size:13px;color:#6ce8c6;font-weight:400;">Arcade Admin</span></div>
      <h1 style="margin:14px 0 8px;font-size:20px;color:#ffd23f;">Sign in to Giveaway Admin</h1>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.55;color:#cde8e2;">
        Click the button below to sign into the Teal Arcade dashboard at <strong>level-up.tealhq.com/admin</strong>. This one-time link expires in 15 minutes.
      </p>
      <a href="${verifyUrl}" style="display:inline-block;padding:12px 22px;background:#ffd23f;color:#0a211d;font-weight:800;text-decoration:none;border-radius:6px;font-size:14px;">▶ Sign In to Admin Dashboard</a>
      <p style="margin:18px 0 0;font-size:12px;color:#7ca8a0;">Requested for ${escapeHtml(email)}. If you didn't request this link, you can safely ignore this email.</p>
    </td></tr>
  </table>
</body></html>`;
  const textBody = `Sign in to Teal Arcade Admin (${email}):\n${verifyUrl}\n\nThis one-time link expires in 15 minutes.`;
  return sendRawPostmark({
    to: email,
    subject: "🔐 Your Teal Arcade Admin Sign-In Link",
    htmlBody,
    textBody,
    tag: "teal-arcade-admin-login",
  });
}

async function processPendingClaims() {
  if (!tealCredits.isConfigured() || !Array.isArray(db.pendingClaims) || db.pendingClaims.length === 0) {
    return [];
  }
  const now = Date.now();
  const updates = [];
  let dirty = false;

  for (const claim of db.pendingClaims) {
    if (claim.status !== "awaiting_signup") continue;
    if (new Date(claim.expiresClaimAt).getTime() < now) {
      claim.status = "expired";
      dirty = true;
      continue;
    }

    try {
      const result = await tealCredits.provisionWinnerCredits({
        email: claim.email,
        roundNumber: claim.roundNumber,
        roundId: claim.roundId,
        credits: claim.credits,
        expiresDays: GIFT_EXPIRES_DAYS,
      });

      if (result.status === "provisioned" || result.status === "already_provisioned") {
        claim.status = "provisioned";
        claim.provisionedAt = new Date().toISOString();
        claim.provisionResult = result;
        claim.fulfilledEmailStatus = await sendPostmarkEmail(
          { name: claim.name, email: claim.email, score: claim.score, worldCode: claim.worldCode, level: claim.level, roles: claim.roles, timeSec: claim.timeSec, mode: claim.mode },
          { roundNumber: claim.roundNumber, prize: claim.prize },
          "claim_fulfilled"
        );
        dirty = true;
        updates.push({ claimId: claim.id, email: claim.email, status: "provisioned" });
      }
    } catch (err) {
      console.error(`[TealCredits] Pending claim error for ${claim.email}:`, err.message);
    }
  }

  if (dirty) saveDB(db);
  return updates;
}

async function finalizeCurrentRoundIfEnded(force = false) {
  const round = db.currentRound;
  if (!round) return null;
  const endsMs = new Date(round.endsAt).getTime();
  if (!force && Date.now() < endsMs) return null;

  const roundScores = sortScores(db.scores.filter((s) => s.roundId === round.id));
  const eligibleWinner = roundScores.find((s) => Boolean(s.email)) || null;
  const overallTop = roundScores[0] || null;

  let provisionResult = { status: "no_eligible_email" };
  let emailResult = { status: "no_eligible_email" };

  if (eligibleWinner) {
    try {
      provisionResult = await tealCredits.provisionWinnerCredits({
        email: eligibleWinner.email,
        roundNumber: round.roundNumber,
        roundId: round.id,
        credits: round.credits || GIFT_CREDITS,
        expiresDays: GIFT_EXPIRES_DAYS,
      });
    } catch (err) {
      provisionResult = { status: "error", detail: err.message };
    }

    const emailVariant =
      provisionResult.status === "provisioned" || provisionResult.status === "already_provisioned"
        ? "provisioned"
        : "awaiting_signup";

    if (provisionResult.status === "awaiting_signup") {
      db.pendingClaims.unshift({
        id: crypto.randomBytes(6).toString("hex"),
        roundId: round.id,
        roundNumber: round.roundNumber,
        prize: round.prize || PRIZE_TEXT,
        credits: round.credits || GIFT_CREDITS,
        name: eligibleWinner.name,
        email: eligibleWinner.email,
        score: eligibleWinner.score,
        roles: eligibleWinner.roles,
        level: eligibleWinner.level,
        worldCode: eligibleWinner.worldCode,
        mode: eligibleWinner.mode,
        timeSec: eligibleWinner.timeSec,
        status: "awaiting_signup",
        createdAt: new Date().toISOString(),
        expiresClaimAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      });
    }

    emailResult = await sendPostmarkEmail(eligibleWinner, round, emailVariant);
  }

  const archived = {
    ...round,
    status: "completed",
    completedAt: new Date().toISOString(),
    totalEntries: roundScores.length,
    topOverall: overallTop ? sanitizePublicScore(overallTop) : null,
    winner: eligibleWinner ? sanitizePublicScore(eligibleWinner) : null,
    winnerEmailPrivate: eligibleWinner ? eligibleWinner.email : null,
    provisionStatus: provisionResult,
    emailStatus: emailResult,
  };

  db.pastRounds.unshift(archived);
  db.pastRounds = db.pastRounds.slice(0, 24);
  db.currentRound = createFreshRound((round.roundNumber || 1) + 1);
  saveDB(db);
  return archived;
}

setInterval(() => {
  finalizeCurrentRoundIfEnded(false).catch((err) => console.error("Round check error:", err));
  processPendingClaims().catch((err) => console.error("Pending claim poll error:", err));
  // Prune expired magic links
  const now = Date.now();
  for (const [k, v] of magicTokens.entries()) {
    if (v.expiresAt < now) magicTokens.delete(k);
  }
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
      if (raw.length > 32 * 1024) reject(new Error("Payload too large"));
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

function renderAdminLoginHtml(errorMsg = "") {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Teal Arcade · Team Sign In</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: radial-gradient(circle at 50% 10%, #0e3832 0%, #051816 70%); color: #f8f7f2; margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; }
    .card { width: 100%; max-width: 430px; background: #082420; border: 2px solid #6ce8c6; border-radius: 12px; padding: 28px; box-shadow: 0 20px 50px rgba(0,0,0,0.55); }
    .brand { font-size: 26px; font-weight: 800; letter-spacing: -1px; margin-bottom: 4px; }
    .brand span { font-family: Georgia, serif; font-style: italic; font-size: 14px; font-weight: 400; color: #6ce8c6; margin-left: 6px; }
    h1 { margin: 14px 0 8px; font-size: 20px; color: #ffd23f; }
    p { margin: 0 0 18px; font-size: 14px; line-height: 1.5; color: #cde8e2; }
    input { width: 100%; box-sizing: border-box; background: #051614; border: 1.5px solid #2b6e63; color: #f8f7f2; padding: 11px 12px; border-radius: 7px; font-size: 14px; margin-bottom: 12px; }
    input:focus { outline: none; border-color: #ffd23f; }
    button { width: 100%; background: #ffd23f; color: #09211d; border: none; padding: 12px; border-radius: 7px; font-weight: 800; font-size: 14px; cursor: pointer; }
    button:disabled { opacity: 0.6; cursor: wait; }
    .msg { margin-top: 14px; font-size: 13px; color: #6ce8c6; min-height: 18px; line-height: 1.45; }
    .msg.err { color: #ff7a7e; }
    .hint { margin-top: 16px; font-size: 12px; color: #7ca8a0; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">teal<span>Arcade Admin</span></div>
    <h1>Team Sign In</h1>
    <p>Enter your <strong>@tealhq.com</strong> email and we'll send you a one-click sign-in link via Postmark.</p>
    <form id="login-form">
      <input id="email" type="email" placeholder="you@tealhq.com" autocomplete="email" required />
      <button id="submit-btn" type="submit">✉ Send Magic Sign-In Link</button>
    </form>
    <div id="msg" class="msg ${errorMsg ? "err" : ""}">${escapeHtml(errorMsg)}</div>
    <div class="hint">Restricted to @tealhq.com team members · 7-day session</div>
  </div>
  <script>
    document.getElementById("login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("email").value.trim();
      const btn = document.getElementById("submit-btn");
      const msg = document.getElementById("msg");
      btn.disabled = true;
      btn.textContent = "Sending link...";
      msg.className = "msg";
      msg.textContent = "";
      try {
        const res = await fetch("/api/admin/request-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not send link");
        msg.textContent = "✓ Sign-in link sent to " + email + "! Check your inbox and click the button to open the dashboard.";
        btn.textContent = "✓ Link Sent";
      } catch (err) {
        msg.className = "msg err";
        msg.textContent = err.message;
        btn.disabled = false;
        btn.textContent = "✉ Send Magic Sign-In Link";
      }
    });
  </script>
</body>
</html>`;
}

function renderAdminHtml(auth) {
  const tokenParam = auth.token ? `&token=${encodeURIComponent(auth.token)}` : "";
  const tokenQuery = auth.token ? `?token=${encodeURIComponent(auth.token)}` : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Teal Arcade · Giveaway Admin</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: #061c19; color: #f8f7f2; margin: 0; padding: 28px; }
    .wrap { max-width: 980px; margin: 0 auto; }
    .topbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 6px; }
    h1 { color: #ffd23f; margin: 0; }
    .user-pill { font-size: 12.5px; color: #9dc8bf; display: flex; align-items: center; gap: 10px; }
    .card { background: #0b2c27; border: 1px solid #2b6e63; border-radius: 10px; padding: 18px; margin-bottom: 18px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid rgba(108,232,198,0.16); }
    th { color: #6ce8c6; }
    button, a.btn { display: inline-block; background: #ffd23f; color: #09211d; border: none; padding: 9px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; margin: 4px 8px 4px 0; text-decoration: none; font-size: 13px; }
    button.sec, a.btn.sec { background: #144a42; color: #f8f7f2; border: 1px solid #6ce8c6; }
    button.danger { background: #781d29; color: #fff; border: 1px solid #ff5a5f; }
    input, select { background: #061b18; border: 1px solid #2b6e63; color: #f8f7f2; padding: 8px 10px; border-radius: 6px; margin-right: 6px; }
    input { width: 230px; }
    .pill { display: inline-block; padding: 3px 8px; border-radius: 4px; font-size: 11px; background: #144a42; color: #6ce8c6; }
    .pill.warn { background: #4a2d12; color: #ffd23f; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="topbar">
      <h1>🏆 Teal Arcade · Giveaway Admin</h1>
      <div class="user-pill">
        <span>Signed in as <strong>${escapeHtml(auth.email)}</strong></span>
        ${auth.via === "session" ? '<button class="sec" style="margin:0;padding:6px 10px;font-size:12px;" onclick="logout()">Sign Out</button>' : ""}
      </div>
    </div>
    <p id="meta">Loading contest state...</p>
    <div class="card">
      <button onclick="downloadCsv()">⬇ Export Sign-Ups CSV</button>
      <a class="btn sec" href="/admin/email-preview?variant=provisioned${tokenParam}" target="_blank">👁 Email: Provisioned</a>
      <a class="btn sec" href="/admin/email-preview?variant=awaiting_signup${tokenParam}" target="_blank">👁 Email: Sign-Up Prompt</a>
      <button class="sec" onclick="checkClaims()">🔄 Check Pending Sign-Ups</button>
      <button class="sec" onclick="finalizeRound()">🏁 End Round &amp; Provision Winner</button>
      <button class="danger" onclick="resetLeaderboard()">🗑 Clear Leaderboard</button>
      <div style="margin-top:12px;">
        <input id="test-email-input" type="email" placeholder="you@tealhq.com" value="${auth.via === "session" ? escapeHtml(auth.email) : ""}" />
        <select id="test-variant">
          <option value="provisioned">Credits Already Added (has Teal account)</option>
          <option value="awaiting_signup">Prompt to Sign Up (no Teal account yet)</option>
          <option value="claim_fulfilled">Welcome Credits Loaded (post-signup)</option>
        </select>
        <button class="sec" onclick="sendTestEmail()">✉ Send Postmark Test</button>
      </div>
      <div id="action-msg" style="margin-top:10px;color:#6ce8c6;font-size:13px;"></div>
    </div>
    <div class="card">
      <h2 style="margin-top:0;color:#6ce8c6;">Current Round Entries (with Private Emails)</h2>
      <div id="entries"></div>
    </div>
    <div class="card">
      <h2 style="margin-top:0;color:#ffd23f;">Pending Teal 4 Sign-Up Claims (Auto-Provisioned on Signup)</h2>
      <div id="claims"></div>
    </div>
    <div class="card">
      <h2 style="margin-top:0;color:#6ce8c6;">Past Winners · Provisioning &amp; Postmark Log</h2>
      <div id="history"></div>
    </div>
  </div>
  <script>
    const TOKEN_QS = "${tokenQuery}";
    let latestData = null;

    async function load() {
      const res = await fetch("/api/admin/overview" + TOKEN_QS);
      if (res.status === 401) { window.location.reload(); return; }
      const data = await res.json();
      latestData = data;
      document.getElementById("meta").innerHTML =
        "Round <strong>#" + data.currentRound.roundNumber + "</strong> · Prize: <strong>" + data.currentRound.prize +
        "</strong> · Teal 4 DB: <span class='pill " + (data.tealDb.connected ? "" : "warn") + "'>" +
        (data.tealDb.connected ? "CONNECTED ✓" : "OFFLINE (" + data.tealDb.reason + ")") +
        "</span> · Postmark: <span class='pill'>" + (data.postmarkConfigured ? "ACTIVE ✓" : "NOT SET") + "</span>";

      const rows = data.currentEntries.map((e, i) =>
        "<tr><td>#" + (i + 1) + "</td><td><strong>" + e.name + "</strong></td><td>" + e.score.toLocaleString() +
        "</td><td>" + e.worldCode + " (" + e.mode + ")</td><td>" + (e.email || "<span style='opacity:0.45'>—</span>") +
        "</td><td>" + new Date(e.createdAt).toLocaleString() + "</td></tr>"
      ).join("");
      document.getElementById("entries").innerHTML = rows
        ? "<table><thead><tr><th>Rank</th><th>Player</th><th>Score</th><th>Stage</th><th>Email</th><th>Time</th></tr></thead><tbody>" + rows + "</tbody></table>"
        : "<p>No entries yet in this round.</p>";

      const cRows = (data.pendingClaims || []).map(c =>
        "<tr><td>#" + c.roundNumber + "</td><td>" + c.name + "</td><td>" + c.email + "</td><td>" + c.credits +
        "</td><td><span class='pill'>" + c.status + "</span></td><td>" + new Date(c.createdAt).toLocaleString() + "</td></tr>"
      ).join("");
      document.getElementById("claims").innerHTML = cRows
        ? "<table><thead><tr><th>Round</th><th>Player</th><th>Email</th><th>Credits</th><th>Status</th><th>Created</th></tr></thead><tbody>" + cRows + "</tbody></table>"
        : "<p>No pending claims.</p>";

      const hRows = data.pastRounds.map(r =>
        "<tr><td>#" + r.roundNumber + "</td><td>" + (r.winner ? r.winner.name + " (" + r.winner.score.toLocaleString() + ")" : "None") +
        "</td><td>" + (r.winnerEmailPrivate || "—") + "</td><td>" + JSON.stringify(r.provisionStatus) +
        "</td><td>" + JSON.stringify(r.emailStatus) + "</td></tr>"
      ).join("");
      document.getElementById("history").innerHTML = hRows
        ? "<table><thead><tr><th>Round</th><th>Winner</th><th>Email</th><th>Teal 4 Provision</th><th>Postmark</th></tr></thead><tbody>" + hRows + "</tbody></table>"
        : "<p>No completed rounds yet.</p>";
    }

    async function logout() {
      await fetch("/api/admin/logout", { method: "POST" });
      window.location.href = "/admin";
    }

    async function checkClaims() {
      const res = await fetch("/api/admin/process-claims" + TOKEN_QS, { method: "POST" });
      const data = await res.json();
      document.getElementById("action-msg").textContent = "Checked pending claims: " + JSON.stringify(data.updated);
      load();
    }

    async function finalizeRound() {
      if (!confirm("End the current round now, provision 1,000 credits (or queue signup claim), and email the #1 winner?")) return;
      const res = await fetch("/api/admin/finalize-round" + TOKEN_QS, { method: "POST" });
      const data = await res.json();
      document.getElementById("action-msg").textContent = "Finalized Round #" + data.archived.roundNumber + " | Provision: " + JSON.stringify(data.archived.provisionStatus);
      load();
    }

    async function resetLeaderboard() {
      if (!confirm("Clear ALL scores, pending claims, and past rounds and start a fresh Round #1?")) return;
      const res = await fetch("/api/admin/reset-leaderboard" + TOKEN_QS, { method: "POST" });
      const data = await res.json();
      document.getElementById("action-msg").textContent = data.ok ? "Leaderboard cleared! Fresh Round #1 started." : "Error resetting.";
      load();
    }

    async function sendTestEmail() {
      const to = document.getElementById("test-email-input").value.trim();
      const variant = document.getElementById("test-variant").value;
      if (!to) return alert("Enter an email address first.");
      const res = await fetch("/api/admin/test-email" + TOKEN_QS, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to, variant })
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
    const dbHealth = await tealCredits.checkConnection();
    return sendJson(req, res, 200, {
      ok: true,
      roundNumber: db.currentRound.roundNumber,
      prize: db.currentRound.prize,
      credits: db.currentRound.credits || GIFT_CREDITS,
      endsAt: db.currentRound.endsAt,
      totalScores: db.scores.length,
      pendingClaims: db.pendingClaims.filter((c) => c.status === "awaiting_signup").length,
      tealAppUrl: TEAL_APP_URL,
      tealDbConnected: dbHealth.connected,
      postmarkConfigured: Boolean(POSTMARK_SERVER_TOKEN),
      postmarkFrom: POSTMARK_FROM,
      adminMagicLoginDomains: ALLOWED_ADMIN_DOMAINS,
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
    if (isRateLimited(`score:${ip}`, 25)) {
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
        tealAppUrl: TEAL_APP_URL,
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

  // Admin Magic-Link Login Request
  if (pathname === "/api/admin/request-link" && req.method === "POST") {
    const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim();
    if (isRateLimited(`magic:${ip}`, 8, 15 * 60 * 1000)) {
      return sendJson(req, res, 429, { error: "Too many sign-in attempts — please wait a few minutes." });
    }
    try {
      const body = await readBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      if (!isAllowedAdminEmail(email)) {
        return sendJson(req, res, 403, { error: "Admin sign-in is restricted to @tealhq.com team emails." });
      }
      const token = crypto.randomBytes(32).toString("hex");
      magicTokens.set(token, { email, expiresAt: Date.now() + 15 * 60 * 1000 });
      const baseOrigin = GAME_PUBLIC_URL.replace(/\/$/, "");
      const verifyUrl = `${baseOrigin}/admin/verify?magic=${token}`;
      const sent = await sendAdminMagicLink(email, verifyUrl);
      if (sent.status !== "sent") {
        return sendJson(req, res, 500, { error: `Failed sending magic link: ${sent.detail || sent.status}` });
      }
      return sendJson(req, res, 200, { ok: true });
    } catch (err) {
      return sendJson(req, res, 400, { error: err.message });
    }
  }

  // Admin Magic-Link Verification -> Sets 7-day HttpOnly Secure Session Cookie
  if (pathname === "/admin/verify" && req.method === "GET") {
    const magic = urlObj.searchParams.get("magic") || "";
    const record = magicTokens.get(magic);
    if (!record || record.expiresAt < Date.now()) {
      magicTokens.delete(magic);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(renderAdminLoginHtml("That sign-in link has expired or was already used. Request a fresh one below."));
      return;
    }
    magicTokens.delete(magic);
    const cookieVal = signSession(record.email);
    const isHttps = req.headers["x-forwarded-proto"] === "https" || GAME_PUBLIC_URL.startsWith("https://");
    const cookieFlags = `Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 60 * 60}${isHttps ? "; Secure" : ""}`;
    res.writeHead(302, {
      "Set-Cookie": `teal_arcade_admin=${encodeURIComponent(cookieVal)}; ${cookieFlags}`,
      Location: "/admin",
    });
    res.end();
    return;
  }

  if (pathname === "/api/admin/logout" && req.method === "POST") {
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Set-Cookie": "teal_arcade_admin=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0",
    });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  // Admin Dashboard (shows sleek @tealhq.com sign-in screen when unauthenticated!)
  if (pathname === "/admin" && req.method === "GET") {
    const auth = getAdminAuth(req, urlObj);
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(auth.authorized ? renderAdminHtml(auth) : renderAdminLoginHtml());
    return;
  }

  if (pathname === "/admin/email-preview" && req.method === "GET") {
    const auth = getAdminAuth(req, urlObj);
    if (!auth.authorized) {
      res.writeHead(302, { Location: "/admin" });
      res.end();
      return;
    }
    const variant = ["provisioned", "awaiting_signup", "claim_fulfilled"].includes(urlObj.searchParams.get("variant"))
      ? urlObj.searchParams.get("variant")
      : "provisioned";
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
    res.end(buildWinnerEmailHtml(sampleWinner, db.currentRound, variant));
    return;
  }

  // Protected Admin APIs (cookie session OR ADMIN_TOKEN)
  if (pathname.startsWith("/api/admin/")) {
    const auth = getAdminAuth(req, urlObj);
    if (!auth.authorized) return sendJson(req, res, 401, { error: "Unauthorized" });

    if (pathname === "/api/admin/overview" && req.method === "GET") {
      const currentEntries = sortScores(db.scores.filter((s) => s.roundId === db.currentRound.id));
      const tealDb = await tealCredits.checkConnection();
      return sendJson(req, res, 200, {
        currentRound: db.currentRound,
        currentEntries,
        pendingClaims: db.pendingClaims,
        pastRounds: db.pastRounds,
        tealDb,
        postmarkConfigured: Boolean(POSTMARK_SERVER_TOKEN),
        postmarkFrom: POSTMARK_FROM,
      });
    }

    if (pathname === "/api/admin/process-claims" && req.method === "POST") {
      const updated = await processPendingClaims();
      return sendJson(req, res, 200, { ok: true, updated });
    }

    if (pathname === "/api/admin/finalize-round" && req.method === "POST") {
      const archived = await finalizeCurrentRoundIfEnded(true);
      return sendJson(req, res, 200, { ok: true, archived, nextRound: db.currentRound });
    }

    if (pathname === "/api/admin/reset-leaderboard" && req.method === "POST") {
      db = {
        currentRound: createFreshRound(1),
        pastRounds: [],
        pendingClaims: [],
        scores: [],
      };
      saveDB(db);
      return sendJson(req, res, 200, { ok: true, currentRound: db.currentRound, totalScores: 0 });
    }

    if (pathname === "/api/admin/test-email" && req.method === "POST") {
      try {
        const body = await readBody(req);
        const to = String(body.to || "").trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
          return sendJson(req, res, 400, { error: "Valid 'to' email address is required." });
        }
        const variant = ["provisioned", "awaiting_signup", "claim_fulfilled"].includes(body.variant)
          ? body.variant
          : "provisioned";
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
        const result = await sendPostmarkEmail(
          sampleWinner,
          db.currentRound,
          variant,
          `[TEST] 🏆 You won ${db.currentRound.prize} on Teal Arcade!`
        );
        return sendJson(req, res, 200, { ok: result.status === "sent", result });
      } catch (err) {
        return sendJson(req, res, 400, { error: err.message });
      }
    }
  }

  // Static game file serving
  let relPath = pathname === "/" ? "/index.html" : pathname;
  relPath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, "");
  const fullPath = path.join(__dirname, relPath);

  if (
    relPath.startsWith("/data") ||
    relPath.startsWith("/node_modules") ||
    relPath === "/server.js" ||
    relPath === "/src/teal-credits.js" ||
    relPath === "/package.json" ||
    relPath === "/package-lock.json" ||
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

server.listen(PORT, "0.0.0.0", async () => {
  const dbHealth = await tealCredits.checkConnection();
  console.log(`Teal Arcade server running on http://0.0.0.0:${PORT}`);
  console.log(`Data dir: ${DATA_DIR} | Teal 4 DB: ${dbHealth.connected ? "CONNECTED" : dbHealth.reason} | Postmark: ${POSTMARK_SERVER_TOKEN ? "ENABLED" : "OFF"}`);
});
