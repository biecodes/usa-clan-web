/* Navbar publik: menu mobile + penanda halaman aktif. */
(function () {
  var nav = document.querySelector(".site-nav");
  var toggle = document.getElementById("navToggle");
  if (!nav || !toggle) return;

  function setOpen(open) {
    nav.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    document.body.classList.toggle("nav-open", open);
  }

  toggle.addEventListener("click", function () {
    setOpen(!nav.classList.contains("open"));
  });

  nav.addEventListener("click", function (event) {
    if (event.target.closest("a")) setOpen(false);
  });

  window.addEventListener("hashchange", function () { setOpen(false); });
  window.addEventListener("resize", function () { if (window.innerWidth > 900) setOpen(false); });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") setOpen(false);
  });
})();
