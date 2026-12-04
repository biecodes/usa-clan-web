/* ====== EDIT DATA DI SINI ====== */
var CFG={wa: "628212629570",instagram:"https://www.instagram.com/usaofficial_my.id?evlk=ZzR6endlOGNsZnlm",tiktok:"https://www.tiktok.com/@usasquad.id",youtube:"https://www.youtube.com/@USAEsportID"};
var STATS=[]; /* diisi dari backend nanti */
var DIV={"Delta Force":1,"Multi-game":1};
var TOTAL=""; /* diisi dari backend nanti */
var MGT=[["Founder",["KDM"]],["Co-Founder",["WARLORD"]],["General Manager",["Jane313"]],["Coach",["HEAVEN","CISZ"]],["Recruitment",["ALL"]],["Secretary",["OWLIAA"]]];
var TABS=[
  "Management",
  "Kompetitif",
  "Casual",
  "Detonation",
  "Operations",
  "Semua Anggota"
];
var EVENTS=[];
var SHOW_INTERNAL=false; /* true = tampilkan event internal juga */
/* semua data di bawah ini contoh, ganti dengan data asli */
var ACH=[];
var GAL=[];
var MER=[];
var RES=[];
/* ====== AKHIR DATA ====== */

function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function $(i){return document.getElementById(i)}
var names=Object.keys(DIV),cur="Management";
$("stats").innerHTML=STATS.map(function(s){return '<div class="st"><em>'+esc(s[0])+'</em><b>'+esc(s[1])+'</b><span>'+esc(s[2])+'</span></div>'}).join("");
$("fl").innerHTML=[["Instagram",CFG.instagram],["TikTok",CFG.tiktok],["YouTube",CFG.youtube]].filter(function(s){return s[1]}).map(function(s){return'<a href="'+esc(s[1])+'" target="_blank" rel="noopener">'+s[0]+'</a>'}).join(" | ");
var opts=names.map(function(n){return"<option>"+esc(n)+"</option>"}).join("");
$("j3").innerHTML=opts;$("s3").innerHTML=opts;
function ini(n){return n.replace(/[^A-Za-z0-9 ]/g,"").split(" ").map(function(w){return w[0]}).join("").slice(0,2).toUpperCase()}
function pcard(member) {
  var nick = member.game_nick || "UNKNOWN";

  var photo = member.photo_url
    ? "/media/" + encodeURIComponent(member.photo_url)
    : "";

  var jabatan = [...new Set(member.managementRoles || [])];

  var groupedRoles = {};

  (member.gameRoles || []).forEach(function(item) {
    var category = item.category || "Other";
    var role = item.role;

    if (!role) return;

    if (!groupedRoles[category]) {
      groupedRoles[category] = [];
    }

    if (!groupedRoles[category].includes(role)) {
      groupedRoles[category].push(role);
    }
  });

 var roleLines = Object.keys(groupedRoles).map(function(category) {
  var label = category.toUpperCase();

  if (category === "Detonation" || category === "Deto") {
    label = "DETONATION";
  }

  return '<span class="member-role">' +
    esc(label + " : " + groupedRoles[category].join(" - ").toUpperCase()) +
    '</span>';
}).join("");

var extraCategoryLines = (member.categories || [])
  .filter(function(category) {
    return category === "Detonation" || category === "Operations";
  })
  .map(function(category) {
    var label = category === "Detonation" ? "DETONATION" : "OPERATIONS";

    return '<span class="member-role">' +
      esc(label) +
      '</span>';
  })
  .join("");

roleLines += extraCategoryLines;

  var safeNick = esc(nick.toUpperCase());
  var media = photo
    ? '<img src="' + esc(photo) + '" alt="Name Card ' + safeNick + '" style="width:100%;aspect-ratio:3/4;height:auto;object-fit:cover;border-radius:8px;">'
    : '<div class="im">' + esc(ini(nick)) + '</div>';
  return '<div class="card pl">' +
    '<button type="button" class="member-photo-btn" data-member-id="' + esc(String(member.id)) + '" aria-label="Download name card ' + safeNick + '" title="Download name card">' +
      media +
      '<span class="member-photo-btn__hint">DOWNLOAD NAME CARD</span>' +
    '</button>' +
    '<b style="display:block;text-align:center;color:#111;font-size:20px;">' + safeNick + '</b>' +
    jabatan.map(function(role) {
      return '<span class="member-position">' + esc(role.toUpperCase()) + '</span>';
    }).join("") +
    '<div class="member-details">' + roleLines + '</div>' +
  '</div>';
}
function note(t){
  return '<div class="card" style="grid-column:1/-1"><span class="note">'+t+'</span></div>';
}

