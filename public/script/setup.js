    const form = document.getElementById("setupForm");
    const result = document.getElementById("result");

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const secret = document.getElementById("secret").value;
      const password = document.getElementById("password").value;
      const confirm = document.getElementById("confirm").value;

      if (password !== confirm) {
        result.textContent = "Konfirmasi password tidak cocok.";
        return;
      }

      result.textContent = "Sedang membuat akun...";

      try {
        const response = await fetch("/api/setup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            setupSecret: secret,
            password
          })
        });

        const data = await response.json();
       result.textContent = JSON.stringify(data, null, 2);

        if (data.success) {
          form.reset();
          result.textContent =
            "Akun ADMINUSA berhasil dibuat. Silakan lanjut ke halaman login.";
        }
      } catch {
        result.textContent = "Tidak dapat menghubungi server.";
      }
    });
