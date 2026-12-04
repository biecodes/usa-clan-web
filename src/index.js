
const encoder = new TextEncoder();
const SESSION_COOKIE = "clanusa_session";
const SESSION_DAYS = 7;
const PBKDF2_ITERATIONS = 100000;

function hex(bytes) {
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  let diff = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

async function sha256(value) {
  const result = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return hex(new Uint8Array(result));
}

async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const result = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: encoder.encode(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256"
    },
    key,
    256
  );

  return hex(new Uint8Array(result));
}

function json(data, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

function escapeMeta(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function newsShareMeta(request, env, rawId) {
  const id = String(rawId == null ? "" : rawId).trim();
  if (!/^\d+$/.test(id)) return null;

  const item = await env.DB.prepare(`
    SELECT id, title, excerpt, content, image_key
    FROM news
    WHERE id = ? AND status = 'Published'
  `).bind(id).first();
  if (!item) return null;

  const origin = new URL(request.url).origin;
  const canonical = new URL("/", origin);
  canonical.searchParams.set("news", String(item.id));

  const description = cleanText(String(item.excerpt || item.content || ""), 160) ||
    "Baca berita terbaru USA Squad.";
  const imageKey = String(item.image_key || "").trim();
  const image = new URL(
    imageKey ? "/media/" + encodeURIComponent(imageKey) : "/assets/logo.webp",
    origin
  ).toString();

  return {
    title: cleanText(String(item.title || "Berita USA Squad"), 120) + " | USA SQUAD",
    description,
    image,
    url: canonical.toString()
  };
}

function injectNewsMeta(html, meta) {
  const tags = [
    '<meta name="description" content="' + escapeMeta(meta.description) + '">',
    '<meta property="og:type" content="article">',
    '<meta property="og:site_name" content="USA SQUAD">',
    '<meta property="og:title" content="' + escapeMeta(meta.title) + '">',
    '<meta property="og:description" content="' + escapeMeta(meta.description) + '">',
    '<meta property="og:url" content="' + escapeMeta(meta.url) + '">',
    '<link rel="canonical" href="' + escapeMeta(meta.url) + '">',
    '<meta property="og:image" content="' + escapeMeta(meta.image) + '">',
    '<meta property="og:image:secure_url" content="' + escapeMeta(meta.image) + '">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="' + escapeMeta(meta.title) + '">',
    '<meta name="twitter:description" content="' + escapeMeta(meta.description) + '">',
    '<meta name="twitter:image" content="' + escapeMeta(meta.image) + '">',
    "<title>" + escapeMeta(meta.title) + "</title>"
  ].join("\n");

  return html
    .replace(/<meta name="description"[^>]*>\s*/i, "")
    .replace(/<link rel="canonical"[^>]*>\s*/i, "")
    .replace(/<meta[^>]+(?:property|name)="(?:og:[^"]+|twitter:[^"]+)"[^>]*>\s*/gi, "")
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace("</head>", tags + "\n</head>");
}

function getCookie(request, name) {
  const cookies = request.headers.get("Cookie") || "";
  const item = cookies.split(";").map(v => v.trim())
    .find(v => v.startsWith(name + "="));
  return item ? item.slice(name.length + 1) : null;
}

function cookieHeader(request, token, maxAge) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  return !origin || origin === new URL(request.url).origin;
}

async function createSession(request, env, adminId) {
  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = hex(tokenBytes);
  const tokenHash = await sha256(token);
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400;

  await env.DB.prepare(
    "INSERT INTO admin_sessions (id, admin_id, expires_at) VALUES (?, ?, ?)"
  ).bind(tokenHash, adminId, expiresAt).run();

  return cookieHeader(request, token, SESSION_DAYS * 86400);
}

async function getAdmin(request, env) {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;

  const tokenHash = await sha256(token);
  const now = Math.floor(Date.now() / 1000);

  return await env.DB.prepare(`
    SELECT admins.id, admins.username, admins.role
    FROM admin_sessions
    JOIN admins ON admins.id = admin_sessions.admin_id
    WHERE admin_sessions.id = ?
      AND admin_sessions.expires_at > ?
  `).bind(tokenHash, now).first();
}

/* ==========================================================
   EVENT: USA ROAD TO GLORY — helper
   ========================================================== */

function isSuperAdmin(admin) {
  return Boolean(admin && admin.role === "super_admin");
}

function clampInt(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(number)));
}

function cleanText(value, max) {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ").slice(0, max);
}

function validHttpUrl(value) {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value !== "string") return null;

  const text = value.trim();
  if (!/^https?:\/\/\S+$/i.test(text)) return null;

  try {
    const parsed = new URL(text);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? text
      : null;
  } catch {
    return null;
  }
}

function initialsFor(name) {
  const parts = String(name || "")
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (!parts.length) return "?";
  return parts.map(part => part[0]).join("").slice(0, 2).toUpperCase();
}

function mediaUrl(key) {
  return key ? "/media/" + encodeURIComponent(key) : null;
}

function teamMini(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    initials: initialsFor(row.name),
    logo_url: mediaUrl(row.logo_key || null)
  };
}

function defaultFormatConfig() {
  return {
    groups: ["A", "B", "C", "D", "E", "F", "G", "H"],
    teams_per_group: 4,
    win_points: 3,
    draw_points: 1,
    loss_points: 0,
    advance_per_group: 2,
    r16_pairs: [
      "A1-B2",
      "C1-D2",
      "E1-F2",
      "G1-H2",
      "B1-A2",
      "D1-C2",
      "F1-E2",
      "H1-G2"
    ]
  };
}

function parseFormatConfig(raw) {
  const fallback = defaultFormatConfig();
  if (!raw) return fallback;

  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return {
      groups: fallback.groups,
      teams_per_group: 4,
      win_points: clampInt(parsed.win_points, 0, 100, fallback.win_points),
      draw_points: clampInt(parsed.draw_points, 0, 100, fallback.draw_points),
      loss_points: clampInt(parsed.loss_points, 0, 100, fallback.loss_points),
      advance_per_group: 2,
      r16_pairs: fallback.r16_pairs
    };
  } catch {
    return fallback;
  }
}

function parseScoreOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "number" && typeof value !== "string") return false;

  const number = Number(value);
  if (!Number.isInteger(number) || number < 0 || number > 999) return false;
  return number;
}

function parseIdOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number <= 0) return false;
  return number;
}

function parseBestOf(value, fallback) {
  if (value === null || value === undefined || value === "") return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || ![1, 3, 5].includes(number)) return false;
  return number;
}

function parseStatNumber(value) {
  if (value === null || value === undefined || value === "") return 0;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0 || number > 999999) return false;
  return number;
}

function seriesStatus(bestOf, score1, score2) {
  const target = Math.ceil(bestOf / 2);
  return score1 >= target || score2 >= target ? "finished" : "ongoing";
}

function applyScore(stats, other, score, otherScore, config) {
  if (!stats || !other || score === null || otherScore === null) return;

  stats.played += 1;
  other.played += 1;
  stats.score_for += score;
  stats.score_against += otherScore;
  other.score_for += otherScore;
  other.score_against += score;

  if (score > otherScore) {
    stats.wins += 1;
    stats.points += config.win_points;
    other.losses += 1;
    other.points += config.loss_points;
  } else if (score < otherScore) {
    stats.losses += 1;
    stats.points += config.loss_points;
    other.wins += 1;
    other.points += config.win_points;
  } else {
    stats.draws += 1;
    stats.points += config.draw_points;
    other.draws += 1;
    other.points += config.draw_points;
  }

  stats.score_diff = stats.score_for - stats.score_against;
  other.score_diff = other.score_for - other.score_against;
}

function reverseScore(stats, other, score, otherScore, config) {
  if (!stats || !other || score === null || otherScore === null) return;

  stats.played -= 1;
  other.played -= 1;
  stats.score_for -= score;
  stats.score_against -= otherScore;
  other.score_for -= otherScore;
  other.score_against -= score;

  if (score > otherScore) {
    stats.wins -= 1;
    stats.points -= config.win_points;
    other.losses -= 1;
    other.points -= config.loss_points;
  } else if (score < otherScore) {
    stats.losses -= 1;
    stats.points -= config.loss_points;
    other.wins -= 1;
    other.points -= config.win_points;
  } else {
    stats.draws -= 1;
    stats.points -= config.draw_points;
    other.draws -= 1;
    other.points -= config.draw_points;
  }

  stats.score_diff = stats.score_for - stats.score_against;
  other.score_diff = other.score_for - other.score_against;
}

function cloneStats(stats) {
  const clone = {};
  Object.keys(stats).forEach(id => {
    clone[id] = { ...stats[id] };
  });
  return clone;
}

function rankStandings(slots, stats, config) {
  const grouped = {};

  slots.forEach(slot => {
    const stat = stats[slot.team_id];
    if (!stat) return;
    if (!grouped[slot.group_code]) grouped[slot.group_code] = [];
    grouped[slot.group_code].push(stat);
  });

  const ranked = [];

  config.groups.forEach(groupCode => {
    const rows = grouped[groupCode] || [];
    if (!rows.length) return;

    const manualRows = rows.filter(
      row => row.manual_rank !== null && row.manual_rank !== undefined
    );
    const manualActive =
      manualRows.length === rows.length && rows.length === config.teams_per_group;

    const ordered = manualActive
      ? [...rows].sort((a, b) => a.manual_rank - b.manual_rank)
      : [...rows].sort(
          (a, b) =>
            b.wins - a.wins ||
            b.score_diff - a.score_diff ||
            b.score_for - a.score_for ||
            a.slot - b.slot
        );

    ordered.forEach((row, index) => {
      ranked.push({
        group_code: groupCode,
        rank: index + 1,
        team_id: row.team_id,
        name: row.name,
        initials: initialsFor(row.name),
        logo_url: mediaUrl(row.logo_key || null),
        played: row.played,
        wins: row.wins,
        draws: row.draws,
        losses: row.losses,
        points: row.points,
        score_for: row.score_for,
        score_against: row.score_against,
        score_diff: row.score_diff,
        manual: manualActive
      });
    });
  });

  return ranked;
}

function qualifierMapFromStandings(standings, config) {
  const map = {};
  standings.forEach(row => {
    if (row.rank <= config.advance_per_group) {
      map[`${row.group_code}${row.rank}`] = row.team_id;
    }
  });
  return map;
}

function qualifierSignature(map) {
  return Object.keys(map)
    .sort()
    .map(key => `${key}:${map[key]}`)
    .join("|");
}

async function collectGroupStats(env, config) {
  const slotsResult = await env.DB.prepare(`
    SELECT s.group_code, s.slot, s.team_id, s.manual_rank, t.name, t.logo_key
    FROM event_group_slots s
    JOIN event_teams t ON t.id = s.team_id
    ORDER BY s.group_code ASC, s.slot ASC
  `).all();

  const matchesResult = await env.DB.prepare(`
    SELECT id, group_code, team1_id, team2_id, team1_score, team2_score, status
    FROM event_matches
    WHERE stage = 'group'
  `).all();

  const stats = {};

  slotsResult.results.forEach(slot => {
    stats[slot.team_id] = {
      team_id: slot.team_id,
      group_code: slot.group_code,
      slot: slot.slot,
      name: slot.name,
      logo_key: slot.logo_key || null,
      manual_rank:
        slot.manual_rank === null || slot.manual_rank === undefined
          ? null
          : slot.manual_rank,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      points: 0,
      score_for: 0,
      score_against: 0,
      score_diff: 0
    };
  });

  matchesResult.results.forEach(match => {
    if (
      match.team1_score === null ||
      match.team2_score === null ||
      !stats[match.team1_id] ||
      !stats[match.team2_id]
    ) {
      return;
    }

    applyScore(
      stats[match.team1_id],
      stats[match.team2_id],
      match.team1_score,
      match.team2_score,
      config
    );
  });

  return { slots: slotsResult.results, stats };
}

async function currentStandings(env, config) {
  const collected = await collectGroupStats(env, config);
  return rankStandings(collected.slots, collected.stats, config);
}