var ROSTER = [];
var ROSTER_LOADED = false;
var rosterQuery = "";
function skeletonCards(n){
  var one = '<div class="card pl skeleton-card" aria-hidden="true">' +
    '<div class="skeleton sk-photo"></div>' +
    '<div class="skeleton sk-line sk-title"></div>' +
    '<div class="skeleton sk-line sk-sub"></div>' +
  '</div>';
  return '<span class="visually-hidden" role="status">Memuat data anggota...</span>' + new Array(n + 1).join(one);
}
function loadRoster(){
  $("players").innerHTML = skeletonCards(10);

  fetch("/api/public/members")
    .then(function(response){
      if(!response.ok) throw new Error("Gagal mengambil data");
      return response.json();
    })
    .then(function(data){
      if(!data.success) throw new Error("Data anggota tidak tersedia");

      ROSTER = data.members || [];
      ROSTER_LOADED = true;
      drawRoster();
    })
    .catch(function(){
      $("players").innerHTML = note("Gagal memuat data anggota. Silakan refresh halaman.");
    });
}
function drawRoster(){
  $("tabs").innerHTML = TABS.map(function(n){
    return '<button class="tab'+(n===cur?" on":"")+
      '" data-n="'+esc(n)+'">'+esc(n.toUpperCase())+'</button>';
  }).join("");

  $("rt").textContent = "Susunan — " + cur;

  if(!ROSTER_LOADED){
    $("players").innerHTML = skeletonCards(10);
    $("rosterCount").textContent = "";
    return;
  }

var filtered = ROSTER.filter(function(member){
  if(cur === "Management")
    return member.categories.includes("Management");

  if(cur === "Kompetitif")
    return member.categories.includes("Competitive") || member.categories.includes("Compe");

  if(cur === "Casual")
    return member.categories.includes("Casual");

  if(cur === "Detonation")
    return member.categories.includes("Detonation");

  if(cur === "Operations")
    return member.categories.includes("Operations");

  return true;
});
 
  // Urutan jabatan Management
  if (cur === "Management") {
    var managementOrder = [
      "Founder",
      "Co-Founder",
      "General Manager",
      "Casual Division Manager",
      "Admin Competitive",
      "Business & Finance Manager",
      "Broadcast & Production Manager",
      "League Operation",
      "Secretary",
      "Server Operations Manager",
      "Coach",
      "Analyst",
      "Public Relation"
    ];

   filtered.sort(function(a, b) {
  function getPriority(member) {
    var roles = member.managementRoles || [];
    var priorities = roles.map(function(role) {
      var index = managementOrder.indexOf(role);
      return index === -1 ? 999 : index;
    });

    return priorities.length ? Math.min(...priorities) : 999;
  }

  return getPriority(a) - getPriority(b);
});
  }
  var total = filtered.length;
  var q = rosterQuery.trim().toLowerCase();

  if(q){
    filtered = filtered.filter(function(member){
      var haystack = [
        member.game_nick,
        (member.managementRoles || []).join(" "),
        (member.gameRoles || []).map(function(r){ return r.category + " " + r.role; }).join(" "),
        (member.categories || []).join(" ")
      ].join(" ").toLowerCase();
      return haystack.indexOf(q) !== -1;
    });
  }

  $("rosterCount").textContent = q
    ? filtered.length + " dari " + total + " anggota"
    : total + " anggota";

  if(!filtered.length){
    $("players").innerHTML = note(q
      ? 'Tidak ada anggota yang cocok dengan "' + esc(rosterQuery.trim()) + '".'
      : "Belum ada anggota pada kategori ini.");
    return;
  }

  var output = "";

filtered.forEach(function(member) {
  output += pcard(member);
});

  $("players").innerHTML = output;
}
$("tabs").addEventListener("click",function(e){
  var n=e.target.getAttribute("data-n");
  if(n){
    cur=n;
    drawRoster();
  }
});
$("rosterSearch").addEventListener("input",function(e){
  rosterQuery = e.target.value;
  drawRoster();
});
loadRoster();

/* Next Match dari database */
async function loadNextMatch() {
  try {
    const response = await fetch("/api/public/next-match");
    const data = await response.json();

    const opponent = $("nextOpponent");
    const date = $("nextDate");
    const matchMap = $("nextMatchMap");
    const matchNote = $("nextMatchNote");
    const logo = $("nextOpponentLogo");
    const homeOpponent = $("homeOpponent");
    const homeMatchDate = $("homeMatchDate");

    if (!data.success || !data.match) {
      if (opponent) opponent.textContent = "Belum ada pertandingan";
      if (date) date.textContent = "Jadwal pertandingan berikutnya belum tersedia.";
      if (matchNote) { matchNote.textContent = ""; matchNote.style.display = "none"; }
      if (matchMap) { matchMap.textContent = ""; matchMap.style.display = "none"; }
      if (logo) logo.style.display = "none";
      if (homeOpponent) homeOpponent.textContent = "Belum ada jadwal";
      if (homeMatchDate) homeMatchDate.textContent = "Jadwal pertandingan belum tersedia.";
      return;
    }

    const match = data.match;

    if (homeOpponent) {
      homeOpponent.textContent = match.opponent.toUpperCase();
    }

    if (homeMatchDate) {
      homeMatchDate.textContent = new Date(match.scheduled_at).toLocaleString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Jakarta"
      }) + " WIB";
    }

    if (opponent) {
      opponent.textContent = "USA SQUAD VS " + match.opponent.toUpperCase();
    }

    if (date) {
      date.textContent = new Date(match.scheduled_at).toLocaleString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Jakarta"
      }) + " WIB";
    }

    if (matchMap) {
      const mapName = String(match.map_name || "").trim();
      matchMap.textContent = mapName ? "MAP: " + mapName.toUpperCase() : "";
      matchMap.style.display = mapName ? "block" : "none";
    }

    if (matchNote) {
      const notes = String(match.notes || "").trim();
      matchNote.textContent = notes;
      matchNote.style.display = notes ? "block" : "none";
    }

    if (logo) {
      if (match.opponent_logo) {
        logo.src = "/media/" + encodeURIComponent(match.opponent_logo);
        logo.style.display = "block";
      } else {
        logo.style.display = "none";
      }
    }

  } catch (error) {
    console.error("Gagal memuat Next Match:", error);
  }
}

