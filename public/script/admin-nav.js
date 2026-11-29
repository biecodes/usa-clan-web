/* Sidebar admin bersama: penanda aktif, hak akses, logout, menu mobile. */
(function () {
  var aside = document.querySelector("aside.sidebar");
  if (!aside) return;

  var page = location.pathname.split("/").pop().replace(/\.html$/, "") || "dashboard";
  aside.querySelectorAll(".menu a[href]").forEach(function (link) {
    var target = link.getAttribute("href").split("/").pop().replace(/\.html$/, "");
    if (target && target === page) link.classList.add("active");
  });

  var toggle = aside.querySelector(".nav-toggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var open = !aside.classList.contains("open");
      aside.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  aside.querySelectorAll("[data-module]").forEach(function (link) {
    link.addEventListener("click", function (event) {
      event.preventDefault();
      alert("Modul " + link.dataset.module + " belum tersedia.");
    });
  });

  var logout = document.getElementById("navLogout");
  if (logout) {
    logout.addEventListener("click", async function (event) {
      event.preventDefault();
      try {
        await fetch("/api/logout", { method: "POST" });
      } finally {
        location.href = "/login.html";
      }
    });
  }

  fetch("/api/me")
    .then(function (response) { return response.ok ? response.json() : null; })
    .then(function (data) {
      if (!data || !data.admin || data.admin.role === "super_admin") return;
      aside.querySelectorAll('[data-access="super"]').forEach(function (item) {
        item.style.display = "none";
      });
    })
    .catch(function () {});
})();
