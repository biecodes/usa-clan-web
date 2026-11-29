    const form = document.getElementById("loginForm");
    const result = document.getElementById("result");
    const button = document.getElementById("loginButton");

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      button.disabled = true;
      button.textContent = "MEMERIKSA...";
      result.textContent = "Memeriksa akun...";

      try {
        const response = await fetch("/api/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            username: document.getElementById("username").value.trim(),
            password: document.getElementById("password").value
          })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          result.textContent = data.message || "Username atau password salah.";
          return;
        }

        result.textContent = "Login berhasil! Mengalihkan ke dashboard...";

        window.location.href = "/dashboard.html";

      } catch (error) {
        result.textContent = "Tidak dapat menghubungi server.";
      } finally {
        button.disabled = false;
        button.textContent = "LOGIN";
      }
    });