loadNextMatch();

/* Berita publik dari database */
var PUBLIC_NEWS = [];
var shareButtonTimer = null;
var NEWS_SHARE_FILE = null;

function newsShareURL(newsId) {
  var url = new URL(window.location.href);
  url.searchParams.set("news", String(newsId));
  url.hash = "home";
  return url.toString();
}

async function prepareNewsShareFile(item) {
  NEWS_SHARE_FILE = null;
  if (!item || !item.image_key) return;
  if (typeof navigator.canShare !== "function" || typeof File === "undefined") return;

  try {
    var response = await fetch("/media/" + encodeURIComponent(item.image_key));
    if (!response.ok) return;
    var blob = await response.blob();
    var type = blob.type || "image/jpeg";
    var ext = (type.split("/")[1] || "jpg").split(";")[0];
    if (ext === "jpeg") ext = "jpg";
    var file = new File([blob], "berita-" + item.id + "." + ext, { type: type });
    if (navigator.canShare({ files: [file] })) NEWS_SHARE_FILE = file;
  } catch (e) {
    NEWS_SHARE_FILE = null;
  }
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  var ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  var ok = document.execCommand("copy");
  document.body.removeChild(ta);
  return ok;
}

function showNewsSharePreview(item, url) {
  var box = $("newsShareBox");
  if (!box) return;
  var thumb = $("newsShareThumb");
  if (thumb) {
    if (item && item.image_key) {
      thumb.src = "/media/" + encodeURIComponent(item.image_key);
      thumb.alt = item.title ? "Thumbnail " + item.title : "Thumbnail berita";
      thumb.hidden = false;
    } else {
      thumb.removeAttribute("src");
      thumb.alt = "";
      thumb.hidden = true;
    }
  }
  var title = $("newsShareTitle");
  if (title) title.textContent = item && item.title ? item.title : "Berita USA Squad";
  var link = $("newsShareLink");
  if (link) link.href = url || "#";
  box.hidden = false;
}

function hideNewsSharePreview() {
  var box = $("newsShareBox");
  if (box) box.hidden = true;
  var thumb = $("newsShareThumb");
  if (thumb) {
    thumb.removeAttribute("src");
    thumb.alt = "";
    thumb.hidden = true;
  }
  var title = $("newsShareTitle");
  if (title) title.textContent = "";
  var link = $("newsShareLink");
  if (link) link.removeAttribute("href");
}

async function shareNewsLink(newsId, btn) {
  var item = PUBLIC_NEWS.find(function(n) { return String(n.id) === String(newsId); });
  var url = newsShareURL(newsId);
  showNewsSharePreview(item, url);

  var newsTitle = item && item.title ? item.title : "Berita USA Squad";
  var shareData = {
    title: newsTitle,
    text: newsTitle + "\n\nBaca selengkapnya",
    url: url
  };
  if (NEWS_SHARE_FILE) shareData.files = [NEWS_SHARE_FILE];

  var shared = false;
  var cancelled = false;
  var copied = false;

  if (navigator.share) {
    try {
      await navigator.share(shareData);
      shared = true;
    } catch (e) {
      if (e && e.name === "AbortError") cancelled = true;
    }
  }

  if (!shared && !cancelled) {
    try {
      copied = await copyTextToClipboard(url);
    } catch (e) {
      copied = false;
    }
    if (!copied) window.prompt("Tautan berita:", url);
  }

  if (btn) {
    if (!btn.dataset.shareLabel) btn.dataset.shareLabel = btn.textContent;
    btn.textContent = shared ? "✈️ TERBAGIKAN" : (copied ? "✈️ TERSALIN" : "✈️ BAGIKAN");
    if (shareButtonTimer) window.clearTimeout(shareButtonTimer);
    shareButtonTimer = window.setTimeout(function() {
      btn.textContent = btn.dataset.shareLabel || "✈️ BAGIKAN";
    }, 1800);
  }
}