async function refreshR16Teams(env, config) {
  const standings = await currentStandings(env, config);
  const qualifiers = qualifierMapFromStandings(standings, config);

  const progressResult = await env.DB.prepare(`
    SELECT group_code,
           COUNT(*) AS total,
           SUM(CASE WHEN status = 'finished' THEN 1 ELSE 0 END) AS finished
    FROM event_matches
    WHERE stage = 'group'
    GROUP BY group_code
  `).all();

  const progress = {};
  progressResult.results.forEach(row => {
    progress[row.group_code] = row;
  });

  const manualGroups = new Set(
    standings.filter(row => row.manual).map(row => row.group_code)
  );

  const finalGroups = new Set();
  config.groups.forEach(groupCode => {
    const row = progress[groupCode];
    if (manualGroups.has(groupCode)) {
      finalGroups.add(groupCode);
      return;
    }
    if (row && row.total === config.teams_per_group * 3 / 2 && row.finished === row.total) {
      finalGroups.add(groupCode);
    }
  });

  const r16Result = await env.DB.prepare(`
    SELECT id, team1_slot, team2_slot
    FROM event_matches
    WHERE stage = 'round_of_16'
    ORDER BY sort_order ASC
  `).all();

  const statements = r16Result.results.map(match => {
    const team1 = finalGroups.has(String(match.team1_slot || "").charAt(0))
      ? qualifiers[match.team1_slot] || null
      : null;
    const team2 = finalGroups.has(String(match.team2_slot || "").charAt(0))
      ? qualifiers[match.team2_slot] || null
      : null;

    return env.DB.prepare(`
      UPDATE event_matches
      SET team1_id = ?, team2_id = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(team1, team2, match.id);
  });

  if (statements.length) await env.DB.batch(statements);
  return standings;
}

async function assignGroupMatchTeams(env) {
  const slotsResult = await env.DB.prepare(`
    SELECT group_code, slot, team_id FROM event_group_slots
  `).all();

  const slotMap = {};
  slotsResult.results.forEach(row => {
    slotMap[`${row.group_code}${row.slot}`] = row.team_id;
  });

  const matchesResult = await env.DB.prepare(`
    SELECT id, team1_slot, team2_slot
    FROM event_matches
    WHERE stage = 'group'
  `).all();

  const statements = matchesResult.results.map(match => {
    const team1 = slotMap[match.team1_slot] || null;
    const team2 = slotMap[match.team2_slot] || null;

    return env.DB.prepare(`
      UPDATE event_matches
      SET team1_id = ?, team2_id = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(team1, team2, match.id);
  });

  if (statements.length) await env.DB.batch(statements);
}

async function resetKnockout(env, options = {}) {
  const includeR16Teams = Boolean(options.includeR16Teams);
  const clearRanks = Boolean(options.clearRanks);

  const stages = includeR16Teams
    ? "'round_of_16','quarterfinal','semifinal','final'"
    : "'quarterfinal','semifinal','final'";

  const statements = [
    env.DB.prepare(`
      UPDATE event_matches
      SET team1_score = NULL,
          team2_score = NULL,
          winner_team_id = NULL,
          motm_team_id = NULL,
          motm_player_id = NULL,
          motm_reason = NULL,
          status = 'not_started',
          team1_id = CASE WHEN stage IN (${stages}) THEN NULL ELSE team1_id END,
          team2_id = CASE WHEN stage IN (${stages}) THEN NULL ELSE team2_id END,
          updated_at = CURRENT_TIMESTAMP
      WHERE stage <> 'group'
    `),
    env.DB.prepare(`
      DELETE FROM event_match_games
      WHERE match_id IN (SELECT id FROM event_matches WHERE stage <> 'group')
    `),
    env.DB.prepare(`
      DELETE FROM event_match_player_stats
      WHERE match_id IN (SELECT id FROM event_matches WHERE stage <> 'group')
    `)
  ];

  if (clearRanks) {
    statements.push(
      env.DB.prepare("UPDATE event_group_slots SET manual_rank = NULL")
    );
  }

  await env.DB.batch(statements);
}

async function loadEventTeams(env) {
  const teamsResult = await env.DB.prepare(`
    SELECT id, name, logo_key
    FROM event_teams
    ORDER BY name COLLATE NOCASE ASC
  `).all();

  const playersResult = await env.DB.prepare(`
    SELECT id, team_id, player_type, slot, nickname, role, is_commander
    FROM event_team_players
    ORDER BY team_id ASC, player_type ASC, slot ASC
  `).all();

  const teams = teamsResult.results.map(row => ({
    id: row.id,
    name: row.name,
    logo_key: row.logo_key || null,
    logo_url: mediaUrl(row.logo_key || null),
    initials: initialsFor(row.name),
    group_code: null,
    slot: null,
    manual_rank: null,
    roster: { main: [], substitute: [] }
  }));

  const teamMap = {};
  teams.forEach(team => {
    teamMap[team.id] = team;
  });

  const playerMap = {};
  playersResult.results.forEach(player => {
    const team = teamMap[player.team_id];
    if (!team) return;
    const item = {
      id: player.id,
      team_id: player.team_id,
      player_type: player.player_type,
      slot: player.slot,
      nickname: player.nickname,
      role: player.role,
      is_commander: player.is_commander === 1
    };
    playerMap[player.id] = item;
    team.roster[player.player_type === "main" ? "main" : "substitute"].push({
      id: item.id,
      slot: item.slot,
      nickname: item.nickname,
      role: item.role,
      is_commander: item.is_commander
    });
  });

  return { teams, teamMap, playerMap };
}

function eventMatchObject(match, teamMap, playerMap, games) {
  const team1 = match.team1_id ? teamMap[match.team1_id] || null : null;
  const team2 = match.team2_id ? teamMap[match.team2_id] || null : null;
  const motmPlayer = match.motm_player_id
    ? (playerMap && playerMap[match.motm_player_id]) || null
    : null;
  const motmTeam = motmPlayer ? teamMap[motmPlayer.team_id] || null : null;

  return {
    id: match.id,
    stage: match.stage,
    group_code: match.group_code || null,
    round_number: match.round_number || null,
    sort_order: match.sort_order,
    team1: team1 ? teamMini(team1) : null,
    team2: team2 ? teamMini(team2) : null,
    team1_label: team1 ? team1.name : match.team1_slot || "TBD",
    team2_label: team2 ? team2.name : match.team2_slot || "TBD",
    scheduled_at: match.scheduled_at || null,
    status: match.status,
    best_of: match.best_of || 1,
    team1_score:
      match.team1_score === null || match.team1_score === undefined
        ? null
        : match.team1_score,
    team2_score:
      match.team2_score === null || match.team2_score === undefined
        ? null
        : match.team2_score,
    winner_id: match.winner_team_id || null,
    source1_match_id: match.source1_match_id || null,
    source2_match_id: match.source2_match_id || null,
    youtube_url: match.youtube_url || null,
    tiktok_url: match.tiktok_url || null,
    games: (games || []).map(game => ({
      game_number: game.game_number,
      map_name: game.map_name || "",
      winner_team_id: game.winner_team_id || null,
      winner: game.winner_team_id
        ? teamMini(teamMap[game.winner_team_id] || null)
        : null
    })),
    motm: motmPlayer
      ? {
          player_id: motmPlayer.id,
          nickname: motmPlayer.nickname,
          role: motmPlayer.role,
          is_commander: Boolean(motmPlayer.is_commander),
          team_id: motmPlayer.team_id,
          team: motmTeam ? teamMini(motmTeam) : null,
          reason: match.motm_reason || ""
        }
      : null
  };
}

async function loadEventMatchGames(env) {
  const result = await env.DB.prepare(`
    SELECT match_id, game_number, map_name, winner_team_id
    FROM event_match_games
    ORDER BY match_id ASC, game_number ASC
  `).all();

  const byMatch = {};
  result.results.forEach(game => {
    if (!byMatch[game.match_id]) byMatch[game.match_id] = [];
    byMatch[game.match_id].push(game);
  });
  return byMatch;
}

async function loadEventMatchDetail(env, matchId) {
  const match = await env.DB.prepare(
    "SELECT * FROM event_matches WHERE id = ?"
  ).bind(matchId).first();

  if (!match) return null;

  const { teamMap, playerMap } = await loadEventTeams(env);
  const gamesResult = await env.DB.prepare(`
    SELECT game_number, map_name, winner_team_id
    FROM event_match_games
    WHERE match_id = ?
    ORDER BY game_number ASC
  `).bind(matchId).all();

  const statsResult = await env.DB.prepare(`
    SELECT
      s.game_number,
      s.team_id,
      s.player_id,
      s.points,
      s.kills,
      s.deaths,
      s.assists,
      s.revives,
      p.nickname,
      p.role,
      p.player_type,
      p.slot,
      p.is_commander,
      t.name AS team_name
    FROM event_match_player_stats s
    JOIN event_team_players p ON p.id = s.player_id
    JOIN event_teams t ON t.id = s.team_id
    WHERE s.match_id = ?
    ORDER BY
      s.game_number ASC,
      s.team_id ASC,
      CASE p.player_type WHEN 'main' THEN 1 ELSE 2 END ASC,
      p.slot ASC
  `).bind(matchId).all();

  return {
    match: eventMatchObject(match, teamMap, playerMap, gamesResult.results),
    stats: statsResult.results.map(row => ({
      game_number: row.game_number,
      team_id: row.team_id,
      team_name: row.team_name,
      player_id: row.player_id,
      nickname: row.nickname,
      role: row.role,
      player_type: row.player_type,
      slot: row.slot,
      is_commander: row.is_commander === 1,
      points: row.points,
      kills: row.kills,
      deaths: row.deaths,
      assists: row.assists,
      revives: row.revives
    }))
  };
}

async function loadEventSnapshot(env, publicOnly = false) {
  const settingsResult = await env.DB.prepare(`
    SELECT * FROM event_settings WHERE id = 1
  `).first();

  if (!settingsResult) {
    throw new Error("Pengaturan event belum tersedia");
  }

  const config = parseFormatConfig(settingsResult.format_config);
  const { teams, teamMap, playerMap } = await loadEventTeams(env);

  const slotsResult = await env.DB.prepare(`
    SELECT team_id, group_code, slot, manual_rank
    FROM event_group_slots
    ORDER BY group_code ASC, slot ASC
  `).all();

  const slots = slotsResult.results.map(row => ({
    team_id: row.team_id,
    group_code: row.group_code,
    slot: row.slot,
    manual_rank:
      row.manual_rank === null || row.manual_rank === undefined
        ? null
        : row.manual_rank
  }));

  slots.forEach(slot => {
    const team = teamMap[slot.team_id];
    if (!team) return;
    team.group_code = slot.group_code;
    team.slot = slot.slot;
    team.manual_rank = slot.manual_rank;
  });

  const matchesResult = await env.DB.prepare(`
    SELECT * FROM event_matches
    ORDER BY
      CASE stage
        WHEN 'group' THEN 1
        WHEN 'round_of_16' THEN 2
        WHEN 'quarterfinal' THEN 3
        WHEN 'semifinal' THEN 4
        ELSE 5
      END ASC,
      group_key ASC,
      sort_order ASC
  `).all();

  const gamesByMatch = await loadEventMatchGames(env);
  const matches = matchesResult.results.map(match =>
    eventMatchObject(match, teamMap, playerMap, gamesByMatch[match.id])
  );

  const standings = await currentStandings(env, config);

  const bracket = {
    round_of_16: matches.filter(match => match.stage === "round_of_16"),
    quarterfinal: matches.filter(match => match.stage === "quarterfinal"),
    semifinal: matches.filter(match => match.stage === "semifinal"),
    final: matches.filter(match => match.stage === "final")
  };

  const finalMatch = bracket.final[0] || null;
  const champion = finalMatch && finalMatch.winner_id
    ? teamMini(teamMap[finalMatch.winner_id] || { id: finalMatch.winner_id, name: "TBD" })
    : null;

  const groups = config.groups.map(code => ({
    code,
    teams: teams.filter(team => team.group_code === code),
    standings: standings.filter(row => row.group_code === code),
    matches: matches.filter(match => match.group_code === code)
  }));

  const published = settingsResult.published === 1;
  const drawLocked = settingsResult.draw_locked === 1;

  const event = {
    settings: {
      title: settingsResult.title,
      youtube_url: settingsResult.youtube_url || null,
      tiktok_url: settingsResult.tiktok_url || null,
      draw_locked: drawLocked,
      published,
      format_config: config
    },
    title: settingsResult.title,
    youtube_url: settingsResult.youtube_url || null,
    tiktok_url: settingsResult.tiktok_url || null,
    published,
    draw_locked: drawLocked,
    counts: { teams: teams.length, groups: config.groups.length },
    teams: publicOnly && !published ? [] : teams,
    slots: publicOnly ? [] : slots,
    groups: publicOnly && !published ? [] : groups,
    standings: publicOnly && !published ? [] : standings,
    matches: publicOnly && !published ? [] : matches,
    bracket: publicOnly && !published
      ? { round_of_16: [], quarterfinal: [], semifinal: [], final: [] }
      : bracket,
    champion: publicOnly && !published ? null : champion,
    updated_at: settingsResult.updated_at
  };

  return event;
}

function validateEventSlots(slots, config) {
  if (!Array.isArray(slots) || slots.length > 32) {
    return "Slot tidak boleh lebih dari 32.";
  }

  const seenTeams = new Set();
  const seenSlots = new Set();

  for (const item of slots) {
    const teamId = Number(item && item.team_id);
    const slot = Number(item && item.slot);
    const group = String((item && item.group_code) || "").toUpperCase();

    if (!Number.isInteger(teamId) || teamId <= 0) {
      return "Tim pada slot tidak valid.";
    }
    if (!config.groups.includes(group)) {
      return "Grup tidak valid.";
    }
    if (!Number.isInteger(slot) || slot < 1 || slot > 4) {
      return "Nomor slot harus 1 sampai 4.";
    }

    const slotKey = `${group}${slot}`;
    if (seenTeams.has(teamId)) return "Sebuah tim tidak boleh mundur di dua slot.";
    if (seenSlots.has(slotKey)) return `Slot ${slotKey} digunakan lebih dari sekali.`;

    seenTeams.add(teamId);
    seenSlots.add(slotKey);
  }

  return null;
}

function validateRoster(players) {
  if (!Array.isArray(players) || players.length !== 25) {
    return { error: "Roster harus berisi 20 pemain utama dan 5 cadangan." };
  }

  const seen = new Set();
  const clean = [];
  const counts = { main: 0, substitute: 0 };
  let commanderCount = 0;

  for (const item of players) {
    const type = item && item.type;
    const slot = Number(item && item.slot);
    const nickname = cleanText(item && item.nickname, 40);
    const role = cleanText(item && item.role, 40);
    const isCommander =
      item && (item.is_commander === true || Number(item.is_commander) === 1);

    if (type !== "main" && type !== "substitute") {
      return { error: "Jenis pemain tidak valid." };
    }
    if (
      !Number.isInteger(slot) ||
      (type === "main" && (slot < 1 || slot > 20)) ||
      (type === "substitute" && (slot < 1 || slot > 5))
    ) {
      return { error: "Nomor slot pemain tidak valid." };
    }
    if (!nickname || !role) {
      return { error: "Nickname dan role wajib diisi." };
    }
    if (isCommander && type !== "main") {
      return { error: "Komandan harus pemain utama." };
    }
    if (isCommander) commanderCount += 1;
    if (commanderCount > 1) {
      return { error: "Hanya satu pemain yang boleh menjadi komandan." };
    }

    const key = `${type}:${slot}`;
    if (seen.has(key)) return { error: `Slot ${key} duplikat.` };
    seen.add(key);
    counts[type] += 1;
    clean.push({
      type,
      slot,
      nickname,
      role,
      is_commander: isCommander ? 1 : 0
    });
  }

  if (counts.main !== 20 || counts.substitute !== 5) {
    return { error: "Roster harus berisi 20 pemain utama dan 5 cadangan." };
  }

  return { error: null, clean };
}

async function validLogoKey(env, value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") return false;
  if (!/^events\/[A-Za-z0-9._-]+\.(?:jpg|jpeg|png|webp)$/i.test(value)) {
    return false;
  }

  try {
    const object = await env.BUCKET.head(value);
    return object ? value : false;
  } catch {
    return false;
  }
}

function validatePublish(snapshot) {
  const errors = [];
  const settings = snapshot.settings;
  const config = settings.format_config;

  if (!settings.title || !settings.title.trim()) {
    errors.push("Judul event belum diisi.");
  }

  snapshot.matches.forEach(match => {
    if (
      match.stage !== "group" &&
      match.team1_score !== null &&
      match.team1_score === match.team2_score
    ) {
      errors.push("Pertandingan knockout tidak boleh imbang.");
    }
  });

  if (config.advance_per_group !== 2) {
    errors.push("Jumlah tim yang maju per grup harus 2.");
  }

  return errors;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/") && !sameOrigin(request)) {
      return json({ success: false, message: "Origin tidak diizinkan" }, 403);
    }

    // Tes koneksi database
    if (url.pathname === "/api/status" && request.method === "GET") {
      try {
        const result = await env.DB.prepare("SELECT 1 AS connected").first();
        return json({
          success: true,
          message: "CLAN USA Backend is running",
          database: result?.connected === 1 ? "Connected" : "Error"
        });
      } catch {
        return json({ success: false, message: "Database connection failed" }, 500);
      }
    }

    // Setup Super Admin pertama kali, hanya jika belum ada admin
    if (url.pathname === "/api/setup" && request.method === "POST") {
      try {
        const body = await request.json();
        const { setupSecret, password } = body;

      if (
  typeof setupSecret !== "string" ||
  !env.SETUP_SECRET ||
  !safeEqual(setupSecret, env.SETUP_SECRET)
) {
  return json({
    success: false,
    message: "Setup secret tidak cocok"
  }, 403);
}

        const count = await env.DB.prepare(
          "SELECT COUNT(*) AS total FROM admins"
        ).first();

        if (count.total > 0) {
          return json({ success: false, message: "Akun admin sudah dibuat" }, 409);
        }

        if (typeof password !== "string" || password.length < 12 || password.length > 128) {
          return json({
            success: false,
            message: "Password harus 12 sampai 128 karakter"
          }, 400);
        }

        const username = "ADMINUSA";
        const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
        const hash = await passwordHash(password, salt);

        await env.DB.prepare(
          "INSERT INTO admins (username, password_hash) VALUES (?, ?)"
        ).bind(username, `${salt}:${hash}`).run();

        const admin = await env.DB.prepare(
          "SELECT id, username FROM admins WHERE username = ?"
        ).bind(username).first();

        const cookie = await createSession(request, env, admin.id);

        return json({
          success: true,
          message: "Super Admin berhasil dibuat",
          username: admin.username
        }, 201, { "Set-Cookie": cookie });
} catch (error) {
  console.error("SETUP ERROR:", error?.stack || error?.message || "Unknown error");

  return json({
    success: false,
    message: "Setup gagal"
  }, 500);
}
    } // Penutup endpoint /api/setup


    // Login Super Admin
    if (url.pathname === "/api/login" && request.method === "POST") {
      try {
        const body = await request.json();
        const { username, password } = body;

        if (typeof username !== "string" || typeof password !== "string") {
          return json({ success: false, message: "Username atau password salah" }, 401);
        }

        const admin = await env.DB.prepare(
          "SELECT id, username, password_hash, role FROM admins WHERE username = ?"
        ).bind(username).first();

        if (!admin) {
          return json({ success: false, message: "Username atau password salah" }, 401);
        }

        const [salt, storedHash] = admin.password_hash.split(":");
        const calculatedHash = await passwordHash(password, salt);

        if (!safeEqual(calculatedHash, storedHash)) {
          return json({ success: false, message: "Username atau password salah" }, 401);
        }

        const cookie = await createSession(request, env, admin.id);

        return json({
  success: true,
  message: "Login berhasil",
  username: admin.username,
  role: admin.role
}, 200, { "Set-Cookie": cookie });
      } catch {
        return json({ success: false, message: "Login gagal" }, 500);
      }
    }

    // Periksa sesi login
    if (url.pathname === "/api/me" && request.method === "GET") {
      const admin = await getAdmin(request, env);

      if (!admin) {
        return json({ success: false, message: "Belum login" }, 401);
      }

      return json({ success: true, admin });
    }

    // Logout
    if (url.pathname === "/api/logout" && request.method === "POST") {
      const token = getCookie(request, SESSION_COOKIE);

      if (token) {
        const tokenHash = await sha256(token);
        await env.DB.prepare(
          "DELETE FROM admin_sessions WHERE id = ?"
        ).bind(tokenHash).run();
      }

      return json(
        { success: true, message: "Logout berhasil" },
        200,
        { "Set-Cookie": cookieHeader(request, "", 0) }
      );
    }

  
// Daftar anggota untuk website publik
if (
  url.pathname === "/api/public/members" &&
  request.method === "GET"
) {
  try {
    const members = await env.DB.prepare(
      "SELECT id, game_nick, full_name, uid, status, photo_url FROM members WHERE status = 'Aktif' ORDER BY created_at DESC"
    ).all();

    const categories = await env.DB.prepare(
      "SELECT * FROM member_categories"
    ).all();

    const managementRoles = await env.DB.prepare(
      "SELECT * FROM member_management_roles"
    ).all();

    const gameRoles = await env.DB.prepare(
      "SELECT * FROM member_game_roles"
    ).all();

    const result = members.results.map(member => ({
      ...member,

      categories: categories.results
        .filter(item => item.member_id === member.id)
        .map(item => item.category),

      managementRoles: managementRoles.results
        .filter(item => item.member_id === member.id)
        .map(item => item.role),

      gameRoles: gameRoles.results
        .filter(item => item.member_id === member.id)
        .map(item => ({
          category: item.category,
          role: item.role
        }))
    }));

    return json({
      success: true,
      total: result.length,
      members: result
    });

  } catch (error) {
    return json({
      success: false,
      message: "Gagal mengambil data anggota"
    }, 500);
  }
}
// Menampilkan Name Card anggota dari R2
if (
  url.pathname.startsWith("/media/") &&
  request.method === "GET"
) {
  try {
    const key = decodeURIComponent(
      url.pathname.substring("/media/".length)
    );

  
    // Validasi lokasi dan nama file
    const validFile =
      /^(?:(?:members|opponents|news|events)\/[A-Za-z0-9._-]+\.(?:jpg|jpeg|png|webp)|creative\/(?:images\/[A-Za-z0-9._-]+\.(?:jpg|jpeg|png|webp)|audio\/[A-Za-z0-9._-]+\.(?:mp3|wav|ogg)|videos\/[A-Za-z0-9._-]+\.(?:mp4|webm)))$/i;

    if (!validFile.test(key)) {
      return new Response("File tidak ditemukan", { status: 404 });
    }


    // Pastikan file terdaftar di database
    let registeredFile;

    if (key.startsWith("members/")) {
      registeredFile = await env.DB.prepare(
        "SELECT id FROM members WHERE photo_url = ? AND status = 'Aktif'"
      ).bind(key).first();
    } else if (key.startsWith("opponents/")) {
  registeredFile = await env.DB.prepare(
    "SELECT id FROM matches WHERE opponent_logo = ? LIMIT 1"
  ).bind(key).first();

} else if (key.startsWith("events/")) {
  registeredFile = await env.DB.prepare(
    "SELECT id FROM event_teams WHERE logo_key = ? LIMIT 1"
  ).bind(key).first();

} else if (key.startsWith("creative/")) {
  registeredFile = await env.DB.prepare(
    `SELECT id FROM creative_works
     WHERE cover_key = ? OR media_key = ?
     LIMIT 1`
  ).bind(key, key).first();

} else {
  registeredFile = await env.DB.prepare(
    "SELECT id FROM news WHERE image_key = ? LIMIT 1"
  ).bind(key).first();
}

    if (!registeredFile) {
      return new Response("File tidak ditemukan", { status: 404 });
    }

    // Ambil gambar dari R2
    const object = await env.BUCKET.get(key);

    if (!object) {
      return new Response("File tidak ditemukan", { status: 404 });
    }

    const extension = key.split(".").pop().toLowerCase();


const mimeTypes = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  mp4: "video/mp4",
  webm: "video/webm"
};


    return new Response(object.body, {
      headers: {
        "Content-Type": mimeTypes[extension],
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff"
      }
    });

  } catch (error) {
    return new Response("Gagal mengambil gambar", { status: 500 });
  }
}

    // Proteksi seluruh endpoint admin
    if (url.pathname.startsWith("/api/admin/")) {
      const admin = await getAdmin(request, env);

      if (!admin) {
        return json({ success: false, message: "Akses ditolak" }, 401);
      }
// Pembatasan akses Member Admin
if (admin.role === "member_admin") {
  const allowedMethods = {
    "/api/admin/members": ["GET", "POST"],
    "/api/admin/upload-photo": ["POST"]
  };

  const method = request.method;
  const path = url.pathname;

  let allowed = false;

  if (
    allowedMethods[path] &&
    allowedMethods[path].includes(method)
  ) {
    allowed = true;
  }

// Izin edit dan hapus anggota berdasarkan ID
const memberIdPath = path.match(
  new RegExp("^/api/admin/members/[0-9]+$")
);

if (
  memberIdPath &&
  (method === "PUT" || method === "DELETE")
) {
  allowed = true;
}
  if (!allowed) {
    return json({
      success: false,
      message: "Kamu tidak memiliki izin untuk fitur ini"
    }, 403);
  }
}

      // Fitur Event hanya untuk Super Admin, termasuk di level server.
      if (
        (url.pathname === "/api/admin/event" ||
          url.pathname.startsWith("/api/admin/event/")) &&
        !isSuperAdmin(admin)
      ) {
        return json({
          success: false,
          message: "Fitur Event hanya untuk Super Admin"
        }, 403);
      }

      // ==============================
      // MANAJEMEN AKUN ADMIN
      // Khusus Super Admin
      // ==============================

      // Daftar akun admin
      if (
        url.pathname === "/api/admin/admins" &&
        request.method === "GET"
      ) {
        try {
          const result = await env.DB.prepare(`
            SELECT id, username, role, created_at
            FROM admins
            ORDER BY created_at ASC
          `).all();

          return json({
            success: true,
            admins: result.results
          });
        } catch (error) {
          return json({
            success: false,
            message: "Gagal mengambil daftar admin"
          }, 500);
        }
      }

      // Membuat akun Member Admin
      if (
        url.pathname === "/api/admin/admins" &&
        request.method === "POST"
      ) {
        try {
          const data = await request.json();

          const username = String(data.username || "").trim();
          const password = data.password;

          if (!/^[A-Za-z0-9_]{4,30}$/.test(username)) {
            return json({
              success: false,
              message: "Username harus 4–30 karakter, hanya huruf, angka, dan underscore"
            }, 400);
          }

          if (
            typeof password !== "string" ||
            password.length < 12 ||
            password.length > 128
          ) {
            return json({
              success: false,
              message: "Password harus 12–128 karakter"
            }, 400);
          }

          const existing = await env.DB.prepare(
            "SELECT id FROM admins WHERE username = ?"
          ).bind(username).first();

          if (existing) {
            return json({
              success: false,
              message: "Username sudah digunakan"
            }, 409);
          }

          const salt = hex(
            crypto.getRandomValues(new Uint8Array(16))
          );

          const hash = await passwordHash(password, salt);

          await env.DB.prepare(`
            INSERT INTO admins (username, password_hash, role)
            VALUES (?, ?, 'member_admin')
          `).bind(username, `${salt}:${hash}`).run();

          return json({
            success: true,
            message: "Akun Member Admin berhasil dibuat"
          }, 201);

        } catch (error) {
          return json({
            success: false,
            message: "Gagal membuat akun Member Admin"
          }, 500);
        }
      }

      // Menghapus akun Member Admin
      const deleteAdminMatch = url.pathname.match(
        /^\/api\/admin\/admins\/([0-9]+)$/
      );

      if (deleteAdminMatch && request.method === "DELETE") {
        try {
          const adminId = Number(deleteAdminMatch[1]);

          const target = await env.DB.prepare(`
            SELECT id, username, role
            FROM admins
            WHERE id = ?
          `).bind(adminId).first();

          if (!target) {
            return json({
              success: false,
              message: "Akun admin tidak ditemukan"
            }, 404);
          }

          if (target.role !== "member_admin") {
            return json({
              success: false,
              message: "Akun Super Admin tidak boleh dihapus"
            }, 403);
          }

          await env.DB.prepare(
            "DELETE FROM admin_sessions WHERE admin_id = ?"
          ).bind(adminId).run();

          await env.DB.prepare(
            "DELETE FROM admins WHERE id = ?"
          ).bind(adminId).run();

          return json({
            success: true,
            message: "Akun Member Admin berhasil dihapus"
          });

        } catch (error) {
          return json({
            success: false,
            message: "Gagal menghapus akun Member Admin"
          }, 500);
        }
      }

// Upload gambar berita ke Cloudflare R2
if (
  url.pathname === "/api/admin/upload-news-image" &&
  request.method === "POST"
) {
  try {
    const formData = await request.formData();
    const file = formData.get("image");

    if (!(file instanceof File) || file.size === 0) {
      return json({
        success: false,
        message: "Pilih gambar berita terlebih dahulu"
      }, 400);
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
      return json({
        success: false,
        message: "Format gambar harus JPG, PNG, atau WEBP"
      }, 400);
    }

    if (file.size > 5 * 1024 * 1024) {
      return json({
        success: false,
        message: "Ukuran gambar maksimal 5 MB"
      }, 400);
    }

    const extension = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp"
    }[file.type];

    const key = `news/${crypto.randomUUID()}.${extension}`;

    await env.BUCKET.put(key, file.stream(), {
      httpMetadata: {
        contentType: file.type
      }
    });

    return json({
      success: true,
      message: "Gambar berita berhasil diunggah",
      imageKey: key
    }, 201);

  } catch {
    return json({
      success: false,
      message: "Upload gambar berita gagal"
    }, 500);
  }
}

