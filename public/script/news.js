const $ = id => document.getElementById(id);
let newsItems = [];
let matches = [];
let currentImageKey = "";

function showMessage(message, error = false) {
  $("message").textContent = message;
  $("message").style.color = error ? "#C90000" : "#13874A";
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options
  });

  const data = await response.json();

  if (response.status === 401) {
    location.href = "/login.html";
    throw new Error("Sesi admin berakhir. Silakan login kembali.");
  }

  if (!response.ok || data.success === false) {
    throw new Error(data.message || "Permintaan gagal.");
  }

  return data;
}

async function checkAdmin() {
  const data = await api("/api/me");

  if (!data.success || !data.admin) {
    location.href = "/login.html";
    return false;
  }

  if (data.admin.role !== "super_admin") {
    location.href = "/dashboard.html";
    return false;
  }

  return true;
}

async function loadMatches() {
  const data = await api("/api/admin/matches");
  matches = data.matches || [];

  $("matchId").innerHTML =
    '<option value="">Tidak ada pertandingan</option>' +
    matches.map(match => `
      <option value="${match.id}">
        ${escapeHTML(match.opponent)} - ${formatDate(match.scheduled_at)}
      </option>
    `).join("");
}

async function loadNews() {
  const data = await api("/api/admin/news");
  newsItems = data.news || [];
  renderNews();
}

function escapeHTML(value) {
  return String(value || "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function formatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta"
  });
}

function renderNews() {
  const list = $("newsList");

  if (!newsItems.length) {
    list.innerHTML = '<tr><td colspan="6" class="empty">Belum ada berita.</td></tr>';
    return;
  }

  list.innerHTML = newsItems.map(item => `
    <tr>
      <td>
        ${item.image_key
          ? `<img class="thumb" src="/media/${encodeURIComponent(item.image_key)}" alt="">`
          : "-"}
      </td>
      <td><strong>${escapeHTML(item.title)}</strong></td>
      <td>${escapeHTML(item.category)}</td>
      <td><span class="status">${escapeHTML(item.status)}</span></td>
      <td>${formatDate(item.published_at || item.created_at)}</td>
      <td>
        <div class="actions">
          <button class="secondary" onclick="editNews(${Number(item.id)})">Edit</button>
          <button class="danger" onclick="deleteNews(${Number(item.id)})">Hapus</button>
        </div>
      </td>
    </tr>
  `).join("");
}

async function uploadImage(file) {
  const formData = new FormData();
  formData.append("image", file);

  const data = await api("/api/admin/upload-news-image", {
    method: "POST",
    body: formData
  });

  return data.imageKey;
}

$("image").addEventListener("change", () => {
  const file = $("image").files[0];
  const preview = $("preview");

  if (!file) {
    preview.style.display = "none";
    preview.removeAttribute("src");
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showMessage("Ukuran gambar maksimal 5 MB.", true);
    $("image").value = "";
    preview.style.display = "none";
    return;
  }

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    showMessage("Format gambar harus JPG, PNG, atau WEBP.", true);
    $("image").value = "";
    preview.style.display = "none";
    return;
  }

  preview.src = URL.createObjectURL(file);
  preview.style.display = "block";
});

$("newsForm").addEventListener("submit", async event => {
  event.preventDefault();

  const button = $("saveButton");
  button.disabled = true;
  button.textContent = "Menyimpan...";

  try {
    const file = $("image").files[0];

    if (file) {
      currentImageKey = await uploadImage(file);
    }

    const id = $("newsId").value;

    const payload = {
      title: $("title").value.trim(),
      category: $("category").value,
      status: $("status").value,
      match_id: $("matchId").value || null,
      excerpt: $("excerpt").value.trim(),
      content: $("content").value.trim()
    };

    if (currentImageKey) {
      payload.image_key = currentImageKey;
    }

    await api(id ? `/api/admin/news/${id}` : "/api/admin/news", {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    showMessage(id ? "Berita berhasil diperbarui." : "Berita berhasil ditambahkan.");
    resetForm();
    await loadNews();

  } catch (error) {
    showMessage(error.message, true);
  } finally {
    button.disabled = false;
    button.textContent = "Simpan Berita";
  }
});

function editNews(id) {
  const item = newsItems.find(news => Number(news.id) === Number(id));
  if (!item) return;

  $("newsId").value = item.id;
  $("title").value = item.title || "";
  $("category").value = item.category || "Announcement";
  $("status").value = item.status || "Draft";
  $("matchId").value = item.match_id || "";
  $("excerpt").value = item.excerpt || "";
  $("content").value = item.content || "";

  currentImageKey = item.image_key || "";

  if (currentImageKey) {
    $("preview").src = "/media/" + encodeURIComponent(currentImageKey);
    $("preview").style.display = "block";
    $("imageNote").textContent = "Gambar lama tetap digunakan jika tidak memilih gambar baru.";
  }

  $("formTitle").textContent = "Edit Berita";
  $("saveButton").textContent = "Perbarui Berita";
  $("cancelButton").style.display = "inline-block";

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function resetForm() {
  $("newsForm").reset();
  $("newsId").value = "";
  currentImageKey = "";
  $("preview").style.display = "none";
  $("preview").removeAttribute("src");
  $("imageNote").textContent = "Opsional. Bisa dikosongkan jika tidak ingin memakai gambar.";
  $("formTitle").textContent = "Tambah Berita";
  $("saveButton").textContent = "Simpan Berita";
  $("cancelButton").style.display = "none";
}

async function deleteNews(id) {
  const item = newsItems.find(news => Number(news.id) === Number(id));
  if (!item) return;

  if (!confirm(`Yakin ingin menghapus berita "${item.title}"?`)) return;

  try {
    await api(`/api/admin/news/${id}`, { method: "DELETE" });
    showMessage("Berita berhasil dihapus.");
    await loadNews();
  } catch (error) {
    showMessage(error.message, true);
  }
}

$("cancelButton").addEventListener("click", resetForm);

async function init() {
  try {
    await checkAdmin();
    await loadMatches();
    await loadNews();
  } catch (error) {
    showMessage(error.message, true);
  }
}

init();