function openNewsModal(newsId, opts) {
  var item = PUBLIC_NEWS.find(function(n) { return String(n.id) === String(newsId); });
  var modal = $("newsModal");
  if (!item || !modal) return;

  NEWS_SHARE_FILE = null;
  prepareNewsShareFile(item);

  var image = $("newsModalImage");
  if (item.image_key) {
    image.src = "/media/" + encodeURIComponent(item.image_key);
    image.alt = item.title || "Gambar berita";
    image.hidden = false;
  } else {
    image.removeAttribute("src");
    image.alt = "";
    image.hidden = true;
  }

  $("newsModalCategory").textContent = item.category || "BERITA";
  $("newsModalTitle").textContent = item.title || "";
  $("newsModalDate").textContent = item.published_at
    ? new Date(item.published_at).toLocaleDateString("id-ID", {
        day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta"
      })
    : "";
  $("newsModalContent").textContent = item.content || item.excerpt || "";
  hideNewsSharePreview();
  var shareBtn = $("newsModalShare");
  if (shareBtn) shareBtn.setAttribute("data-news-id", String(item.id));

  modal.hidden = false;
  document.body.style.overflow = "hidden";
  $("newsModalClose").focus();

  if (!opts || !opts.fromURL) {
    var url = new URL(window.location.href);
    url.searchParams.set("news", String(item.id));
    if (!url.hash || url.hash === "#landing" || url.hash === "#awal") url.hash = "home";
    history.replaceState(null, "", url.toString());
  }
}

function closeNewsModal(opts) {
  var modal = $("newsModal");
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  document.body.style.overflow = "";
  if (!opts || !opts.fromURL) {
    var url = new URL(window.location.href);
    if (url.searchParams.has("news")) {
      url.searchParams.delete("news");
      history.replaceState(null, "", url.toString());
    }
  }
}

document.addEventListener("click", function(e) {
  var shareBtn = e.target.closest("#newsModalShare");
  if (shareBtn) { shareNewsLink(shareBtn.getAttribute("data-news-id"), shareBtn); return; }

  var closeBtn = e.target.closest("#newsModalClose");
  if (closeBtn) { closeNewsModal(); return; }

  var modal = $("newsModal");
  if (modal && !modal.hidden && e.target === modal) { closeNewsModal(); return; }

  var card = e.target.closest(".news-card[data-news-id]");
  if (card) openNewsModal(card.getAttribute("data-news-id"));
});

document.addEventListener("keydown", function(e) {
  if (e.key === "Escape") closeNewsModal();
});

function openNewsFromURL() {
  var id = new URL(window.location.href).searchParams.get("news");
  if (!id) return;
  if (!PUBLIC_NEWS.length) return;
  var item = PUBLIC_NEWS.find(function(n) { return String(n.id) === String(id); });
  if (!item) return;
  if (location.hash !== "#home" && location.hash !== "#berita") location.hash = "home";
  openNewsModal(id, { fromURL: true });
}