// Upload media Creative Work ke Cloudflare R2
if (
  url.pathname === "/api/admin/upload-creative-media" &&
  request.method === "POST"
) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return json({
        success: false,
        message: "Pilih file terlebih dahulu"
      }, 400);
    }

    const allowedTypes = {
      "image/jpeg": { folder: "images", ext: "jpg", max: 5 },
      "image/png": { folder: "images", ext: "png", max: 5 },
      "image/webp": { folder: "images", ext: "webp", max: 5 },
      "audio/mpeg": { folder: "audio", ext: "mp3", max: 15 },
      "audio/wav": { folder: "audio", ext: "wav", max: 15 },
      "audio/ogg": { folder: "audio", ext: "ogg", max: 15 },
      "video/mp4": { folder: "videos", ext: "mp4", max: 25 },
      "video/webm": { folder: "videos", ext: "webm", max: 25 }
    };

    const media = allowedTypes[file.type];

    if (!media) {
      return json({
        success: false,
        message: "Format file tidak didukung"
      }, 400);
    }

    if (file.size > media.max * 1024 * 1024) {
      return json({
        success: false,
        message: `Ukuran maksimal file ${media.max} MB`
      }, 400);
    }

    const key = `creative/${media.folder}/${crypto.randomUUID()}.${media.ext}`;

    await env.BUCKET.put(key, file.stream(), {
      httpMetadata: {
        contentType: file.type
      }
    });

    return json({
      success: true,
      message: "Media Creative Work berhasil diunggah",
      mediaKey: key,
      mediaType: media.folder
    }, 201);

  } catch (error) {
    return json({
      success: false,
      message: "Upload media Creative Work gagal"
    }, 500);
  }
}

      // Daftar Creative Work untuk dashboard admin
      if (
        url.pathname === "/api/admin/creative-works" &&
        request.method === "GET"
      ) {
        try {
          const result = await env.DB.prepare(`
            SELECT *
            FROM creative_works
            ORDER BY sort_order ASC, created_at DESC
          `).all();

          return json({
            success: true,
            total: result.results.length,
            works: result.results
          });

        } catch (error) {
          return json({
            success: false,
            message: "Gagal mengambil daftar Creative Work"
          }, 500);
        }
      }

      // Tambah Creative Work
      if (
        url.pathname === "/api/admin/creative-works" &&
        request.method === "POST"
      ) {
        try {
          const data = await request.json();

     const category = String(data.category || "").trim();
const title = String(data.title || "").trim();
const description = String(data.description || "").trim();
const coverKey = String(data.coverKey || "").trim();
const mediaType = String(data.mediaType || "").trim();
const mediaKey = String(data.mediaKey || "").trim();
const credits = String(data.credits || "").trim();
const status = String(data.status || "Draft").trim();
const sortOrder = Number(data.sortOrder || 0);
          const validCategories = [
            "Mascot",
            "Logo & Identity",
            "Video Production",
            "Music & Audio"
          ];

          const mediaFolders = {
            image: "creative/images/",
            audio: "creative/audio/",
            video: "creative/videos/"
          };

          if (
            !validCategories.includes(category) ||
            !["image", "audio", "video"].includes(mediaType) ||
            !["Draft", "Published", "Archived"].includes(status)
          ) {
            return json({
              success: false,
              message: "Kategori, media, atau status tidak valid"
            }, 400);
          }

          if (!title || !mediaKey) {
            return json({
              success: false,
              message: "Judul dan file media wajib diisi"
            }, 400);
          }

          if (
            title.length > 200 ||
            description.length > 2000 ||
            credits.length > 300 ||
            !Number.isInteger(sortOrder)
          ) {
            return json({
              success: false,
              message: "Data karya tidak valid atau terlalu panjang"
            }, 400);
          }

          if (!mediaKey.startsWith(mediaFolders[mediaType])) {
            return json({
              success: false,
              message: "File media tidak sesuai jenisnya"
            }, 400);
          }

          const mediaObject = await env.BUCKET.head(mediaKey);

          if (!mediaObject) {
            return json({
              success: false,
              message: "File media tidak ditemukan"
            }, 400);
          }

          if (coverKey) {
            if (!coverKey.startsWith("creative/images/")) {
              return json({
                success: false,
                message: "File cover tidak valid"
              }, 400);
            }

            const coverObject = await env.BUCKET.head(coverKey);

            if (!coverObject) {
              return json({
                success: false,
                message: "File cover tidak ditemukan"
              }, 400);
            }
          }

          const id = crypto.randomUUID();

          await env.DB.prepare(`
            INSERT INTO creative_works (
              id, category, title, description,
              cover_key, media_type, media_key,
              credits, status, sort_order
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).bind(
            id,
            category,
            title,
            description || null,
            coverKey || null,
            mediaType,
            mediaKey,
            credits || null,
            status,
            sortOrder
          ).run();

          return json({
            success: true,
            message: "Creative Work berhasil ditambahkan",
            workId: id
          }, 201);

        } catch (error) {
          return json({
            success: false,
            message: "Gagal menambahkan Creative Work"
          }, 500);
        }
      }

      // Edit Creative Work
      const editCreativeMatch = url.pathname.match(
        /^\/api\/admin\/creative-works\/([a-f0-9-]+)$/i
      );

      if (editCreativeMatch && request.method === "PUT") {
        try {
          const workId = editCreativeMatch[1];
          const data = await request.json();

          const existing = await env.DB.prepare(
            "SELECT * FROM creative_works WHERE id = ?"
          ).bind(workId).first();

          if (!existing) {
            return json({
              success: false,
              message: "Creative Work tidak ditemukan"
            }, 404);
          }

          const category = String(data.category || "").trim();
          const title = String(data.title || "").trim();
          const description = String(data.description || "").trim();
          const coverKey = String(data.cover_key || "").trim();
          const mediaType = String(data.media_type || "").trim();
          const mediaKey = String(data.media_key || "").trim();
          const credits = String(data.credits || "").trim();
          const status = String(data.status || "").trim();
          const sortOrder = Number(data.sort_order ?? existing.sort_order);

          const validCategories = [
            "Mascot",
            "Logo & Identity",
            "Video Production",
            "Music & Audio"
          ];

          const mediaFolders = {
            image: "creative/images/",
            audio: "creative/audio/",
            video: "creative/videos/"
          };
console.log("CREATIVE DEBUG:", {
  category,
  mediaType,
  status
});
          if (
            !validCategories.includes(category) ||
            !["image", "audio", "video"].includes(mediaType) ||
            !["Draft", "Published", "Archived"].includes(status) ||
            !title ||
            title.length > 200 ||
            description.length > 2000 ||
            credits.length > 300 ||
            !Number.isInteger(sortOrder)
          ) {
            return json({
              success: false,
              message: "Data Creative Work tidak valid"
            }, 400);
          }

          const finalMediaKey = mediaKey || existing.media_key;

          if (!finalMediaKey.startsWith(mediaFolders[mediaType])) {
            return json({
              success: false,
              message: "File media tidak sesuai jenisnya"
            }, 400);
          }

          if (mediaKey) {
            const mediaObject = await env.BUCKET.head(mediaKey);

            if (!mediaObject) {
              return json({
                success: false,
                message: "File media tidak ditemukan"
              }, 400);
            }
          }

          const finalCoverKey = coverKey || existing.cover_key || null;

          if (finalCoverKey) {
            if (!finalCoverKey.startsWith("creative/images/")) {
              return json({
                success: false,
                message: "File cover tidak valid"
              }, 400);
            }

            const coverObject = await env.BUCKET.head(finalCoverKey);

            if (!coverObject) {
              return json({
                success: false,
                message: "File cover tidak ditemukan"
              }, 400);
            }
          }

          await env.DB.prepare(`
            UPDATE creative_works
            SET category = ?,
                title = ?,
                description = ?,
                cover_key = ?,
                media_type = ?,
                media_key = ?,
                credits = ?,
                status = ?,
                sort_order = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).bind(
            category,
            title,
            description || null,
            finalCoverKey,
            mediaType,
            finalMediaKey,
            credits || null,
            status,
            sortOrder,
            workId
          ).run();

          // Hapus file lama jika diganti dan tidak dipakai karya lain
          const oldFiles = [
            existing.media_key,
            existing.cover_key
          ];

          const newFiles = [
            finalMediaKey,
            finalCoverKey
          ];

          for (const oldKey of oldFiles) {
            if (oldKey && !newFiles.includes(oldKey)) {
              const used = await env.DB.prepare(`
                SELECT id FROM creative_works
                WHERE (media_key = ? OR cover_key = ?)
                  AND id != ?
                LIMIT 1
              `).bind(oldKey, oldKey, workId).first();

              if (!used) {
                await env.BUCKET.delete(oldKey);
              }
            }
          }

          return json({
            success: true,
            message: "Creative Work berhasil diperbarui"
          });

        } catch (error) {
          return json({
            success: false,
            message: "Gagal memperbarui Creative Work"
          }, 500);
        }
      }

      // Hapus Creative Work
      if (editCreativeMatch && request.method === "DELETE") {
        try {
          const workId = editCreativeMatch[1];

          const existing = await env.DB.prepare(
            "SELECT * FROM creative_works WHERE id = ?"
          ).bind(workId).first();

          if (!existing) {
            return json({
              success: false,
              message: "Creative Work tidak ditemukan"
            }, 404);
          }

          await env.DB.prepare(
            "DELETE FROM creative_works WHERE id = ?"
          ).bind(workId).run();

          const oldFiles = [
            existing.media_key,
            existing.cover_key
          ];

          for (const oldKey of oldFiles) {
            if (oldKey) {
              const used = await env.DB.prepare(`
                SELECT id FROM creative_works
                WHERE media_key = ? OR cover_key = ?
                LIMIT 1
              `).bind(oldKey, oldKey).first();

              if (!used) {
                await env.BUCKET.delete(oldKey);
              }
            }
          }

          return json({
            success: true,
            message: "Creative Work berhasil dihapus"
          });

        } catch (error) {
          return json({
            success: false,
            message: "Gagal menghapus Creative Work"
          }, 500);
        }
      }

      // Upload foto anggota ke Cloudflare R2
      if (url.pathname === "/api/admin/upload-photo" &&
          request.method === "POST") {
        try {
          const formData = await request.formData();
          const file = formData.get("photo");

          if (!(file instanceof File) || file.size === 0) {
            return json({
              success: false,
              message: "Pilih foto terlebih dahulu"
            }, 400);
          }

          const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
          ];

          if (!allowedTypes.includes(file.type)) {
            return json({
              success: false,
              message: "Format foto harus JPG, PNG, atau WEBP"
            }, 400);
          }

          if (file.size > 5 * 1024 * 1024) {
            return json({
              success: false,
              message: "Ukuran foto maksimal 5 MB"
            }, 400);
          }

          const extension = {
            "image/jpeg": "jpg",
            "image/png": "png",
            "image/webp": "webp"
          }[file.type];

          const key = `members/${crypto.randomUUID()}.${extension}`;

          await env.BUCKET.put(key, file.stream(), {
            httpMetadata: {
              contentType: file.type
            }
          });

          return json({
            success: true,
            message: "Foto berhasil diunggah",
            photoKey: key
          }, 201);

        } catch {
          return json({
            success: false,
            message: "Upload foto gagal"
          }, 500);
        }
      }

      // Upload logo lawan ke Cloudflare R2
      if (
        url.pathname === "/api/admin/upload-opponent-logo" &&
        request.method === "POST"
      ) {
        try {
          const formData = await request.formData();
          const file = formData.get("logo");

          if (!(file instanceof File) || file.size === 0) {
            return json({
              success: false,
              message: "Pilih logo lawan terlebih dahulu"
            }, 400);
          }

          const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
          ];

          if (!allowedTypes.includes(file.type)) {
            return json({
              success: false,
              message: "Format logo harus JPG, PNG, atau WEBP"
            }, 400);
          }

          if (file.size > 5 * 1024 * 1024) {
            return json({
              success: false,
              message: "Ukuran logo maksimal 5 MB"
            }, 400);
          }

          const extension = {
            "image/jpeg": "jpg",
            "image/png": "png",
            "image/webp": "webp"
          }[file.type];

          const key = `opponents/${crypto.randomUUID()}.${extension}`;

          await env.BUCKET.put(key, file.stream(), {
            httpMetadata: {
              contentType: file.type
            }
          });

          return json({
            success: true,
            message: "Logo lawan berhasil diunggah",
            logoKey: key
          }, 201);

        } catch {
          return json({
            success: false,
            message: "Upload logo lawan gagal"
          }, 500);
        }
      }

      // Tambah anggota baru
      if (url.pathname === "/api/admin/members" &&
          request.method === "POST") {
        try {
          const data = await request.json();

          const gameNick = String(data.game_nick || "").trim();
          const fullName = String(data.full_name || "").trim();
          const uid = String(data.uid || "").trim();
          const status = data.status;
          const photoKey = String(data.photo_url || "").trim();

          const categories = [...new Set(data.categories || [])];
          const managementRole = data.management_role || "";
          const compeRoles = [...new Set(data.compe_roles || [])];
          const casualRoles = [...new Set(data.casual_roles || [])];
         

          const validCategories = [
         "Management",
         "Competitive",
         "Casual",
         "Detonation",
         "Operations"
];
const validGameRoles = [
  "Assault",
  "Recon",
  "Medic / Support",
  "Engineer",
  "All Role"
];
          if (!gameNick || !fullName || !uid || !photoKey) {
            return json({
              success: false,
              message: "Semua identitas dan Name Card wajib diisi"
            }, 400);
          }

          if (!["Aktif", "Tidak Aktif"].includes(status)) {
            return json({
              success: false,
              message: "Status anggota tidak valid"
            }, 400);
          }

          if (
            !Array.isArray(data.categories) ||
            categories.length === 0 ||
            categories.some(item => !validCategories.includes(item))
          ) {
            return json({
              success: false,
              message: "Pilih kategori anggota yang valid"
            }, 400);
          }

          if (categories.includes("Management") && !managementRole) {
            return json({
              success: false,
              message: "Pilih satu jabatan Management"
            }, 400);
          }

          if (
            categories.includes("Competitive") &&
            (
              compeRoles.length === 0 ||
              compeRoles.some(role => !validGameRoles.includes(role)) ||
              (compeRoles.includes("All Role") && compeRoles.length > 1)
            )
          ) {
            return json({
              success: false,
              message: "Role Competitive tidak valid"
            }, 400);
          }

          if (
            categories.includes("Casual") &&
            (
              casualRoles.length === 0 ||
              casualRoles.some(role => !validGameRoles.includes(role)) ||
              (casualRoles.includes("All Role") && casualRoles.length > 1)
            )
          ) {
            return json({
              success: false,
              message: "Role Casual tidak valid"
            }, 400);
          }

          if (
            !categories.includes("Management") && managementRole ||
            !categories.includes("Competitive") && compeRoles.length ||
            !categories.includes("Casual") && casualRoles.length
          ) {
            return json({
              success: false,
              message: "Role tidak sesuai dengan kategori"
            }, 400);
          }

          if (
            ![
              "Founder",
              "Co-Founder",
              "General Manager",
              "Casual Division Manager",
              "Admin Competitive",
              "Secretary",
              "Coach",
              "Analyst",
              "Business & Finance Manager",
              "Broadcast & Production Manager",
              "League Operation",
              "Server Operations Manager",
              "Public Relation"
            ].includes(managementRole) &&
            categories.includes("Management")
          ) {
            return json({
              success: false,
              message: "Jabatan Management tidak valid"
            }, 400);
          }

          const insert = await env.DB.prepare(
            `INSERT INTO members
             (game_nick, full_name, uid, status, photo_url)
             VALUES (?, ?, ?, ?, ?)`
          ).bind(
            gameNick,
            fullName,
            uid,
            status,
            photoKey
          ).run();

          const memberId = insert.meta.last_row_id;

          const statements = [];

          for (const category of categories) {
            statements.push(
              env.DB.prepare(
                "INSERT INTO member_categories (member_id, category) VALUES (?, ?)"
              ).bind(memberId, category)
            );
          }

          if (categories.includes("Management")) {
            statements.push(
              env.DB.prepare(
                "INSERT INTO member_management_roles (member_id, role) VALUES (?, ?)"
              ).bind(memberId, managementRole)
            );
          }

          for (const role of compeRoles) {
            statements.push(
              env.DB.prepare(
                "INSERT INTO member_game_roles (member_id, category, role) VALUES (?, ?, ?)"
              ).bind(memberId, "Competitive", role)
            );
          }

          for (const role of casualRoles) {
            statements.push(
              env.DB.prepare(
                "INSERT INTO member_game_roles (member_id, category, role) VALUES (?, ?, ?)"
              ).bind(memberId, "Casual", role)
            );
          }

          if (statements.length > 0) {
            await env.DB.batch(statements);
          }

          return json({
            success: true,
            message: "Anggota berhasil ditambahkan",
            memberId
          }, 201);

          } catch (error) {
    console.error("ERROR TAMBAH ANGGOTA:", error);

    if (error.message && error.message.includes("UNIQUE")) {
            return json({
              success: false,
              message: "UID tersebut sudah terdaftar"
            }, 409);
          }

          return json({
            success: false,
            message: "Gagal menyimpan data anggota"
          }, 500);
        }
      }

      // Edit data anggota
      const editMemberMatch = url.pathname.match(
        /^\/api\/admin\/members\/(\d+)$/
      );

      if (editMemberMatch && request.method === "PUT") {
        try {
          const memberId = Number(editMemberMatch[1]);
          const data = await request.json();

          const gameNick = String(data.game_nick || "").trim();
          const fullName = String(data.full_name || "").trim();
          const uid = String(data.uid || "").trim();
          const status = data.status;
          const managementRole = data.management_role || "";
          const photoKey = String(data.photo_url || "").trim();

          const categories = [...new Set(data.categories || [])];
          const compeRoles = [...new Set(data.compe_roles || [])];
          const casualRoles = [...new Set(data.casual_roles || [])];

          const validCategories = [
            "Management",
            "Competitive",
            "Casual",
            "Detonation",
            "Operations"
          ];
          const validGameRoles = [
  "Assault",
  "Recon",
  "Medic / Support",
  "Engineer",
  "All Role"
];

          const validManagementRoles = [
            "Founder",
            "Co-Founder",
            "General Manager",
            "Casual Division Manager",
            "Admin Competitive",
            "Secretary",
            "Coach",
            "Analyst",
            "Business & Finance Manager",
            "Broadcast & Production Manager",
            "League Operation",
            "Server Operations Manager",
            "Public Relation"
          ];

          if (!gameNick || !fullName || !uid) {
            return json({
              success: false,
              message: "Nick Game, Nama, dan UID wajib diisi"
            }, 400);
          }

          if (!["Aktif", "Tidak Aktif"].includes(status)) {
            return json({
              success: false,
              message: "Status tidak valid"
            }, 400);
          }

          if (
            !Array.isArray(data.categories) ||
            categories.length === 0 ||
            categories.some(item => !validCategories.includes(item))
          ) {
            return json({
              success: false,
              message: "Kategori anggota tidak valid"
            }, 400);
          }

          if (
            categories.includes("Management") &&
            !validManagementRoles.includes(managementRole)
          ) {
            return json({
              success: false,
              message: "Jabatan Management tidak valid"
            }, 400);
          }

          if (
            !categories.includes("Management") && managementRole
          ) {
            return json({
              success: false,
              message: "Jabatan tidak sesuai kategori"
            }, 400);
          }

          if (
            categories.includes("Competitive") &&
            (
              compeRoles.length === 0 ||
              compeRoles.some(role => !validGameRoles.includes(role)) ||
              (compeRoles.includes("All Role") && compeRoles.length > 1)
            )
          ) {
            return json({
              success: false,
              message: "Role Competitive tidak valid"
            }, 400);
          }

          if (
            categories.includes("Casual") &&
            (
              casualRoles.length === 0 ||
              casualRoles.some(role => !validGameRoles.includes(role)) ||
              (casualRoles.includes("All Role") && casualRoles.length > 1)
            )
          ) {
            return json({
              success: false,
              message: "Role Casual tidak valid"
            }, 400);
          }

          if (
            !categories.includes("Competitive") && compeRoles.length ||
            !categories.includes("Casual") && casualRoles.length
          ) {
            return json({
              success: false,
              message: "Role tidak sesuai kategori"
            }, 400);
          }

          const oldMember = await env.DB.prepare(
            "SELECT * FROM members WHERE id = ?"
          ).bind(memberId).first();

          if (!oldMember) {
            return json({
              success: false,
              message: "Anggota tidak ditemukan"
            }, 404);
          }

          const finalPhotoKey = photoKey || oldMember.photo_url;

          const statements = [
            env.DB.prepare(`
              UPDATE members
              SET game_nick = ?,
                  full_name = ?,
                  uid = ?,
                  status = ?,
                  photo_url = ?,
                  updated_at = CURRENT_TIMESTAMP
              WHERE id = ?
            `).bind(
              gameNick,
              fullName,
              uid,
              status,
              finalPhotoKey,
              memberId
            ),

            env.DB.prepare(
              "DELETE FROM member_categories WHERE member_id = ?"
            ).bind(memberId),

            env.DB.prepare(
              "DELETE FROM member_management_roles WHERE member_id = ?"
            ).bind(memberId),

            env.DB.prepare(
              "DELETE FROM member_game_roles WHERE member_id = ?"
            ).bind(memberId)
          ];

          for (const category of categories) {
            statements.push(
              env.DB.prepare(
                "INSERT INTO member_categories (member_id, category) VALUES (?, ?)"
              ).bind(memberId, category)
            );
          }

          if (categories.includes("Management")) {
            statements.push(
              env.DB.prepare(
                "INSERT INTO member_management_roles (member_id, role) VALUES (?, ?)"
              ).bind(memberId, managementRole)
            );
          }

          for (const role of compeRoles) {
            statements.push(
              env.DB.prepare(
                "INSERT INTO member_game_roles (member_id, category, role) VALUES (?, ?, ?)"
              ).bind(memberId, "Competitive", role)
            );
          }

          for (const role of casualRoles) {
            statements.push(
              env.DB.prepare(
                "INSERT INTO member_game_roles (member_id, category, role) VALUES (?, ?, ?)"
              ).bind(memberId, "Casual", role)
            );
          }

          await env.DB.batch(statements);

          // Hapus foto lama jika diganti dengan foto baru
          if (photoKey && photoKey !== oldMember.photo_url) {
            await env.BUCKET.delete(oldMember.photo_url);
          }

          return json({
            success: true,
            message: "Data anggota berhasil diperbarui"
          });

        } catch (error) {
            console.error("ERROR EDIT ANGGOTA:", error);
          if (error.message && error.message.includes("UNIQUE")) {
            
            return json({
              success: false,
              message: "UID tersebut sudah digunakan anggota lain"
            }, 409);
          }

          return json({
            success: false,
            message: "Gagal memperbarui data anggota"
          }, 500);
        }
      }

      // Hapus anggota
      const deleteMemberMatch = url.pathname.match(
        /^\/api\/admin\/members\/(\d+)$/
      );

      if (deleteMemberMatch && request.method === "DELETE") {
        try {
          const memberId = Number(deleteMemberMatch[1]);

          const member = await env.DB.prepare(
            "SELECT id, photo_url FROM members WHERE id = ?"
          ).bind(memberId).first();

          if (!member) {
            return json({
              success: false,
              message: "Anggota tidak ditemukan"
            }, 404);
          }

          // Hapus data terkait dari D1
          await env.DB.batch([
            env.DB.prepare(
              "DELETE FROM member_categories WHERE member_id = ?"
            ).bind(memberId),

            env.DB.prepare(
              "DELETE FROM member_management_roles WHERE member_id = ?"
            ).bind(memberId),

            env.DB.prepare(
              "DELETE FROM member_game_roles WHERE member_id = ?"
            ).bind(memberId),

            env.DB.prepare(
              "DELETE FROM members WHERE id = ?"
            ).bind(memberId)
          ]);

          // Hapus Name Card dari R2
          let photoDeleted = true;

          if (member.photo_url) {
            try {
              await env.BUCKET.delete(member.photo_url);
            } catch {
              photoDeleted = false;
            }
          }

          return json({
            success: true,
            message: photoDeleted
              ? "Anggota berhasil dihapus"
              : "Data anggota terhapus, tetapi file foto gagal dihapus",
            photoDeleted
          });

        } catch {
          return json({
            success: false,
            message: "Gagal menghapus anggota"
          }, 500);
        }
      }

      // Daftar anggota
      if (url.pathname === "/api/admin/members" &&
          request.method === "GET") {
        try {
          const members = await env.DB.prepare(
            "SELECT * FROM members ORDER BY created_at DESC"
          ).all();

          const categories = await env.DB.prepare(
            "SELECT * FROM member_categories"
          ).all();

          const managementRoles = await env.DB.prepare(
            "SELECT * FROM member_management_roles"
          ).all();

          const gameRoles = await env.DB.prepare(
            "SELECT * FROM member_game_roles"
          ).all();

          const result = members.results.map(member => ({
            ...member,
            categories: categories.results
              .filter(item => item.member_id === member.id)
              .map(item => item.category),

            managementRoles: managementRoles.results
              .filter(item => item.member_id === member.id)
              .map(item => item.role),

            gameRoles: gameRoles.results
              .filter(item => item.member_id === member.id)
              .map(item => ({
                category: item.category,
                role: item.role
              }))
          }));

          return json({
            success: true,
            total: result.length,
            members: result
          });
        } catch {
          return json({
            success: false,
            message: "Gagal mengambil data anggota"
          }, 500);
        }
      }

      // Daftar berita untuk dashboard admin
      if (
        url.pathname === "/api/admin/news" &&
        request.method === "GET"
      ) {
        try {
          const result = await env.DB.prepare(`
            SELECT
              news.*,
              matches.opponent AS match_opponent
            FROM news
            LEFT JOIN matches ON news.match_id = matches.id
            ORDER BY news.created_at DESC
          `).all();

          return json({
            success: true,
            total: result.results.length,
            news: result.results
          });

        } catch (error) {
          return json({
            success: false,
            message: "Gagal mengambil daftar berita"
          }, 500);
        }
      }

      // Tambah berita baru
      if (
        url.pathname === "/api/admin/news" &&
        request.method === "POST"
      ) {
        try {
          const data = await request.json();

          const category = String(data.category || "Announcement").trim();
          const title = String(data.title || "").trim();
          const excerpt = String(data.excerpt || "").trim();
          const content = String(data.content || "").trim();
          const imageKey = String(data.image_key || "").trim();
          const status = String(data.status || "Draft").trim();
          const matchId = data.match_id ? Number(data.match_id) : null;

          const validCategories = [
            "Match Result",
            "Roster Update",
            "Collaboration",
            "Announcement"
          ];

          if (
            !validCategories.includes(category) ||
            !["Draft", "Published", "Archived"].includes(status)
          ) {
            return json({
              success: false,
              message: "Kategori atau status berita tidak valid"
            }, 400);
          }

          if (!title || !content) {
            return json({
              success: false,
              message: "Judul dan isi berita wajib diisi"
            }, 400);
          }

          if (title.length > 200 || excerpt.length > 500) {
            return json({
              success: false,
              message: "Judul atau ringkasan terlalu panjang"
            }, 400);
          }

          if (
            imageKey &&
            !/^news\/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(imageKey)
          ) {
            return json({
              success: false,
              message: "Referensi gambar berita tidak valid"
            }, 400);
          }

          if (imageKey) {
            const imageObject = await env.BUCKET.head(imageKey);

            if (!imageObject) {
              return json({
                success: false,
                message: "File gambar berita tidak ditemukan"
              }, 400);
            }
          }

          if (matchId !== null) {
            if (!Number.isInteger(matchId) || matchId <= 0) {
              return json({
                success: false,
                message: "Referensi pertandingan tidak valid"
              }, 400);
            }

            const match = await env.DB.prepare(
              "SELECT id FROM matches WHERE id = ?"
            ).bind(matchId).first();

            if (!match) {
              return json({
                success: false,
                message: "Pertandingan tidak ditemukan"
              }, 404);
            }
          }

          const publishedAt = status === "Published"
            ? new Date().toISOString()
            : null;

          const result = await env.DB.prepare(`
            INSERT INTO news (
              match_id,
              category,
              title,
              excerpt,
              content,
              image_key,
              status,
              published_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `).bind(
            matchId,
            category,
            title,
            excerpt || null,
            content,
            imageKey || null,
            status,
            publishedAt
          ).run();

          return json({
            success: true,
            message: "Berita berhasil ditambahkan",
            newsId: result.meta.last_row_id
          }, 201);

        } catch (error) {
          return json({
            success: false,
            message: "Gagal menambahkan berita"
          }, 500);
        }
      }

      // Edit berita
      const editNewsMatch = url.pathname.match(
        /^\/api\/admin\/news\/(\d+)$/
      );

      if (editNewsMatch && request.method === "PUT") {
        try {
          const newsId = Number(editNewsMatch[1]);
          const data = await request.json();

          const category = String(data.category || "").trim();
          const title = String(data.title || "").trim();
          const excerpt = String(data.excerpt || "").trim();
          const content = String(data.content || "").trim();
          const imageKey = String(data.image_key || "").trim();
          const status = String(data.status || "").trim();
          const matchId = data.match_id ? Number(data.match_id) : null;

          const validCategories = [
            "Match Result",
            "Roster Update",
            "Collaboration",
            "Announcement"
          ];

          if (
            !validCategories.includes(category) ||
            !["Draft", "Published", "Archived"].includes(status)
          ) {
            return json({
              success: false,
              message: "Kategori atau status berita tidak valid"
            }, 400);
          }

          if (!title || !content) {
            return json({
              success: false,
              message: "Judul dan isi berita wajib diisi"
            }, 400);
          }

          if (title.length > 200 || excerpt.length > 500) {
            return json({
              success: false,
              message: "Judul atau ringkasan terlalu panjang"
            }, 400);
          }

          const existing = await env.DB.prepare(
            "SELECT * FROM news WHERE id = ?"
          ).bind(newsId).first();

          if (!existing) {
            return json({
              success: false,
              message: "Berita tidak ditemukan"
            }, 404);
          }

          let imageToSave = existing.image_key || null;

          if (imageKey) {
            if (
              !/^news\/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(imageKey)
            ) {
              return json({
                success: false,
                message: "Referensi gambar berita tidak valid"
              }, 400);
            }

            const imageObject = await env.BUCKET.head(imageKey);

            if (!imageObject) {
              return json({
                success: false,
                message: "File gambar berita tidak ditemukan"
              }, 400);
            }

            imageToSave = imageKey;
          }

          if (matchId !== null) {
            if (!Number.isInteger(matchId) || matchId <= 0) {
              return json({
                success: false,
                message: "Referensi pertandingan tidak valid"
              }, 400);
            }

            const match = await env.DB.prepare(
              "SELECT id FROM matches WHERE id = ?"
            ).bind(matchId).first();

            if (!match) {
              return json({
                success: false,
                message: "Pertandingan tidak ditemukan"
              }, 404);
            }
          }

          let publishedAt = existing.published_at;

          if (status === "Published" && !publishedAt) {
            publishedAt = new Date().toISOString();
          }

          if (status !== "Published") {
            publishedAt = null;
          }

          await env.DB.prepare(`
            UPDATE news
            SET match_id = ?,
                category = ?,
                title = ?,
                excerpt = ?,
                content = ?,
                image_key = ?,
                status = ?,
                published_at = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).bind(
            matchId,
            category,
            title,
            excerpt || null,
            content,
            imageToSave,
            status,
            publishedAt,
            newsId
          ).run();

          // Hapus gambar lama jika diganti
          if (imageKey && imageKey !== existing.image_key) {
            await env.BUCKET.delete(existing.image_key);
          }

          return json({
            success: true,
            message: "Berita berhasil diperbarui"
          });

        } catch (error) {
          return json({
            success: false,
            message: "Gagal memperbarui berita"
          }, 500);
        }
      }

      // Hapus berita
      if (editNewsMatch && request.method === "DELETE") {
        try {
          const newsId = Number(editNewsMatch[1]);

          const existing = await env.DB.prepare(
            "SELECT id, image_key FROM news WHERE id = ?"
          ).bind(newsId).first();

          if (!existing) {
            return json({
              success: false,
              message: "Berita tidak ditemukan"
            }, 404);
          }

          await env.DB.prepare(
            "DELETE FROM news WHERE id = ?"
          ).bind(newsId).run();

          if (existing.image_key) {
            try {
              await env.BUCKET.delete(existing.image_key);
            } catch {
              // Data berita sudah terhapus meskipun file gagal dihapus
            }
          }

          return json({
            success: true,
            message: "Berita berhasil dihapus"
          });

        } catch (error) {
          return json({
            success: false,
            message: "Gagal menghapus berita"
          }, 500);
        }
      }

      // Daftar jadwal pertandingan
      if (
        url.pathname === "/api/admin/matches" &&
        request.method === "GET"
      ) {
        try {
          const matches = await env.DB.prepare(
            "SELECT * FROM matches ORDER BY scheduled_at ASC"
          ).all();

          return json({
            success: true,
            total: matches.results.length,
            matches: matches.results
          });
        } catch (error) {
          return json({
            success: false,
            message: "Gagal mengambil jadwal pertandingan"
          }, 500);
        }
      }

     
      // Tambah jadwal pertandingan
      if (
        url.pathname === "/api/admin/matches" &&
        request.method === "POST"
      ) {
        try {
          const data = await request.json();

          const opponent = String(data.opponent || "").trim();
          const matchType = String(data.match_type || "Scrim").trim();
          const scheduledAt = String(data.scheduled_at || "").trim();
          const notes = String(data.notes || "").trim();
          const mapName = String(data.map_name || "").trim();
          const opponentLogo = String(data.opponent_logo || "").trim();

          if (!opponent || !scheduledAt) {
            return json({
              success: false,
              message: "Nama lawan dan tanggal pertandingan wajib diisi"
            }, 400);
          }

          if (
            opponent.length > 100 ||
            matchType.length > 50 ||
            mapName.length > 80
          ) {
            return json({
              success: false,
              message: "Nama lawan, jenis pertandingan, atau map terlalu panjang"
            }, 400);
          }

          if (
            opponentLogo &&
            !/^opponents\/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(opponentLogo)
          ) {
            return json({
              success: false,
              message: "Referensi logo lawan tidak valid"
            }, 400);
          }

          if (opponentLogo) {
            const logoObject = await env.BUCKET.head(opponentLogo);

            if (!logoObject) {
              return json({
                success: false,
                message: "File logo lawan tidak ditemukan"
              }, 400);
            }
          }

          if (!/(Z|[+-]\d{2}:\d{2})$/i.test(scheduledAt)) {
            return json({
              success: false,
              message: "Format tanggal harus menyertakan zona waktu"
            }, 400);
          }

          const parsedDate = new Date(scheduledAt);

          if (Number.isNaN(parsedDate.getTime())) {
            return json({
              success: false,
              message: "Tanggal pertandingan tidak valid"
            }, 400);
          }

          const normalizedDate = parsedDate.toISOString();

          const result = await env.DB.prepare(
            `INSERT INTO matches
              (opponent, match_type, scheduled_at, notes, map_name, opponent_logo)
             VALUES (?, ?, ?, ?, ?, ?)`
          ).bind(
            opponent,
            matchType || "Scrim",
            normalizedDate,
            notes || null,
            mapName || null,
            opponentLogo || null
          ).run();

          return json({
            success: true,
            message: "Jadwal pertandingan berhasil ditambahkan",
            matchId: result.meta.last_row_id
          }, 201);

        } catch (error) {
          console.error("Gagal menambahkan jadwal pertandingan", error);
          return json({
            success: false,
            message: "Gagal menambahkan jadwal pertandingan"
          }, 500);
        }
      }

    
      // Edit jadwal pertandingan
      const editMatch = url.pathname.match(
        /^\/api\/admin\/matches\/(\d+)$/
      );

      if (editMatch && request.method === "PUT") {
        try {
          const matchId = Number(editMatch[1]);
          const data = await request.json();

          const opponent = String(data.opponent || "").trim();
          const matchType = String(data.match_type || "").trim();
          const scheduledAt = String(data.scheduled_at || "").trim();
          const notes = String(data.notes || "").trim();
          const mapName = String(data.map_name || "").trim();
          const opponentLogo = String(data.opponent_logo || "").trim();

          if (!opponent || !matchType || !scheduledAt) {
            return json({
              success: false,
              message: "Nama lawan, jenis pertandingan, dan tanggal wajib diisi"
            }, 400);
          }

          if (
            opponent.length > 100 ||
            matchType.length > 50 ||
            mapName.length > 80
          ) {
            return json({
              success: false,
              message: "Nama lawan, jenis pertandingan, atau map terlalu panjang"
            }, 400);
          }

          if (!/(Z|[+-]\d{2}:\d{2})$/i.test(scheduledAt)) {
            return json({
              success: false,
              message: "Format tanggal harus menyertakan zona waktu"
            }, 400);
          }

          const parsedDate = new Date(scheduledAt);

          if (Number.isNaN(parsedDate.getTime())) {
            return json({
              success: false,
              message: "Tanggal pertandingan tidak valid"
            }, 400);
          }

          const existing = await env.DB.prepare(
            "SELECT id, opponent_logo FROM matches WHERE id = ?"
          ).bind(matchId).first();

          if (!existing) {
            return json({
              success: false,
              message: "Jadwal tidak ditemukan"
            }, 404);
          }

          // Jika logo baru dikirim, validasi dan gunakan logo baru.
          // Jika tidak, pertahankan logo sebelumnya.
          let logoToSave = existing.opponent_logo || null;

          if (opponentLogo) {
            if (!/^opponents\/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(opponentLogo)) {
              return json({
                success: false,
                message: "Referensi logo lawan tidak valid"
              }, 400);
            }

            const logoObject = await env.BUCKET.head(opponentLogo);

            if (!logoObject) {
              return json({
                success: false,
                message: "File logo lawan tidak ditemukan"
              }, 400);
            }

            logoToSave = opponentLogo;
          }

          await env.DB.prepare(`
            UPDATE matches
            SET opponent = ?,
                match_type = ?,
                scheduled_at = ?,
                notes = ?,
                map_name = ?,
                opponent_logo = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).bind(
            opponent,
            matchType,
            parsedDate.toISOString(),
            notes || null,
            mapName || null,
            logoToSave,
            matchId
          ).run();

          return json({
            success: true,
            message: "Jadwal berhasil diperbarui"
          });

        } catch (error) {
          return json({
            success: false,
            message: "Gagal memperbarui jadwal"
          }, 500);
        }
      }

