// Teal 4 Postgres Credit Provisioner
// Connects over Railway private networking (postgres.railway.internal) inside the Teal 4 project.
// Looks up member accounts in `users` (kind = 'member') and inserts idempotent gift rows into `credit_awards`.
const { Pool } = require("pg");

const TEAL_DB_URL = process.env.TEAL_DATABASE_URL || process.env.DATABASE_URL || "";

let pool = null;
function getPool() {
  if (!TEAL_DB_URL) return null;
  if (!pool) {
    pool = new Pool({
      connectionString: TEAL_DB_URL,
      max: 4,
      idleTimeoutMillis: 15000,
      connectionTimeoutMillis: 5000,
    });
    pool.on("error", (err) => {
      console.error("[TealDB] Pool error:", err.message);
    });
  }
  return pool;
}

function isConfigured() {
  return Boolean(TEAL_DB_URL);
}

async function checkConnection() {
  const p = getPool();
  if (!p) return { connected: false, reason: "TEAL_DATABASE_URL not set" };
  try {
    await p.query("SELECT 1");
    return { connected: true };
  } catch (err) {
    return { connected: false, reason: err.message };
  }
}

async function findMemberByEmail(email) {
  const p = getPool();
  if (!p || !email) return null;
  const clean = String(email).trim().toLowerCase();
  const res = await p.query(
    `SELECT id, email, display_name
     FROM users
     WHERE lower(email) = $1
       AND kind = 'member'
     LIMIT 1`,
    [clean]
  );
  return res.rows[0] || null;
}

async function provisionWinnerCredits({
  email,
  roundNumber,
  roundId,
  credits = 1000,
  expiresDays = 30,
}) {
  const p = getPool();
  if (!p) {
    return { status: "db_not_configured", detail: "TEAL_DATABASE_URL is not configured." };
  }
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail) {
    return { status: "no_email", detail: "Winner has no email." };
  }

  const member = await findMemberByEmail(cleanEmail);
  if (!member) {
    return {
      status: "awaiting_signup",
      email: cleanEmail,
      detail: "No Teal 4 member account found for this email yet.",
    };
  }

  const operationKey = `teal-arcade:${roundId}:${cleanEmail}`;
  const note = `Teal Arcade Weekly Winner — Round #${roundNumber}`;
  const safeCredits = Math.max(1, Math.floor(Number(credits) || 1000));
  const safeDays = Math.max(1, Math.floor(Number(expiresDays) || 30));

  const res = await p.query(
    `INSERT INTO credit_awards (
       member_id,
       kind,
       source,
       issued_by,
       note,
       credits,
       expires_at,
       operation_key
     )
     VALUES ($1, 'credits', 'operator', NULL, $2, $3, now() + ($4 || ' days')::interval, $5)
     ON CONFLICT (operation_key) DO NOTHING
     RETURNING id, credits, expires_at`,
    [member.id, note, safeCredits, String(safeDays), operationKey]
  );

  if (res.rows.length === 0) {
    return {
      status: "already_provisioned",
      memberId: member.id,
      email: cleanEmail,
      credits: safeCredits,
      operationKey,
    };
  }

  return {
    status: "provisioned",
    memberId: member.id,
    awardId: res.rows[0].id,
    email: cleanEmail,
    credits: res.rows[0].credits,
    expiresAt: res.rows[0].expires_at,
    operationKey,
  };
}

module.exports = {
  isConfigured,
  checkConnection,
  findMemberByEmail,
  provisionWinnerCredits,
};