async function loadPublicNews() {
  const container = $("publicNews");
  if (!container) return;

  try {
    const response = await fetch("/api/public/news");
    const data = await response.json();

    if (!data.success || !data.news.length) {
      container.innerHTML = '<p class="note">Belum ada berita terbaru dari USA Squad.</p>';
      openNewsFromURL();
      return;
    }

    PUBLIC_NEWS = data.news;

    const escapeNewsHTML = (value) => String(value || "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);

    container.innerHTML = data.news.map(item => {
      const image = item.image_key
        ? `<img src="/media/${encodeURIComponent(item.image_key)}" alt="${escapeNewsHTML(item.title)}" loading="lazy">`
        : "";

      const publishedDate = item.published_at
        ? new Date(item.published_at).toLocaleDateString("id-ID", {
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "Asia/Jakarta"
          })
        : "";

      return `
        <article class="card news-card" data-news-id="${esc(String(item.id))}" role="button" tabindex="0" aria-label="Baca berita ${escapeNewsHTML(item.title)}">
          ${image}
          <div class="eyebrow">${escapeNewsHTML(item.category)}</div>
          <h3>${escapeNewsHTML(item.title)}</h3>
          <p>${escapeNewsHTML(item.excerpt || "")}</p>
          <small>${publishedDate}</small>
        </article>
      `;
    }).join("");

    openNewsFromURL();

  } catch (error) {
    console.error("Gagal memuat berita:", error);
    container.innerHTML = '<p class="note">Berita gagal dimuat.</p>';
  }
}

function memberRoleLines(member) {
  var lines = [];
  (member.managementRoles || []).forEach(function(r) {
    var val = String(r || "").trim().toUpperCase();
    if (val && lines.indexOf(val) === -1) lines.push(val);
  });
  (member.gameRoles || []).forEach(function(item) {
    var val = String(item.role || "").trim().toUpperCase();
    if (val && lines.indexOf(val) === -1) lines.push(val);
  });
  return lines.length ? lines : ["MEMBER"];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function loadImageForCanvas(src) {
  return new Promise(function(resolve) {
    if (!src) return resolve(null);
    var img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = function() { resolve(img); };
    img.onerror = function() { resolve(null); };
    img.src = src;
  });
}

async function downloadMemberCard(memberId) {
  var member = ROSTER.find(function(m) { return String(m.id) === String(memberId); });
  if (!member) return;
  var btn = document.querySelector('.member-photo-btn[data-member-id="' + CSS.escape(String(memberId)) + '"]');
  if (btn) { btn.disabled = true; btn.classList.add("is-loading"); }
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    var W = 1200, H = 675, pad = 40;
    var canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext("2d");

    // background - web theme: white header + dark body + red accent
    ctx.fillStyle = "#171717"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, W, 96);
    ctx.fillStyle = "#111111"; ctx.fillRect(0, 96, W, H - 96);
    ctx.fillStyle = "#C90000"; ctx.fillRect(0, 0, W, 8);
    ctx.fillStyle = "#C90000"; ctx.fillRect(0, H - 8, W, 8);
    ctx.strokeStyle = "rgba(255,255,255,0.08)"; ctx.lineWidth = 1;
    ctx.strokeRect(18, 104, W - 36, H - 122);

    // header: logo + clan + member card
    var logo = await loadImageForCanvas("/assets/logo.webp");
    var hx = pad, hy = 24;
    if (logo) ctx.drawImage(logo, hx, hy, 52, 52);
    else { ctx.fillStyle = "#C90000"; ctx.fillRect(hx, hy, 52, 52); }
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillStyle = "#171717"; ctx.font = "900 34px Inter, Arial, sans-serif";
    ctx.fillText("USA SQUAD", hx + 66, hy + 16);
    ctx.fillStyle = "#525252"; ctx.font = "700 14px Inter, Arial, sans-serif";
    ctx.fillText("URANG SUNDA ASLI", hx + 66, hy + 38);
    ctx.textAlign = "right";
    ctx.fillStyle = "#C90000"; ctx.font = "800 20px Inter, Arial, sans-serif";
    ctx.fillText("MEMBER CARD", W - pad, hy + 26);
    ctx.textAlign = "left"; ctx.textBaseline = "top";

    // photo panel
    var px = pad, py = 114, pw = 390, ph = H - 114 - 34;
    ctx.fillStyle = "#232323"; ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.strokeRect(px, py, pw, ph);
    var photoSrc = member.photo_url ? "/media/" + encodeURIComponent(member.photo_url) : "";
    var img = await loadImageForCanvas(photoSrc);
    if (img) {
      var scale = Math.max(pw / img.width, ph / img.height);
      var sw = pw / scale, sh = ph / scale;
      var sx = (img.width - sw) / 2, sy = 0;
      ctx.drawImage(img, sx, sy, sw, sh, px, py, pw, ph);
    } else {
      ctx.fillStyle = "#C90000"; ctx.font = "900 110px Inter, Arial, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(ini(member.game_nick || "?"), px + pw / 2, py + ph / 2);
      ctx.textAlign = "left"; ctx.textBaseline = "top";
    }

    // info
    var ix = px + pw + 34, iy = 118, maxW = W - ix - pad;
    ctx.fillStyle = "#A3A3A3"; ctx.font = "700 15px Inter, Arial, sans-serif";
    ctx.fillText("NICKNAME", ix, iy);
    ctx.fillStyle = "#FFFFFF"; ctx.font = "900 54px Inter, Arial, sans-serif";
    var nick = String(member.game_nick || "UNKNOWN").toUpperCase();
    var nickSize = 54;
    while (ctx.measureText(nick).width > maxW && nickSize > 32) { nickSize -= 2; ctx.font = "900 " + nickSize + "px Inter, Arial, sans-serif"; }
    ctx.fillText(nick, ix, iy + 24, maxW);
    ctx.fillStyle = "#C90000"; ctx.fillRect(ix, iy + 98, 90, 4);

    ctx.fillStyle = "#A3A3A3"; ctx.font = "700 15px Inter, Arial, sans-serif";
    ctx.fillText("UID", ix, iy + 128);
    ctx.fillStyle = "#FFFFFF"; ctx.font = "700 34px Inter, Arial, sans-serif";
    ctx.fillText(member.uid ? String(member.uid) : "-", ix, iy + 154, maxW);

    var categoryText = (member.categories && member.categories.length)
      ? member.categories.map(function(c){ return String(c).toUpperCase(); }).join(" / ")
      : "MEMBER";
    ctx.fillStyle = "#A3A3A3"; ctx.font = "700 15px Inter, Arial, sans-serif";
    ctx.fillText("CATEGORY", ix, iy + 220);
    ctx.fillStyle = "#FFFFFF"; ctx.font = "700 26px Inter, Arial, sans-serif";
    ctx.fillText(categoryText, ix, iy + 246, maxW);

    ctx.fillStyle = "#A3A3A3"; ctx.font = "700 15px Inter, Arial, sans-serif";
    ctx.fillText("ROLE", ix, iy + 300);
    var roles = memberRoleLines(member);
    ctx.fillStyle = "#FFFFFF"; ctx.font = "700 22px Inter, Arial, sans-serif";
    var ry = iy + 326, lineH = 30;
    roles.slice(0, 5).forEach(function(line) {
      var words = String(line).split(" "), cur = "";
      words.forEach(function(w) {
        var test = cur ? cur + " " + w : w;
        if (ctx.measureText(test).width > maxW && cur) { ctx.fillText(cur, ix, ry, maxW); ry += lineH; cur = w; }
        else cur = test;
      });
      if (cur) { ctx.fillText(cur, ix, ry, maxW); ry += lineH; }
    });

    ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.beginPath(); ctx.moveTo(ix, H - 62); ctx.lineTo(W - pad, H - 62); ctx.stroke();
    ctx.fillStyle = "#A3A3A3"; ctx.font = "700 14px Inter, Arial, sans-serif"; ctx.textBaseline = "alphabetic";
    ctx.fillText("usasquad.my.id", ix, H - 42);
    ctx.textAlign = "right";
    ctx.fillStyle = "#C90000"; ctx.font = "800 14px Inter, Arial, sans-serif";
    ctx.fillText("OFFICIAL MEMBER", W - pad, H - 42);
    var a = document.createElement("a");
    a.download = (String(member.game_nick || "member").replace(/[^a-zA-Z0-9_-]+/g, "_")) + "_namecard.png";
    a.href = canvas.toDataURL("image/png");
    a.click();
  } catch (e) {
    console.error("Gagal membuat name card:", e);
    alert("Gagal membuat name card. Coba lagi.");
  } finally {
    if (btn) { btn.disabled = false; btn.classList.remove("is-loading"); }
  }
}