// Simpan hasil pertandingan
const matchResultPath = url.pathname.match(
  /^\/api\/admin\/matches\/(\d+)\/result$/
);

if (matchResultPath && request.method === "PATCH") {
  try {
    const matchId = Number(matchResultPath[1]);
    const data = await request.json();

    const usaScore = Number(data.usa_score);
    const opponentScore = Number(data.opponent_score);

    if (
      !Number.isInteger(usaScore) ||
      !Number.isInteger(opponentScore) ||
      usaScore < 0 ||
      opponentScore < 0
    ) {
      return json({
        success: false,
        message: "Skor harus berupa angka bulat dan tidak boleh negatif"
      }, 400);
    }

    const existing = await env.DB.prepare(
      "SELECT id FROM matches WHERE id = ?"
    ).bind(matchId).first();

    if (!existing) {
      return json({
        success: false,
        message: "Pertandingan tidak ditemukan"
      }, 404);
    }

    const result =
      usaScore > opponentScore ? "WIN" :
      usaScore < opponentScore ? "LOSE" : "DRAW";

    await env.DB.prepare(`
      UPDATE matches
      SET usa_score = ?,
          opponent_score = ?,
          result = ?,
          status = 'Completed',
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(
      usaScore,
      opponentScore,
      result,
      matchId
    ).run();

    return json({
      success: true,
      message: "Hasil pertandingan berhasil disimpan",
      result
    });

  } catch (error) {
    return json({
      success: false,
      message: "Gagal menyimpan hasil pertandingan"
    }, 500);
  }
}
      // Hapus jadwal pertandingan
      if (editMatch && request.method === "DELETE") {
        try {
          const matchId = Number(editMatch[1]);

          const existing = await env.DB.prepare(
            "SELECT id FROM matches WHERE id = ?"
          ).bind(matchId).first();

          if (!existing) {
            return json({
              success: false,
              message: "Jadwal tidak ditemukan"
            }, 404);
          }

          await env.DB.prepare(
            "DELETE FROM matches WHERE id = ?"
          ).bind(matchId).run();

          return json({
            success: true,
            message: "Jadwal berhasil dihapus"
          });

        } catch (error) {
          return json({
            success: false,
            message: "Gagal menghapus jadwal"
          }, 500);
        }
      }
// Pengaturan status recruitment - khusus Super Admin
if (
  url.pathname === "/api/admin/settings/recruitment" &&
  request.method === "GET"
) {
  try {
    const setting = await env.DB.prepare(
      "SELECT value FROM site_settings WHERE key = 'recruitment_status'"
    ).first();

    return json({
      success: true,
      status: setting?.value || "CLOSED"
    });
  } catch (error) {
    return json({
      success: false,
      message: "Gagal mengambil status recruitment"
    }, 500);
  }
}

if (
  url.pathname === "/api/admin/settings/recruitment" &&
  request.method === "PUT"
) {
  try {
    const data = await request.json();
    const status = String(data.status || "").toUpperCase();

    if (!["OPEN", "CLOSED"].includes(status)) {
      return json({
        success: false,
        message: "Status recruitment tidak valid"
      }, 400);
    }

    await env.DB.prepare(`
      INSERT INTO site_settings (key, value, updated_at)
      VALUES ('recruitment_status', ?, CURRENT_TIMESTAMP)
      ON CONFLICT(key) DO UPDATE SET
        value = excluded.value,
        updated_at = CURRENT_TIMESTAMP
    `).bind(status).run();

    return json({
      success: true,
      message: "Status recruitment berhasil diperbarui",
      status
    });
  } catch (error) {
    return json({
      success: false,
      message: "Gagal memperbarui status recruitment"
    }, 500);
  }
}
      // ==============================
      // EVENT: USA ROAD TO GLORY
      // ==============================
      const eventApi = "/api/admin/event";

      if (url.pathname === eventApi && request.method === "GET") {
        try {
          const event = await loadEventSnapshot(env);
          return json({ success: true, event });
        } catch (error) {
          console.error("EVENT GET ERROR:", error?.stack || error?.message || error);
          return json({
            success: false,
            message: "Gagal memuat data event"
          }, 500);
        }
      }

      if (url.pathname === `${eventApi}/settings` && request.method === "PUT") {
        try {
          const data = await request.json();
          const title = cleanText(data.title, 120);
          const youtube = validHttpUrl(data.youtube_url);
          const tiktok = validHttpUrl(data.tiktok_url);

          if (!title) {
            return json({
              success: false,
              message: "Judul event wajib diisi"
            }, 400);
          }
          if (youtube === null || tiktok === null) {
            return json({
              success: false,
              message: "Link YouTube/TikTok tidak valid"
            }, 400);
          }

          const current = await env.DB.prepare(
            "SELECT format_config FROM event_settings WHERE id = 1"
          ).first();
          const config = parseFormatConfig(
            data.format_config === undefined
              ? current?.format_config
              : data.format_config
          );

          await env.DB.prepare(`
            UPDATE event_settings
            SET title = ?, youtube_url = ?, tiktok_url = ?,
                format_config = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = 1
          `).bind(
            title,
            youtube || null,
            tiktok || null,
            JSON.stringify(config)
          ).run();

          return json({
            success: true,
            message: "Pengaturan event berhasil disimpan",
            event: await loadEventSnapshot(env)
          });
        } catch (error) {
          console.error("EVENT SETTINGS ERROR:", error?.stack || error?.message || error);
          return json({
            success: false,
            message: "Gagal menyimpan pengaturan event"
          }, 500);
        }
      }

      if (
        url.pathname === `${eventApi}/upload-logo` &&
        request.method === "POST"
      ) {
        try {
          const formData = await request.formData();
          const file = formData.get("logo");

          if (!(file instanceof File) || file.size === 0) {
            return json({
              success: false,
              message: "Pilih file logo terlebih dahulu"
            }, 400);
          }

          const allowed = {
            "image/jpeg": "jpg",
            "image/png": "png",
            "image/webp": "webp"
          };
          const extension = allowed[file.type];

          if (!extension) {
            return json({
              success: false,
              message: "Format logo harus JPG, PNG, atau WEBP"
            }, 400);
          }

          if (file.size > 2 * 1024 * 1024) {
            return json({
              success: false,
              message: "Ukuran logo maksimal 2 MB"
            }, 400);
          }

          const key = `events/${crypto.randomUUID()}.${extension}`;

          await env.BUCKET.put(key, file.stream(), {
            httpMetadata: { contentType: file.type }
          });

          return json({
            success: true,
            message: "Logo berhasil diunggah",
            logo_key: key,
            logo_url: mediaUrl(key)
          }, 201);
        } catch (error) {
          console.error("EVENT LOGO UPLOAD ERROR:", error?.stack || error?.message || error);
          return json({
            success: false,
            message: "Gagal mengunggah logo"
          }, 500);
        }
      }

      if (url.pathname === `${eventApi}/teams` && request.method === "POST") {
        try {
          const data = await request.json();
          const name = cleanText(data.name, 60);
          const logoKey = await validLogoKey(env, data.logo_key);

          if (!name) {
            return json({
              success: false,
              message: "Nama tim wajib diisi"
            }, 400);
          }
          if (logoKey === false) {
            return json({
              success: false,
              message: "Logo tidak valid"
            }, 400);
          }

          const existing = await env.DB.prepare(
            "SELECT id FROM event_teams WHERE name = ? COLLATE NOCASE"
          ).bind(name).first();

          if (existing) {
            return json({
              success: false,
              message: "Nama tim sudah digunakan"
            }, 409);
          }

          await env.DB.prepare(
            "INSERT INTO event_teams (name, logo_key) VALUES (?, ?)"
          ).bind(name, logoKey).run();

          const team = await env.DB.prepare(
            "SELECT id, name, logo_key FROM event_teams WHERE name = ? COLLATE NOCASE"
          ).bind(name).first();

          return json({
            success: true,
            message: "Tim berhasil ditambahkan",
            team: {
              id: team.id,
              name: team.name,
              logo_key: team.logo_key || null,
              logo_url: mediaUrl(team.logo_key || null),
              initials: initialsFor(team.name)
            }
          }, 201);
        } catch (error) {
          console.error("EVENT TEAM CREATE ERROR:", error?.stack || error?.message || error);
          return json({
            success: false,
            message: "Gagal menambahkan tim"
          }, 500);
        }
      }

      const eventTeamMatch = url.pathname.match(
        /^\/api\/admin\/event\/teams\/([0-9]+)$/
      );

      if (eventTeamMatch && request.method === "PUT") {
        try {
          const teamId = Number(eventTeamMatch[1]);
          const data = await request.json();
          const name = cleanText(data.name, 60);

          const current = await env.DB.prepare(
            "SELECT id, name, logo_key FROM event_teams WHERE id = ?"
          ).bind(teamId).first();

          if (!current) {
            return json({
              success: false,
              message: "Tim tidak ditemukan"
            }, 404);
          }
          if (!name) {
            return json({
              success: false,
              message: "Nama tim wajib diisi"
            }, 400);
          }

          let logoKey = current.logo_key || null;
          let logoChanged = false;

          if (Object.prototype.hasOwnProperty.call(data, "logo_key")) {
            const checked = await validLogoKey(env, data.logo_key);
            if (checked === false) {
              return json({
                success: false,
                message: "Logo tidak valid"
              }, 400);
            }
            logoKey = checked;
            logoChanged = checked !== (current.logo_key || null);
          }

          const duplicate = await env.DB.prepare(
            "SELECT id FROM event_teams WHERE name = ? COLLATE NOCASE AND id <> ?"
          ).bind(name, teamId).first();

          if (duplicate) {
            return json({
              success: false,
              message: "Nama tim sudah digunakan"
            }, 409);
          }

          await env.DB.prepare(`
            UPDATE event_teams
            SET name = ?, logo_key = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).bind(name, logoKey, teamId).run();

          if (logoChanged && current.logo_key) {
            try {
              await env.BUCKET.delete(current.logo_key);
            } catch {}
          }

          return json({
            success: true,
            message: "Tim berhasil diperbarui",
            team: {
              id: teamId,
              name,
              logo_key: logoKey,
              logo_url: mediaUrl(logoKey),
              initials: initialsFor(name)
            }
          });
        } catch (error) {
          console.error("EVENT TEAM UPDATE ERROR:", error?.stack || error?.message || error);
          return json({
            success: false,
            message: "Gagal memperbarui tim"
          }, 500);
        }
      }

      if (eventTeamMatch && request.method === "DELETE") {
        try {
          const teamId = Number(eventTeamMatch[1]);
          const current = await env.DB.prepare(
            "SELECT id, logo_key FROM event_teams WHERE id = ?"
          ).bind(teamId).first();

          if (!current) {
            return json({
              success: false,
              message: "Tim tidak ditemukan"
            }, 404);
          }

          await env.DB.prepare("DELETE FROM event_teams WHERE id = ?")
            .bind(teamId).run();

          if (current.logo_key) {
            try {
              await env.BUCKET.delete(current.logo_key);
            } catch {}
          }

          return json({
            success: true,
            message: "Tim berhasil dihapus"
          });
        } catch (error) {
          console.error("EVENT TEAM DELETE ERROR:", error?.stack || error?.message || error);
          return json({
            success: false,
            message: "Gagal menghapus tim"
          }, 500);
        }
      }

      const eventRosterMatch = url.pathname.match(
        /^\/api\/admin\/event\/teams\/([0-9]+)\/roster$/
      );

      if (eventRosterMatch && request.method === "PUT") {
        try {
          const teamId = Number(eventRosterMatch[1]);
          const data = await request.json();
          const checked = validateRoster(data.players);

          const current = await env.DB.prepare(
            "SELECT id, name FROM event_teams WHERE id = ?"
          ).bind(teamId).first();

          if (!current) {
            return json({
              success: false,
              message: "Tim tidak ditemukan"
            }, 404);
          }
          if (checked.error) {
            return json({
              success: false,
              message: checked.error
            }, 400);
          }

          const existingResult = await env.DB.prepare(`
            SELECT id, player_type, slot
            FROM event_team_players
            WHERE team_id = ?
          `).bind(teamId).all();

          const existingMap = {};
          existingResult.results.forEach(player => {
            existingMap[`${player.player_type}:${player.slot}`] = player.id;
          });

          const keepIds = new Set();
          const statements = [];

          checked.clean.forEach(player => {
            const key = `${player.type}:${player.slot}`;
            const existingId = existingMap[key] || null;

            if (existingId) {
              keepIds.add(existingId);
              statements.push(
                env.DB.prepare(`
                  UPDATE event_team_players
                  SET nickname = ?, role = ?, is_commander = ?
                  WHERE id = ?
                `).bind(
                  player.nickname,
                  player.role,
                  player.is_commander,
                  existingId
                )
              );
            } else {
              statements.push(
                env.DB.prepare(`
                  INSERT INTO event_team_players
                    (team_id, player_type, slot, nickname, role, is_commander)
                  VALUES (?, ?, ?, ?, ?, ?)
                `).bind(
                  teamId,
                  player.type,
                  player.slot,
                  player.nickname,
                  player.role,
                  player.is_commander
                )
              );
            }
          });

          existingResult.results.forEach(player => {
            if (!keepIds.has(player.id)) {
              statements.push(
                env.DB.prepare(
                  "DELETE FROM event_team_players WHERE id = ?"
                ).bind(player.id)
              );
            }
          });

          await env.DB.batch(statements);

          return json({
            success: true,
            message: `Roster ${current.name} berhasil disimpan`
          });
        } catch (error) {
          console.error("EVENT ROSTER ERROR:", error?.stack || error?.message || error);
          return json({
            success: false,
            message: "Gagal menyimpan roster"
          }, 500);
        }
      }

      if (
        url.pathname === `${eventApi}/groups/slots` &&
        request.method === "PUT"
      ) {
        try {
          const data = await request.json();
          const settings = await env.DB.prepare(
            "SELECT draw_locked, format_config FROM event_settings WHERE id = 1"
          ).first();
          const config = parseFormatConfig(settings?.format_config);

          if (settings?.draw_locked === 1) {
            return json({
              success: false,
              message: "Buka kunci grup terlebih dahulu sebelum mengubah slot"
            }, 403);
          }

          const error = validateEventSlots(data.slots, config);
          if (error) {
            return json({ success: false, message: error }, 400);
          }

          const teamRows = await env.DB.prepare(
            "SELECT id FROM event_teams"
          ).all();
          const availableIds = new Set(teamRows.results.map(row => row.id));
          const sentIds = new Set(
            data.slots.map(item => Number(item.team_id))
          );

          if ([...sentIds].some(id => !availableIds.has(id))) {
            return json({
              success: false,
              message: "Tim pada slot tidak ditemukan"
            }, 400);
          }

          const statements = [
            env.DB.prepare("DELETE FROM event_group_slots")
          ];

          data.slots.forEach(item => {
            statements.push(
              env.DB.prepare(`
                INSERT INTO event_group_slots (group_code, slot, team_id)
                VALUES (?, ?, ?)
              `).bind(
                String(item.group_code).toUpperCase(),
                Number(item.slot),
                Number(item.team_id)
              )
            );
          });

          await env.DB.batch(statements);
          await assignGroupMatchTeams(env);
          await refreshR16Teams(env, config);

          return json({
            success: true,
            message: "Slot grup berhasil disimpan"
          });
        } catch (error) {
          console.error("EVENT SLOTS ERROR:", error?.stack || error?.message || error);
          return json({
            success: false,
            message: "Gagal menyimpan slot grup"
          }, 500);
        }
      }

      if (
        url.pathname === `${eventApi}/draw/lock` &&
        request.method === "POST"
      ) {
        try {
          let slots = null;
          let data = {};

          try {
            data = await request.json();
          } catch {}

          if (Array.isArray(data.slots)) {
            slots = data.slots;
          }

          const settings = await env.DB.prepare(
            "SELECT format_config FROM event_settings WHERE id = 1"
          ).first();
          const config = parseFormatConfig(settings?.format_config);

          if (!slots) {
            const saved = await env.DB.prepare(`
              SELECT team_id, group_code, slot FROM event_group_slots
            `).all();
            slots = saved.results;
          }

          const error = validateEventSlots(slots, config);
          if (error) {
            return json({ success: false, message: error }, 400);
          }

          const teamRows = await env.DB.prepare(
            "SELECT id FROM event_teams"
          ).all();
          const availableIds = new Set(teamRows.results.map(row => row.id));
          const sentIds = new Set(slots.map(item => Number(item.team_id)));

          if ([...sentIds].some(id => !availableIds.has(id))) {
            return json({
              success: false,
              message: "Tim pada slot tidak ditemukan"
            }, 400);
          }

          const statements = [env.DB.prepare("DELETE FROM event_group_slots")];
          slots.forEach(item => {
            statements.push(
              env.DB.prepare(`
                INSERT INTO event_group_slots (group_code, slot, team_id)
                VALUES (?, ?, ?)
              `).bind(
                String(item.group_code).toUpperCase(),
                Number(item.slot),
                Number(item.team_id)
              )
            );
          });
          await env.DB.batch(statements);

          await resetKnockout(env, {
            includeR16Teams: true,
            clearRanks: true
          });
          await assignGroupMatchTeams(env);

          await env.DB.prepare(`
            UPDATE event_settings
            SET draw_locked = 1, updated_at = CURRENT_TIMESTAMP
            WHERE id = 1
          `).run();

          await refreshR16Teams(env, config);

          return json({
            success: true,
            message: "Penempatan grup berhasil dikunci",
            event: await loadEventSnapshot(env)
          });
        } catch (error) {
          console.error("EVENT DRAW LOCK ERROR:", error?.stack || error?.message || error);
          return json({
            success: false,
            message: "Gagal mengunci penempatan grup"
          }, 500);
        }
      }

      if (
        url.pathname === `${eventApi}/draw/unlock` &&
        request.method === "POST"
      ) {
        try {
          const settings = await env.DB.prepare(
            "SELECT draw_locked, format_config FROM event_settings WHERE id = 1"
          ).first();

          if (settings?.draw_locked !== 1) {
            return json({
              success: false,
              message: "Grup belum dikunci"
            }, 400);
          }

          await env.DB.batch([
            env.DB.prepare(`
              UPDATE event_matches
              SET team1_id = NULL,
                  team2_id = NULL,
                  team1_score = NULL,
                  team2_score = NULL,
                  winner_team_id = NULL,
                  status = 'not_started',
                  updated_at = CURRENT_TIMESTAMP
              WHERE stage = 'group'
            `)
          ]);

          await resetKnockout(env, {
            includeR16Teams: true,
            clearRanks: true
          });

          await env.DB.prepare(`
            UPDATE event_settings
            SET draw_locked = 0, published = 0, updated_at = CURRENT_TIMESTAMP
            WHERE id = 1
          `).run();

          return json({
            success: true,
            message: "Kunci grup dibuka. Seluruh skor dan status pertandingan direset.",
            event: await loadEventSnapshot(env)
          });
        } catch (error) {
          console.error("EVENT DRAW UNLOCK ERROR:", error?.stack || error?.message || error);
          return json({
            success: false,
            message: "Gagal membuka kunci grup"
          }, 500);
        }
      }

      const eventMatchDetails = url.pathname.match(
        /^\/api\/admin\/event\/matches\/([0-9]+)\/details$/
      );

      if (eventMatchDetails && request.method === "GET") {
        try {
          const detail = await loadEventMatchDetail(
            env,
            Number(eventMatchDetails[1])
          );
          if (!detail) {
            return json({
              success: false,
              message: "Pertandingan tidak ditemukan"
            }, 404);
          }
          return json({ success: true, ...detail });
        } catch (error) {
          console.error("EVENT MATCH DETAIL ERROR:", error?.stack || error?.message || error);
          return json({
            success: false,
            message: "Gagal memuat detail pertandingan"
          }, 500);
        }
      }

      if (eventMatchDetails && request.method === "PUT") {
        try {
          const matchId = Number(eventMatchDetails[1]);
          const data = await request.json();
          const match = await env.DB.prepare(
            "SELECT * FROM event_matches WHERE id = ?"
          ).bind(matchId).first();

          if (!match) {
            return json({
              success: false,
              message: "Pertandingan tidak ditemukan"
            }, 404);
          }

          const settings = await env.DB.prepare(
            "SELECT format_config FROM event_settings WHERE id = 1"
          ).first();
          const config = parseFormatConfig(settings?.format_config);
          const { teamMap, playerMap } = await loadEventTeams(env);
          const has = key => Object.prototype.hasOwnProperty.call(data, key);

          let team1Id = match.team1_id || null;
          let team2Id = match.team2_id || null;

          if (has("team1_id")) {
            const parsed = parseIdOrNull(data.team1_id);
            if (parsed === false) {
              return json({
                success: false,
                message: "Tim 1 tidak valid"
              }, 400);
            }
            team1Id = parsed;
          }
          if (has("team2_id")) {
            const parsed = parseIdOrNull(data.team2_id);
            if (parsed === false) {
              return json({
                success: false,
                message: "Tim 2 tidak valid"
              }, 400);
            }
            team2Id = parsed;
          }

          if ((team1Id && !teamMap[team1Id]) || (team2Id && !teamMap[team2Id])) {
            return json({
              success: false,
              message: "Tim yang dipilih tidak ditemukan"
            }, 400);
          }
          if (team1Id && team2Id && team1Id === team2Id) {
            return json({
              success: false,
              message: "Tim 1 dan tim 2 tidak boleh sama"
            }, 400);
          }

          const sourced = Boolean(
            match.source1_match_id || match.source2_match_id
          );
          if (
            sourced &&
            ((has("team1_id") && team1Id !== (match.team1_id || null)) ||
              (has("team2_id") && team2Id !== (match.team2_id || null)))
          ) {
            return json({
              success: false,
              message:
                "Tim pada babak lanjutan diatur otomatis dari pemenang pertandingan sebelumnya"
            }, 400);
          }

          let stage = match.stage;
          let groupCode = match.group_code || null;

          if (has("stage")) {
            if (
              !["group", "round_of_16", "quarterfinal", "semifinal", "final"]
                .includes(data.stage)
            ) {
              return json({
                success: false,
                message: "Babak pertandingan tidak valid"
              }, 400);
            }
            stage = data.stage;
            if (stage === "group") {
              groupCode = String(
                data.group_code || match.group_code || ""
              ).toUpperCase();
            } else {
              groupCode = null;
            }
          } else if (has("group_code") && stage === "group") {
            groupCode = String(data.group_code || "").toUpperCase();
          }

          if (stage === "group" && !config.groups.includes(groupCode)) {
            return json({
              success: false,
              message: "Grup pertandingan tidak valid"
            }, 400);
          }

          let sortOrder = match.sort_order;
          let groupKey = match.group_key || "";
          const targetGroupKey = stage === "group" ? groupCode : "";
          const stageMoved =
            stage !== match.stage ||
            (stage === "group" && groupCode !== match.group_code);

          if (stageMoved) {
            const dependent = await env.DB.prepare(`
              SELECT id FROM event_matches
              WHERE source1_match_id = ? OR source2_match_id = ?
              LIMIT 1
            `).bind(matchId, matchId).first();

            if (dependent) {
              return json({
                success: false,
                message:
                  "Babak tidak bisa diubah karena pertandingan ini menjadi sumber babak lanjutan"
              }, 409);
            }

            const nextRow = await env.DB.prepare(`
              SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order
              FROM event_matches
              WHERE stage = ? AND group_key = ?
            `).bind(stage, targetGroupKey).first();

            sortOrder = Number(nextRow?.next_order) || 1;
            groupKey = targetGroupKey;
          }

          let bestOf = match.best_of || 1;
          if (has("best_of")) {
            const parsed = parseBestOf(data.best_of, 1);
            if (parsed === false) {
              return json({
                success: false,
                message: "Format pertandingan harus BO1, BO3, atau BO5"
              }, 400);
            }
            bestOf = parsed;
          }

          let scheduledAt = match.scheduled_at;
          if (has("scheduled_at")) {
            if (data.scheduled_at === null || data.scheduled_at === "") {
              scheduledAt = null;
            } else if (
              !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?\+07:00$/.test(
                String(data.scheduled_at)
              )
            ) {
              return json({
                success: false,
                message: "Waktu harus dalam format WIB (+07:00)"
              }, 400);
            } else {
              scheduledAt = String(data.scheduled_at);
            }
          }

          let youtubeUrl = match.youtube_url || null;
          if (has("youtube_url")) {
            const parsed = validHttpUrl(data.youtube_url);
            if (parsed === null) {
              return json({
                success: false,
                message: "Link YouTube tidak valid"
              }, 400);
            }
            youtubeUrl = parsed || null;
          }

          let tiktokUrl = match.tiktok_url || null;
          if (has("tiktok_url")) {
            const parsed = validHttpUrl(data.tiktok_url);
            if (parsed === null) {
              return json({
                success: false,
                message: "Link TikTok tidak valid"
              }, 400);
            }
            tiktokUrl = parsed || null;
          }

          let status = match.status;
          if (has("status")) {
            if (
              !["not_started", "ongoing", "finished"].includes(data.status)
            ) {
              return json({
                success: false,
                message: "Status pertandingan tidak valid"
              }, 400);
            }
            status = data.status;
          }

          let score1 = match.team1_score;
          let score2 = match.team2_score;

          if (has("team1_score")) {
            score1 = parseScoreOrNull(data.team1_score);
            if (score1 === false) {
              return json({
                success: false,
                message: "Skor tim 1 tidak valid"
              }, 400);
            }
          }
          if (has("team2_score")) {
            score2 = parseScoreOrNull(data.team2_score);
            if (score2 === false) {
              return json({
                success: false,
                message: "Skor tim 2 tidak valid"
              }, 400);
            }
          }

          let gamesPayload = null;
          if (has("games")) {
            if (!Array.isArray(data.games)) {
              return json({
                success: false,
                message: "Data game tidak valid"
              }, 400);
            }
            if (data.games.length > bestOf) {
              return json({
                success: false,
                message: "Jumlah game melebihi format pertandingan"
              }, 400);
            }

            const seenGames = new Set();
            gamesPayload = [];

            for (let index = 0; index < data.games.length; index += 1) {
              const raw = data.games[index] || {};
              const gameNumber = Number(
                raw.game_number === undefined || raw.game_number === null
                  ? index + 1
                  : raw.game_number
              );

              if (
                !Number.isInteger(gameNumber) ||
                gameNumber < 1 ||
                gameNumber > bestOf ||
                seenGames.has(gameNumber)
              ) {
                return json({
                  success: false,
                  message: "Nomor game tidak valid"
                }, 400);
              }
              seenGames.add(gameNumber);

              const winnerId = parseIdOrNull(raw.winner_team_id);
              if (winnerId === false) {
                return json({
                  success: false,
                  message: "Pemenang game tidak valid"
                }, 400);
              }
              if (winnerId && winnerId !== team1Id && winnerId !== team2Id) {
                return json({
                  success: false,
                  message: "Pemenang game harus salah satu tim pada pertandingan"
                }, 400);
              }

              gamesPayload.push({
                game_number: gameNumber,
                map_name: cleanText(raw.map_name, 80),
                winner_team_id: winnerId
              });
            }

            gamesPayload.sort((a, b) => a.game_number - b.game_number);
            for (let index = 0; index < gamesPayload.length; index += 1) {
              if (gamesPayload[index].game_number !== index + 1) {
                return json({
                  success: false,
                  message: "Nomor game harus berurutan mulai dari 1"
                }, 400);
              }
            }

            if (gamesPayload.length && (!team1Id || !team2Id)) {
              return json({
                success: false,
                message: "Tentukan kedua tim sebelum mengisi hasil game"
              }, 400);
            }
          }

          let statsPayload = null;
          if (has("stats")) {
            if (!Array.isArray(data.stats)) {
              return json({
                success: false,
                message: "Data statistik pemain tidak valid"
              }, 400);
            }
            if (!gamesPayload) {
              return json({
                success: false,
                message: "Kirim data game bersama statistik pemain"
              }, 400);
            }

            const gameNumbers = new Set(
              gamesPayload.map(game => game.game_number)
            );
            const seenStats = new Set();
            statsPayload = [];

            data.stats.forEach(raw => {
              const gameNumber = Number(raw && raw.game_number);
              const playerId = parseIdOrNull(raw && raw.player_id);

              if (!gameNumbers.has(gameNumber)) {
                throw new Error("GAME_STATS_MISMATCH");
              }
              if (playerId === false || !playerMap[playerId]) {
                throw new Error("PLAYER_STATS_MISMATCH");
              }

              const player = playerMap[playerId];
              if (player.team_id !== team1Id && player.team_id !== team2Id) {
                throw new Error("PLAYER_STATS_MISMATCH");
              }

              const key = `${gameNumber}:${playerId}`;
              if (seenStats.has(key)) {
                throw new Error("PLAYER_STATS_DUPLICATE");
              }
              seenStats.add(key);

              const points = parseStatNumber(raw.points);
              const kills = parseStatNumber(raw.kills);
              const deaths = parseStatNumber(raw.deaths);
              const assists = parseStatNumber(raw.assists);
              const revives = parseStatNumber(raw.revives);

              if (
                points === false ||
                kills === false ||
                deaths === false ||
                assists === false ||
                revives === false
              ) {
                throw new Error("PLAYER_STATS_INVALID");
              }

              statsPayload.push({
                game_number: gameNumber,
                team_id: player.team_id,
                player_id: playerId,
                points,
                kills,
                deaths,
                assists,
                revives
              });
            });
          }

          let motmPlayerId = match.motm_player_id || null;
          let motmTeamId = match.motm_team_id || null;
          let motmReason = match.motm_reason || null;

          if (has("motm_player_id")) {
            const parsed = parseIdOrNull(data.motm_player_id);
            if (parsed === false) {
              return json({
                success: false,
                message: "Pemain Man of the Match tidak valid"
              }, 400);
            }
            if (parsed) {
              const player = playerMap[parsed];
              if (!player) {
                return json({
                  success: false,
                  message: "Pemain Man of the Match tidak ditemukan"
                }, 400);
              }
              if (player.team_id !== team1Id && player.team_id !== team2Id) {
                return json({
                  success: false,
                  message:
                    "Pemain Man of the Match harus berasal dari kedua tim yang bertanding"
                }, 400);
              }
              motmPlayerId = parsed;
              motmTeamId = player.team_id;
            } else {
              motmPlayerId = null;
              motmTeamId = null;
            }
          }

          if (has("motm_reason")) {
            motmReason = cleanText(data.motm_reason, 80) || null;
          }

          if (motmPlayerId && !motmReason) {
            return json({
              success: false,
              message: "Pilih satu alasan Man of the Match"
            }, 400);
          }
          if (!motmPlayerId) {
            motmTeamId = null;
            motmReason = null;
          }

          if (gamesPayload) {
            if (!gamesPayload.length) {
              score1 = null;
              score2 = null;
              status = "not_started";
            } else {
              score1 = gamesPayload.filter(
                game => game.winner_team_id === team1Id
              ).length;
              score2 = gamesPayload.filter(
                game => game.winner_team_id === team2Id
              ).length;
              status = seriesStatus(bestOf, score1, score2);

              if (status === "finished" && stage !== "group" && score1 === score2) {
                return json({
                  success: false,
                  message: "Pertandingan knockout tidak boleh imbang"
                }, 400);
              }
            }
          } else {
            if ((score1 === null) !== (score2 === null)) {
              return json({
                success: false,
                message: "Isi kedua skor atau kosongkan keduanya"
              }, 400);
            }
            if (score1 !== null && score2 !== null) {
              if (stage !== "group" && score1 === score2) {
                return json({
                  success: false,
                  message: "Pertandingan knockout tidak boleh imbang"
                }, 400);
              }
              status = "finished";
            } else if (status === "finished") {
              return json({
                success: false,
                message: "Status selesai memerlukan skor pertandingan"
              }, 400);
            }

            if (bestOf !== (match.best_of || 1)) {
              const gameCount = await env.DB.prepare(`
                SELECT COUNT(*) AS total
                FROM event_match_games
                WHERE match_id = ?
              `).bind(matchId).first();
              if (Number(gameCount?.total || 0) > bestOf) {
                return json({
                  success: false,
                  message:
                    "Hapus game yang melebihi format baru sebelum menyimpan"
                }, 400);
              }
            }
          }

          let winnerId = null;
          if (
            score1 !== null &&
            score2 !== null &&
            status === "finished" &&
            score1 !== score2
          ) {
            winnerId = score1 > score2 ? team1Id || null : team2Id || null;
          }

          let qualifierChanged = false;
          let beforeQualifiers = null;
          let afterQualifiers = null;

          const scoreChanged =
            score1 !== match.team1_score || score2 !== match.team2_score;
          const teamsChanged =
            team1Id !== (match.team1_id || null) ||
            team2Id !== (match.team2_id || null);

          if (
            match.stage === "group" &&
            stage === "group" &&
            (scoreChanged || teamsChanged)
          ) {
            const collected = await collectGroupStats(env, config);
            const before = rankStandings(
              collected.slots,
              collected.stats,
              config
            );
            beforeQualifiers = qualifierMapFromStandings(before, config);

            const simulated = cloneStats(collected.stats);
            if (match.team1_id && match.team2_id) {
              reverseScore(
                simulated[match.team1_id],
                simulated[match.team2_id],
                match.team1_score,
                match.team2_score,
                config
              );
            }
            if (
              team1Id &&
              team2Id &&
              score1 !== null &&
              score2 !== null
            ) {
              applyScore(
                simulated[team1Id],
                simulated[team2Id],
                score1,
                score2,
                config
              );
            }

            const after = rankStandings(collected.slots, simulated, config);
            afterQualifiers = qualifierMapFromStandings(after, config);
            qualifierChanged =
              qualifierSignature(beforeQualifiers) !==
              qualifierSignature(afterQualifiers);

            if (qualifierChanged && data.confirm_reset !== true) {
              const affected = await env.DB.prepare(`
                SELECT id, stage, group_key, sort_order
                FROM event_matches
                WHERE stage <> 'group'
                ORDER BY
                  CASE stage
                    WHEN 'round_of_16' THEN 1
                    WHEN 'quarterfinal' THEN 2
                    WHEN 'semifinal' THEN 3
                    ELSE 4
                  END ASC,
                  sort_order ASC
              `).all();

              return json({
                success: false,
                message:
                  "Koreksi hasil ini mengubah tim yang lolos. Konfirmasi untuk mereset seluruh pertandingan lanjutan.",
                confirm_required: true,
                qualifiers_before: beforeQualifiers,
                qualifiers_after: afterQualifiers,
                affected_matches: affected.results
              }, 409);
            }
          }

          const statements = [
            env.DB.prepare(`
              UPDATE event_matches
              SET stage = ?, group_key = ?, group_code = ?, sort_order = ?,
                  scheduled_at = ?, status = ?, team1_score = ?, team2_score = ?,
                  winner_team_id = ?, team1_id = ?, team2_id = ?, best_of = ?,
                  youtube_url = ?, tiktok_url = ?, motm_team_id = ?,
                  motm_player_id = ?, motm_reason = ?, updated_at = CURRENT_TIMESTAMP
              WHERE id = ?
            `).bind(
              stage,
              groupKey,
              groupCode,
              sortOrder,
              scheduledAt,
              status,
              score1,
              score2,
              winnerId,
              team1Id,
              team2Id,
              bestOf,
              youtubeUrl,
              tiktokUrl,
              motmTeamId,
              motmPlayerId,
              motmReason,
              matchId
            )
          ];

          if (gamesPayload) {
            statements.push(
              env.DB.prepare(
                "DELETE FROM event_match_games WHERE match_id = ?"
              ).bind(matchId),
              env.DB.prepare(
                "DELETE FROM event_match_player_stats WHERE match_id = ?"
              ).bind(matchId)
            );

            gamesPayload.forEach(game => {
              statements.push(
                env.DB.prepare(`
                  INSERT INTO event_match_games
                    (match_id, game_number, map_name, winner_team_id)
                  VALUES (?, ?, ?, ?)
                `).bind(
                  matchId,
                  game.game_number,
                  game.map_name,
                  game.winner_team_id
                )
              );
            });

            (statsPayload || []).forEach(stat => {
              statements.push(
                env.DB.prepare(`
                  INSERT INTO event_match_player_stats
                    (match_id, game_number, team_id, player_id,
                     points, kills, deaths, assists, revives)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                `).bind(
                  matchId,
                  stat.game_number,
                  stat.team_id,
                  stat.player_id,
                  stat.points,
                  stat.kills,
                  stat.deaths,
                  stat.assists,
                  stat.revives
                )
              );
            });
          }

          if (stage !== "group") {
            statements.push(
              env.DB.prepare(`
                UPDATE event_matches
                SET team1_id = ?, updated_at = CURRENT_TIMESTAMP
                WHERE source1_match_id = ?
              `).bind(winnerId, matchId),
              env.DB.prepare(`
                UPDATE event_matches
                SET team2_id = ?, updated_at = CURRENT_TIMESTAMP
                WHERE source2_match_id = ?
              `).bind(winnerId, matchId)
            );
          }

          await env.DB.batch(statements);

          if (qualifierChanged) {
            await resetKnockout(env, {
              includeR16Teams: false,
              clearRanks: true
            });
          }

          await refreshR16Teams(env, config);

          return json({
            success: true,
            message: qualifierChanged
              ? "Hasil disimpan dan pertandingan lanjutan direset"
              : "Detail pertandingan berhasil disimpan",
            qualifier_changed: qualifierChanged,
            event: await loadEventSnapshot(env)
          });
        } catch (error) {
          if (error?.message === "GAME_STATS_MISMATCH") {
            return json({
              success: false,
              message: "Statistik harus sesuai dengan nomor game yang diisi"
            }, 400);
          }
          if (error?.message === "PLAYER_STATS_MISMATCH") {
            return json({
              success: false,
              message: "Pemain statistik harus berasal dari kedua tim yang bertanding"
            }, 400);
          }
          if (error?.message === "PLAYER_STATS_DUPLICATE") {
            return json({
              success: false,
              message: "Statistik pemain duplikat pada game yang sama"
            }, 400);
          }
          if (error?.message === "PLAYER_STATS_INVALID") {
            return json({
              success: false,
              message: "Statistik pemain tidak valid"
            }, 400);
          }

          console.error("EVENT MATCH DETAIL UPDATE ERROR:", error?.stack || error?.message || error);
          return json({
            success: false,
            message: "Gagal menyimpan detail pertandingan"
          }, 500);
        }
      }

      const eventMatchEdit = url.pathname.match(
        /^\/api\/admin\/event\/matches\/([0-9]+)$/
      );

      if (eventMatchEdit && request.method === "PATCH") {
        try {
          const matchId = Number(eventMatchEdit[1]);
          const data = await request.json();
          const match = await env.DB.prepare(
            "SELECT * FROM event_matches WHERE id = ?"
          ).bind(matchId).first();

          if (!match) {
            return json({
              success: false,
              message: "Pertandingan tidak ditemukan"
            }, 404);
          }

          const settings = await env.DB.prepare(
            "SELECT format_config FROM event_settings WHERE id = 1"
          ).first();
          const config = parseFormatConfig(settings?.format_config);

          let scheduledAt = match.scheduled_at;
          if (Object.prototype.hasOwnProperty.call(data, "scheduled_at")) {
            if (data.scheduled_at === null || data.scheduled_at === "") {
              scheduledAt = null;
            } else if (
              !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?\+07:00$/.test(
                String(data.scheduled_at)
              )
            ) {
              return json({
                success: false,
                message: "Waktu harus dalam format WIB (+07:00)"
              }, 400);
            } else {
              scheduledAt = String(data.scheduled_at);
            }
          }

          let status = match.status;
          if (data.status !== undefined) {
            if (
              !["not_started", "ongoing", "finished"].includes(data.status)
            ) {
              return json({
                success: false,
                message: "Status pertandingan tidak valid"
              }, 400);
            }
            status = data.status;
          }

          let score1 = match.team1_score;
          let score2 = match.team2_score;

          if (Object.prototype.hasOwnProperty.call(data, "team1_score")) {
            score1 = parseScoreOrNull(data.team1_score);
            if (score1 === false) {
              return json({
                success: false,
                message: "Skor tim 1 tidak valid"
              }, 400);
            }
          }
          if (Object.prototype.hasOwnProperty.call(data, "team2_score")) {
            score2 = parseScoreOrNull(data.team2_score);
            if (score2 === false) {
              return json({
                success: false,
                message: "Skor tim 2 tidak valid"
              }, 400);
            }
          }

          if ((score1 === null) !== (score2 === null)) {
            return json({
              success: false,
              message: "Isi kedua skor atau kosongkan keduanya"
            }, 400);
          }

          if (score1 !== null && score2 !== null) {
            if (match.stage !== "group" && score1 === score2) {
              return json({
                success: false,
                message: "Pertandingan knockout tidak boleh imbang"
              }, 400);
            }
            status = "finished";
          } else if (status === "finished") {
            return json({
              success: false,
              message: "Status selesai memerlukan kedua skor"
            }, 400);
          }

          let qualifierChanged = false;
          let beforeQualifiers = null;
          let afterQualifiers = null;

          const scoreChanged =
            score1 !== match.team1_score || score2 !== match.team2_score;

          if (match.stage === "group" && scoreChanged) {
            const collected = await collectGroupStats(env, config);
            const before = rankStandings(
              collected.slots,
              collected.stats,
              config
            );
            beforeQualifiers = qualifierMapFromStandings(before, config);

            if (score1 !== null && score2 !== null) {
              const simulated = cloneStats(collected.stats);
              reverseScore(
                simulated[match.team1_id],
                simulated[match.team2_id],
                match.team1_score,
                match.team2_score,
                config
              );
              applyScore(
                simulated[match.team1_id],
                simulated[match.team2_id],
                score1,
                score2,
                config
              );

              const after = rankStandings(collected.slots, simulated, config);
              afterQualifiers = qualifierMapFromStandings(after, config);
              qualifierChanged =
                qualifierSignature(beforeQualifiers) !==
                qualifierSignature(afterQualifiers);
            }

            if (qualifierChanged && data.confirm_reset !== true) {
              const affected = await env.DB.prepare(`
                SELECT id, stage, group_key, sort_order
                FROM event_matches
                WHERE stage <> 'group'
                ORDER BY
                  CASE stage
                    WHEN 'round_of_16' THEN 1
                    WHEN 'quarterfinal' THEN 2
                    WHEN 'semifinal' THEN 3
                    ELSE 4
                  END ASC,
                  sort_order ASC
              `).all();

              return json({
                success: false,
                message:
                  "Koreksi skor ini mengubah tim yang lolos. Konfirmasi untuk mereset seluruh pertandingan lanjutan.",
                confirm_required: true,
                qualifiers_before: beforeQualifiers,
                qualifiers_after: afterQualifiers,
                affected_matches: affected.results
              }, 409);
            }
          }

          let winnerId = null;
          if (score1 !== null && score2 !== null) {
            if (score1 > score2) winnerId = match.team1_id || null;
            if (score2 > score1) winnerId = match.team2_id || null;
          }

          const statements = [
            env.DB.prepare(`
              UPDATE event_matches
              SET scheduled_at = ?, status = ?, team1_score = ?, team2_score = ?,
                  winner_team_id = ?, updated_at = CURRENT_TIMESTAMP
              WHERE id = ?
            `).bind(scheduledAt, status, score1, score2, winnerId, matchId)
          ];

          if (match.stage !== "group") {
            statements.push(
              env.DB.prepare(`
                UPDATE event_matches
                SET team1_id = ?, updated_at = CURRENT_TIMESTAMP
                WHERE source1_match_id = ?
              `).bind(winnerId, matchId),
              env.DB.prepare(`
                UPDATE event_matches
                SET team2_id = ?, updated_at = CURRENT_TIMESTAMP
                WHERE source2_match_id = ?
              `).bind(winnerId, matchId)
            );
          }

          await env.DB.batch(statements);

          if (qualifierChanged) {
            await resetKnockout(env, {
              includeR16Teams: false,
              clearRanks: true
            });
          }

          await refreshR16Teams(env, config);

          return json({
            success: true,
            message: qualifierChanged
              ? "Skor diperbarui dan pertandingan lanjutan direset"
              : "Skor pertandingan berhasil disimpan",
            qualifier_changed: qualifierChanged,
            event: await loadEventSnapshot(env)
          });
        } catch (error) {
          console.error("EVENT MATCH UPDATE ERROR:", error?.stack || error?.message || error);
          return json({
            success: false,
            message: "Gagal menyimpan skor pertandingan"
          }, 500);
        }
      }

      const eventRankMatch = url.pathname.match(
        /^\/api\/admin\/event\/groups\/([A-H])\/ranks$/
      );

      if (eventRankMatch && request.method === "PUT") {
        try {
          const groupCode = eventRankMatch[1];
          const data = await request.json();
          const ranks = Array.isArray(data.ranks) ? data.ranks : [];

          const settings = await env.DB.prepare(
            "SELECT format_config FROM event_settings WHERE id = 1"
          ).first();
          const config = parseFormatConfig(settings?.format_config);

          if (ranks.length === 0) {
            await env.DB.prepare(
              "UPDATE event_group_slots SET manual_rank = NULL WHERE group_code = ?"
            ).bind(groupCode).run();
            await refreshR16Teams(env, config);

            return json({
              success: true,
              message: `Override peringkat grup ${groupCode} dihapus`,
              event: await loadEventSnapshot(env)
            });
          }

          if (ranks.length !== 4) {
            return json({
              success: false,
              message: "Peringkat harus diisi untuk ke-4 tim"
            }, 400);
          }

          const slots = await env.DB.prepare(
            "SELECT team_id FROM event_group_slots WHERE group_code = ?"
          ).bind(groupCode).all();
          const validIds = new Set(slots.results.map(row => row.team_id));
          const usedRanks = new Set();
          const usedTeams = new Set();
          const statements = [
            env.DB.prepare(
              "UPDATE event_group_slots SET manual_rank = NULL WHERE group_code = ?"
            ).bind(groupCode)
          ];

          for (const item of ranks) {
            const teamId = Number(item.team_id);
            const rank = Number(item.rank);

            if (!validIds.has(teamId)) {
              return json({
                success: false,
                message: "Tim tidak berada di grup ini"
              }, 400);
            }
            if (!Number.isInteger(rank) || rank < 1 || rank > 4) {
              return json({
                success: false,
                message: "Peringkat harus 1 sampai 4"
              }, 400);
            }
            if (usedRanks.has(rank) || usedTeams.has(teamId)) {
              return json({
                success: false,
                message: "Peringkat atau tim duplikat"
              }, 400);
            }

            usedRanks.add(rank);
            usedTeams.add(teamId);
          }

          for (const item of ranks) {
            statements.push(
              env.DB.prepare(`
                UPDATE event_group_slots
                SET manual_rank = ?
                WHERE group_code = ? AND team_id = ?
              `).bind(Number(item.rank), groupCode, Number(item.team_id))
            );
          }

          await env.DB.batch(statements);
          await resetKnockout(env, {
            includeR16Teams: false,
            clearRanks: false
          });
          await refreshR16Teams(env, config);

          return json({
            success: true,
            message: `Peringkat grup ${groupCode} berhasil disimpan`,
            event: await loadEventSnapshot(env)
          });
        } catch (error) {
          console.error("EVENT RANK ERROR:", error?.stack || error?.message || error);
          return json({
            success: false,
            message: "Gagal menyimpan peringkat grup"
          }, 500);
        }
      }

      if (
        url.pathname === `${eventApi}/publish` &&
        request.method === "POST"
      ) {
        try {
          const snapshot = await loadEventSnapshot(env);
          const errors = validatePublish(snapshot);

          if (errors.length) {
            return json({
              success: false,
              message: "Event belum siap dipublikasikan",
              errors
            }, 400);
          }

          await env.DB.prepare(`
            UPDATE event_settings
            SET published = 1, updated_at = CURRENT_TIMESTAMP
            WHERE id = 1
          `).run();

          return json({
            success: true,
            message: "Event berhasil dipublikasikan",
            event: await loadEventSnapshot(env)
          });
        } catch (error) {
          console.error("EVENT PUBLISH ERROR:", error?.stack || error?.message || error);
          return json({
            success: false,
            message: "Gagal mempublikasikan event"
          }, 500);
        }
      }

      if (
        url.pathname === `${eventApi}/unpublish` &&
        request.method === "POST"
      ) {
        try {
          await env.DB.prepare(`
            UPDATE event_settings
            SET published = 0, updated_at = CURRENT_TIMESTAMP
            WHERE id = 1
          `).run();

          return json({
            success: true,
            message: "Event dikembalikan ke draft",
            event: await loadEventSnapshot(env)
          });
        } catch (error) {
          console.error("EVENT UNPUBLISH ERROR:", error?.stack || error?.message || error);
          return json({
            success: false,
            message: "Gagal mengembalikan event ke draft"
          }, 500);
        }
      }

      if (url.pathname === `${eventApi}/draw/randomize`) {
        return json({
          success: false,
          message: "Pengocokan acak tidak tersedia"
        }, 404);
      }

      return json({
        success: true,
        message: "Autentikasi berhasil",
        admin
      });
    }

