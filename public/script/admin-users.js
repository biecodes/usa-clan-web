    async function checkAccess() {
      try {
        const response = await fetch("/api/me");

        if (!response.ok) {
          window.location.href = "/login.html";
          return false;
        }

        const data = await response.json();

        if (
          !data.success ||
          !data.admin ||
          data.admin.role !== "super_admin"
        ) {
          window.location.href = "/dashboard.html";
          return false;
        }

        return true;

      } catch {
        window.location.href = "/login.html";
        return false;
      }
    }

    async function loadAdmins() {
      const list = document.getElementById("adminList");

      try {
        const response = await fetch("/api/admin/admins");
        const data = await response.json();

        if (!response.ok || !data.success) {
          list.textContent = data.message || "Gagal memuat data admin";
          return;
        }

        list.innerHTML = "";

        data.admins.forEach(admin => {
          const item = document.createElement("div");
          item.className = "admin-item";

          const info = document.createElement("div");

          const username = document.createElement("strong");
          username.textContent = admin.username;

          const role = document.createElement("div");
          role.className = "role";
          role.textContent =
            admin.role === "super_admin"
              ? "Super Admin"
              : "Member Admin";

          info.append(username, role);
          item.appendChild(info);

          if (admin.role === "member_admin") {
            const button = document.createElement("button");
            button.className = "danger";
            button.textContent = "Hapus";

            button.addEventListener("click", () => {
              deleteAdmin(admin.id, admin.username);
            });

            item.appendChild(button);
          }

          list.appendChild(item);
        });

      } catch {
        list.textContent = "Gagal terhubung ke server";
      }
    }

    document.getElementById("createAdminForm")
      .addEventListener("submit", async function(event) {
        event.preventDefault();

        const username =
          document.getElementById("newUsername").value.trim();

        const password =
          document.getElementById("newPassword").value;

        const message =
          document.getElementById("createMessage");

        message.textContent = "Membuat akun...";

        try {
          const response = await fetch("/api/admin/admins", {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({ username, password })
          });

          const data = await response.json();

          message.textContent = data.message;

          if (response.ok && data.success) {
            this.reset();
            await loadAdmins();
          }

        } catch {
          message.textContent = "Gagal menghubungi server";
        }
      });

    async function deleteAdmin(id, username) {
      if (!confirm(`Yakin ingin menghapus akun ${username}?`)) {
        return;
      }

      try {
        const response = await fetch(
          `/api/admin/admins/${id}`,
          { method: "DELETE" }
        );

        const data = await response.json();

        alert(data.message);

        if (response.ok && data.success) {
          await loadAdmins();
        }

      } catch {
        alert("Gagal menghubungi server");
      }
    }

    (async function init() {
      const allowed = await checkAccess();

      if (allowed) {
        await loadAdmins();
      }
    })();