document.addEventListener("click", function(e) {
  var dl = e.target.closest(".member-photo-btn[data-member-id]");
  if (dl) { downloadMemberCard(dl.getAttribute("data-member-id")); return; }
});

document.addEventListener("keydown", function(e) {
  if ((e.key === "Enter" || e.key === " ") && e.target.closest(".news-card[data-news-id]")) {
    e.preventDefault();
    openNewsModal(e.target.closest(".news-card[data-news-id]").getAttribute("data-news-id"));
  }
});

window.addEventListener("popstate", function() {
  var id = new URL(window.location.href).searchParams.get("news");
  if (id) openNewsFromURL();
  else closeNewsModal({ fromURL: true });
});

loadPublicNews();

/* kalender */
var ALL=EVENTS.filter(function(e){return SHOW_INTERNAL||e[3]==="public"});
var CAT="Semua";
function drawCal(){
var ev=ALL.filter(function(e){return CAT==="Semua"||e[4]===CAT});
$("ct").innerHTML=["Semua","Match","Scrim","Training","Event"].map(function(c){return'<button class="tab'+(c===CAT?" on":"")+'" data-c="'+c+'">'+c.toUpperCase()+'</button>'}).join("");
var Y=2026,M=10,MN=["JANUARI","FEBRUARI","MARET","APRIL","MEI","JUNI","JULI","AGUSTUS","SEPTEMBER","OKTOBER","NOVEMBER","DESEMBER"];
$("mt").textContent="Matches — "+MN[M]+" "+Y;
var days={};ev.forEach(function(e){days[parseInt(e[0].slice(8),10)]=1});
var off=(new Date(Y,M,1).getDay()+6)%7,nd=new Date(Y,M+1,0).getDate(),h="";
["MON","TUE","WED","THU","FRI","SAT","SUN"].forEach(function(d){h+='<div class="h">'+d+'</div>'});
for(var i=0;i<off;i++)h+="<div></div>";
for(var d=1;d<=nd;d++)h+='<div class="d'+(days[d]?" e":"")+'">'+d+'</div>';
$("cg").innerHTML=h;
var MS=["JAN","FEB","MAR","APR","MEI","JUN","JUL","AGU","SEP","OKT","NOV","DES"];
$("evs").innerHTML=ev.length?ev.map(function(e){var dt=parseInt(e[0].slice(8),10);return'<div class="ev"><div><small>'+dt+" "+MS[parseInt(e[0].slice(5,7),10)-1]+" • "+esc(e[1])+" • "+esc(e[4])+'</small><b>'+esc(e[2]).toUpperCase()+'</b></div><span class="tag'+(e[3]==="public"?"":" i")+'">'+(e[3]==="public"?"PUBLIC":"INTERNAL")+'</span></div>'}).join(""):'<p class="note">Belum ada event pada kategori ini.</p>';
}
if ($("ct")) {
  $("ct").addEventListener("click",function(e){
    var c=e.target.getAttribute("data-c");
    if(c){CAT=c;drawCal()}
  });
}
if ($("ct") && $("cg") && $("evs")) {
  drawCal();
}
// MATCH RESULTS & UPCOMING MATCHES
async function loadMatchCenter() {
  const resultsBox = $("mr");
  const upcomingBox = $("upcomingMatches");

  // MATCH RESULTS
  try {
    const response = await fetch("/api/public/match-results");
    const data = await response.json();

    if (!data.success || !data.results.length) {
      resultsBox.innerHTML = '<p class="note">Belum ada hasil pertandingan.</p>';
    } else {
      resultsBox.innerHTML = data.results.map(function(match) {
        const badgeColor =
          match.result === "WIN" ? "var(--ok)" :
          match.result === "LOSE" ? "var(--red)" :
          "var(--warn)";

        const opponentLogo = match.opponent_logo
          ? `<img class="match-team__logo" src="/media/${encodeURIComponent(match.opponent_logo)}" alt="Logo ${esc(match.opponent)}">`
          : `<span class="match-team__logo match-team__logo--placeholder" aria-hidden="true">VS</span>`;

        const date = new Date(match.scheduled_at).toLocaleDateString("id-ID", {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "Asia/Jakarta"
        });

        return `
          <article class="match-result">
            <div class="match-result__main">
              <div class="match-team">
                <span class="lg lgl match-team__logo" role="img" aria-label="Logo USA Squad"></span>
                <b class="match-team__name">USA SQUAD</b>
              </div>

              <div class="match-score">
                <b class="sc">${esc(match.usa_score)} - ${esc(match.opponent_score)}</b>
                <span class="tag match-score__tag" style="color:${badgeColor};border-color:${badgeColor}">${esc(match.result)}</span>
              </div>

              <div class="match-team match-team--right">
                <b class="match-team__name">${esc(match.opponent)}</b>
                ${opponentLogo}
              </div>
            </div>
            <div class="match-result__meta">
              <span>${esc(match.match_type)}</span>
              ${match.map_name ? `<span>Map: ${esc(match.map_name)}</span>` : ""}
              <span>${esc(date)}</span>
            </div>
          </article>
        `;
      }).join("");
    }
  } catch (error) {
    console.error("Gagal memuat hasil pertandingan:", error);
    resultsBox.innerHTML = '<p class="note">Gagal memuat hasil pertandingan.</p>';
  }

  // UPCOMING MATCHES
  try {
    const response = await fetch("/api/public/upcoming-matches");
    const data = await response.json();

    if (!data.success || !data.matches.length) {
      upcomingBox.innerHTML = '<p class="note">Belum ada jadwal pertandingan.</p>';
    } else {
      upcomingBox.innerHTML = data.matches.map(function(match) {
        const opponentLogo = match.opponent_logo
          ? "/media/" + encodeURIComponent(match.opponent_logo)
          : "";

        const date = new Date(match.scheduled_at).toLocaleString("id-ID", {
          day: "numeric",
          month: "long",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Asia/Jakarta"
        });

        return `
          <div class="ev">
            <div>
              <small>${esc(match.match_type)}${match.map_name ? " • MAP " + esc(String(match.map_name).toUpperCase()) : ""}</small>
              <b>USA SQUAD VS ${esc(match.opponent.toUpperCase())}</b>
              <small>${esc(date)} WIB</small>
              ${match.notes ? `<div class="ev-note">${esc(match.notes)}</div>` : ""}
            </div>
            ${opponentLogo
              ? `<img src="${opponentLogo}" alt="" style="width:42px;height:42px;object-fit:contain">`
              : ""}
          </div>
        `;
      }).join("");
    }
  } catch (error) {
    console.error("Gagal memuat jadwal:", error);
    upcomingBox.innerHTML = '<p class="note">Gagal memuat jadwal pertandingan.</p>';
  }
}

