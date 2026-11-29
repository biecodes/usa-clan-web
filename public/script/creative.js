const form = document.getElementById("creativeForm");
const mediaFile = document.getElementById("mediaFile");
const coverFile = document.getElementById("coverFile");
const message = document.getElementById("formMessage");
const worksTable = document.getElementById("creativeList");
const cancelButton = document.getElementById("cancelEdit");

let editingId = null;

function escapeHTML(value) {
  return String(value || "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

async function loadWorks() {
  try {
    const response = await fetch("/api/admin/creative-works");
    const data = await response.json();

    if (!data.success) throw new Error(data.message);

    worksTable.innerHTML = data.works.map(work => `
      <tr>
        <td>
          ${work.cover_key
            ? `<img class="thumb" src="/media/${encodeURIComponent(work.cover_key)}">`
            : "-"}
        </td>
        <td>${escapeHTML(work.title)}</td>
        <td>${escapeHTML(work.category)}</td>
        <td>${escapeHTML(work.media_type)}</td>
        <td><span class="status">${escapeHTML(work.status)}</span></td>
        <td>
          <button type="button" onclick="editWork('${work.id}')">Edit</button>
          <button type="button" class="danger" onclick="deleteWork('${work.id}')">Hapus</button>
        </td>
      </tr>
    `).join("") || `<tr><td colspan="6">Belum ada karya.</td></tr>`;

  } catch (error) {
    message.textContent = "Gagal memuat karya: " + error.message;
  }
}

async function uploadFile(file) {
  if (!file) return null;

  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/api/admin/upload-creative-media", {
    method: "POST",
    body: formData
  });

  const data = await response.json();

  if (!data.success) throw new Error(data.message);
  return data.mediaKey;
}

function resetForm() {
  form.reset();
  editingId = null;
  document.getElementById("formTitle").textContent = "Tambah Karya Baru";
  document.getElementById("saveButton").textContent = "Simpan Karya";
  cancelButton.hidden = true;
}

cancelButton.addEventListener("click", resetForm);

form.addEventListener("submit", async event => {
  event.preventDefault();

  try {
    message.textContent = "Menyimpan karya...";

    const selectedMedia = mediaFile.files[0];
    const selectedCover = coverFile.files[0];

    const mediaKey = selectedMedia ? await uploadFile(selectedMedia) : null;
    const coverKey = selectedCover ? await uploadFile(selectedCover) : null;

    if (!mediaKey && !editingId) {
      throw new Error("Pilih file media terlebih dahulu.");
    }

    const payload = {
      category: document.getElementById("category").value,
      title: document.getElementById("title").value,
      description: document.getElementById("description").value,
      mediaType: document.getElementById("mediaType").value,
      mediaKey,
      coverKey,
      credits: document.getElementById("credits").value,
      status: document.getElementById("status").value,
      sortOrder: Number(document.getElementById("sortOrder").value || 0)
    };

    const response = await fetch(
      editingId
        ? `/api/admin/creative-works/${editingId}`
        : "/api/admin/creative-works",
      {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }
    );

    const data = await response.json();
    if (!data.success) throw new Error(data.message || "Gagal menyimpan karya.");

    message.textContent = "Creative Work berhasil disimpan!";
    resetForm();
    await loadWorks();

  } catch (error) {
    message.textContent = error.message;
  }
});

async function editWork(id) {
  try {
    const response = await fetch("/api/admin/creative-works");
    const data = await response.json();

    if (!data.success) throw new Error(data.message);

    const work = data.works.find(item => item.id === id);
    if (!work) return;

    editingId = id;

    document.getElementById("category").value = work.category;
    document.getElementById("title").value = work.title;
    document.getElementById("description").value = work.description || "";
    document.getElementById("mediaType").value = work.media_type;
    document.getElementById("credits").value = work.credits || "";
    document.getElementById("status").value = work.status;
    document.getElementById("sortOrder").value = work.sort_order;

    document.getElementById("formTitle").textContent = "Edit Karya";
    document.getElementById("saveButton").textContent = "Simpan Perubahan";
    cancelButton.hidden = false;

    message.textContent = "Mode edit: " + work.title + ". Pilih file baru jika ingin mengganti media.";
    window.scrollTo({ top: 0, behavior: "smooth" });

  } catch (error) {
    message.textContent = "Gagal mengambil data karya: " + error.message;
  }
}

async function deleteWork(id) {
  if (!confirm("Yakin ingin menghapus karya ini?")) return;

  try {
    const response = await fetch(`/api/admin/creative-works/${id}`, {
      method: "DELETE"
    });

    const data = await response.json();
    if (!data.success) throw new Error(data.message);

    message.textContent = "Karya berhasil dihapus.";
    await loadWorks();

  } catch (error) {
    message.textContent = error.message;
  }
}

async function checkAdmin() {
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

    return true;

  } catch (error) {
    window.location.href = "/login.html";
    return false;
  }
}

async function init() {
  const allowed = await checkAdmin();

  if (!allowed) return;

  await loadWorks();
}

init();
