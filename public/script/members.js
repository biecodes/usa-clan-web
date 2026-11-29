  let membersData = [];
  let editingMemberId = null;
async function checkMemberAccess() {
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

    return true;

  } catch {
    window.location.href = "/login.html";
    return false;
  }
}
  const form = document.getElementById("memberForm");
  const photoInput = form.querySelector('[name="photo"]');
  const formMessage = document.getElementById("formMessage");
  const submitButton = document.getElementById("submitButton");
  const cancelButton = document.getElementById("cancelEdit");

  const categoryInputs = document.querySelectorAll(
    'input[name="categories"]'
  );

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function memberSkeletonRows(count) {
    const row = `
      <tr class="skeleton-row" aria-hidden="true">
        <td><span class="skeleton sk-line"></span></td>
        <td><span class="skeleton sk-line"></span></td>
        <td><span class="skeleton sk-line"></span></td>
        <td><span class="skeleton sk-line"></span></td>
        <td><span class="skeleton sk-line sk-short"></span></td>
        <td><span class="skeleton sk-btn"></span> <span class="skeleton sk-btn"></span></td>
      </tr>`;
    return row.repeat(count);
  }

  function renderMembers() {
    const list = document.getElementById("memberList");
    const total = document.getElementById("total");
    const query = document.getElementById("memberSearch").value.trim().toLowerCase();

    const visible = !query ? membersData : membersData.filter(member =>
      [
        member.game_nick,
        member.full_name,
        member.uid,
        member.status,
        (member.categories || []).join(" ")
      ].join(" ").toLowerCase().includes(query)
    );

    total.textContent = query
      ? `Menampilkan ${visible.length} dari ${membersData.length} anggota`
      : `Total anggota: ${membersData.length}`;

    if (membersData.length === 0) {
      list.innerHTML = `
        <tr>
          <td colspan="6" class="empty">
            Belum ada anggota terdaftar.
          </td>
        </tr>
      `;
      return;
    }

    if (visible.length === 0) {
      list.innerHTML = `
        <tr>
          <td colspan="6" class="empty">
            Tidak ada anggota yang cocok dengan "${escapeHTML(query)}".
          </td>
        </tr>
      `;
      return;
    }

    list.innerHTML = visible.map(member => `
      <tr>
        <td>${escapeHTML(member.game_nick)}</td>
        <td>${escapeHTML(member.full_name)}</td>
        <td>${escapeHTML(member.uid)}</td>
        <td>${member.categories.map(escapeHTML).join(", ")}</td>
        <td>${escapeHTML(member.status)}</td>
        <td>
          <button
            type="button"
            onclick="editMember(${Number(member.id)})"
            class="secondary"
          >Edit</button>

          <button
            type="button"
            onclick="deleteMember(${Number(member.id)})"
            class="danger"
          >Hapus</button>
        </td>
      </tr>
    `).join("");
  }

  document.getElementById("memberSearch").addEventListener("input", renderMembers);

  async function loadMembers() {
    const list = document.getElementById("memberList");
    const total = document.getElementById("total");
    const message = document.getElementById("message");

    list.innerHTML = memberSkeletonRows(6);

    try {
      const response = await fetch("/api/admin/members");
      const data = await response.json();

      if (response.status === 401) {
        window.location.href = "/login.html";
        return;
      }

      if (!data.success) {
        throw new Error(data.message || "Gagal mengambil data");
      }

      membersData = data.members;
      message.textContent = "";
      renderMembers();

    } catch (error) {
      total.textContent = "";
      message.textContent = error.message;
      list.innerHTML = `
        <tr>
          <td colspan="6" class="empty">
            Gagal memuat data anggota.
          </td>
        </tr>
      `;
    }
  }

  function updateRoleFields() {
    const selected = [...categoryInputs]
      .filter(input => input.checked)
      .map(input => input.value);

    document.getElementById("managementRoleBox").hidden =
      !selected.includes("Management");

    document.getElementById("compeRoleBox").hidden =
      !(selected.includes("Competitive") || selected.includes("Compe"));

    document.getElementById("casualRoleBox").hidden =
      !selected.includes("Casual");

    if (!selected.includes("Management")) {
      document.getElementById("managementRole").value = "";
    }

    if (!(selected.includes("Competitive") || selected.includes("Compe"))) {
      document.querySelectorAll('input[name="compe_roles"]')
        .forEach(input => input.checked = false);
    }

    if (!selected.includes("Casual")) {
      document.querySelectorAll('input[name="casual_roles"]')
        .forEach(input => input.checked = false);
    }
  }

  categoryInputs.forEach(input => {
    input.addEventListener("change", updateRoleFields);
  });

  function setupAllRole(groupName) {
    const inputs = [...document.querySelectorAll(
      `input[name="${groupName}"]`
    )];

    const allRole = inputs.find(input => input.value === "All Role");

    allRole.addEventListener("change", () => {
      if (allRole.checked) {
        inputs.forEach(input => {
          if (input !== allRole) input.checked = false;
        });
      }
    });

    inputs.forEach(input => {
      if (input.value !== "All Role") {
        input.addEventListener("change", () => {
          if (input.checked) allRole.checked = false;
        });
      }
    });
  }

  setupAllRole("compe_roles");
  setupAllRole("casual_roles");

  function editMember(memberId) {
    const member = membersData.find(
      item => Number(item.id) === Number(memberId)
    );

    if (!member) {
      alert("Data anggota tidak ditemukan.");
      return;
    }

    editingMemberId = memberId;

    form.querySelector('[name="game_nick"]').value = member.game_nick;
    form.querySelector('[name="full_name"]').value = member.full_name;
    form.querySelector('[name="uid"]').value = member.uid;
    form.querySelector('[name="status"]').value = member.status;

    categoryInputs.forEach(input => {
      input.checked = member.categories.includes(input.value);
    });

    updateRoleFields();

    document.getElementById("managementRole").value =
      member.managementRoles?.[0] || "";

    document.querySelectorAll('input[name="compe_roles"]').forEach(input => {
      input.checked = (member.gameRoles || []).some(
        role => (role.category === "Competitive" || role.category === "Compe") && role.role === input.value
      );
    });

    document.querySelectorAll('input[name="casual_roles"]').forEach(input => {
      input.checked = (member.gameRoles || []).some(
        role => role.category === "Casual" && role.role === input.value
      );
    });

    photoInput.required = false;

    document.getElementById("formTitle").textContent = "Edit Anggota";
    submitButton.textContent = "Simpan Perubahan";
    cancelButton.hidden = false;

    document.getElementById("photoHelp").textContent =
      "Kosongkan jika ingin tetap menggunakan Name Card lama.";

    formMessage.textContent =
      "Sedang mengedit anggota: " + member.game_nick;

    form.scrollIntoView({ behavior: "smooth" });
  }

  function resetEditMode() {
    editingMemberId = null;
    form.reset();

    photoInput.required = true;

    document.getElementById("formTitle").textContent = "Tambah Anggota";
    submitButton.textContent = "Simpan Anggota";
    cancelButton.hidden = true;

    document.getElementById("photoHelp").textContent =
      "JPG, PNG, atau WEBP. Maksimal 5 MB.";

    formMessage.textContent = "";

    updateRoleFields();
  }

  cancelButton.addEventListener("click", resetEditMode);

  async function uploadPhoto(file) {
    const uploadData = new FormData();
    uploadData.append("photo", file);

    const response = await fetch("/api/admin/upload-photo", {
      method: "POST",
      body: uploadData
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Gagal mengunggah Name Card.");
    }

    if (!result.photoKey) {
      throw new Error("Server tidak mengembalikan kunci foto.");
    }

    return result.photoKey;
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();

    try {
      const gameNick = form.querySelector('[name="game_nick"]').value.trim();
      const fullName = form.querySelector('[name="full_name"]').value.trim();
      const uid = form.querySelector('[name="uid"]').value.trim();
      const status = form.querySelector('[name="status"]').value;

      const categories = [...categoryInputs]
        .filter(input => input.checked)
        .map(input => input.value);

      const managementRole =
        document.getElementById("managementRole").value;

      const compeRoles = [...document.querySelectorAll(
        'input[name="compe_roles"]:checked'
      )].map(input => input.value);

      const casualRoles = [...document.querySelectorAll(
        'input[name="casual_roles"]:checked'
      )].map(input => input.value);

      if (!categories.length) {
        throw new Error("Pilih minimal satu kategori anggota.");
      }

      if (categories.includes("Management") && !managementRole) {
        throw new Error("Pilih jabatan Management.");
      }

      if ((categories.includes("Competitive") || categories.includes("Compe")) && !compeRoles.length) {
        throw new Error("Pilih minimal satu role Competitive.");
      }

      if (categories.includes("Casual") && !casualRoles.length) {
        throw new Error("Pilih minimal satu role Casual.");
      }

      const file = photoInput.files[0];
      let photoKey = "";

      if (file) {
        if (file.size > 5 * 1024 * 1024) {
          throw new Error("Ukuran Name Card maksimal 5 MB.");
        }

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
          throw new Error("Format foto harus JPG, PNG, atau WEBP.");
        }

        formMessage.textContent = "Mengunggah Name Card...";
        photoKey = await uploadPhoto(file);
      } else if (!editingMemberId) {
        throw new Error("Name Card wajib diunggah.");
      }

      const payload = {
        game_nick: gameNick,
        full_name: fullName,
        uid: uid,
        status: status,
        photo_url: photoKey,
        categories: categories,
        management_role: managementRole,
        compe_roles: compeRoles,
        casual_roles: casualRoles
      };

      formMessage.textContent = editingMemberId
        ? "Menyimpan perubahan..."
        : "Menyimpan anggota...";

      const response = await fetch(
        editingMemberId
          ? `/api/admin/members/${editingMemberId}`
          : "/api/admin/members",
        {
          method: editingMemberId ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload)
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Gagal menyimpan data anggota.");
      }

      alert(result.message || "Data anggota berhasil disimpan.");

      resetEditMode();
      await loadMembers();

    } catch (error) {
      formMessage.textContent = error.message;
    }
  });

  async function deleteMember(memberId) {
    const member = membersData.find(
      item => Number(item.id) === Number(memberId)
    );

    const confirmed = confirm(
      `Yakin ingin menghapus ${member?.game_nick || "anggota ini"}?\nData dan Name Card akan ikut dihapus permanen.`
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `/api/admin/members/${memberId}`,
        { method: "DELETE" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Gagal menghapus anggota.");
      }

      alert(result.message);
      await loadMembers();

      if (Number(editingMemberId) === Number(memberId)) {
        resetEditMode();
      }

    } catch (error) {
      alert(error.message);
    }
  }

 (async function initializeMembers() {
  const authenticated = await checkMemberAccess();

  if (!authenticated) return;

  await loadMembers();
})();
