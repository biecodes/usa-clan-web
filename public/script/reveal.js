/* Animasi muncul saat scroll (IntersectionObserver).
   Elemen dipilih otomatis, termasuk yang dibuat belakangan oleh script lain. */
(function () {
  var admin = document.body.classList.contains("admin-body");
  var auth = document.body.classList.contains("auth-body");
  if (auth) return;

  var SELECTOR = admin
    ? ".panel, .content, .stat, .category-item, .module-item"
    : [
        ".panel > .eyebrow", ".panel > h2", ".panel > .sub", ".panel > .tabs",
        ".panel > .btn", ".panel > .creative-filters", ".panel .card", ".panel .kc",
        ".panel .news-card", ".panel .creative-card", ".panel .pl", ".panel .gt",
        ".rows li", ".statement p", ".note-row", ".big-label", ".stats .st",
        ".hero-meta", ".badge", ".wordmark", ".site-footer .closing", ".site-footer .meta"
      ].join(",");

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var io = "IntersectionObserver" in window && !reduce
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var el = entry.target;
          el.classList.add("in");
          io.unobserve(el);
          // setelah animasi selesai, lepas kelas agar hover/transisi normal tidak tertunda
          var wait = 1000 + (parseInt(el.style.getPropertyValue("--d"), 10) || 0);
          setTimeout(function () { el.classList.remove("rv", "in"); }, wait);
        });
      }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" })
    : null;

  function scan() {
    var batch = document.querySelectorAll(SELECTOR);
    var counters = new Map();
    batch.forEach(function (el) {
      if (el.dataset.rv) return;
      el.dataset.rv = "1";
      var parent = el.parentNode;
      var i = counters.get(parent) || 0;
      counters.set(parent, i + 1);
      el.style.setProperty("--d", Math.min(i, 7) * 70 + "ms");
      el.classList.add("rv");
      if (io) io.observe(el); else el.classList.add("in");
    });
  }

  var queued = false;
  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; scan(); });
  }

  scan();
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
})();
