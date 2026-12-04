(function () {
  "use strict";

  var TBA = "TBA";
  var NO_CHAMPION = "Belum ditentukan";
  var DEFAULT_YOUTUBE = "https://www.youtube.com/@USAEsportID";
  var DEFAULT_TIKTOK = "https://www.tiktok.com/@usasquad.id";
  var GROUPS = ["A", "B", "C", "D", "E", "F", "G", "H"];
  var TABS = ["schedule", "bracket", "champion", "teams"];
  var STAGES = [
    { key: "round_of_16", label: "R16", count: 8 },
    { key: "quarterfinal", label: "Perempat Final", count: 4 },
    { key: "semifinal", label: "Semifinal", count: 2 },
    { key: "final", label: "Final", count: 1 }
  ];

  var STATE = {
    event: null,
    tab: "schedule",
    group: "A",
    ready: false,
    matchDetail: null
  };
  var lastFocus = null;
  var previousOverflow = "";
  var matchLastFocus = null;
  var matchPreviousOverflow = "";
  var matchRequestToken = 0;

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function byId(id) { return document.getElementById(id); }
  function forEach(list, fn) { Array.prototype.forEach.call(list || [], fn); }
  function str(value) { return value == null ? "" : String(value); }
  function valueOr(value, fallback) { return value == null || value === "" ? fallback : value; }
  function arr(value) { return Array.isArray(value) ? value : []; }
  function sortVal(value) { var n = Number(value); return isFinite(n) ? n : 0; }

  function mediaURL(value) {
    var raw = str(value).trim();
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw)) return raw;
    if (/^\/(?!\/)/.test(raw)) return raw;
    return "/media/" + encodeURIComponent(raw);
  }

  function teamName(team, fallback) {
    if (team && typeof team === "object") {
      return str(valueOr(valueOr(team.name, team.initials), fallback || "-"));
    }
    return str(valueOr(fallback, "-"));
  }

  function initialsFor(team, fallback) {
    var initials = team && typeof team === "object" ? str(team.initials).trim() : "";
    if (initials) return initials;
    var name = teamName(team, fallback);
    if (name === TBA) return TBA;
    var parts = name.split(/\s+/).filter(Boolean);
    if (parts.length > 1) return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
    return name.slice(0, 2).toUpperCase();
  }

  function teamBadge(team, fallback, large) {
    var obj = team && typeof team === "object" ? team : null;
    var name = teamName(obj, fallback);
    var logo = obj ? mediaURL(obj.logo_url) : "";
    var cls = "event-team-badge" + (large ? " event-team-badge--lg" : "");
    if (logo) {
      return '<span class="' + cls + '"><img src="' + esc(logo) + '" alt="Logo ' + esc(name) + '"></span>';
    }
    return '<span class="' + cls + '" aria-hidden="true">' + esc(initialsFor(obj, fallback)) + "</span>";
  }

  function formatDate(value) {
    if (value == null || value === "") return "-";
    var date = new Date(value);
    if (isNaN(date.getTime())) return "-";
    return date.toLocaleString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta"
    }) + " WIB";
  }

  function formatShortDate(value) {
    if (value == null || value === "") return "";
    var date = new Date(value);
    if (isNaN(date.getTime())) return "";
    return date.toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta"
    }) + " WIB";
  }

  function statusLabel(raw) {
    var value = str(raw).trim().toLowerCase();
    if (["live", "ongoing", "running", "in_progress", "in-progress", "berlangsung"].indexOf(value) !== -1) {
      return "Berlangsung";
    }
    if (["finished", "completed", "complete", "done", "selesai"].indexOf(value) !== -1) {
      return "Selesai";
    }
    return "Belum dimulai";
  }

  function statusClass(raw) {
    var label = statusLabel(raw);
    if (label === "Berlangsung") return "status--live";
    if (label === "Selesai") return "status--done";
    return "";
  }

  function statusHTML(raw) {
    var cls = statusClass(raw);
    return '<span class="status' + (cls ? " " + cls : "") + '">' + esc(statusLabel(raw)) + "</span>";
  }

  function scoreText(match) {
    var first = match ? valueOr(match.team1_score, "-") : "-";
    var second = match ? valueOr(match.team2_score, "-") : "-";
    if (str(first) === "-" && str(second) === "-") return "-";
    return str(first) + " - " + str(second);
  }

  function formatDiff(value) {
    if (value == null || value === "") return "-";
    var n = Number(value);
    if (!isFinite(n)) return str(value);
    return n > 0 ? "+" + n : String(n);
  }

  function dateValue(value) {
    if (!value) return 0;
    var time = new Date(value).getTime();
    return isFinite(time) ? time : 0;
  }

  function sortedMatches(matches) {
    return arr(matches).slice().sort(function (a, b) {
      var left = a || {};
      var right = b || {};
      var order = sortVal(left.sort_order) - sortVal(right.sort_order);
      if (order !== 0) return order;
      return dateValue(left.scheduled_at) - dateValue(right.scheduled_at);
    });
  }

  function stageLabel(match) {
    var current = match || {};
    var stage = str(current.stage).trim().toLowerCase();
    if (stage === "group") {
      var code = str(current.group_code).trim().toUpperCase();
      var round = current.round_number ? " · Ronde " + current.round_number : "";
      return (code ? "Grup " + code : "Jadwal Grup") + round;
    }
    for (var i = 0; i < STAGES.length; i++) {
      if (STAGES[i].key === stage) return STAGES[i].label;
    }
    return "Pertandingan";
  }

  function upcomingMatch(event) {
    var list = arr(event && event.matches).filter(function (match) {
      return match && statusLabel(match.status) !== "Selesai";
    });
    if (!list.length) return null;
    list.sort(function (a, b) {
      var left = dateValue(a.scheduled_at);
      var right = dateValue(b.scheduled_at);
      if (left !== right) {
        if (!left) return 1;
        if (!right) return -1;
        return left - right;
      }
      return sortVal(a.sort_order) - sortVal(b.sort_order);
    });
    return list[0] || null;
  }

  function groupObject(event, code) {
    var groups = arr(event && event.groups);
    for (var i = 0; i < groups.length; i++) {
      var group = groups[i];
      if (group && str(group.code).trim().toUpperCase() === code) return group;
    }
    return null;
  }

  function matchesFor(event, code) {
    var group = groupObject(event, code);
    var list = group ? arr(group.matches) : [];
    if (!list.length) {
      list = arr(event && event.matches).filter(function (match) {
        return match && str(match.group_code).trim().toUpperCase() === code;
      });
    }
    if (!list.length) return placeholderMatches("group", code, 6);
    return sortedMatches(list);
  }

  function standingsFor(event, code) {
    var group = groupObject(event, code);
    var list = group ? arr(group.standings) : [];
    if (!list.length) {
      list = arr(event && event.standings).filter(function (standing) {
        return standing && str(standing.group_code).trim().toUpperCase() === code;
      });
    }
    if (!list.length) return placeholderStandings(code);
    var sorted = list.slice().sort(function (a, b) {
      var rank = sortVal(a && a.rank) - sortVal(b && b.rank);
      if (rank !== 0) return rank;
      return sortVal(b && b.points) - sortVal(a && a.points);
    });
    var placeholders = placeholderStandings(code);
    while (sorted.length < placeholders.length) {
      sorted.push(placeholders[sorted.length]);
    }
    return sorted;
  }

  function allTeams(event) {
    var teams = arr(event && event.teams);
    if (teams.length) return teams;
    var result = [];
    forEach(arr(event && event.groups), function (group) {
      forEach(arr(group && group.teams), function (team) {
        if (team && typeof team === "object") result.push(team);
      });
    });
    return result;
  }

  function placeholderTeam(group, slot) {
    return {
      id: "",
      name: TBA,
      initials: TBA,
      logo_url: "",
      group_code: group,
      slot: slot
    };
  }

  function placeholderStandings(code) {
    var rows = [];
    for (var rank = 1; rank <= 4; rank++) {
      rows.push({
        rank: rank,
        team_id: "",
        name: TBA,
        initials: TBA,
        group_code: code,
        played: "-",
        wins: "-",
        draws: "-",
        losses: "-",
        score_diff: "-",
        points: "-"
      });
    }
    return rows;
  }

  function placeholderMatches(stage, code, count) {
    var rows = [];
    for (var order = 1; order <= count; order++) {
      rows.push({
        id: "",
        stage: stage,
        group_code: code || null,
        sort_order: order,
        team1: null,
        team2: null,
        team1_label: TBA,
        team2_label: TBA,
        scheduled_at: null,
        status: "not_started",
        team1_score: null,
        team2_score: null
      });
    }
    return rows;
  }

  function displayTeams(event) {
    var bySlot = {};
    GROUPS.forEach(function (group) {
      for (var slot = 1; slot <= 4; slot++) {
        bySlot[group + slot] = placeholderTeam(group, slot);
      }
    });

    forEach(allTeams(event), function (team) {
      if (!team || typeof team !== "object") return;
      var group = str(team.group_code).trim().toUpperCase();
      var slot = Number(team.slot);
      if (GROUPS.indexOf(group) !== -1 && slot >= 1 && slot <= 4) {
        bySlot[group + slot] = team;
      }
    });

    var result = [];
    GROUPS.forEach(function (group) {
      for (var slot = 1; slot <= 4; slot++) result.push(bySlot[group + slot]);
    });
    return result;
  }

  function findTeam(id) {
    var teams = allTeams(STATE.event);
    for (var i = 0; i < teams.length; i++) {
      if (teams[i] && str(teams[i].id) === str(id)) return teams[i];
    }
    return null;
  }

  function findTeamBySlot(slotKey) {
    var key = str(slotKey).trim().toUpperCase();
    var code = key.replace(/[^A-Z].*$/, "");
    var slot = Number(key.replace(/^[A-Z]/, ""));
    var teams = displayTeams(STATE.event);
    for (var i = 0; i < teams.length; i++) {
      var team = teams[i];
      if (!team) continue;
      if (str(team.group_code).trim().toUpperCase() === code && Number(team.slot) === slot) return team;
    }
    return null;
  }

  function setNoteText(container, message) {
    if (!container) return;
    var note = container.querySelector(".note");
    if (note) note.textContent = message;
    else container.textContent = message;
  }

  function showNotice(message) {
    var notice = byId("eventNotice");
    if (!notice) return;
    var text = str(message).trim();
    setNoteText(notice, text);
    notice.hidden = !text;
  }

  function setPanelStatus(message) {
    var text = str(message).trim();
    forEach(document.querySelectorAll(".event-panel"), function (panel) {
      var status = panel.querySelector(".event-status");
      if (status) {
        setNoteText(status, text);
        status.hidden = !text;
      }
    });
  }

  function renderStatus(message) {
    showNotice(message);
    setPanelStatus(message);
  }

  function renderHeader(event) {
    var title = byId("eventTitle");
    if (title) title.textContent = str(event.title).trim() || "Event";

    var meta = byId("eventMeta");
    if (meta) meta.textContent = "32 tim · 8 grup";
  }

  function setSocial(link, url) {
    if (!link) return;
    var target = str(url).trim();
    if (!target) {
      link.hidden = true;
      link.removeAttribute("href");
      return;
    }
    link.href = target;
    link.setAttribute("target", "_blank");
    link.setAttribute("rel", "noopener");
    link.hidden = false;
  }

  function sideHTML(team, label) {
    var hasTeam = Boolean(team && str(team.id) !== "");
    var slot = hasTeam
      ? str(label).trim() || str(team.initials).trim() || str(team.name).trim() || TBA
      : TBA;
    var badge = hasTeam
      ? teamBadge(team, slot)
      : '<span class="event-team-badge" aria-hidden="true">TBA</span>';
    return '<div class="event-match__side">' +
      '<span class="event-slot">' + esc(slot) + "</span>" +
      badge +
      "<b>" + esc(hasTeam ? teamName(team, slot) : TBA) + "</b>" +
      "</div>";
  }

  function formatBestOf(value) {
    var number = Number(value);
    return number === 3 || number === 5 ? "BO" + number : "BO1";
  }

  function isFinished(match) {
    return Boolean(match) && statusLabel(match.status) === "Selesai";
  }

  function matchCard(match) {
    var current = match || {};
    var clickable = isFinished(current) && str(current.id) !== "";
    var attrs = clickable
      ? ' data-event-match-id="' + esc(current.id) + '" tabindex="0" role="button" aria-label="Lihat detail hasil pertandingan"'
      : "";
    var formats = Number(current.best_of) > 1
      ? "<span>" + esc(formatBestOf(current.best_of)) + "</span>"
      : "";
    return '<article class="event-match' + (clickable ? " event-match--clickable" : "") + '"' + attrs + ">" +
      '<div class="event-match__meta"><span>' + esc(formatDate(current.scheduled_at)) + "</span>" + formats + statusHTML(current.status) + "</div>" +
      '<div class="event-match__teams">' +
        sideHTML(current.team1, current.team1_label) +
        '<span class="event-match__score">' + esc(scoreText(current)) + "</span>" +
        sideHTML(current.team2, current.team2_label) +
      "</div>" +
      "</article>";
  }

  function renderSchedule(event) {
    var tbody = byId("eventStandings");
    if (tbody) {
      var standings = standingsFor(event, STATE.group);
      if (!standings.length) {
        tbody.innerHTML = '<tr><td colspan="8" class="note">Belum ada klasemen untuk grup ini.</td></tr>';
      } else {
        tbody.innerHTML = standings.map(function (standing, index) {
          var row = standing || {};
          var team = {
            id: row.team_id,
            name: row.name,
            initials: row.initials,
            logo_url: row.logo_url
          };
          return "<tr>" +
            "<td>" + esc(valueOr(row.rank, index + 1)) + "</td>" +
            '<td><span class="event-team-inline">' + teamBadge(team, row.initials || row.name) +
              "<b>" + esc(teamName(team, row.name || "-")) + "</b></span></td>" +
            "<td>" + esc(valueOr(row.played, "-")) + "</td>" +
            "<td>" + esc(valueOr(row.wins, "-")) + "</td>" +
            "<td>" + esc(valueOr(row.draws, "-")) + "</td>" +
            "<td>" + esc(valueOr(row.losses, "-")) + "</td>" +
            "<td>" + esc(formatDiff(row.score_diff)) + "</td>" +
            "<td>" + esc(valueOr(row.points, "-")) + "</td>" +
            "</tr>";
        }).join("");
      }
    }

    var matches = byId("eventMatches");
    if (matches) {
      var list = matchesFor(event, STATE.group);
      matches.innerHTML = list.length
        ? list.map(matchCard).join("")
        : '<p class="note">Belum ada pertandingan untuk grup ini.</p>';
    }

    renderResults(event);
  }

  function renderResults(event) {
    var root = byId("eventResultsList");
    if (!root) return;

    var list = arr(event && event.matches).filter(isFinished).slice().sort(function (a, b) {
      return dateValue(b.scheduled_at) - dateValue(a.scheduled_at) ||
        sortVal(b.id) - sortVal(a.id);
    });

    root.innerHTML = list.length
      ? list.map(matchCard).join("")
      : '<p class="note">Belum ada hasil pertandingan.</p>';
  }

  function findMatch(id) {
    var matches = arr(STATE.event && STATE.event.matches);
    for (var i = 0; i < matches.length; i++) {
      if (matches[i] && str(matches[i].id) === str(id)) return matches[i];
    }
    return null;
  }

  function statNumber(value) {
    var number = Number(value);
    return isFinite(number) ? number : 0;
  }

  function aggregateStats(stats) {
    var map = {};
    arr(stats).forEach(function (row) {
      if (!row || str(row.player_id) === "") return;
      var key = str(row.player_id);
      if (!map[key]) {
        map[key] = Object.assign({}, row, {
          points: 0,
          kills: 0,
          deaths: 0,
          assists: 0,
          revives: 0
        });
      }
      map[key].points += statNumber(row.points);
      map[key].kills += statNumber(row.kills);
      map[key].deaths += statNumber(row.deaths);
      map[key].assists += statNumber(row.assists);
      map[key].revives += statNumber(row.revives);
    });
    return Object.keys(map).map(function (key) {
      return map[key];
    });
  }

  function playerOrder(a, b) {
    var aType = a && a.player_type === "substitute" ? 2 : 1;
    var bType = b && b.player_type === "substitute" ? 2 : 1;
    return aType - bType || statNumber(a && a.slot) - statNumber(b && b.slot);
  }

  function statTableHTML(team, rows, title) {
    var list = arr(rows).slice().sort(playerOrder);
    if (!list.length) {
      return '<section class="event-stat-group"><h4>' + esc(title) + "</h4>" +
        '<p class="note">Statistik pemain belum diisi.</p></section>';
    }

    return '<section class="event-stat-group"><h4>' + esc(title) + "</h4>" +
      '<div class="event-stat-scroll"><table class="event-stat-table">' +
      "<thead><tr><th>Pemain</th><th>Poin</th><th>Kill</th><th>Death</th><th>Assist</th><th>Revive</th></tr></thead><tbody>" +
      list.map(function (row) {
        return "<tr>" +
          '<td><span class="event-stat-player"><b>' + esc(valueOr(row.nickname, "-")) + "</b>" +
          '<small>' + esc(valueOr(row.role, "")) + "</small>" +
          (row.is_commander ? ' <span class="event-stat-commander" title="Komandan tim">K</span>' : "") +
          "</span></td>" +
          "<td>" + esc(valueOr(row.points, 0)) + "</td>" +
          "<td>" + esc(valueOr(row.kills, 0)) + "</td>" +
          "<td>" + esc(valueOr(row.deaths, 0)) + "</td>" +
          "<td>" + esc(valueOr(row.assists, 0)) + "</td>" +
          "<td>" + esc(valueOr(row.revives, 0)) + "</td>" +
          "</tr>";
      }).join("") +
      "</tbody></table></div></section>";
  }

  function matchPlayerStatsHTML(match, stats, gameNumber) {
    var rows = arr(stats).filter(function (row) {
      return gameNumber == null || Number(row.game_number) === Number(gameNumber);
    });
    var aggregate = gameNumber == null ? aggregateStats(rows) : rows;
    var team1 = match && match.team1 ? match.team1 : null;
    var team2 = match && match.team2 ? match.team2 : null;
    var rows1 = aggregate.filter(function (row) {
      return team1 && str(row.team_id) === str(team1.id);
    });
    var rows2 = aggregate.filter(function (row) {
      return team2 && str(row.team_id) === str(team2.id);
    });

    return statTableHTML(team1, rows1, teamName(team1, "Tim 1")) +
      statTableHTML(team2, rows2, teamName(team2, "Tim 2"));
  }

  function posterHTML(match) {
    var team1 = match && match.team1 ? match.team1 : null;
    var team2 = match && match.team2 ? match.team2 : null;
    var winner = match && match.winner_id
      ? (str(match.winner_id) === str(team1 && team1.id) ? team1 : team2)
      : null;
    var motm = match && match.motm ? match.motm : null;

    return '<div class="event-match-poster">' +
      '<div class="event-match-poster__brand">USA ROAD TO GLORY</div>' +
      '<div class="event-match-poster__eyebrow">HASIL PERTANDINGAN · ' + esc(formatBestOf(match && match.best_of)) + "</div>" +
      '<div class="event-match-poster__teams">' +
        '<div class="event-match-poster__team">' + teamBadge(team1, TBA, true) +
          "<b>" + esc(teamName(team1, "TBA")) + "</b></div>" +
        '<div class="event-match-poster__score">' + esc(scoreText(match)) + "</div>" +
        '<div class="event-match-poster__team">' + teamBadge(team2, TBA, true) +
          "<b>" + esc(teamName(team2, "TBA")) + "</b></div>" +
      "</div>" +
      '<div class="event-match-poster__winner">Pemenang: ' +
        esc(winner ? teamName(winner, "-") : "Belum ditentukan") + "</div>" +
      '<div class="event-match-poster__motm">' +
        "<span>MAN OF THE MATCH</span>" +
        "<b>" + esc(motm ? motm.nickname : "Belum dipilih") + "</b>" +
        (motm ? "<small>" + esc(valueOr(motm.reason, "-")) + "</small>" : "") +
      "</div>" +
      '<div class="event-match-poster__date">' + esc(formatDate(match && match.scheduled_at)) + "</div>" +
      "</div>";
  }

  function matchLinksHTML(match) {
    var links = "";
    if (match && match.youtube_url) {
      links += '<a class="btn o" href="' + esc(match.youtube_url) + '" target="_blank" rel="noopener">YouTube</a>';
    }
    if (match && match.tiktok_url) {
      links += '<a class="btn o" href="' + esc(match.tiktok_url) + '" target="_blank" rel="noopener">TikTok</a>';
    }
    return links ? '<div class="event-match-links">' + links + "</div>" : "";
  }

  function totalMatchPanelHTML(match, stats) {
    return '<div class="event-match-panel" data-match-panel="total">' +
      posterHTML(match) +
      '<div class="event-match-poster__actions">' +
        '<button type="button" class="btn btn--sm" id="eventMatchPosterDownload">UNDUH POSTER</button>' +
        matchLinksHTML(match) +
      "</div>" +
      '<h4 class="event-match-stat-title">Statistik Total Seri</h4>' +
      matchPlayerStatsHTML(match, stats, null) +
      "</div>";
  }

  function gameMatchPanelHTML(match, stats, gameNumber) {
    var game = arr(match && match.games).filter(function (item) {
      return Number(item && item.game_number) === Number(gameNumber);
    })[0] || {};
    var winner = game.winner_team_id
      ? (str(game.winner_team_id) === str(match.team1 && match.team1.id) ? match.team1 : match.team2)
      : null;

    return '<div class="event-match-panel" data-match-panel="game-' + gameNumber + '" hidden>' +
      '<div class="event-game-summary">' +
        "<div><span>Game " + gameNumber + "</span><b>" + esc(valueOr(game.map_name, "Map belum diisi")) + "</b></div>" +
        "<div><span>Pemenang</span><b>" + esc(winner ? teamName(winner, "-") : "Belum ditentukan") + "</b></div>" +
      "</div>" +
      matchPlayerStatsHTML(match, stats, gameNumber) +
      "</div>";
  }

  function renderMatchModal(detail) {
    var match = detail && detail.match ? detail.match : {};
    var stats = detail && Array.isArray(detail.stats) ? detail.stats : [];
    var title = byId("eventMatchTitle");
    var meta = byId("eventMatchMeta");
    var tabs = byId("eventMatchTabs");
    var panels = byId("eventMatchPanels");

    STATE.matchDetail = detail;

    if (title) {
      title.textContent = teamName(match.team1, match.team1_label) +
        " vs " + teamName(match.team2, match.team2_label);
    }
    if (meta) {
      meta.innerHTML = "<span>" + esc(stageLabel(match)) + "</span>" +
        "<span>" + esc(formatBestOf(match.best_of)) + "</span>" +
        "<span>" + esc(formatDate(match.scheduled_at)) + "</span>" +
        statusHTML(match.status);
    }

    var games = arr(match.games);
    if (tabs) {
      tabs.innerHTML = '<button type="button" class="tab on" data-match-tab="total" role="tab" aria-selected="true">Total seri</button>' +
        games.map(function (game) {
          return '<button type="button" class="tab" data-match-tab="game-' + esc(game.game_number) + '" role="tab" aria-selected="false">Game ' + esc(game.game_number) + "</button>";
        }).join("");
    }

    if (panels) {
      panels.innerHTML = totalMatchPanelHTML(match, stats) +
        games.map(function (game) {
          return gameMatchPanelHTML(match, stats, game.game_number);
        }).join("");
    }

    var download = byId("eventMatchPosterDownload");
    if (download) {
      download.addEventListener("click", function () {
        downloadMatchPoster(detail);
      });
    }
  }

  function openMatchModal(id) {
    var modal = byId("eventMatchModal");
    if (!modal) return;

    var preview = findMatch(id);
    var title = byId("eventMatchTitle");
    var meta = byId("eventMatchMeta");
    var tabs = byId("eventMatchTabs");
    var panels = byId("eventMatchPanels");

    STATE.matchDetail = null;
    if (title) title.textContent = preview
      ? teamName(preview.team1, preview.team1_label) + " vs " + teamName(preview.team2, preview.team2_label)
      : "Detail Pertandingan";
    if (meta) meta.innerHTML = preview
      ? "<span>" + esc(stageLabel(preview)) + "</span><span>" + esc(formatDate(preview.scheduled_at)) + "</span>" + statusHTML(preview.status)
      : "";
    if (tabs) tabs.innerHTML = "";
    if (panels) panels.innerHTML = '<p class="note">Memuat detail pertandingan...</p>';

    if (modal.hidden) {
      matchLastFocus = document.activeElement;
      matchPreviousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    modal.hidden = false;
    var close = byId("eventMatchClose");
    if (close) close.focus();

    var requestToken = ++matchRequestToken;
    fetch("/api/public/event/matches/" + encodeURIComponent(id), {
      headers: { Accept: "application/json" }
    })
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.json();
      })
      .then(function (data) {
        if (requestToken !== matchRequestToken) return;
        if (!data || data.success !== true || !data.match) {
          throw new Error("Detail pertandingan tidak tersedia");
        }
        renderMatchModal(data);
      })
      .catch(function (error) {
        if (requestToken !== matchRequestToken) return;
        console.error("Gagal memuat detail pertandingan:", error);
        if (panels) {
          panels.innerHTML = '<p class="note">Gagal memuat detail pertandingan. Silakan coba lagi.</p>';
        }
      });
  }

  function closeMatchModal() {
    var modal = byId("eventMatchModal");
    if (!modal || modal.hidden) return;
    matchRequestToken += 1;
    STATE.matchDetail = null;
    modal.hidden = true;
    document.body.style.overflow = matchPreviousOverflow;
    if (matchLastFocus && typeof matchLastFocus.focus === "function") matchLastFocus.focus();
    matchLastFocus = null;
  }

  function bindMatchTabs() {
    var tabs = byId("eventMatchTabs");
    if (!tabs) return;
    tabs.addEventListener("click", function (event) {
      var button = event.target.closest("[data-match-tab]");
      if (!button || !tabs.contains(button)) return;
      var name = button.getAttribute("data-match-tab");
      forEach(tabs.querySelectorAll("[data-match-tab]"), function (tab) {
        var active = tab.getAttribute("data-match-tab") === name;
        tab.classList.toggle("on", active);
        tab.setAttribute("aria-selected", active ? "true" : "false");
      });
      forEach(document.querySelectorAll("#eventMatchPanels [data-match-panel]"), function (panel) {
        panel.hidden = panel.getAttribute("data-match-panel") !== name;
      });
    });
  }

  function bindMatchModal() {
    var modal = byId("eventMatchModal");
    var close = byId("eventMatchClose");
    if (close) close.addEventListener("click", closeMatchModal);
    if (modal) {
      modal.addEventListener("click", function (event) {
        if (event.target === modal) closeMatchModal();
      });
    }

    document.addEventListener("click", function (event) {
      var card = event.target.closest(
        "#eventResultsList .event-match[data-event-match-id], #eventMatches .event-match[data-event-match-id]"
      );
      if (!card) return;
      openMatchModal(card.getAttribute("data-event-match-id"));
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeMatchModal();
      if (event.key !== "Enter" && event.key !== " ") return;
      var card = event.target.closest(
        "#eventResultsList .event-match[data-event-match-id], #eventMatches .event-match[data-event-match-id]"
      );
      if (!card) return;
      event.preventDefault();
      openMatchModal(card.getAttribute("data-event-match-id"));
    });
  }

  function fitCanvasText(ctx, text, maxWidth, startSize, weight) {
    var size = startSize;
    do {
      ctx.font = weight + " " + size + "px Arial, sans-serif";
      if (ctx.measureText(text).width <= maxWidth) return size;
      size -= 2;
    } while (size > 20);
    return size;
  }

  function wrapCanvasText(ctx, text, maxWidth) {
    var words = str(text).split(/\s+/).filter(Boolean);
    var lines = [];
    var line = "";
    words.forEach(function (word) {
      var next = line ? line + " " + word : word;
      if (ctx.measureText(next).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    });
    if (line) lines.push(line);
    return lines.length ? lines : ["-"];
  }

  function posterFileName(match) {
    var one = teamName(match && match.team1, "tim-1");
    var two = teamName(match && match.team2, "tim-2");
    return ("hasil-" + one + "-vs-" + two)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") + ".png";
  }

  function downloadMatchPoster(detail) {
    var match = detail && detail.match ? detail.match : null;
    if (!match) return;

    var canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#171717";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#C90000";
    ctx.fillRect(0, 0, canvas.width, 22);

    ctx.textAlign = "center";
    ctx.fillStyle = "#F5F5F3";
    ctx.font = "700 28px Arial, sans-serif";
    ctx.fillText("USA ROAD TO GLORY", 540, 130);
    ctx.fillStyle = "#C90000";
    ctx.font = "900 58px Arial, sans-serif";
    ctx.fillText("HASIL PERTANDINGAN", 540, 218);

    ctx.fillStyle = "#777777";
    ctx.font = "700 24px Arial, sans-serif";
    ctx.fillText(stageLabel(match).toUpperCase() + " · " + formatBestOf(match.best_of), 540, 270);

    ctx.fillStyle = "#F5F5F3";
    var team1 = teamName(match.team1, "TBA");
    var team2 = teamName(match.team2, "TBA");
    ctx.font = "900 54px Arial, sans-serif";
    wrapCanvasText(ctx, team1, 780).slice(0, 2).forEach(function (line, index) {
      ctx.fillText(line, 540, 390 + index * 62);
    });
    ctx.fillStyle = "#C90000";
    ctx.font = "900 150px Arial, sans-serif";
    ctx.fillText(scoreText(match), 540, 690);
    ctx.fillStyle = "#F5F5F3";
    ctx.font = "900 54px Arial, sans-serif";
    wrapCanvasText(ctx, team2, 780).slice(0, 2).forEach(function (line, index) {
      ctx.fillText(line, 540, 785 + index * 62);
    });

    var winner = match.winner_id
      ? (str(match.winner_id) === str(match.team1 && match.team1.id) ? match.team1 : match.team2)
      : null;
    ctx.fillStyle = "#F5F5F3";
    ctx.font = "700 30px Arial, sans-serif";
    ctx.fillText("PEMENANG", 540, 920);
    ctx.fillStyle = "#C90000";
    ctx.font = "900 44px Arial, sans-serif";
    ctx.fillText(winner ? teamName(winner, "-") : "BELUM DITENTUKAN", 540, 972);

    ctx.fillStyle = "#777777";
    ctx.font = "700 24px Arial, sans-serif";
    ctx.fillText("MAN OF THE MATCH", 540, 1070);
    ctx.fillStyle = "#F5F5F3";
    ctx.font = "900 42px Arial, sans-serif";
    ctx.fillText(match.motm ? match.motm.nickname : "BELUM DIPILIH", 540, 1122);
    ctx.fillStyle = "#C90000";
    ctx.font = "700 28px Arial, sans-serif";
    ctx.fillText(match.motm ? valueOr(match.motm.reason, "-") : "-", 540, 1168);

    ctx.fillStyle = "#777777";
    ctx.font = "400 22px Arial, sans-serif";
    ctx.fillText(formatDate(match.scheduled_at), 540, 1275);

    canvas.toBlob(function (blob) {
      if (!blob) return;
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = posterFileName(match);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1000);
    }, "image/png");
  }

  function winnerId(match) {
    if (!match) return "";
    if (match.winner_id != null && str(match.winner_id) !== "") return str(match.winner_id);
    var first = Number(match.team1_score);
    var second = Number(match.team2_score);
    if (isFinite(first) && isFinite(second) && first !== second) {
      if (first > second && match.team1 && match.team1.id != null) return str(match.team1.id);
      if (second > first && match.team2 && match.team2.id != null) return str(match.team2.id);
    }
    return "";
  }

  function bracketSide(team, label, winner, score) {
    var hasTeam = Boolean(team && str(team.id) !== "");
    var slot = hasTeam
      ? str(label).trim() || str(team.initials).trim() || str(team.name).trim() || TBA
      : TBA;
    var highlighted = hasTeam && Boolean(winner) && str(team.id) === str(winner);
    var badge = hasTeam
      ? teamBadge(team, slot)
      : '<span class="event-team-badge" aria-hidden="true">TBA</span>';
    return '<div class="event-bracket__side' + (highlighted ? " is-winner" : "") + '">' +
      badge +
      "<b>" + esc(hasTeam ? teamName(team, slot) : TBA) + "</b>" +
      '<span class="event-bracket__score">' + esc(valueOr(score, "-")) + "</span>" +
      "</div>";
  }

  function bracketCard(match) {
    var current = match || {};
    var winner = winnerId(current);
    var order = current.sort_order == null || current.sort_order === "" ? "" : "Pertandingan " + current.sort_order;
    var shortDate = formatShortDate(current.scheduled_at);
    var meta = statusHTML(current.status);
    if (shortDate) meta = "<span>" + esc(shortDate) + "</span>" + meta;
    return '<article class="event-bracket__match">' +
      (order ? '<span class="event-slot">' + esc(order) + "</span>" : "") +
      bracketSide(current.team1, current.team1_label, winner, current.team1_score) +
      bracketSide(current.team2, current.team2_label, winner, current.team2_score) +
      '<div class="event-match__meta">' + meta + "</div>" +
      "</article>";
  }

  function bracketLinks(stageIndex) {
    var factor = Math.pow(2, stageIndex - 1);
    var offsets = [0, 0.5, 1.5];
    var offset = offsets[stageIndex - 1] || 0;
    var links = "";
    for (var index = 0; index < 4 / factor; index++) {
      var position = offset + (0.5 + 2 * index) * factor;
      links += '<div class="bracket-link" style="--factor:' + factor +
        ';top:calc(var(--bracket-head) + var(--card-h) / 2 + var(--step) * ' + position + ')">' +
        '<span class="bracket-link__in bracket-link__in--top"></span>' +
        '<span class="bracket-link__v"></span>' +
        '<span class="bracket-link__in bracket-link__in--bottom"></span>' +
        '<span class="bracket-link__out"></span>' +
        "</div>";
    }
    return '<div class="bracket-links" aria-hidden="true">' + links + "</div>";
  }

  function renderBracket(event) {
    var root = byId("eventBracket");
    if (!root) return;
    var bracket = event && event.bracket && typeof event.bracket === "object" ? event.bracket : {};
    var html = '<div class="bracket-scroll"><div class="bracket-grid">';
    forEach(STAGES, function (stage, stageIndex) {
      var matches = sortedMatches(bracket[stage.key]);
      if (!matches.length) matches = placeholderMatches(stage.key, "", stage.count);
      if (stageIndex > 0) html += bracketLinks(stageIndex);
      html += '<section class="event-bracket__col event-bracket__col--' + (stageIndex + 1) + '">' +
        '<h3>' + esc(stage.label) + '</h3><div class="event-bracket__col-body">';
      html += matches.length
        ? matches.map(bracketCard).join("")
        : '<p class="note">Belum ada pertandingan.</p>';
      html += "</div></section>";
    });
    html += "</div></div>";
    root.innerHTML = html;
  }

  function renderChampion(event) {
    var root = byId("eventChampion");
    if (!root) return;
    var champion = event && event.champion && typeof event.champion === "object" ? event.champion : null;
    if (!champion || (!champion.name && !champion.initials)) {
      root.innerHTML = '<div class="card"><div class="eyebrow">Champion</div><p class="note">' +
        esc(NO_CHAMPION) + "</p></div>";
      return;
    }
    root.innerHTML = '<div class="card event-champion">' +
      teamBadge(champion, champion.initials || champion.name, true) +
      "<div><div class=\"eyebrow\">Champion</div><h3>" + esc(teamName(champion, "-")) + "</h3></div>" +
      "</div>";
  }

  function teamCard(team) {
    var current = team || {};
    var name = teamName(current, TBA);
    var hasId = current.id != null && str(current.id) !== "";
    var code = str(current.group_code).trim().toUpperCase() || "-";
    var slot = valueOr(current.slot, "-");
    var dataAttr = hasId
      ? 'data-event-team-id="' + esc(current.id) + '"'
      : 'data-event-team-slot="' + esc(code + slot) + '"';
    var ariaLabel = hasId
      ? "Lihat roster " + name
      : "Lihat roster TBA Grup " + code + " Slot " + slot;
    var badge = hasId
      ? teamBadge(current, current.initials || current.name, true)
      : '<span class="event-team-badge event-team-badge--lg" aria-hidden="true">TBA</span>';
    return '<button type="button" class="card event-team-card" ' + dataAttr +
      ' aria-label="' + esc(ariaLabel) + '">' + badge +
      "<b>" + esc(name) + "</b>" +
      '<span class="note">Slot ' + esc(slot) + " · Grup " + esc(code) + "</span>" +
      "</button>";
  }

  function renderTeams(event) {
    var root = byId("eventTeams");
    if (!root) return;
    var teams = displayTeams(event).filter(function (team) { return team && typeof team === "object"; });
    if (!teams.length) {
      root.innerHTML = '<div class="card"><p class="note">Belum ada tim peserta.</p></div>';
      return;
    }

    var grouped = {};
    forEach(teams, function (team) {
      var code = str(team.group_code).trim().toUpperCase() || "LAIN";
      if (!grouped[code]) grouped[code] = [];
      grouped[code].push(team);
    });

    var codes = Object.keys(grouped).sort(function (a, b) {
      var first = GROUPS.indexOf(a);
      var second = GROUPS.indexOf(b);
      if (first !== -1 && second !== -1) return first - second;
      if (first !== -1) return -1;
      if (second !== -1) return 1;
      return a.localeCompare(b, "id");
    });

    root.innerHTML = '<div class="event-team-groups">' + codes.map(function (code) {
      var cards = grouped[code].slice().sort(function (a, b) {
        var order = sortVal(a.slot) - sortVal(b.slot);
        if (order !== 0) return order;
        return teamName(a, "").localeCompare(teamName(b, ""), "id");
      }).map(teamCard).join("");
      return '<section class="event-team-group"><h3>Grup ' + esc(code) + '</h3><div class="event-team-grid">' +
        cards + "</div></section>";
    }).join("") + "</div>";
  }

  function renderUpcoming(event) {
    var root = byId("eventUpcoming");
    if (!root) return;

    var match = upcomingMatch(event);
    var current = match || placeholderMatches("", "", 1)[0];
    var stage = byId("eventUpcomingStage");
    if (stage) stage.textContent = match ? stageLabel(match) : TBA;

    var meta = byId("eventUpcomingMeta");
    if (meta) {
      var when = match && current.scheduled_at ? formatDate(current.scheduled_at) : TBA;
      meta.innerHTML = "<span>" + esc(when) + "</span>" + statusHTML(current.status);
    }

    var teams = byId("eventUpcomingTeams");
    if (teams) {
      var hasScore = current.team1_score != null || current.team2_score != null;
      teams.innerHTML = sideHTML(current.team1, current.team1_label) +
        '<span class="event-upcoming__score">' + esc(hasScore ? scoreText(current) : "VS") + "</span>" +
        sideHTML(current.team2, current.team2_label);
    }

    var youtube = byId("eventUpcomingYouTube");
    var tiktok = byId("eventUpcomingTikTok");
    setSocial(youtube, (event && event.youtube_url) || DEFAULT_YOUTUBE);
    setSocial(tiktok, (event && event.tiktok_url) || DEFAULT_TIKTOK);

    var note = byId("eventUpcomingLiveNote");
    if (note) {
      var hasLive = Boolean(youtube && !youtube.hidden) || Boolean(tiktok && !tiktok.hidden);
      note.hidden = hasLive;
    }
  }

  function renderData(event) {
    renderStatus("");
    renderUpcoming(event);
    renderSchedule(event);
    renderBracket(event);
    renderChampion(event);
    renderTeams(event);
  }

  function rosterGroup(title, players, total, emptyLabel) {
    var bySlot = {};
    forEach(players, function (player) {
      if (!player || typeof player !== "object") return;
      var slot = Number(player.slot);
      if (slot >= 1 && slot <= total) bySlot[slot] = player;
    });

    var items = "";
    for (var slot = 1; slot <= total; slot++) {
      var current = bySlot[slot] || {};
      items += '<div class="event-roster__item">' +
        '<span class="event-roster__slot">' + slot + "</span>" +
        "<b>" + esc(valueOr(current.nickname, emptyLabel)) + "</b>" +
        '<span class="event-roster__role">' + esc(valueOr(current.role, emptyLabel)) + "</span>" +
        "</div>";
    }

    return '<section class="event-roster__group"><h4>' + esc(title + " (" + total + ")") +
      '</h4><div class="event-roster__grid">' + items + "</div></section>";
  }

  function rosterHTML(roster, emptyLabel) {
    var data = roster && typeof roster === "object" ? roster : {};
    var fallback = emptyLabel || "-";
    return rosterGroup("Pemain Utama", arr(data.main), 20, fallback) +
      rosterGroup("Pemain Pengganti", arr(data.substitute), 5, fallback);
  }

  function openRosterModal(id, slotKey) {
    var modal = byId("eventRosterModal");
    if (!modal) return;
    var team = id ? findTeam(id) : findTeamBySlot(slotKey);
    if (!team) return;
    var isPlaceholder = str(team.id) === "";

    var title = byId("eventRosterTitle");
    if (title) title.textContent = isPlaceholder ? TBA : teamName(team, TBA);
    var body = byId("eventRosterBody");
    if (body) body.innerHTML = rosterHTML(isPlaceholder ? null : team.roster, isPlaceholder ? TBA : "-");

    if (modal.hidden) {
      lastFocus = document.activeElement;
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    modal.hidden = false;
    var close = byId("eventRosterClose");
    if (close) close.focus();
  }

  function closeRosterModal() {
    var modal = byId("eventRosterModal");
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = previousOverflow;
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
    lastFocus = null;
  }

  function bindTabs() {
    var tabs = byId("eventTabs");
    if (!tabs) return;
    tabs.addEventListener("click", function (event) {
      var button = event.target.closest("[data-event-tab]");
      if (!button || !tabs.contains(button)) return;
      var name = button.getAttribute("data-event-tab");
      if (TABS.indexOf(name) === -1) return;
      STATE.tab = name;
      forEach(document.querySelectorAll("[data-event-tab]"), function (tab) {
        var active = tab.getAttribute("data-event-tab") === name;
        tab.classList.toggle("on", active);
        tab.setAttribute("aria-selected", active ? "true" : "false");
      });
      forEach(document.querySelectorAll("[data-event-panel]"), function (panel) {
        panel.hidden = panel.getAttribute("data-event-panel") !== name;
      });
    });
  }

  function bindGroup() {
    var select = byId("eventGroupSelect");
    if (!select) return;
    STATE.group = str(select.value).trim().toUpperCase() || GROUPS[0];
    select.addEventListener("change", function () {
      STATE.group = str(select.value).trim().toUpperCase() || GROUPS[0];
      if (STATE.event) renderSchedule(STATE.event);
    });
  }

  function bindModal() {
    var modal = byId("eventRosterModal");
    var close = byId("eventRosterClose");
    if (close) close.addEventListener("click", closeRosterModal);
    if (modal) {
      modal.addEventListener("click", function (event) {
        if (event.target === modal) closeRosterModal();
      });
    }
    document.addEventListener("click", function (event) {
      var card = event.target.closest(".event-team-card[data-event-team-id], .event-team-card[data-event-team-slot]");
      if (!card || !card.closest("#eventTeams")) return;
      openRosterModal(
        card.getAttribute("data-event-team-id"),
        card.getAttribute("data-event-team-slot")
      );
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeRosterModal();
    });
  }

  function init() {
    if (STATE.ready) return;
    STATE.ready = true;
    if (!document.querySelector('[data-v="event"]')) return;

    bindTabs();
    bindGroup();
    bindModal();
    bindMatchTabs();
    bindMatchModal();
    renderStatus("");
    renderData(null);

    fetch("/api/public/event", { headers: { Accept: "application/json" } })
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.json();
      })
      .then(function (data) {
        if (!data || data.success !== true || !data.event || typeof data.event !== "object") {
          throw new Error("Data event tidak tersedia");
        }
        STATE.event = data.event;
        renderHeader(STATE.event);
        renderData(STATE.event);
      })
      .catch(function (error) {
        console.error("Gagal memuat event:", error);
      });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
