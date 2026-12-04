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

if (data.admin.role !== "super_admin") {
  window.location.href = "/dashboard.html";
  return false;
}

      document.getElementById("adminUsername").textContent =
        data.admin.username;

      return true;

    } catch {
      window.location.href = "/login.html";
      return false;
    }
  }

  function formatDate(dateString) {
    return new Date(dateString).toLocaleString("id-ID", {
      dateStyle: "medium",
      timeStyle: "short"
    });
  }

  // Preview logo lawan sebelum diunggah
  document.getElementById("opponentLogo").addEventListener(
    "change",
    function () {
      const file = this.files[0];
      const previewContainer = document.getElementById("logoPreviewContainer");
      const preview = document.getElementById("logoPreview");

      if (!file) {
        previewContainer.style.display = "none";
        preview.removeAttribute("src");
        return;
      }

      const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
      ];

      if (!allowedTypes.includes(file.type)) {
        alert("Format logo harus JPG, PNG, atau WEBP.");
        this.value = "";
        previewContainer.style.display = "none";
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        alert("Ukuran logo maksimal 5 MB.");
        this.value = "";
        previewContainer.style.display = "none";
        return;
      }

      preview.src = URL.createObjectURL(file);
      previewContainer.style.display = "block";
    }
  );

let editingMatchId = null;


function editSchedule(match) {
  editingMatchId = match.id;

  document.getElementById("opponent").value = match.opponent;
  document.getElementById("matchType").value = match.match_type;
  document.getElementById("mapName").value = match.map_name || "";

  const date = new Date(match.scheduled_at);
  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  );

  document.getElementById("scheduledAt").value =
    localDate.toISOString().slice(0, 16);

  document.getElementById("notes").value = match.notes || "";

  // Kosongkan pilihan file baru
  document.getElementById("opponentLogo").value = "";

  // Tampilkan logo lama jika tersedia
  const previewContainer = document.getElementById("logoPreviewContainer");
  const preview = document.getElementById("logoPreview");

  if (match.opponent_logo) {
    preview.src = `/media/${encodeURIComponent(match.opponent_logo)}`;
    previewContainer.style.display = "block";
  } else {
    preview.removeAttribute("src");
    previewContainer.style.display = "none";
  }

  document.getElementById("saveBtn").textContent = "Perbarui Jadwal";
  document.getElementById("formMessage").textContent =
    "Mode edit: silakan ubah data jadwal.";

  document.getElementById("scheduleForm").scrollIntoView({
    behavior: "smooth"
  });
}


// FUNGSI HAPUS JADWAL
async function deleteSchedule(matchId) {
  const confirmed = confirm(
    "Yakin ingin menghapus jadwal pertandingan ini?"
  );

  if (!confirmed) return;

  const message = document.getElementById("listMessage");
  message.className = "message";
  message.textContent = "Menghapus jadwal...";

  try {
    const response = await fetch(
      `/api/admin/matches/${matchId}`,
      { method: "DELETE" }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Gagal menghapus jadwal.");
    }

    message.className = "message success";
    message.textContent = "Jadwal berhasil dihapus.";

    await loadSchedules();

  } catch (error) {
    message.className = "message error";
    message.textContent = error.message;
  }
}

async function loadSchedules() {
    const list = document.getElementById("scheduleList");
    const message = document.getElementById("listMessage");

    list.innerHTML =
      '<tr><td colspan="6" class="empty">Memuat jadwal...</td></tr>';

    try {
      const response = await fetch("/api/admin/matches");
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Gagal mengambil jadwal.");
      }

      const matches = data.matches || [];

      if (matches.length === 0) {
        list.innerHTML =
          '<tr><td colspan="6" class="empty">Belum ada jadwal pertandingan.</td></tr>';
        message.textContent = "Total jadwal: 0";
        return;
      }

      list.innerHTML = "";

      matches.forEach(match => {
        const row = document.createElement("tr");

        const dateCell = document.createElement("td");
        dateCell.textContent = formatDate(match.scheduled_at);

        
const opponentCell = document.createElement("td");

if (match.opponent_logo) {
  const logo = document.createElement("img");
  logo.src = `/media/${encodeURIComponent(match.opponent_logo)}`;
  logo.alt = "Logo " + match.opponent;
  logo.style.width = "35px";
  logo.style.height = "35px";
  logo.style.objectFit = "contain";
  logo.style.verticalAlign = "middle";
  logo.style.marginRight = "10px";
  logo.style.background = "#C9C9C9";
  logo.style.borderRadius = "0";

  opponentCell.appendChild(logo);
}

const opponentName = document.createElement("span");
opponentName.textContent = match.opponent;
opponentCell.appendChild(opponentName);


        const typeCell = document.createElement("td");
        typeCell.textContent = match.match_type;

        const mapCell = document.createElement("td");
        mapCell.textContent = match.map_name || "-";

        const statusCell = document.createElement("td");
        const badge = document.createElement("span");
        badge.className = "status";
        badge.textContent = match.status;
        statusCell.appendChild(badge);

        const actionCell = document.createElement("td");

const editBtn = document.createElement("button");
editBtn.textContent = "Edit";
editBtn.style.marginRight = "6px";
editBtn.addEventListener("click", () => editSchedule(match));

const resultBtn = document.createElement("button");
resultBtn.textContent = "Isi Hasil";
resultBtn.className = "success";
resultBtn.style.marginRight = "6px";

resultBtn.addEventListener("click", () => enterMatchResult(match));

const deleteBtn = document.createElement("button");
deleteBtn.textContent = "Hapus";
deleteBtn.className = "danger";
deleteBtn.addEventListener("click", () => deleteSchedule(match.id));

if (match.status === "Upcoming") {
  actionCell.append(editBtn, resultBtn, deleteBtn);
} else {
  actionCell.append(deleteBtn);
}

row.append(dateCell, opponentCell, typeCell, mapCell, statusCell, actionCell);
list.appendChild(row);
      });

      message.textContent = "Total jadwal: " + matches.length;

    } catch (error) {
      list.innerHTML =
        '<tr><td colspan="6" class="empty">Gagal memuat jadwal.</td></tr>';
      message.textContent = error.message;
      message.className = "message error";
    }
  }
