  let dashboardReady = false;

  async function loadDashboardStats() {
    const refreshBtn = document.getElementById("refreshBtn");
    const errorMessage = document.getElementById("errorMessage");

    if (!dashboardReady) return;

    refreshBtn.disabled = true;
    errorMessage.textContent = "";

    try {
      const response = await fetch("/api/admin/members");

      if (response.status === 401) {
        window.location.href = "/login.html";
        return;
      }

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Gagal mengambil statistik anggota.");
      }

      const members = data.members || [];
console.log("DATA MEMBER DASHBOARD:", members);
      const total = members.length;
      const active = members.filter(
        member => member.status === "Aktif"
      ).length;

      const inactive = members.filter(
        member => member.status === "Tidak Aktif"
      ).length;

      const management = members.filter(
        member => member.categories?.includes("Management")
      ).length;

      const compe = members.filter(
        member => member.categories?.includes("Competitive") || member.categories?.includes("Compe")
      ).length;

      const casual = members.filter(
        member => member.categories?.includes("Casual")
      ).length;

      document.getElementById("totalMembers").textContent = total;
      document.getElementById("activeMembers").textContent = active;
      document.getElementById("inactiveMembers").textContent = inactive;

      document.getElementById("managementCount").textContent = management;
      document.getElementById("compeCount").textContent = compe;
      document.getElementById("casualCount").textContent = casual;

      document.getElementById("lastUpdated").textContent =
        "Terakhir diperbarui: " + new Date().toLocaleString("id-ID");

    } catch (error) {
      errorMessage.textContent = error.message;

    } finally {
      refreshBtn.disabled = false;
    }
  }

  document.getElementById("refreshBtn").addEventListener(
    "click",
    loadDashboardStats
  );

  document.getElementById("logoutBtn").addEventListener(
    "click",
    async () => {
      const button = document.getElementById("logoutBtn");
      button.disabled = true;

      try {
        await fetch("/api/logout", { method: "POST" });
      } finally {
        window.location.href = "/login.html";
      }
    }
  );

  async function checkLogin() {
  try {
    const response = await fetch("/api/me");

    if (!response.ok) {
      window.location.href = "/login.html";
      return false;
    }

    const data = await response.json();

    if (!data.success || !data.admin) {
      window.location.href = "/login.html";
      return false;
    }

    document.getElementById("adminUsername").textContent =
      data.admin.username;

    window.currentAdminRole = data.admin.role;

    document.querySelectorAll('[data-access="super"]').forEach(item => {
      if (data.admin.role !== "super_admin") {
        item.style.display = "none";
      }
    });

    return true;

  } catch {
    window.location.href = "/login.html";
    return false;
  }
}


async function loadRecruitmentSetting() {
  const label = document.getElementById("recruitmentStatusLabel");
  const message = document.getElementById("recruitmentMessage");

  if (!label || !message) return;

  try {
    const response = await fetch("/api/admin/settings/recruitment");
    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Gagal mengambil status recruitment");
    }

    const isOpen = data.status === "OPEN";

    label.textContent = isOpen ? "OPEN" : "CLOSED";
    label.style.color = isOpen ? "#13874A" : "#C90000";

    message.textContent = isOpen
      ? "Recruitment sedang dibuka. Form JOIN US aktif."
      : "Recruitment sedang ditutup. Pengunjung akan melihat pesan penutupan.";

  } catch (error) {
    label.textContent = "Gagal memuat";
    message.textContent = error.message;
  }
}

async function updateRecruitmentStatus(status) {
  const openBtn = document.getElementById("openRecruitmentBtn");
  const closeBtn = document.getElementById("closeRecruitmentBtn");
  const message = document.getElementById("recruitmentMessage");

  openBtn.disabled = true;
  closeBtn.disabled = true;
  message.textContent = "Menyimpan status...";

  try {
    const response = await fetch("/api/admin/settings/recruitment", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ status })
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Gagal memperbarui status");
    }

    await loadRecruitmentSetting();
    message.textContent = data.message;

  } catch (error) {
    message.textContent = error.message;

  } finally {
    openBtn.disabled = false;
    closeBtn.disabled = false;
  }
}

document.getElementById("openRecruitmentBtn").addEventListener("click", () => {
  updateRecruitmentStatus("OPEN");
});

document.getElementById("closeRecruitmentBtn").addEventListener("click", () => {
  updateRecruitmentStatus("CLOSED");
});

async function initializeDashboard() {
  const allowed = await checkLogin();

  if (!allowed) return;

  dashboardReady = true;

  if (window.currentAdminRole === "super_admin") {
    await loadRecruitmentSetting();
  }

  await loadDashboardStats();
}

initializeDashboard();
