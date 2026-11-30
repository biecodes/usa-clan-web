/* Panel admin USA Road to Glory — JavaScript murni, tanpa pustaka eksternal. */
(function () {
  "use strict";

  var GROUPS = ["A", "B", "C", "D", "E", "F", "G", "H"];
  var STAGES = [
    { key: "group", label: "Babak Grup" },
    { key: "round_of_16", label: "Babak 16 Besar" },
    { key: "quarterfinal", label: "Perempat Final" },
    { key: "semifinal", label: "Semi Final" },
    { key: "final", label: "Final" }
  ];
  var STATUS_OPTIONS = [
    { value: "not_started", label: "Belum dimulai" },
    { value: "ongoing", label: "Berlangsung" },
    { value: "finished", label: "Selesai" }
  ];
  var ALLOWED_LOGO_TYPES = ["image/jpeg", "image/png", "image/webp"];
  var MAX_LOGO_SIZE = 2 * 1024 * 1024;

  var state = {
    settings: {},
    teams: [],
    slots: [],
    matches: [],
    standings: [],
    bracket: {},
    champion: null,
    counts: {},
    drawPreview: null,
    editingTeamId: null,
    pendingLogoKey: "",
    logoFile: null,
    removeLogo: false,
    logoObjectUrl: null
  };

  function $(id) {
    return document.getElementById(id);
  }

  function setMessage(node, text, kind) {
    if (!node) return;
    node.className = "message" + (kind ? " " + kind : "");
    node.textContent = text || "";
    node.hidden = !text;
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        var value = attrs[key];
        if (value === null || value === undefined || value === false) return;
        if (key === "text") node.textContent = value;
        else if (key === "class") node.className = value;
        else node.setAttribute(key, value === true ? "" : value);
      });
    }
    (children || []).forEach(function (child) {
      if (child === null || child === undefined) return;
      node.appendChild(
        typeof child === "string" || typeof child === "number"
          ? document.createTextNode(String(child))
          : child
      );
    });
    return node;
  }

  function parseJson(response) {
    return response.json().catch(function () {
      return null;
    });
  }

  async function request(url, options) {
    var response;
    try {
      response = await fetch(url, options);
    } catch (error) {
      throw new Error("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    }

    var data = await parseJson(response);
    if (!response.ok) {
      var failure = new Error(
        (data && data.message) || "Permintaan gagal. Silakan coba lagi."
      );
      failure.status = response.status;
      failure.data = data || {};
      throw failure;
    }
    if (!data || data.success === false) {
      var rejection = new Error(
        (data && data.message) || "Permintaan gagal. Silakan coba lagi."
      );
      rejection.status = response.status;
      rejection.data = data || {};
      throw rejection;
    }
    return data;
  }

  function jsonRequest(method, body) {
    return {
      method: method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    };
  }

  async function checkLogin() {
    var response;
    try {
      response = await fetch("/api/me");
    } catch (error) {
      location.href = "/login.html";
      return false;
    }

    if (!response.ok) {
      location.href = "/login.html";
      return false;
    }

    var data = await parseJson(response);
    var admin = data && data.admin;
    if (!data || data.success === false || !admin) {
      location.href = "/login.html";
      return false;
    }
    if (admin.role !== "super_admin") {
      location.href = "/dashboard.html";
      return false;
    }

    var username = $("adminUsername");
    if (username) username.textContent = admin.username || admin.name || "Admin";
    return true;
  }

  function numberOr(value, fallback) {
    if (value === null || value === undefined || value === "") return fallback;
    var number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }

  function initialsOf(name) {
    var parts = String(name || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    var initials = parts
      .slice(0, 2)
      .map(function (word) {
        return word.charAt(0).toUpperCase();
      })
      .join("");
    return initials || "?";
  }

  function teamCell(team) {
    var cell = el("td", { class: "team-cell" });
    if (team.logo_key) {
      cell.appendChild(
        el("img", {
          class: "thumb",
          src: "/media/" + encodeURIComponent(team.logo_key),
          alt: "Logo " + (team.name || "tim")
        })
      );
    } else {
      cell.appendChild(
        el("span", {
          class: "team-initials",
          text: team.initials || initialsOf(team.name)
        })
      );
    }
    return cell;
  }

  /* ---------- Pengaturan event ---------- */

  function renderSettings() {
    var settings = state.settings || {};
    var format = settings.format_config || {};
    $("eventTitle").value = settings.title || "";
    $("eventYoutube").value = settings.youtube_url || "";
    $("eventTiktok").value = settings.tiktok_url || "";
    $("formatWinPoints").value = numberOr(format.win_points, 3);
    $("formatDrawPoints").value = numberOr(format.draw_points, 1);
    $("formatLossPoints").value = numberOr(format.loss_points, 0);
    $("formatAdvance").value = numberOr(format.advance_per_group, 2);

    var published = Boolean(settings.published);
    var badge = $("eventStatus");
    badge.textContent = published ? "PUBLISHED" : "DRAFT";
    badge.classList.toggle("locked", published);
    $("publishBtn").disabled = published;
    $("unpublishBtn").disabled = !published;
  }

  function readCount(id, fallback, min, max, label) {
    var raw = String($(id).value).trim();
    var value = raw === "" ? fallback : Number(raw);
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new Error(
        label + " harus berupa angka bulat antara " + min + " dan " + max + "."
      );
    }
    return value;
  }

  async function setPublished(action) {
    var message = $("settingsMessage");
    var endpoint =
      action === "publish"
        ? "/api/admin/event/publish"
        : "/api/admin/event/unpublish";
    var resultText =
      action === "publish"
        ? "Event berhasil dipublikasikan."
        : "Event berhasil dikembalikan ke draft.";
    try {
      await request(endpoint, { method: "POST" });
      await loadEventData();
      setMessage(message, resultText, "success");
    } catch (error) {
      setMessage(message, error.message, "error");
    }
  }

  /* ---------- Tim dan roster ---------- */

  function validateLogo(file) {
    if (ALLOWED_LOGO_TYPES.indexOf(file.type) === -1) {
      throw new Error("Format logo harus JPG, PNG, atau WEBP.");
    }
    if (file.size > MAX_LOGO_SIZE) {
      throw new Error("Ukuran logo maksimal 2 MB.");
    }
  }

  function showLogoPreview(src) {
    $("teamLogoPreview").src = src;
    $("teamLogoPreviewWrap").hidden = false;
  }

  function hideLogoPreview() {
    $("teamLogoPreview").removeAttribute("src");
    $("teamLogoPreviewWrap").hidden = true;
  }

  function releaseObjectUrl() {
    if (state.logoObjectUrl) {
      URL.revokeObjectURL(state.logoObjectUrl);
      state.logoObjectUrl = null;
    }
  }

  function renderRoster(roster) {
    renderRosterSlots("main", 20, $("rosterMain"), roster && roster.main);
    renderRosterSlots(
      "substitute",
      5,
      $("rosterSubstitute"),
      roster && roster.substitute
    );
  }

  function renderRosterSlots(type, count, container, data) {
    container.innerHTML = "";
    for (var i = 1; i <= count; i++) {
      var found = null;
      if (Array.isArray(data)) {
        for (var j = 0; j < data.length; j++) {
          if (Number(data[j].slot) === i) {
            found = data[j];
            break;
          }
        }
      }
      var nickname = el("input", {
        type: "text",
        id: "roster-" + type + "-" + i + "-nickname",
        maxlength: "40",
        placeholder: "Nickname",
        value: found && found.nickname ? found.nickname : ""
      });
      var role = el("input", {
        type: "text",
        id: "roster-" + type + "-" + i + "-role",
        maxlength: "40",
        placeholder: "Peran",
        value: found && found.role ? found.role : ""
      });
      container.appendChild(
        el("div", { class: "roster-slot" }, [
          el("span", { class: "roster-no", text: String(i) }),
          nickname,
          role
        ])
      );
    }
  }

  function resetTeamForm() {
    state.editingTeamId = null;
    state.pendingLogoKey = "";
    state.logoFile = null;
    state.removeLogo = false;
    releaseObjectUrl();
    $("teamForm").reset();
    hideLogoPreview();
    $("teamEditStatus").textContent = "Tambah Tim";
    $("saveTeamBtn").textContent = "Simpan Tim";
    renderRoster(null);
  }

  function editTeam(team, scroll) {
    resetTeamForm();
    state.editingTeamId = team.id;
    state.pendingLogoKey = team.logo_key || "";
    $("teamName").value = team.name || "";
    if (team.logo_key) {
      showLogoPreview("/media/" + encodeURIComponent(team.logo_key));
    }
    $("teamEditStatus").textContent = "Edit Tim";
    $("saveTeamBtn").textContent = "Perbarui Tim";
    renderRoster(team.roster);
    setMessage($("teamMessage"), "Mode edit: ubah data tim lalu simpan.", "success");
    if (scroll !== false) {
      $("teamForm").scrollIntoView({ behavior: "smooth" });
    }
  }

  function renderTeams() {
    var list = $("teamsList");
    list.innerHTML = "";
    var teams = state.teams || [];

    if (!teams.length) {
      list.appendChild(
        el("tr", null, [
          el("td", { colspan: "4", class: "empty", text: "Belum ada tim peserta." })
        ])
      );
      setMessage($("teamsMessage"), "Total tim: 0", "");
      return;
    }

    var slotByTeam = {};
    state.slots.forEach(function (slot) {
      slotByTeam[slot.team_id] = slot;
    });

    teams.forEach(function (team) {
      var placement = slotByTeam[team.id];
      var groupSlot = placement
        ? "Grup " + placement.group_code + " · Slot " + placement.slot
        : "Belum diatur";

      var editBtn = el("button", { type: "button", text: "Edit" });
      editBtn.addEventListener("click", function () {
        editTeam(team);
      });
      var deleteBtn = el("button", {
        type: "button",
        class: "danger",
        text: "Hapus"
      });
      deleteBtn.addEventListener("click", function () {
        deleteTeam(team);
      });

      list.appendChild(
        el("tr", null, [
          teamCell(team),
          el("td", { text: team.name || "" }),
          el("td", { text: groupSlot }),
          el("td", null, [editBtn, deleteBtn])
        ])
      );
    });

    setMessage($("teamsMessage"), "Total tim: " + teams.length, "");
  }

  async function deleteTeam(team) {
    if (
      !confirm(
        "Hapus tim " +
          (team.name || "") +
          "? Logo dan roster tim ini juga akan dihapus."
      )
    ) {
      return;
    }
    try {
      await request(
        "/api/admin/event/teams/" + encodeURIComponent(team.id),
        { method: "DELETE" }
      );
      if (String(state.editingTeamId) === String(team.id)) resetTeamForm();
      await loadEventData();
      setMessage($("teamsMessage"), "Tim berhasil dihapus.", "success");
    } catch (error) {
      setMessage($("teamsMessage"), error.message, "error");
    }
  }

  function collectPlayers() {
    var players = [];
    ["main", "substitute"].forEach(function (type) {
      var count = type === "main" ? 20 : 5;
      for (var i = 1; i <= count; i++) {
        var nickname = $("roster-" + type + "-" + i + "-nickname").value.trim();
        var role = $("roster-" + type + "-" + i + "-role").value.trim();
        if (!nickname && !role) continue;
        if (!nickname || !role) {
          throw new Error(
            "Lengkapi nickname dan peran pada slot " + type + " nomor " + i + "."
          );
        }
        players.push({
          type: type,
          slot: i,
          nickname: nickname,
          role: role
        });
      }
    });
    return players;
  }

  /* ---------- Pengocokan grup ---------- */

  function validateSlots(slots, requireFull) {
    if (!Array.isArray(slots)) {
      throw new Error("Data slot tidak valid.");
    }
    if (requireFull && slots.length !== 32) {
      throw new Error(
        "Harus ada tepat 32 tim yang ditempatkan. Saat ini: " + slots.length + " tim."
      );
    }

    var teamIds = {};
    var occupied = {};
    var perGroup = {};

    slots.forEach(function (slot) {
      if (!slot.team_id) {
        throw new Error("Setiap slot harus memiliki tim.");
      }
      if (teamIds[slot.team_id]) {
        throw new Error("Sebuah tim tidak boleh ditempatkan pada dua slot.");
      }
      teamIds[slot.team_id] = true;

      if (GROUPS.indexOf(slot.group_code) === -1) {
        throw new Error("Pilih grup A sampai H untuk setiap tim.");
      }
      var number = Number(slot.slot);
      if (!Number.isInteger(number) || number < 1 || number > 4) {
        throw new Error("Slot harus berupa angka 1 sampai 4.");
      }
      var key = slot.group_code + "-" + number;
      if (occupied[key]) {
        throw new Error("Slot " + key + " ditempati oleh lebih dari satu tim.");
      }
      occupied[key] = true;
      perGroup[slot.group_code] = (perGroup[slot.group_code] || 0) + 1;
    });

    if (requireFull) {
      GROUPS.forEach(function (group) {
        if ((perGroup[group] || 0) !== 4) {
          throw new Error(
            "Grup " + group + " harus berisi tepat 4 tim. Saat ini: " +
              (perGroup[group] || 0) + " tim."
          );
        }
      });
    }

    return slots.map(function (slot) {
      return {
        team_id: slot.team_id,
        group_code: slot.group_code,
        slot: Number(slot.slot)
      };
    });
  }

  function applyLockState() {
    var locked = Boolean(state.settings && state.settings.draw_locked);
    var badge = $("drawStatus");
    badge.textContent = locked ? "TERKUNCI" : "TERBUKA";
    badge.classList.toggle("locked", locked);

    $("saveSlotsBtn").disabled = locked;
    $("randomizeBtn").disabled = locked || !state.teams.length;
    $("rerollBtn").disabled = locked || !state.drawPreview;
    $("confirmDrawBtn").disabled = locked || !state.drawPreview;
    $("unlockBtn").disabled = !locked;

    var selects = $("slotsList").querySelectorAll("select");
    for (var i = 0; i < selects.length; i++) {
      selects[i].disabled = locked;
    }
  }

  function renderSlots() {
    var body = $("slotsList");
    body.innerHTML = "";
    if (!state.teams.length) {
      body.appendChild(
        el("tr", null, [
          el("td", { colspan: "3", class: "empty", text: "Belum ada tim peserta." })
        ])
      );
      applyLockState();
      return;
    }

    var slotByTeam = {};
    state.slots.forEach(function (slot) {
      slotByTeam[slot.team_id] = slot;
    });

    state.teams.forEach(function (team) {
      var current = slotByTeam[team.id] || {};

      var groupSelect = el("select", { id: "slot-group-" + team.id });
      groupSelect.appendChild(el("option", { value: "", text: "Pilih grup" }));
      GROUPS.forEach(function (group) {
        groupSelect.appendChild(
          el("option", { value: group, text: "Grup " + group })
        );
      });
      groupSelect.value = current.group_code || "";

      var slotSelect = el("select", { id: "slot-number-" + team.id });
      slotSelect.appendChild(el("option", { value: "", text: "Pilih slot" }));
      for (var i = 1; i <= 4; i++) {
        slotSelect.appendChild(
          el("option", { value: String(i), text: "Slot " + i })
        );
      }
      slotSelect.value = current.slot ? String(current.slot) : "";

      var nameCell = teamCell(team);
      nameCell.appendChild(document.createTextNode(" " + (team.name || "")));

      body.appendChild(
        el("tr", null, [nameCell, el("td", null, [groupSelect]), el("td", null, [slotSelect])])
      );
    });

    applyLockState();
  }

  function renderDrawPreview() {
    var container = $("drawPreview");
    container.innerHTML = "";
    if (!state.drawPreview || !state.drawPreview.length) {
      container.appendChild(
        el("p", { class: "hint", text: "Belum ada hasil undian." })
      );
      return;
    }

    var teamById = {};
    state.teams.forEach(function (team) {
      teamById[team.id] = team;
    });

    var preview = state.drawPreview.slice().sort(function (a, b) {
      var groupDiff =
        GROUPS.indexOf(a.group_code) - GROUPS.indexOf(b.group_code);
      return groupDiff || Number(a.slot) - Number(b.slot);
    });

    preview.forEach(function (item) {
      var team = teamById[item.team_id];
      container.appendChild(
        el("div", { class: "draw-item" }, [
          el("strong", {
            text: "Grup " + item.group_code + " · Slot " + item.slot
          }),
          team ? team.name || "" : "Tim #" + item.team_id
        ])
      );
    });
  }

  async function randomizeDraw(button) {
    var message = $("drawMessage");
    button.disabled = true;
    try {
      var data = await request("/api/admin/event/draw/randomize", {
        method: "POST"
      });
      state.drawPreview = data.preview || [];
      renderDrawPreview();
      applyLockState();
      setMessage(
        message,
        "Undian acak selesai. Hasil belum disimpan sampai dikunci.",
        "success"
      );
    } catch (error) {
      setMessage(message, error.message, "error");
    } finally {
      applyLockState();
    }
  }

  /* ---------- Jadwal dan skor ---------- */

  function toWibInput(value) {
    if (!value) return "";
    var text = String(value);
    if (/\+07:00$/.test(text)) return text.slice(0, 16);
    var date = new Date(text);
    if (Number.isNaN(date.getTime())) return "";
    var wib = new Date(date.getTime() + 7 * 60 * 60 * 1000);
    return wib.toISOString().slice(0, 16);
  }

  function toWibString(value) {
    var text = String(value).trim();
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)) {
      return text + ":00+07:00";
    }
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(text)) {
      return text + "+07:00";
    }
    return text;
  }

  function scoreValue(value) {
    return value === null || value === undefined || value === ""
      ? ""
      : String(value);
  }

  function parseScore(raw, label) {
    var text = String(raw).trim();
    if (text === "") return null;
    var number = Number(text);
    if (!Number.isInteger(number) || number < 0) {
      throw new Error(label + " harus angka bulat dan tidak negatif.");
    }
    return number;
  }

  function renderMatches() {
    var body = $("matchesList");
    body.innerHTML = "";
    if (!state.matches.length) {
      body.appendChild(
        el("tr", null, [
          el("td", {
            colspan: "7",
            class: "empty",
            text: "Belum ada pertandingan."
          })
        ])
      );
      return;
    }

    STAGES.forEach(function (stage) {
      var matches = state.matches
        .filter(function (match) {
          return match.stage === stage.key;
        })
        .sort(function (a, b) {
          var groupDiff =
            GROUPS.indexOf(a.group_code) - GROUPS.indexOf(b.group_code);
          return (
            groupDiff || Number(a.sort_order || 0) - Number(b.sort_order || 0)
          );
        });
      if (!matches.length) return;

      body.appendChild(
        el("tr", { class: "stage-row" }, [
          el("td", { colspan: "7", text: stage.label })
        ])
      );
      matches.forEach(function (match) {
        body.appendChild(buildMatchRow(match, stage));
      });
    });
  }

  function buildMatchRow(match, stage) {
    var info = match.group_code
      ? "Grup " + match.group_code + " · Pertandingan " + (match.sort_order || "-")
      : stage.label + " · Pertandingan " + (match.sort_order || "-");
    var teams =
      (match.team1_label || "Belum ditentukan") +
      " vs " +
      (match.team2_label || "Belum ditentukan");

    var time = el("input", {
      type: "datetime-local",
      id: "match-time-" + match.id,
      class: "match-input",
      value: toWibInput(match.scheduled_at)
    });

    var status = el("select", { id: "match-status-" + match.id });
    STATUS_OPTIONS.forEach(function (option) {
      status.appendChild(el("option", { value: option.value, text: option.label }));
    });
    status.value = match.status || "not_started";

    var score1 = el("input", {
      type: "number",
      id: "match-score1-" + match.id,
      class: "score-input",
      min: "0",
      step: "1",
      placeholder: "-",
      value: scoreValue(match.team1_score)
    });
    var score2 = el("input", {
      type: "number",
      id: "match-score2-" + match.id,
      class: "score-input",
      min: "0",
      step: "1",
      placeholder: "-",
      value: scoreValue(match.team2_score)
    });

    var save = el("button", {
      type: "button",
      id: "match-save-" + match.id,
      text: "Simpan"
    });
    save.addEventListener("click", function () {
      saveMatch(match, false);
    });

    return el("tr", null, [
      el("td", { text: info }),
      el("td", { text: teams }),
      el("td", null, [time]),
      el("td", null, [status]),
      el("td", null, [score1]),
      el("td", null, [score2]),
      el("td", null, [save])
    ]);
  }

  async function saveMatch(match, confirmReset) {
    var message = $("matchesMessage");
    var button = $("match-save-" + match.id) || null;
    if (button) button.disabled = true;

    try {
      var body = {
        status: $("match-status-" + match.id).value,
        team1_score: parseScore(
          $("match-score1-" + match.id).value,
          "Skor tim 1"
        ),
        team2_score: parseScore(
          $("match-score2-" + match.id).value,
          "Skor tim 2"
        )
      };
      var scheduled = $("match-time-" + match.id).value;
      if (scheduled) body.scheduled_at = toWibString(scheduled);
      if (confirmReset) body.confirm_reset = true;

      await request(
        "/api/admin/event/matches/" + encodeURIComponent(match.id),
        jsonRequest("PATCH", body)
      );
      await loadEventData();
      setMessage(
        message,
        "Pertandingan " + match.id + " berhasil disimpan.",
        "success"
      );
    } catch (error) {
      if (
        error.status === 409 &&
        error.data &&
        error.data.confirm_required &&
        !confirmReset
      ) {
        var warning =
          error.data.message ||
          "Perubahan ini akan mengubah daftar tim yang lolos dan menghapus skor pada pertandingan terkait. Lanjutkan?";
        if (confirm(warning)) {
          await saveMatch(match, true);
          return;
        }
        setMessage(message, "Penyimpanan dibatalkan.", "error");
        return;
      }
      setMessage(
        message,
        "Gagal menyimpan pertandingan " + match.id + ": " + error.message,
        "error"
      );
    } finally {
      if (button) button.disabled = false;
    }
  }

  /* ---------- Peringkat grup ---------- */

  function findManualTeamId(group, rank, standingsByGroup, slotByTeam) {
    var standings = standingsByGroup[group] || [];
    for (var i = 0; i < standings.length; i++) {
      if (
        Number(standings[i].rank) === rank &&
        standings[i].manual &&
        standings[i].team_id
      ) {
        return standings[i].team_id;
      }
    }
    for (var id in slotByTeam) {
      if (
        slotByTeam[id].group_code === group &&
        Number(slotByTeam[id].manual_rank) === rank
      ) {
        return id;
      }
    }
    return null;
  }

  function renderRanks() {
    var container = $("rankGroups");
    container.innerHTML = "";

    var standingsByGroup = {};
    state.standings.forEach(function (standing) {
      if (!standingsByGroup[standing.group_code]) {
        standingsByGroup[standing.group_code] = [];
      }
      standingsByGroup[standing.group_code].push(standing);
    });
    var slotByTeam = {};
    state.slots.forEach(function (slot) {
      slotByTeam[slot.team_id] = slot;
    });

    GROUPS.forEach(function (group) {
      var card = el("div", { class: "rank-card" });
      card.appendChild(el("h3", { text: "Grup " + group }));

      var candidates = state.teams.filter(function (team) {
        var slot = slotByTeam[team.id];
        return slot && slot.group_code === group;
      });
      if (!candidates.length) candidates = state.teams.slice();

      var selects = [];
      for (var rank = 1; rank <= 4; rank++) {
        var select = el("select", { id: "rank-" + group + "-" + rank });
        select.appendChild(el("option", { value: "", text: "Pilih tim" }));
        candidates.forEach(function (team) {
          select.appendChild(
            el("option", {
              value: String(team.id),
              text:
                (team.name || "Tim #" + team.id) +
                " (" +
                (team.initials || initialsOf(team.name)) +
                ")"
            })
          );
        });
        var selected = findManualTeamId(
          group,
          rank,
          standingsByGroup,
          slotByTeam
        );
        select.value = selected ? String(selected) : "";
        selects.push(select);
        card.appendChild(
          el("div", { class: "rank-row" }, [
            el("label", { text: "Peringkat " + rank }),
            select
          ])
        );
      }

      var save = el("button", { type: "button", text: "Simpan Peringkat" });
      save.addEventListener("click", function () {
        saveRanks(group, selects);
      });
      var clear = el("button", {
        type: "button",
        class: "secondary",
        text: "Hapus Override"
      });
      clear.addEventListener("click", function () {
        clearRanks(group);
      });

      card.appendChild(el("div", { class: "form-actions" }, [save, clear]));
      container.appendChild(card);
    });
  }

  async function saveRanks(group, selects) {
    var message = $("ranksMessage");
    var ranks = [];
    var used = {};

    for (var i = 0; i < selects.length; i++) {
      var teamId = selects[i].value;
      if (!teamId) continue;
      if (used[teamId]) {
        setMessage(
          message,
          "Sebuah tim tidak boleh menduduki dua peringkat dalam grup " +
            group +
            ".",
          "error"
        );
        return;
      }
      used[teamId] = true;
      ranks.push({ team_id: teamId, rank: i + 1 });
    }

    if (ranks.length !== 4) {
      setMessage(
        message,
        "Pilih ke-4 tim untuk menentukan peringkat grup " + group + ".",
        "error"
      );
      return;
    }

    try {
      await request(
        "/api/admin/event/groups/" + encodeURIComponent(group) + "/ranks",
        jsonRequest("PUT", { ranks: ranks })
      );
      await loadEventData();
      setMessage(
        message,
        "Peringkat grup " + group + " berhasil disimpan.",
        "success"
      );
    } catch (error) {
      setMessage(message, error.message, "error");
    }
  }

  async function clearRanks(group) {
    if (
      !confirm(
        "Hapus override peringkat grup " +
          group +
          " dan kembalikan ke peringkat otomatis?"
      )
    ) {
      return;
    }
    var message = $("ranksMessage");
    try {
      await request(
        "/api/admin/event/groups/" + encodeURIComponent(group) + "/ranks",
        jsonRequest("PUT", { ranks: [] })
      );
      await loadEventData();
      setMessage(
        message,
        "Override peringkat grup " + group + " berhasil dihapus.",
        "success"
      );
    } catch (error) {
      setMessage(message, error.message, "error");
    }
  }

  /* ---------- Muat data dan pasang pengiket ---------- */

  async function loadEventData() {
    var data = await request("/api/admin/event");
    var event = data.event || {};
    state.settings = event.settings || {};
    if (typeof state.settings.format_config === "string") {
      try {
        state.settings.format_config = JSON.parse(state.settings.format_config);
      } catch (error) {
        state.settings.format_config = {};
      }
    }
    state.teams = event.teams || [];
    state.slots = event.slots || [];
    state.matches = event.matches || [];
    state.standings = event.standings || [];
    state.bracket = event.bracket || {};
    state.champion = event.champion || null;
    state.counts = event.counts || {};
    state.drawPreview = null;

    renderSettings();
    renderTeams();
    renderSlots();
    renderDrawPreview();
    renderMatches();
    renderRanks();
  }

  $("settingsForm").addEventListener("submit", async function (event) {
    event.preventDefault();
    var message = $("settingsMessage");
    var button = $("saveSettingsBtn");
    button.disabled = true;
    try {
      var title = $("eventTitle").value.trim();
      if (!title) throw new Error("Judul event wajib diisi.");

      var format = Object.assign({}, state.settings.format_config || {});
      format.win_points = readCount(
        "formatWinPoints",
        3,
        0,
        100,
        "Poin menang"
      );
      format.draw_points = readCount(
        "formatDrawPoints",
        1,
        0,
        100,
        "Poin draw"
      );
      format.loss_points = readCount(
        "formatLossPoints",
        0,
        0,
        100,
        "Poin kalah"
      );
      format.advance_per_group = readCount(
        "formatAdvance",
        2,
        1,
        4,
        "Jumlah tim yang maju per grup"
      );

      await request(
        "/api/admin/event/settings",
        jsonRequest("PUT", {
          title: title,
          youtube_url: $("eventYoutube").value.trim(),
          tiktok_url: $("eventTiktok").value.trim(),
          format_config: format
        })
      );
      await loadEventData();
      setMessage(message, "Pengaturan event berhasil disimpan.", "success");
    } catch (error) {
      setMessage(message, error.message, "error");
    } finally {
      button.disabled = false;
    }
  });

  $("publishBtn").addEventListener("click", function () {
    setPublished("publish");
  });
  $("unpublishBtn").addEventListener("click", function () {
    setPublished("unpublish");
  });

  $("teamLogo").addEventListener("change", function () {
    var file = this.files && this.files[0];
    var message = $("teamMessage");
    if (!file) return;

    try {
      validateLogo(file);
    } catch (error) {
      this.value = "";
      releaseObjectUrl();
      state.logoFile = null;
      if (state.pendingLogoKey && !state.removeLogo) {
        showLogoPreview("/media/" + encodeURIComponent(state.pendingLogoKey));
      } else {
        hideLogoPreview();
      }
      setMessage(message, error.message, "error");
      return;
    }

    releaseObjectUrl();
    state.logoObjectUrl = URL.createObjectURL(file);
    state.logoFile = file;
    state.removeLogo = false;
    showLogoPreview(state.logoObjectUrl);
    setMessage(message, "Logo baru siap diunggah saat tim disimpan.", "success");
  });

  $("changeLogoBtn").addEventListener("click", function () {
    $("teamLogo").click();
  });

  $("removeLogoBtn").addEventListener("click", function () {
    releaseObjectUrl();
    state.logoFile = null;
    state.removeLogo = true;
    $("teamLogo").value = "";
    hideLogoPreview();
    setMessage($("teamMessage"), "Logo akan dihapus saat tim disimpan.", "success");
  });

  $("cancelTeamBtn").addEventListener("click", function () {
    resetTeamForm();
    setMessage($("teamMessage"), "Form dikosongkan.", "success");
  });

  $("teamForm").addEventListener("submit", async function (event) {
    event.preventDefault();
    var message = $("teamMessage");
    var button = $("saveTeamBtn");
    button.disabled = true;

    try {
      var name = $("teamName").value.trim();
      if (!name) throw new Error("Nama tim wajib diisi.");

      var duplicate = state.teams.some(function (team) {
        return (
          String(team.id) !== String(state.editingTeamId) &&
          String(team.name || "").toLowerCase() === name.toLowerCase()
        );
      });
      if (duplicate) throw new Error("Nama tim sudah digunakan.");

      var body = { name: name };
      if (state.logoFile) {
        var formData = new FormData();
        formData.append("logo", state.logoFile);
        var uploaded = await request("/api/admin/event/upload-logo", {
          method: "POST",
          body: formData
        });
        body.logo_key = uploaded.logo_key || "";
      } else if (state.removeLogo && state.editingTeamId) {
        body.logo_key = "";
      }

      var editing = Boolean(state.editingTeamId);
      var result;
      if (editing) {
        result = await request(
          "/api/admin/event/teams/" + encodeURIComponent(state.editingTeamId),
          jsonRequest("PUT", body)
        );
      } else {
        result = await request(
          "/api/admin/event/teams",
          jsonRequest("POST", body)
        );
      }

      await loadEventData();
      var savedId =
        (result && result.team && result.team.id) || state.editingTeamId;
      var saved =
        state.teams.find(function (team) {
          return String(team.id) === String(savedId);
        }) ||
        state.teams.find(function (team) {
          return String(team.name || "").toLowerCase() === name.toLowerCase();
        });
      if (saved) editTeam(saved, false);
      else resetTeamForm();

      setMessage(
        message,
        editing ? "Tim berhasil diperbarui." : "Tim berhasil ditambahkan.",
        "success"
      );
    } catch (error) {
      setMessage(message, error.message, "error");
    } finally {
      button.disabled = false;
    }
  });

  $("saveRosterBtn").addEventListener("click", async function () {
    var message = $("rosterMessage");
    if (!state.editingTeamId) {
      setMessage(
        message,
        "Simpan tim terlebih dahulu sebelum mengisi roster.",
        "error"
      );
      return;
    }
    var button = this;
    button.disabled = true;
    try {
      var players = collectPlayers();
      await request(
        "/api/admin/event/teams/" +
          encodeURIComponent(state.editingTeamId) +
          "/roster",
        jsonRequest("PUT", { players: players })
      );
      var teamId = state.editingTeamId;
      await loadEventData();
      var team = state.teams.find(function (item) {
        return String(item.id) === String(teamId);
      });
      if (team) editTeam(team, false);
      setMessage(
        message,
        "Roster berhasil disimpan (" + players.length + " pemain).",
        "success"
      );
    } catch (error) {
      setMessage(message, error.message, "error");
    } finally {
      button.disabled = false;
    }
  });

  $("saveSlotsBtn").addEventListener("click", async function () {
    var message = $("slotsMessage");
    var slots = [];
    state.teams.forEach(function (team) {
      var group = $("slot-group-" + team.id).value;
      var slot = $("slot-number-" + team.id).value;
      if (!group && !slot) return;
      slots.push({ team_id: team.id, group_code: group, slot: slot });
    });

    var button = this;
    button.disabled = true;
    try {
      var valid = validateSlots(slots, true);
      await request(
        "/api/admin/event/groups/slots",
        jsonRequest("PUT", { slots: valid })
      );
      await loadEventData();
      setMessage(message, "Slot grup berhasil disimpan.", "success");
    } catch (error) {
      setMessage(message, error.message, "error");
    } finally {
      applyLockState();
    }
  });

  $("randomizeBtn").addEventListener("click", function () {
    randomizeDraw(this);
  });
  $("rerollBtn").addEventListener("click", function () {
    randomizeDraw(this);
  });

  $("confirmDrawBtn").addEventListener("click", async function () {
    if (!state.drawPreview || !state.drawPreview.length) {
      setMessage($("drawMessage"), "Lakukan undian acak terlebih dahulu.", "error");
      return;
    }
    if (
      !confirm(
        "Kunci grup berdasarkan undian ini? Perhatikan: penguncian akan MENGHAPUS seluruh skor dan hasil pertandingan yang sudah diisi."
      )
    ) {
      return;
    }
    var button = this;
    button.disabled = true;
    try {
      var slots = validateSlots(state.drawPreview, true);
      await request(
        "/api/admin/event/draw/lock",
        jsonRequest("POST", { slots: slots })
      );
      state.drawPreview = null;
      await loadEventData();
      setMessage($("drawMessage"), "Grup berhasil dikunci.", "success");
    } catch (error) {
      setMessage($("drawMessage"), error.message, "error");
    } finally {
      applyLockState();
    }
  });

  $("unlockBtn").addEventListener("click", async function () {
    if (
      !confirm(
        "PERINGATAN: membuka kunci grup akan MENGHAPUS seluruh skor dan hasil pertandingan. Apakah Anda ingin melanjutkan?"
      )
    ) {
      return;
    }
    var button = this;
    button.disabled = true;
    try {
      await request("/api/admin/event/draw/unlock", { method: "POST" });
      await loadEventData();
      setMessage(
        $("drawMessage"),
        "Kunci grup berhasil dibuka. Seluruh skor telah dihapus.",
        "success"
      );
    } catch (error) {
      setMessage($("drawMessage"), error.message, "error");
    } finally {
      applyLockState();
    }
  });

  $("logoutBtn").addEventListener("click", async function () {
    var button = this;
    button.disabled = true;
    try {
      await fetch("/api/logout", { method: "POST" });
    } catch (error) {
      /* Tetap arahkan ke halaman login. */
    } finally {
      location.href = "/login.html";
    }
  });

  async function initializePage() {
    var authenticated = await checkLogin();
    if (!authenticated) return;

    renderRoster(null);
    try {
      await loadEventData();
    } catch (error) {
      setMessage(
        $("pageMessage"),
        "Gagal memuat data event: " +
          error.message +
          " Silakan muat ulang halaman untuk mencoba lagi.",
        "error"
      );
    }
  }

  initializePage();
})();