async function enterMatchResult(match) {
  const usaScore = prompt(
    `Masukkan skor USA Squad melawan ${match.opponent}:`
  );

  if (usaScore === null) return;

  const opponentScore = prompt(
    `Masukkan skor ${match.opponent}:`
  );

  if (opponentScore === null) return;

  if (
    usaScore.trim() === "" ||
    opponentScore.trim() === "" ||
    !/^\d+$/.test(usaScore) ||
    !/^\d+$/.test(opponentScore)
  ) {
    alert("Skor harus berupa angka bulat dan tidak boleh negatif.");
    return;
  }

  const confirmSave = confirm(
    `USA ${usaScore} - ${opponentScore} ${match.opponent}\n\nSimpan hasil pertandingan?`
  );

  if (!confirmSave) return;

  try {
    const response = await fetch(
      `/api/admin/matches/${match.id}/result`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          usa_score: Number(usaScore),
          opponent_score: Number(opponentScore)
        })
      }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Gagal menyimpan hasil.");
    }

    alert("Hasil pertandingan berhasil disimpan: " + data.result);

    await loadSchedules();

  } catch (error) {
    alert(error.message);
  }
}
  document.getElementById("scheduleForm").addEventListener(
    "submit",
    async event => {
      event.preventDefault();

      const saveBtn = document.getElementById("saveBtn");
      const message = document.getElementById("formMessage");

      saveBtn.disabled = true;
      message.className = "message";
      message.textContent = "Menyimpan jadwal...";

      const localDate = document.getElementById("scheduledAt").value;
      const scheduledDate = new Date(localDate);

      if (!localDate || Number.isNaN(scheduledDate.getTime())) {
        message.className = "message error";
        message.textContent = "Tanggal pertandingan tidak valid.";
        saveBtn.disabled = false;
        return;
      }

    try {
      // Upload logo lawan jika ada file yang dipilih
      let opponentLogo = "";
      const logoFile = document.getElementById("opponentLogo").files[0];

      if (logoFile) {
        const formData = new FormData();
        formData.append("logo", logoFile);

        const uploadResponse = await fetch(
          "/api/admin/upload-opponent-logo",
          {
            method: "POST",
            body: formData
          }
        );

        const uploadData = await uploadResponse.json();

        if (!uploadResponse.ok || !uploadData.success) {
          throw new Error(uploadData.message || "Gagal mengunggah logo lawan.");
        }

        opponentLogo = uploadData.logoKey;
      }

      const payload = {
        opponent: document.getElementById("opponent").value.trim(),
        match_type: document.getElementById("matchType").value,
        map_name: document.getElementById("mapName").value,
        scheduled_at: scheduledDate.toISOString(),
        notes: document.getElementById("notes").value.trim(),
        opponent_logo: opponentLogo
      };


      const url = editingMatchId
  ? `/api/admin/matches/${editingMatchId}`
  : "/api/admin/matches";

const response = await fetch(url, {
  method: editingMatchId ? "PUT" : "POST",
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify(payload)
});

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Gagal menyimpan jadwal.");
        }

        message.className = "message success";
        message.textContent = "Jadwal berhasil disimpan!";

        document.getElementById("scheduleForm").reset();

editingMatchId = null;

saveBtn.textContent = "Simpan Jadwal";

await loadSchedules();

      } catch (error) {
        message.className = "message error";
        message.textContent = error.message;

      } finally {
        saveBtn.disabled = false;
      }
    }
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

  async function initializePage() {
    const authenticated = await checkLogin();

    if (!authenticated) return;

    await loadSchedules();
  }

  initializePage();