loadMatchCenter();
$("ach").innerHTML=ACH.map(function(a){return'<div class="card"><span class="tag" style="color:var(--warn)">'+esc(a[0].toUpperCase())+'</span><h3 style="margin:10px 0 4px;font-size:17px">'+esc(a[1])+'</h3><p class="note" style="margin:0">'+esc(a[2])+" • "+esc(a[3])+'</p></div>'}).join("");
$("gal").innerHTML=GAL.map(function(g){return'<div><div class="gt">FOTO MENYUSUL</div><b style="display:block;margin-top:8px;font-size:14px">'+esc(g)+'</b></div>'}).join("");
$("mer").innerHTML=MER.map(function(m){return'<div class="card"><div class="gt" style="margin-bottom:12px">FOTO PRODUK</div><b>'+esc(m[0])+'</b><p class="note" style="margin:2px 0 8px">Ukuran '+esc(m[1])+" • "+esc(m[2])+'</p><span class="tag">'+esc(m[3].toUpperCase())+'</span></div>'}).join("");
$("soc").innerHTML=[,["WhatsApp","https://wa.me/"+CFG.wa],["Instagram",CFG.instagram],["TikTok",CFG.tiktok],["YouTube",CFG.youtube]].filter(function(s){return s[1]}).map(function(s){return'<a class="btn o" style="margin:0" href="'+esc(s[1])+'" target="_blank" rel="noopener">'+s[0].toUpperCase()+'</a>'}).join("");
var EMP={mr:"Belum ada pertandingan tercatat.",ach:"Prestasi akan ditampilkan di sini.",gal:"Karya akan segera ditampilkan.",mer:"Katalog merchandise segera hadir."};
Object.keys(EMP).forEach(function(k){if(!$(k).innerHTML)$(k).innerHTML=(k==="mr"?'<span class="note">':note(""). replace('<span class="note"></span>','<span class="note">'))+EMP[k]+(k==="mr"?'</span>':'</span></div>')});
var KABAR=[["Hasil Scrim","Skor dan rekap scrim terbaru.","#schedule"],["Rencana Scrim","Jadwal scrim yang akan datang.","#schedule"],["Info Recruitment","Cara bergabung dengan USA Squad.","#join"],["Sponsorship","Informasi kerja sama dan sponsor.",""],["Prestasi","Pencapaian USA Squad.","#about"],["Lainnya","Informasi lain segera hadir.",""]];
$("kg").innerHTML=KABAR.map(function(k){var i='<div><b>'+esc(k[0])+'</b><span>'+esc(k[1])+'</span></div><em>'+(k[2]?"LIHAT →":"SEGERA")+'</em>';return k[2]?'<a class="kc" href="'+k[2]+'">'+i+'</a>':'<div class="kc">'+i+'</div>'}).join("");
/* form */
function wa(msg){window.open("https://wa.me/"+CFG.wa+"?text="+encodeURIComponent(msg),"_blank")}
if ($("jf")) $("jf").addEventListener("submit",function(e){ wa("Halo admin USA Squad, saya ingin mendaftar.\n\nNickname: "+$("j1").value+"\nGame ID: "+$("j2").value+"\nDivisi: "+$("j3").value+"\nRole/Pengalaman: "+$("j4").value)});
if ($("sf")) $("sf").addEventListener("submit",function(e){ wa("Halo admin USA Squad, kami ingin mengajukan scrim.\n\nNama tim: "+$("s1").value+"\nKontak: "+$("s2").value+"\nDivisi: "+$("s3").value+"\nWaktu: "+$("s4").value.replace("T"," ")+" WIB\nCatatan: "+($("s5").value||"-"))});
// Status recruitment otomatis
async function loadRecruitmentStatus() {
  var formCard = $("recruitmentFormCard");
  var closedCard = $("recruitmentClosedCard");

  if (!formCard || !closedCard) return;

  // Default aman: recruitment ditutup
  formCard.style.display = "none";
  closedCard.style.display = "block";

  try {
    var response = await fetch("/api/public/recruitment-status");
    var data = await response.json();

    if (data.success && data.status === "OPEN") {
      formCard.style.display = "block";
      closedCard.style.display = "none";
    }
  } catch (error) {
    console.error("Gagal memuat status recruitment:", error);
  }
}