// Event untuk halaman publik (read-only)
if (
  url.pathname === "/api/public/event" &&
  request.method === "GET"
) {
  try {
    const event = await loadEventSnapshot(env, true);
    return json({ success: true, event });
  } catch (error) {
    console.error("PUBLIC EVENT ERROR:", error?.stack || error?.message || error);
    return json({
      success: false,
      message: "Gagal memuat event"
    }, 500);
  }
}

const publicEventMatch = url.pathname.match(
  /^\/api\/public\/event\/matches\/([0-9]+)$/
);

if (publicEventMatch && request.method === "GET") {
  try {
    const settings = await env.DB.prepare(
      "SELECT published FROM event_settings WHERE id = 1"
    ).first();

    if (!settings || settings.published !== 1) {
      return json({
        success: false,
        message: "Event belum dipublikasikan"
      }, 404);
    }

    const detail = await loadEventMatchDetail(
      env,
      Number(publicEventMatch[1])
    );

    if (!detail) {
      return json({
        success: false,
        message: "Pertandingan tidak ditemukan"
      }, 404);
    }

    return json({ success: true, ...detail });
  } catch (error) {
    console.error("PUBLIC EVENT MATCH ERROR:", error?.stack || error?.message || error);
    return json({
      success: false,
      message: "Gagal memuat detail pertandingan"
    }, 500);
  }
}