loadRecruitmentStatus();
var ROUTES={"":"landing",awal:"landing",home:"home",team:"team",schedule:"schedule",event:"event",creative:"creative",merch:"merch",about:"about",join:"join"};
function route(){var k=location.hash.replace("#","");var v=ROUTES[k]||"landing";
 document.querySelectorAll(".view").forEach(function(e){e.classList.toggle("on",e.getAttribute("data-v")===v)});
 document.querySelectorAll("nav a.l,nav a.j").forEach(function(a){a.classList.toggle("act",a.getAttribute("href")==="#"+k)});
 window.scrollTo({top:0,behavior:"instant"})}
window.addEventListener("hashchange",route);route();

/* Banner slide depan: panah kiri/kanan, titik, dan geser di layar sentuh */
(function initHeroSlider() {
  var track = $("heroTrack");
  if (!track) return;
  var slides = Array.prototype.slice.call(track.querySelectorAll(".hero-slide"));
  if (slides.length < 2) return;
  var dots = Array.prototype.slice.call(document.querySelectorAll(".hero-dot[data-hero-go]"));
  var arrows = Array.prototype.slice.call(document.querySelectorAll("[data-hero-slide]"));
  var heroImage = track.querySelector(".hero-slide--image img");
  var current = 0;

  function syncHeight() {
    var active = slides[current];
    if (active) track.style.height = active.offsetHeight + "px";
  }

  function show(index) {
    current = (index + slides.length) % slides.length;
    track.style.transform = "translateX(-" + (current * 100) + "%)";
    syncHeight();
    slides.forEach(function(slide, i) {
      var active = i === current;
      slide.setAttribute("aria-hidden", active ? "false" : "true");
      slide.inert = !active;
    });
    dots.forEach(function(dot, i) {
      var active = i === current;
      dot.classList.toggle("is-active", active);
      if (active) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
  }

  arrows.forEach(function(btn) {
    btn.addEventListener("click", function() {
      show(current + Number(btn.getAttribute("data-hero-slide") || 0));
    });
  });
  dots.forEach(function(dot) {
    dot.addEventListener("click", function() {
      show(Number(dot.getAttribute("data-hero-go") || 0));
    });
  });

  var startX = null;
  track.addEventListener("touchstart", function(e) {
    startX = e.touches[0].clientX;
  }, { passive: true });
  track.addEventListener("touchend", function(e) {
    if (startX === null) return;
    var delta = e.changedTouches[0].clientX - startX;
    startX = null;
    if (Math.abs(delta) > 40) show(current + (delta < 0 ? 1 : -1));
  }, { passive: true });

  window.addEventListener("resize", syncHeight);
  if (heroImage && !heroImage.complete) heroImage.addEventListener("load", syncHeight);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncHeight);

  show(0);
})();