// Status recruitment untuk halaman publik
if (
  url.pathname === "/api/public/recruitment-status" &&
  request.method === "GET"
) {
  try {
    const setting = await env.DB.prepare(
      "SELECT value FROM site_settings WHERE key = 'recruitment_status'"
    ).first();

    return json({
      success: true,
      status: setting?.value || "CLOSED"
    });
  } catch (error) {
    return json({
      success: false,
      message: "Gagal mengambil status recruitment"
    }, 500);
  }
}
    // Daftar berita untuk halaman publik
    if (
      url.pathname === "/api/public/news" &&
      request.method === "GET"
    ) {
      try {
        const result = await env.DB.prepare(`
          SELECT
            id,
            category,
            title,
            excerpt,
            content,
            image_key,
            published_at
          FROM news
          WHERE status = 'Published'
          ORDER BY published_at DESC
          LIMIT 12
        `).all();

        return json({
          success: true,
          total: result.results.length,
          news: result.results
        });

      } catch (error) {
        return json({
          success: false,
          message: "Gagal mengambil berita"
        }, 500);
      }
    }

// Next Match untuk halaman publik
if (
  url.pathname === "/api/public/next-match" &&
  request.method === "GET"
) {
  const match = await env.DB.prepare(`
    SELECT id, opponent, match_type, scheduled_at, opponent_logo, notes, map_name
    FROM matches
    WHERE status = 'Upcoming'
      AND scheduled_at >= ?
    ORDER BY scheduled_at ASC
    LIMIT 1
  `).bind(new Date().toISOString()).first();

  return json({ success: true, match: match || null });
}
// Jadwal pertandingan berikutnya untuk publik
// Riwayat hasil pertandingan untuk publik
if (
  url.pathname === "/api/public/match-results" &&
  request.method === "GET"
) {
  const results = await env.DB.prepare(`
    SELECT
      id,
      opponent,
      match_type,
      scheduled_at,
      opponent_logo,
      usa_score,
      opponent_score,
      result,
      map_name
    FROM matches
    WHERE status = 'Completed'
    ORDER BY scheduled_at DESC
  `).all();

  return json({
    success: true,
    results: results.results || []
  });
}
// Semua jadwal pertandingan mendatang untuk publik
if (
  url.pathname === "/api/public/upcoming-matches" &&
  request.method === "GET"
) {
  const matches = await env.DB.prepare(`
    SELECT
      id,
      opponent,
      match_type,
      scheduled_at,
      opponent_logo,
      notes,
      map_name
    FROM matches
    WHERE status = 'Upcoming'
      AND scheduled_at >= ?
    ORDER BY scheduled_at ASC
  `).bind(new Date().toISOString()).all();

  return json({
    success: true,
    matches: matches.results || []
  });
}
    // Creative Work untuk halaman publik
    if (
      url.pathname === "/api/public/creative-works" &&
      request.method === "GET"
    ) {
      try {
        const result = await env.DB.prepare(`
          SELECT
            id,
            category,
            title,
            description,
            cover_key,
            media_type,
            media_key,
            credits
          FROM creative_works
          WHERE status = 'Published'
          ORDER BY sort_order ASC, created_at DESC
        `).all();

        return json({
          success: true,
          total: result.results.length,
          works: result.results
        });

      } catch (error) {
        return json({
          success: false,
          message: "Gagal mengambil Creative Work"
        }, 500);
      }
    }

    // Website utama — metadata khusus agar pratinjau tautan berita memakai thumbnail
    if (
      request.method === "GET" &&
      (url.pathname === "/" || url.pathname === "/index.html") &&
      url.searchParams.has("news")
    ) {
      try {
        const meta = await newsShareMeta(request, env, url.searchParams.get("news"));
        const assetRequest = new Request(new URL(url.pathname, request.url).toString(), {
          method: "GET",
          headers: request.headers
        });
        const response = await env.ASSETS.fetch(assetRequest);

        if (meta && response.ok) {
          const html = await response.text();
          const headers = new Headers(response.headers);
          headers.set("Cache-Control", "public, max-age=300, must-revalidate");
          return new Response(injectNewsMeta(html, meta), {
            status: response.status,
            statusText: response.statusText,
            headers
          });
        }
        return response;
      } catch (error) {
        console.error("NEWS SHARE META ERROR:", error?.stack || error?.message || error);
      }
    }

    return env.ASSETS.fetch(request);
  }
};
