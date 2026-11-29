
const encoder = new TextEncoder();
const SESSION_COOKIE = "clanusa_session";
const SESSION_DAYS = 7;
const PBKDF2_ITERATIONS = 100000;

function hex(bytes) {
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  let diff = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

async function sha256(value) {
  const result = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return hex(new Uint8Array(result));
}

async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const result = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: encoder.encode(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256"
    },
    key,
    256
  );

  return hex(new Uint8Array(result));
}

function json(data, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

function getCookie(request, name) {
  const cookies = request.headers.get("Cookie") || "";
  const item = cookies.split(";").map(v => v.trim())
    .find(v => v.startsWith(name + "="));
  return item ? item.slice(name.length + 1) : null;
}

function cookieHeader(request, token, maxAge) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  return !origin || origin === new URL(request.url).origin;
}

async function createSession(request, env, adminId) {
  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = hex(tokenBytes);
  const tokenHash = await sha256(token);
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400;

  await env.DB.prepare(
    "INSERT INTO admin_sessions (id, admin_id, expires_at) VALUES (?, ?, ?)"
  ).bind(tokenHash, adminId, expiresAt).run();

  return cookieHeader(request, token, SESSION_DAYS * 86400);
}

async function getAdmin(request, env) {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;

  const tokenHash = await sha256(token);
  const now = Math.floor(Date.now() / 1000);

  return await env.DB.prepare(`
    SELECT admins.id, admins.username, admins.role
    FROM admin_sessions
    JOIN admins ON admins.id = admin_sessions.admin_id
    WHERE admin_sessions.id = ?
      AND admin_sessions.expires_at > ?
  `).bind(tokenHash, now).first();
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/") && !sameOrigin(request)) {
      return json({ success: false, message: "Origin tidak diizinkan" }, 403);
    }

    // Tes koneksi database
    if (url.pathname === "/api/status" && request.method === "GET") {
      try {
        const result = await env.DB.prepare("SELECT 1 AS connected").first();
        return json({
          success: true,
          message: "CLAN USA Backend is running",
          database: result?.connected === 1 ? "Connected" : "Error"
        });
      } catch {
        return json({ success: false, message: "Database connection failed" }, 500);
      }
    }

    // Setup Super Admin pertama kali, hanya jika belum ada admin
    if (url.pathname === "/api/setup" && request.method === "POST") {
      try {
        const body = await request.json();
        const { setupSecret, password } = body;

      if (
  typeof setupSecret !== "string" ||
  !env.SETUP_SECRET ||
  !safeEqual(setupSecret, env.SETUP_SECRET)
) {
  return json({
    success: false,
    message: "Setup secret tidak cocok"
  }, 403);
}

        const count = await env.DB.prepare(
          "SELECT COUNT(*) AS total FROM admins"
        ).first();

        if (count.total > 0) {
          return json({ success: false, message: "Akun admin sudah dibuat" }, 409);
        }

        if (typeof password !== "string" || password.length < 12 || password.length > 128) {
          return json({
            success: false,
            message: "Password harus 12 sampai 128 karakter"
          }, 400);
        }

        const username = "ADMINUSA";
        const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
        const hash = await passwordHash(password, salt);

        await env.DB.prepare(
          "INSERT INTO admins (username, password_hash) VALUES (?, ?)"
        ).bind(username, `${salt}:${hash}`).run();

        const admin = await env.DB.prepare(
          "SELECT id, username FROM admins WHERE username = ?"
        ).bind(username).first();

        const cookie = await createSession(request, env, admin.id);

        return json({
          success: true,
          message: "Super Admin berhasil dibuat",
          username: admin.username
        }, 201, { "Set-Cookie": cookie });
} catch (error) {
  console.error("SETUP ERROR:", error?.stack || error?.message || "Unknown error");

  return json({
    success: false,
    message: "Setup gagal"
  }, 500);
}
    } // Penutup endpoint /api/setup


    // Login Super Admin
    if (url.pathname === "/api/login" && request.method === "POST") {
      try {
        const body = await request.json();
        const { username, password } = body;

        if (typeof username !== "string" || typeof password !== "string") {
          return json({ success: false, message: "Username atau password salah" }, 401);
        }

        const admin = await env.DB.prepare(
          "SELECT id, username, password_hash, role FROM admins WHERE username = ?"
        ).bind(username).first();

        if (!admin) {
          return json({ success: false, message: "Username atau password salah" }, 401);
        }

        const [salt, storedHash] = admin.password_hash.split(":");
        const calculatedHash = await passwordHash(password, salt);

        if (!safeEqual(calculatedHash, storedHash)) {
          return json({ success: false, message: "Username atau password salah" }, 401);
        }

        const cookie = await createSession(request, env, admin.id);

        return json({
  success: true,
  message: "Login berhasil",
  username: admin.username,
  role: admin.role
}, 200, { "Set-Cookie": cookie });
      } catch {
        return json({ success: false, message: "Login gagal" }, 500);
      }
    }

    // Periksa sesi login
    if (url.pathname === "/api/me" && request.method === "GET") {
      const admin = await getAdmin(request, env);

      if (!admin) {
        return json({ success: false, message: "Belum login" }, 401);
      }

      return json({ success: true, admin });
    }

    // Logout
    if (url.pathname === "/api/logout" && request.method === "POST") {
      const token = getCookie(request, SESSION_COOKIE);

      if (token) {
        const tokenHash = await sha256(token);
        await env.DB.prepare(
          "DELETE FROM admin_sessions WHERE id = ?"
        ).bind(tokenHash).run();
      }

      return json(
        { success: true, message: "Logout berhasil" },
        200,
        { "Set-Cookie": cookieHeader(request, "", 0) }
      );
    }

  
// Daftar anggota untuk website publik
if (
  url.pathname === "/api/public/members" &&
  request.method === "GET"
) {
  try {
    const members = await env.DB.prepare(
      "SELECT id, game_nick, full_name, uid, status, photo_url FROM members WHERE status = 'Aktif' ORDER BY created_at DESC"
    ).all();

    const categories = await env.DB.prepare(
      "SELECT * FROM member_categories"
    ).all();

    const managementRoles = await env.DB.prepare(
      "SELECT * FROM member_management_roles"
    ).all();

    const gameRoles = await env.DB.prepare(
      "SELECT * FROM member_game_roles"
    ).all();

    const result = members.results.map(member => ({
      ...member,

      categories: categories.results
        .filter(item => item.member_id === member.id)
        .map(item => item.category),

      managementRoles: managementRoles.results
        .filter(item => item.member_id === member.id)
        .map(item => item.role),

      gameRoles: gameRoles.results
        .filter(item => item.member_id === member.id)
        .map(item => ({
          category: item.category,
          role: item.role
        }))
    }));

    return json({
      success: true,
      total: result.length,
      members: result
    });

  } catch (error) {
    return json({
      success: false,
      message: "Gagal mengambil data anggota"
    }, 500);
  }
}
// Menampilkan Name Card anggota dari R2
if (
  url.pathname.startsWith("/media/") &&
  request.method === "GET"
) {
  try {
    const key = decodeURIComponent(
      url.pathname.substring("/media/".length)
    );

  
    // Validasi lokasi dan nama file
    const validFile =
      /^(?:(?:members|opponents|news)\/[A-Za-z0-9._-]+\.(?:jpg|jpeg|png|webp)|creative\/(?:images\/[A-Za-z0-9._-]+\.(?:jpg|jpeg|png|webp)|audio\/[A-Za-z0-9._-]+\.(?:mp3|wav|ogg)|videos\/[A-Za-z0-9._-]+\.(?:mp4|webm)))$/i;

    if (!validFile.test(key)) {
      return new Response("File tidak ditemukan", { status: 404 });
    }


    // Pastikan file terdaftar di database
    let registeredFile;

    if (key.startsWith("members/")) {
      registeredFile = await env.DB.prepare(
        "SELECT id FROM members WHERE photo_url = ? AND status = 'Aktif'"
      ).bind(key).first();
    } else if (key.startsWith("opponents/")) {
  registeredFile = await env.DB.prepare(
    "SELECT id FROM matches WHERE opponent_logo = ? LIMIT 1"
  ).bind(key).first();

} else if (key.startsWith("creative/")) {
  registeredFile = await env.DB.prepare(
    `SELECT id FROM creative_works
     WHERE cover_key = ? OR media_key = ?
     LIMIT 1`
  ).bind(key, key).first();

} else {
  registeredFile = await env.DB.prepare(
    "SELECT id FROM news WHERE image_key = ? LIMIT 1"
  ).bind(key).first();
}

    if (!registeredFile) {
      return new Response("File tidak ditemukan", { status: 404 });
    }

    // Ambil gambar dari R2
    const object = await env.BUCKET.get(key);

    if (!object) {
      return new Response("File tidak ditemukan", { status: 404 });
    }

    const extension = key.split(".").pop().toLowerCase();


const mimeTypes = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  mp4: "video/mp4",
  webm: "video/webm"
};


    return new Response(object.body, {
      headers: {
        "Content-Type": mimeTypes[extension],
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff"
      }
    });

  } catch (error) {
    return new Response("Gagal mengambil gambar", { status: 500 });
  }
}

    // Proteksi seluruh endpoint admin
    if (url.pathname.startsWith("/api/admin/")) {
      const admin = await getAdmin(request, env);

      if (!admin) {
        return json({ success: false, message: "Akses ditolak" }, 401);
      }
// Pembatasan akses Member Admin
if (admin.role === "member_admin") {
  const allowedMethods = {
    "/api/admin/members": ["GET", "POST"],
    "/api/admin/upload-photo": ["POST"]
  };

  const method = request.method;
  const path = url.pathname;

  let allowed = false;

  if (
    allowedMethods[path] &&
    allowedMethods[path].includes(method)
  ) {
    allowed = true;
  }

// Izin edit dan hapus anggota berdasarkan ID
const memberIdPath = path.match(
  new RegExp("^/api/admin/members/[0-9]+$")
);

if (
  memberIdPath &&
  (method === "PUT" || method === "DELETE")
) {
  allowed = true;
}
  if (!allowed) {
    return json({
      success: false,
      message: "Kamu tidak memiliki izin untuk fitur ini"
    }, 403);
  }
}

      // ==============================
      // MANAJEMEN AKUN ADMIN
      // Khusus Super Admin
      // ==============================

      // Daftar akun admin
      if (
        url.pathname === "/api/admin/admins" &&
        request.method === "GET"
      ) {
        try {
          const result = await env.DB.prepare(`
            SELECT id, username, role, created_at
            FROM admins
            ORDER BY created_at ASC
          `).all();

          return json({
            success: true,
            admins: result.results
          });
        } catch (error) {
          return json({
            success: false,
            message: "Gagal mengambil daftar admin"
          }, 500);
        }
      }

      // Membuat akun Member Admin
      if (
        url.pathname === "/api/admin/admins" &&
        request.method === "POST"
      ) {
        try {
          const data = await request.json();

          const username = String(data.username || "").trim();
          const password = data.password;

          if (!/^[A-Za-z0-9_]{4,30}$/.test(username)) {
            return json({
              success: false,
              message: "Username harus 4–30 karakter, hanya huruf, angka, dan underscore"
            }, 400);
          }

          if (
            typeof password !== "string" ||
            password.length < 12 ||
            password.length > 128
          ) {
            return json({
              success: false,
              message: "Password harus 12–128 karakter"
            }, 400);
          }

          const existing = await env.DB.prepare(
            "SELECT id FROM admins WHERE username = ?"
          ).bind(username).first();

          if (existing) {
            return json({
              success: false,
              message: "Username sudah digunakan"
            }, 409);
          }

          const salt = hex(
            crypto.getRandomValues(new Uint8Array(16))
          );

          const hash = await passwordHash(password, salt);

          await env.DB.prepare(`
            INSERT INTO admins (username, password_hash, role)
            VALUES (?, ?, 'member_admin')
          `).bind(username, `${salt}:${hash}`).run();

          return json({
            success: true,
            message: "Akun Member Admin berhasil dibuat"
          }, 201);

        } catch (error) {
          return json({
            success: false,
            message: "Gagal membuat akun Member Admin"
          }, 500);
        }
      }

      // Menghapus akun Member Admin
      const deleteAdminMatch = url.pathname.match(
        /^\/api\/admin\/admins\/([0-9]+)$/
      );

      if (deleteAdminMatch && request.method === "DELETE") {
        try {
          const adminId = Number(deleteAdminMatch[1]);

          const target = await env.DB.prepare(`
            SELECT id, username, role
            FROM admins
            WHERE id = ?
          `).bind(adminId).first();

          if (!target) {
            return json({
              success: false,
              message: "Akun admin tidak ditemukan"
            }, 404);
          }

          if (target.role !== "member_admin") {
            return json({
              success: false,
              message: "Akun Super Admin tidak boleh dihapus"
            }, 403);
          }

          await env.DB.prepare(
            "DELETE FROM admin_sessions WHERE admin_id = ?"
          ).bind(adminId).run();

          await env.DB.prepare(
            "DELETE FROM admins WHERE id = ?"
          ).bind(adminId).run();

          return json({
            success: true,
            message: "Akun Member Admin berhasil dihapus"
          });

        } catch (error) {
          return json({
            success: false,
            message: "Gagal menghapus akun Member Admin"
          }, 500);
        }
      }

// Upload gambar berita ke Cloudflare R2
if (
  url.pathname === "/api/admin/upload-news-image" &&
  request.method === "POST"
) {
  try {
    const formData = await request.formData();
    const file = formData.get("image");

    if (!(file instanceof File) || file.size === 0) {
      return json({
        success: false,
        message: "Pilih gambar berita terlebih dahulu"
      }, 400);
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
      return json({
        success: false,
        message: "Format gambar harus JPG, PNG, atau WEBP"
      }, 400);
    }

    if (file.size > 5 * 1024 * 1024) {
      return json({
        success: false,
        message: "Ukuran gambar maksimal 5 MB"
      }, 400);
    }

    const extension = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp"
    }[file.type];

    const key = `news/${crypto.randomUUID()}.${extension}`;

    await env.BUCKET.put(key, file.stream(), {
      httpMetadata: {
        contentType: file.type
      }
    });

    return json({
      success: true,
      message: "Gambar berita berhasil diunggah",
      imageKey: key
    }, 201);

  } catch {
    return json({
      success: false,
      message: "Upload gambar berita gagal"
    }, 500);
  }
}

// Upload media Creative Work ke Cloudflare R2
if (
  url.pathname === "/api/admin/upload-creative-media" &&
  request.method === "POST"
) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return json({
        success: false,
        message: "Pilih file terlebih dahulu"
      }, 400);
    }

    const allowedTypes = {
      "image/jpeg": { folder: "images", ext: "jpg", max: 5 },
      "image/png": { folder: "images", ext: "png", max: 5 },
      "image/webp": { folder: "images", ext: "webp", max: 5 },
      "audio/mpeg": { folder: "audio", ext: "mp3", max: 15 },
      "audio/wav": { folder: "audio", ext: "wav", max: 15 },
      "audio/ogg": { folder: "audio", ext: "ogg", max: 15 },
      "video/mp4": { folder: "videos", ext: "mp4", max: 25 },
      "video/webm": { folder: "videos", ext: "webm", max: 25 }
    };

    const media = allowedTypes[file.type];

    if (!media) {
      return json({
        success: false,
        message: "Format file tidak didukung"
      }, 400);
    }

    if (file.size > media.max * 1024 * 1024) {
      return json({
        success: false,
        message: `Ukuran maksimal file ${media.max} MB`
      }, 400);
    }

    const key = `creative/${media.folder}/${crypto.randomUUID()}.${media.ext}`;

    await env.BUCKET.put(key, file.stream(), {
      httpMetadata: {
        contentType: file.type
      }
    });

    return json({
      success: true,
      message: "Media Creative Work berhasil diunggah",
      mediaKey: key,
      mediaType: media.folder
    }, 201);

  } catch (error) {
    return json({
      success: false,
      message: "Upload media Creative Work gagal"
    }, 500);
  }
}

      // Daftar Creative Work untuk dashboard admin
      if (
        url.pathname === "/api/admin/creative-works" &&
        request.method === "GET"
      ) {
        try {
          const result = await env.DB.prepare(`
            SELECT *
            FROM creative_works
            ORDER BY sort_order ASC, created_at DESC
          `).all();

          return json({
            success: true,
            total: result.results.length,
            works: result.results
          });

        } catch (error) {
          return json({
            success: false,
            message: "Gagal mengambil daftar Creative Work"
          }, 500);
        }
      }

      // Tambah Creative Work
      if (
        url.pathname === "/api/admin/creative-works" &&
        request.method === "POST"
      ) {
        try {
          const data = await request.json();

     const category = String(data.category || "").trim();
const title = String(data.title || "").trim();
const description = String(data.description || "").trim();
const coverKey = String(data.coverKey || "").trim();
const mediaType = String(data.mediaType || "").trim();
const mediaKey = String(data.mediaKey || "").trim();
const credits = String(data.credits || "").trim();
const status = String(data.status || "Draft").trim();
const sortOrder = Number(data.sortOrder || 0);
          const validCategories = [
            "Mascot",
            "Logo & Identity",
            "Video Production",
            "Music & Audio"
          ];

          const mediaFolders = {
            image: "creative/images/",
            audio: "creative/audio/",
            video: "creative/videos/"
          };

          if (
            !validCategories.includes(category) ||
            !["image", "audio", "video"].includes(mediaType) ||
            !["Draft", "Published", "Archived"].includes(status)
          ) {
            return json({
              success: false,
              message: "Kategori, media, atau status tidak valid"
            }, 400);
          }

          if (!title || !mediaKey) {
            return json({
              success: false,
              message: "Judul dan file media wajib diisi"
            }, 400);
          }

          if (
            title.length > 200 ||
            description.length > 2000 ||
            credits.length > 300 ||
            !Number.isInteger(sortOrder)
          ) {
            return json({
              success: false,
              message: "Data karya tidak valid atau terlalu panjang"
            }, 400);
          }

          if (!mediaKey.startsWith(mediaFolders[mediaType])) {
            return json({
              success: false,
              message: "File media tidak sesuai jenisnya"
            }, 400);
          }

          const mediaObject = await env.BUCKET.head(mediaKey);

          if (!mediaObject) {
            return json({
              success: false,
              message: "File media tidak ditemukan"
            }, 400);
          }

          if (coverKey) {
            if (!coverKey.startsWith("creative/images/")) {
              return json({
                success: false,
                message: "File cover tidak valid"
              }, 400);
            }

            const coverObject = await env.BUCKET.head(coverKey);

            if (!coverObject) {
              return json({
                success: false,
                message: "File cover tidak ditemukan"
              }, 400);
            }
          }

          const id = crypto.randomUUID();

          await env.DB.prepare(`
            INSERT INTO creative_works (
              id, category, title, description,
              cover_key, media_type, media_key,
              credits, status, sort_order
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).bind(
            id,
            category,
            title,
            description || null,
            coverKey || null,
            mediaType,
            mediaKey,
            credits || null,
            status,
            sortOrder
          ).run();

          return json({
            success: true,
            message: "Creative Work berhasil ditambahkan",
            workId: id
          }, 201);

        } catch (error) {
          return json({
            success: false,
            message: "Gagal menambahkan Creative Work"
          }, 500);
        }
      }

      // Edit Creative Work
      const editCreativeMatch = url.pathname.match(
        /^\/api\/admin\/creative-works\/([a-f0-9-]+)$/i
      );

      if (editCreativeMatch && request.method === "PUT") {
        try {
          const workId = editCreativeMatch[1];
          const data = await request.json();

          const existing = await env.DB.prepare(
            "SELECT * FROM creative_works WHERE id = ?"
          ).bind(workId).first();

          if (!existing) {
            return json({
              success: false,
              message: "Creative Work tidak ditemukan"
            }, 404);
          }

          const category = String(data.category || "").trim();
          const title = String(data.title || "").trim();
          const description = String(data.description || "").trim();
          const coverKey = String(data.cover_key || "").trim();
          const mediaType = String(data.media_type || "").trim();
          const mediaKey = String(data.media_key || "").trim();
          const credits = String(data.credits || "").trim();
          const status = String(data.status || "").trim();
          const sortOrder = Number(data.sort_order ?? existing.sort_order);

          const validCategories = [
            "Mascot",
            "Logo & Identity",
            "Video Production",
            "Music & Audio"
          ];

          const mediaFolders = {
            image: "creative/images/",
            audio: "creative/audio/",
            video: "creative/videos/"
          };
console.log("CREATIVE DEBUG:", {
  category,
  mediaType,
  status
});
          if (
            !validCategories.includes(category) ||
            !["image", "audio", "video"].includes(mediaType) ||
            !["Draft", "Published", "Archived"].includes(status) ||
            !title ||
            title.length > 200 ||
            description.length > 2000 ||
            credits.length > 300 ||
            !Number.isInteger(sortOrder)
          ) {
            return json({
              success: false,
              message: "Data Creative Work tidak valid"
            }, 400);
          }

          const finalMediaKey = mediaKey || existing.media_key;

          if (!finalMediaKey.startsWith(mediaFolders[mediaType])) {
            return json({
              success: false,
              message: "File media tidak sesuai jenisnya"
            }, 400);
          }

          if (mediaKey) {
            const mediaObject = await env.BUCKET.head(mediaKey);

            if (!mediaObject) {
              return json({
                success: false,
                message: "File media tidak ditemukan"
              }, 400);
            }
          }

          const finalCoverKey = coverKey || existing.cover_key || null;

          if (finalCoverKey) {
            if (!finalCoverKey.startsWith("creative/images/")) {
              return json({
                success: false,
                message: "File cover tidak valid"
              }, 400);
            }

            const coverObject = await env.BUCKET.head(finalCoverKey);

            if (!coverObject) {
              return json({
                success: false,
                message: "File cover tidak ditemukan"
              }, 400);
            }
          }

          await env.DB.prepare(`
            UPDATE creative_works
            SET category = ?,
                title = ?,
                description = ?,
                cover_key = ?,
                media_type = ?,
                media_key = ?,
                credits = ?,
                status = ?,
                sort_order = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).bind(
            category,
            title,
            description || null,
            finalCoverKey,
            mediaType,
            finalMediaKey,
            credits || null,
            status,
            sortOrder,
            workId
          ).run();

          // Hapus file lama jika diganti dan tidak dipakai karya lain
          const oldFiles = [
            existing.media_key,
            existing.cover_key
          ];

          const newFiles = [
            finalMediaKey,
            finalCoverKey
          ];

          for (const oldKey of oldFiles) {
            if (oldKey && !newFiles.includes(oldKey)) {
              const used = await env.DB.prepare(`
                SELECT id FROM creative_works
                WHERE (media_key = ? OR cover_key = ?)
                  AND id != ?
                LIMIT 1
              `).bind(oldKey, oldKey, workId).first();

              if (!used) {
                await env.BUCKET.delete(oldKey);
              }
            }
          }

          return json({
            success: true,
            message: "Creative Work berhasil diperbarui"
          });

        } catch (error) {
          return json({
            success: false,
            message: "Gagal memperbarui Creative Work"
          }, 500);
        }
      }

      // Hapus Creative Work
      if (editCreativeMatch && request.method === "DELETE") {
        try {
          const workId = editCreativeMatch[1];

          const existing = await env.DB.prepare(
            "SELECT * FROM creative_works WHERE id = ?"
          ).bind(workId).first();

          if (!existing) {
            return json({
              success: false,
              message: "Creative Work tidak ditemukan"
            }, 404);
          }

          await env.DB.prepare(
            "DELETE FROM creative_works WHERE id = ?"
          ).bind(workId).run();

          const oldFiles = [
            existing.media_key,
            existing.cover_key
          ];

          for (const oldKey of oldFiles) {
            if (oldKey) {
              const used = await env.DB.prepare(`
                SELECT id FROM creative_works
                WHERE media_key = ? OR cover_key = ?
                LIMIT 1
              `).bind(oldKey, oldKey).first();

              if (!used) {
                await env.BUCKET.delete(oldKey);
              }
            }
          }

          return json({
            success: true,
            message: "Creative Work berhasil dihapus"
          });

        } catch (error) {
          return json({
            success: false,
            message: "Gagal menghapus Creative Work"
          }, 500);
        }
      }

      // Upload foto anggota ke Cloudflare R2
      if (url.pathname === "/api/admin/upload-photo" &&
          request.method === "POST") {
        try {
          const formData = await request.formData();
          const file = formData.get("photo");

          if (!(file instanceof File) || file.size === 0) {
            return json({
              success: false,
              message: "Pilih foto terlebih dahulu"
            }, 400);
          }

          const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
          ];

          if (!allowedTypes.includes(file.type)) {
            return json({
              success: false,
              message: "Format foto harus JPG, PNG, atau WEBP"
            }, 400);
          }

          if (file.size > 5 * 1024 * 1024) {
            return json({
              success: false,
              message: "Ukuran foto maksimal 5 MB"
            }, 400);
          }

          const extension = {
            "image/jpeg": "jpg",
            "image/png": "png",
            "image/webp": "webp"
          }[file.type];

          const key = `members/${crypto.randomUUID()}.${extension}`;

          await env.BUCKET.put(key, file.stream(), {
            httpMetadata: {
              contentType: file.type
            }
          });

          return json({
            success: true,
            message: "Foto berhasil diunggah",
            photoKey: key
          }, 201);

        } catch {
          return json({
            success: false,
            message: "Upload foto gagal"
          }, 500);
        }
      }

      // Upload logo lawan ke Cloudflare R2
      if (
        url.pathname === "/api/admin/upload-opponent-logo" &&
        request.method === "POST"
      ) {
        try {
          const formData = await request.formData();
          const file = formData.get("logo");

          if (!(file instanceof File) || file.size === 0) {
            return json({
              success: false,
              message: "Pilih logo lawan terlebih dahulu"
            }, 400);
          }

          const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
          ];

          if (!allowedTypes.includes(file.type)) {
            return json({
              success: false,
              message: "Format logo harus JPG, PNG, atau WEBP"
            }, 400);
          }

          if (file.size > 5 * 1024 * 1024) {
            return json({
              success: false,
              message: "Ukuran logo maksimal 5 MB"
            }, 400);
          }

          const extension = {
            "image/jpeg": "jpg",
            "image/png": "png",
            "image/webp": "webp"
          }[file.type];

          const key = `opponents/${crypto.randomUUID()}.${extension}`;

          await env.BUCKET.put(key, file.stream(), {
            httpMetadata: {
              contentType: file.type
            }
          });

          return json({
            success: true,
            message: "Logo lawan berhasil diunggah",
            logoKey: key
          }, 201);

        } catch {
          return json({
            success: false,
            message: "Upload logo lawan gagal"
          }, 500);
        }
      }

      // Tambah anggota baru
      if (url.pathname === "/api/admin/members" &&
          request.method === "POST") {
        try {
          const data = await request.json();

          const gameNick = String(data.game_nick || "").trim();
          const fullName = String(data.full_name || "").trim();
          const uid = String(data.uid || "").trim();
          const status = data.status;
          const photoKey = String(data.photo_url || "").trim();

          const categories = [...new Set(data.categories || [])];
          const managementRole = data.management_role || "";
          const compeRoles = [...new Set(data.compe_roles || [])];
          const casualRoles = [...new Set(data.casual_roles || [])];
         

          const validCategories = [
         "Management",
         "Competitive",
         "Casual",
         "Detonation",
         "Operations"
];
const validGameRoles = [
  "Assault",
  "Recon",
  "Medic / Support",
  "Engineer",
  "All Role"
];
          if (!gameNick || !fullName || !uid || !photoKey) {
            return json({
              success: false,
              message: "Semua identitas dan Name Card wajib diisi"
            }, 400);
          }

          if (!["Aktif", "Tidak Aktif"].includes(status)) {
            return json({
              success: false,
              message: "Status anggota tidak valid"
            }, 400);
          }

          if (
            !Array.isArray(data.categories) ||
            categories.length === 0 ||
            categories.some(item => !validCategories.includes(item))
          ) {
            return json({
              success: false,
              message: "Pilih kategori anggota yang valid"
            }, 400);
          }

          if (categories.includes("Management") && !managementRole) {
            return json({
              success: false,
              message: "Pilih satu jabatan Management"
            }, 400);
          }

          if (
            categories.includes("Competitive") &&
            (
              compeRoles.length === 0 ||
              compeRoles.some(role => !validGameRoles.includes(role)) ||
              (compeRoles.includes("All Role") && compeRoles.length > 1)
            )
          ) {
            return json({
              success: false,
              message: "Role Competitive tidak valid"
            }, 400);
          }

          if (
            categories.includes("Casual") &&
            (
              casualRoles.length === 0 ||
              casualRoles.some(role => !validGameRoles.includes(role)) ||
              (casualRoles.includes("All Role") && casualRoles.length > 1)
            )
          ) {
            return json({
              success: false,
              message: "Role Casual tidak valid"
            }, 400);
          }

          if (
            !categories.includes("Management") && managementRole ||
            !categories.includes("Competitive") && compeRoles.length ||
            !categories.includes("Casual") && casualRoles.length
          ) {
            return json({
              success: false,
              message: "Role tidak sesuai dengan kategori"
            }, 400);
          }

          if (
            ![
              "Founder",
              "Co-Founder",
              "General Manager",
              "Casual Division Manager",
              "Admin Competitive",
              "Secretary",
              "Coach",
              "Analyst",
              "Business & Finance Manager",
              "Broadcast & Production Manager",
              "League Operation",
              "Server Operations Manager",
              "Public Relation"
            ].includes(managementRole) &&
            categories.includes("Management")
          ) {
            return json({
              success: false,
              message: "Jabatan Management tidak valid"
            }, 400);
          }

          const insert = await env.DB.prepare(
            `INSERT INTO members
             (game_nick, full_name, uid, status, photo_url)
             VALUES (?, ?, ?, ?, ?)`
          ).bind(
            gameNick,
            fullName,
            uid,
            status,
            photoKey
          ).run();

          const memberId = insert.meta.last_row_id;

          const statements = [];

          for (const category of categories) {
            statements.push(
              env.DB.prepare(
                "INSERT INTO member_categories (member_id, category) VALUES (?, ?)"
              ).bind(memberId, category)
            );
          }

          if (categories.includes("Management")) {
            statements.push(
              env.DB.prepare(
                "INSERT INTO member_management_roles (member_id, role) VALUES (?, ?)"
              ).bind(memberId, managementRole)
            );
          }

          for (const role of compeRoles) {
            statements.push(
              env.DB.prepare(
                "INSERT INTO member_game_roles (member_id, category, role) VALUES (?, ?, ?)"
              ).bind(memberId, "Competitive", role)
            );
          }

          for (const role of casualRoles) {
            statements.push(
              env.DB.prepare(
                "INSERT INTO member_game_roles (member_id, category, role) VALUES (?, ?, ?)"
              ).bind(memberId, "Casual", role)
            );
          }

          if (statements.length > 0) {
            await env.DB.batch(statements);
          }

          return json({
            success: true,
            message: "Anggota berhasil ditambahkan",
            memberId
          }, 201);

          } catch (error) {
    console.error("ERROR TAMBAH ANGGOTA:", error);

    if (error.message && error.message.includes("UNIQUE")) {
            return json({
              success: false,
              message: "UID tersebut sudah terdaftar"
            }, 409);
          }

          return json({
            success: false,
            message: "Gagal menyimpan data anggota"
          }, 500);
        }
      }

      // Edit data anggota
      const editMemberMatch = url.pathname.match(
        /^\/api\/admin\/members\/(\d+)$/
      );

      if (editMemberMatch && request.method === "PUT") {
        try {
          const memberId = Number(editMemberMatch[1]);
          const data = await request.json();

          const gameNick = String(data.game_nick || "").trim();
          const fullName = String(data.full_name || "").trim();
          const uid = String(data.uid || "").trim();
          const status = data.status;
          const managementRole = data.management_role || "";
          const photoKey = String(data.photo_url || "").trim();

          const categories = [...new Set(data.categories || [])];
          const compeRoles = [...new Set(data.compe_roles || [])];
          const casualRoles = [...new Set(data.casual_roles || [])];

          const validCategories = [
            "Management",
            "Competitive",
            "Casual",
            "Detonation",
            "Operations"
          ];
          const validGameRoles = [
  "Assault",
  "Recon",
  "Medic / Support",
  "Engineer",
  "All Role"
];

          const validManagementRoles = [
            "Founder",
            "Co-Founder",
            "General Manager",
            "Casual Division Manager",
            "Admin Competitive",
            "Secretary",
            "Coach",
            "Analyst",
            "Business & Finance Manager",
            "Broadcast & Production Manager",
            "League Operation",
            "Server Operations Manager",
            "Public Relation"
          ];

          if (!gameNick || !fullName || !uid) {
            return json({
              success: false,
              message: "Nick Game, Nama, dan UID wajib diisi"
            }, 400);
          }

          if (!["Aktif", "Tidak Aktif"].includes(status)) {
            return json({
              success: false,
              message: "Status tidak valid"
            }, 400);
          }

          if (
            !Array.isArray(data.categories) ||
            categories.length === 0 ||
            categories.some(item => !validCategories.includes(item))
          ) {
            return json({
              success: false,
              message: "Kategori anggota tidak valid"
            }, 400);
          }

          if (
            categories.includes("Management") &&
            !validManagementRoles.includes(managementRole)
          ) {
            return json({
              success: false,
              message: "Jabatan Management tidak valid"
            }, 400);
          }

          if (
            !categories.includes("Management") && managementRole
          ) {
            return json({
              success: false,
              message: "Jabatan tidak sesuai kategori"
            }, 400);
          }

          if (
            categories.includes("Competitive") &&
            (
              compeRoles.length === 0 ||
              compeRoles.some(role => !validGameRoles.includes(role)) ||
              (compeRoles.includes("All Role") && compeRoles.length > 1)
            )
          ) {
            return json({
              success: false,
              message: "Role Competitive tidak valid"
            }, 400);
          }

          if (
            categories.includes("Casual") &&
            (
              casualRoles.length === 0 ||
              casualRoles.some(role => !validGameRoles.includes(role)) ||
              (casualRoles.includes("All Role") && casualRoles.length > 1)
            )
          ) {
            return json({
              success: false,
              message: "Role Casual tidak valid"
            }, 400);
          }

          if (
            !categories.includes("Competitive") && compeRoles.length ||
            !categories.includes("Casual") && casualRoles.length
          ) {
            return json({
              success: false,
              message: "Role tidak sesuai kategori"
            }, 400);
          }

          const oldMember = await env.DB.prepare(
            "SELECT * FROM members WHERE id = ?"
          ).bind(memberId).first();

          if (!oldMember) {
            return json({
              success: false,
              message: "Anggota tidak ditemukan"
            }, 404);
          }

          const finalPhotoKey = photoKey || oldMember.photo_url;

          const statements = [
            env.DB.prepare(`
              UPDATE members
              SET game_nick = ?,
                  full_name = ?,
                  uid = ?,
                  status = ?,
                  photo_url = ?,
                  updated_at = CURRENT_TIMESTAMP
              WHERE id = ?
            `).bind(
              gameNick,
              fullName,
              uid,
              status,
              finalPhotoKey,
              memberId
            ),

            env.DB.prepare(
              "DELETE FROM member_categories WHERE member_id = ?"
            ).bind(memberId),

            env.DB.prepare(
              "DELETE FROM member_management_roles WHERE member_id = ?"
            ).bind(memberId),

            env.DB.prepare(
              "DELETE FROM member_game_roles WHERE member_id = ?"
            ).bind(memberId)
          ];

          for (const category of categories) {
            statements.push(
              env.DB.prepare(
                "INSERT INTO member_categories (member_id, category) VALUES (?, ?)"
              ).bind(memberId, category)
            );
          }

          if (categories.includes("Management")) {
            statements.push(
              env.DB.prepare(
                "INSERT INTO member_management_roles (member_id, role) VALUES (?, ?)"
              ).bind(memberId, managementRole)
            );
          }

          for (const role of compeRoles) {
            statements.push(
              env.DB.prepare(
                "INSERT INTO member_game_roles (member_id, category, role) VALUES (?, ?, ?)"
              ).bind(memberId, "Competitive", role)
            );
          }

          for (const role of casualRoles) {
            statements.push(
              env.DB.prepare(
                "INSERT INTO member_game_roles (member_id, category, role) VALUES (?, ?, ?)"
              ).bind(memberId, "Casual", role)
            );
          }

          await env.DB.batch(statements);

          // Hapus foto lama jika diganti dengan foto baru
          if (photoKey && photoKey !== oldMember.photo_url) {
            await env.BUCKET.delete(oldMember.photo_url);
          }

          return json({
            success: true,
            message: "Data anggota berhasil diperbarui"
          });

        } catch (error) {
            console.error("ERROR EDIT ANGGOTA:", error);
          if (error.message && error.message.includes("UNIQUE")) {
            
            return json({
              success: false,
              message: "UID tersebut sudah digunakan anggota lain"
            }, 409);
          }

          return json({
            success: false,
            message: "Gagal memperbarui data anggota"
          }, 500);
        }
      }

      // Hapus anggota
      const deleteMemberMatch = url.pathname.match(
        /^\/api\/admin\/members\/(\d+)$/
      );

      if (deleteMemberMatch && request.method === "DELETE") {
        try {
          const memberId = Number(deleteMemberMatch[1]);

          const member = await env.DB.prepare(
            "SELECT id, photo_url FROM members WHERE id = ?"
          ).bind(memberId).first();

          if (!member) {
            return json({
              success: false,
              message: "Anggota tidak ditemukan"
            }, 404);
          }

          // Hapus data terkait dari D1
          await env.DB.batch([
            env.DB.prepare(
              "DELETE FROM member_categories WHERE member_id = ?"
            ).bind(memberId),

            env.DB.prepare(
              "DELETE FROM member_management_roles WHERE member_id = ?"
            ).bind(memberId),

            env.DB.prepare(
              "DELETE FROM member_game_roles WHERE member_id = ?"
            ).bind(memberId),

            env.DB.prepare(
              "DELETE FROM members WHERE id = ?"
            ).bind(memberId)
          ]);

          // Hapus Name Card dari R2
          let photoDeleted = true;

          if (member.photo_url) {
            try {
              await env.BUCKET.delete(member.photo_url);
            } catch {
              photoDeleted = false;
            }
          }

          return json({
            success: true,
            message: photoDeleted
              ? "Anggota berhasil dihapus"
              : "Data anggota terhapus, tetapi file foto gagal dihapus",
            photoDeleted
          });

        } catch {
          return json({
            success: false,
            message: "Gagal menghapus anggota"
          }, 500);
        }
      }

      // Daftar anggota
      if (url.pathname === "/api/admin/members" &&
          request.method === "GET") {
        try {
          const members = await env.DB.prepare(
            "SELECT * FROM members ORDER BY created_at DESC"
          ).all();

          const categories = await env.DB.prepare(
            "SELECT * FROM member_categories"
          ).all();

          const managementRoles = await env.DB.prepare(
            "SELECT * FROM member_management_roles"
          ).all();

          const gameRoles = await env.DB.prepare(
            "SELECT * FROM member_game_roles"
          ).all();

          const result = members.results.map(member => ({
            ...member,
            categories: categories.results
              .filter(item => item.member_id === member.id)
              .map(item => item.category),

            managementRoles: managementRoles.results
              .filter(item => item.member_id === member.id)
              .map(item => item.role),

            gameRoles: gameRoles.results
              .filter(item => item.member_id === member.id)
              .map(item => ({
                category: item.category,
                role: item.role
              }))
          }));

          return json({
            success: true,
            total: result.length,
            members: result
          });
        } catch {
          return json({
            success: false,
            message: "Gagal mengambil data anggota"
          }, 500);
        }
      }

      // Daftar berita untuk dashboard admin
      if (
        url.pathname === "/api/admin/news" &&
        request.method === "GET"
      ) {
        try {
          const result = await env.DB.prepare(`
            SELECT
              news.*,
              matches.opponent AS match_opponent
            FROM news
            LEFT JOIN matches ON news.match_id = matches.id
            ORDER BY news.created_at DESC
          `).all();

          return json({
            success: true,
            total: result.results.length,
            news: result.results
          });

        } catch (error) {
          return json({
            success: false,
            message: "Gagal mengambil daftar berita"
          }, 500);
        }
      }

      // Tambah berita baru
      if (
        url.pathname === "/api/admin/news" &&
        request.method === "POST"
      ) {
        try {
          const data = await request.json();

          const category = String(data.category || "Announcement").trim();
          const title = String(data.title || "").trim();
          const excerpt = String(data.excerpt || "").trim();
          const content = String(data.content || "").trim();
          const imageKey = String(data.image_key || "").trim();
          const status = String(data.status || "Draft").trim();
          const matchId = data.match_id ? Number(data.match_id) : null;

          const validCategories = [
            "Match Result",
            "Roster Update",
            "Collaboration",
            "Announcement"
          ];

          if (
            !validCategories.includes(category) ||
            !["Draft", "Published", "Archived"].includes(status)
          ) {
            return json({
              success: false,
              message: "Kategori atau status berita tidak valid"
            }, 400);
          }

          if (!title || !content) {
            return json({
              success: false,
              message: "Judul dan isi berita wajib diisi"
            }, 400);
          }

          if (title.length > 200 || excerpt.length > 500) {
            return json({
              success: false,
              message: "Judul atau ringkasan terlalu panjang"
            }, 400);
          }

          if (
            imageKey &&
            !/^news\/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(imageKey)
          ) {
            return json({
              success: false,
              message: "Referensi gambar berita tidak valid"
            }, 400);
          }

          if (imageKey) {
            const imageObject = await env.BUCKET.head(imageKey);

            if (!imageObject) {
              return json({
                success: false,
                message: "File gambar berita tidak ditemukan"
              }, 400);
            }
          }

          if (matchId !== null) {
            if (!Number.isInteger(matchId) || matchId <= 0) {
              return json({
                success: false,
                message: "Referensi pertandingan tidak valid"
              }, 400);
            }

            const match = await env.DB.prepare(
              "SELECT id FROM matches WHERE id = ?"
            ).bind(matchId).first();

            if (!match) {
              return json({
                success: false,
                message: "Pertandingan tidak ditemukan"
              }, 404);
            }
          }

          const publishedAt = status === "Published"
            ? new Date().toISOString()
            : null;

          const result = await env.DB.prepare(`
            INSERT INTO news (
              match_id,
              category,
              title,
              excerpt,
              content,
              image_key,
              status,
              published_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `).bind(
            matchId,
            category,
            title,
            excerpt || null,
            content,
            imageKey || null,
            status,
            publishedAt
          ).run();

          return json({
            success: true,
            message: "Berita berhasil ditambahkan",
            newsId: result.meta.last_row_id
          }, 201);

        } catch (error) {
          return json({
            success: false,
            message: "Gagal menambahkan berita"
          }, 500);
        }
      }

      // Edit berita
      const editNewsMatch = url.pathname.match(
        /^\/api\/admin\/news\/(\d+)$/
      );

      if (editNewsMatch && request.method === "PUT") {
        try {
          const newsId = Number(editNewsMatch[1]);
          const data = await request.json();

          const category = String(data.category || "").trim();
          const title = String(data.title || "").trim();
          const excerpt = String(data.excerpt || "").trim();
          const content = String(data.content || "").trim();
          const imageKey = String(data.image_key || "").trim();
          const status = String(data.status || "").trim();
          const matchId = data.match_id ? Number(data.match_id) : null;

          const validCategories = [
            "Match Result",
            "Roster Update",
            "Collaboration",
            "Announcement"
          ];

          if (
            !validCategories.includes(category) ||
            !["Draft", "Published", "Archived"].includes(status)
          ) {
            return json({
              success: false,
              message: "Kategori atau status berita tidak valid"
            }, 400);
          }

          if (!title || !content) {
            return json({
              success: false,
              message: "Judul dan isi berita wajib diisi"
            }, 400);
          }

          if (title.length > 200 || excerpt.length > 500) {
            return json({
              success: false,
              message: "Judul atau ringkasan terlalu panjang"
            }, 400);
          }

          const existing = await env.DB.prepare(
            "SELECT * FROM news WHERE id = ?"
          ).bind(newsId).first();

          if (!existing) {
            return json({
              success: false,
              message: "Berita tidak ditemukan"
            }, 404);
          }

          let imageToSave = existing.image_key || null;

          if (imageKey) {
            if (
              !/^news\/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(imageKey)
            ) {
              return json({
                success: false,
                message: "Referensi gambar berita tidak valid"
              }, 400);
            }

            const imageObject = await env.BUCKET.head(imageKey);

            if (!imageObject) {
              return json({
                success: false,
                message: "File gambar berita tidak ditemukan"
              }, 400);
            }

            imageToSave = imageKey;
          }

          if (matchId !== null) {
            if (!Number.isInteger(matchId) || matchId <= 0) {
              return json({
                success: false,
                message: "Referensi pertandingan tidak valid"
              }, 400);
            }

            const match = await env.DB.prepare(
              "SELECT id FROM matches WHERE id = ?"
            ).bind(matchId).first();

            if (!match) {
              return json({
                success: false,
                message: "Pertandingan tidak ditemukan"
              }, 404);
            }
          }

          let publishedAt = existing.published_at;

          if (status === "Published" && !publishedAt) {
            publishedAt = new Date().toISOString();
          }

          if (status !== "Published") {
            publishedAt = null;
          }

          await env.DB.prepare(`
            UPDATE news
            SET match_id = ?,
                category = ?,
                title = ?,
                excerpt = ?,
                content = ?,
                image_key = ?,
                status = ?,
                published_at = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).bind(
            matchId,
            category,
            title,
            excerpt || null,
            content,
            imageToSave,
            status,
            publishedAt,
            newsId
          ).run();

          // Hapus gambar lama jika diganti
          if (imageKey && imageKey !== existing.image_key) {
            await env.BUCKET.delete(existing.image_key);
          }

          return json({
            success: true,
            message: "Berita berhasil diperbarui"
          });

        } catch (error) {
          return json({
            success: false,
            message: "Gagal memperbarui berita"
          }, 500);
        }
      }

      // Hapus berita
      if (editNewsMatch && request.method === "DELETE") {
        try {
          const newsId = Number(editNewsMatch[1]);

          const existing = await env.DB.prepare(
            "SELECT id, image_key FROM news WHERE id = ?"
          ).bind(newsId).first();

          if (!existing) {
            return json({
              success: false,
              message: "Berita tidak ditemukan"
            }, 404);
          }

          await env.DB.prepare(
            "DELETE FROM news WHERE id = ?"
          ).bind(newsId).run();

          if (existing.image_key) {
            try {
              await env.BUCKET.delete(existing.image_key);
            } catch {
              // Data berita sudah terhapus meskipun file gagal dihapus
            }
          }

          return json({
            success: true,
            message: "Berita berhasil dihapus"
          });

        } catch (error) {
          return json({
            success: false,
            message: "Gagal menghapus berita"
          }, 500);
        }
      }

      // Daftar jadwal pertandingan
      if (
        url.pathname === "/api/admin/matches" &&
        request.method === "GET"
      ) {
        try {
          const matches = await env.DB.prepare(
            "SELECT * FROM matches ORDER BY scheduled_at ASC"
          ).all();

          return json({
            success: true,
            total: matches.results.length,
            matches: matches.results
          });
        } catch (error) {
          return json({
            success: false,
            message: "Gagal mengambil jadwal pertandingan"
          }, 500);
        }
      }

     
      // Tambah jadwal pertandingan
      if (
        url.pathname === "/api/admin/matches" &&
        request.method === "POST"
      ) {
        try {
          const data = await request.json();

          const opponent = String(data.opponent || "").trim();
          const matchType = String(data.match_type || "Scrim").trim();
          const scheduledAt = String(data.scheduled_at || "").trim();
          const notes = String(data.notes || "").trim();
          const opponentLogo = String(data.opponent_logo || "").trim();

          if (!opponent || !scheduledAt) {
            return json({
              success: false,
              message: "Nama lawan dan tanggal pertandingan wajib diisi"
            }, 400);
          }

          if (opponent.length > 100 || matchType.length > 50) {
            return json({
              success: false,
              message: "Nama lawan atau jenis pertandingan terlalu panjang"
            }, 400);
          }

          if (
            opponentLogo &&
            !/^opponents\/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(opponentLogo)
          ) {
            return json({
              success: false,
              message: "Referensi logo lawan tidak valid"
            }, 400);
          }

          if (opponentLogo) {
            const logoObject = await env.BUCKET.head(opponentLogo);

            if (!logoObject) {
              return json({
                success: false,
                message: "File logo lawan tidak ditemukan"
              }, 400);
            }
          }

          if (!/(Z|[+-]\d{2}:\d{2})$/i.test(scheduledAt)) {
            return json({
              success: false,
              message: "Format tanggal harus menyertakan zona waktu"
            }, 400);
          }

          const parsedDate = new Date(scheduledAt);

          if (Number.isNaN(parsedDate.getTime())) {
            return json({
              success: false,
              message: "Tanggal pertandingan tidak valid"
            }, 400);
          }

          const normalizedDate = parsedDate.toISOString();

          const result = await env.DB.prepare(
            `INSERT INTO matches
              (opponent, match_type, scheduled_at, notes, opponent_logo)
             VALUES (?, ?, ?, ?, ?)`
          ).bind(
            opponent,
            matchType || "Scrim",
            normalizedDate,
            notes || null,
            opponentLogo || null
          ).run();

          return json({
            success: true,
            message: "Jadwal pertandingan berhasil ditambahkan",
            matchId: result.meta.last_row_id
          }, 201);

        } catch (error) {
          return json({
            success: false,
            message: "Gagal menambahkan jadwal pertandingan"
          }, 500);
        }
      }

    
      // Edit jadwal pertandingan
      const editMatch = url.pathname.match(
        /^\/api\/admin\/matches\/(\d+)$/
      );

      if (editMatch && request.method === "PUT") {
        try {
          const matchId = Number(editMatch[1]);
          const data = await request.json();

          const opponent = String(data.opponent || "").trim();
          const matchType = String(data.match_type || "").trim();
          const scheduledAt = String(data.scheduled_at || "").trim();
          const notes = String(data.notes || "").trim();
          const opponentLogo = String(data.opponent_logo || "").trim();

          if (!opponent || !matchType || !scheduledAt) {
            return json({
              success: false,
              message: "Nama lawan, jenis pertandingan, dan tanggal wajib diisi"
            }, 400);
          }

          if (opponent.length > 100 || matchType.length > 50) {
            return json({
              success: false,
              message: "Nama lawan atau jenis pertandingan terlalu panjang"
            }, 400);
          }

          if (!/(Z|[+-]\d{2}:\d{2})$/i.test(scheduledAt)) {
            return json({
              success: false,
              message: "Format tanggal harus menyertakan zona waktu"
            }, 400);
          }

          const parsedDate = new Date(scheduledAt);

          if (Number.isNaN(parsedDate.getTime())) {
            return json({
              success: false,
              message: "Tanggal pertandingan tidak valid"
            }, 400);
          }

          const existing = await env.DB.prepare(
            "SELECT id, opponent_logo FROM matches WHERE id = ?"
          ).bind(matchId).first();

          if (!existing) {
            return json({
              success: false,
              message: "Jadwal tidak ditemukan"
            }, 404);
          }

          // Jika logo baru dikirim, validasi dan gunakan logo baru.
          // Jika tidak, pertahankan logo sebelumnya.
          let logoToSave = existing.opponent_logo || null;

          if (opponentLogo) {
            if (!/^opponents\/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(opponentLogo)) {
              return json({
                success: false,
                message: "Referensi logo lawan tidak valid"
              }, 400);
            }

            const logoObject = await env.BUCKET.head(opponentLogo);

            if (!logoObject) {
              return json({
                success: false,
                message: "File logo lawan tidak ditemukan"
              }, 400);
            }

            logoToSave = opponentLogo;
          }

          await env.DB.prepare(`
            UPDATE matches
            SET opponent = ?,
                match_type = ?,
                scheduled_at = ?,
                notes = ?,
                opponent_logo = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).bind(
            opponent,
            matchType,
            parsedDate.toISOString(),
            notes || null,
            logoToSave,
            matchId
          ).run();

          return json({
            success: true,
            message: "Jadwal berhasil diperbarui"
          });

        } catch (error) {
          return json({
            success: false,
            message: "Gagal memperbarui jadwal"
          }, 500);
        }
      }

// Simpan hasil pertandingan
const matchResultPath = url.pathname.match(
  /^\/api\/admin\/matches\/(\d+)\/result$/
);

if (matchResultPath && request.method === "PATCH") {
  try {
    const matchId = Number(matchResultPath[1]);
    const data = await request.json();

    const usaScore = Number(data.usa_score);
    const opponentScore = Number(data.opponent_score);

    if (
      !Number.isInteger(usaScore) ||
      !Number.isInteger(opponentScore) ||
      usaScore < 0 ||
      opponentScore < 0
    ) {
      return json({
        success: false,
        message: "Skor harus berupa angka bulat dan tidak boleh negatif"
      }, 400);
    }

    const existing = await env.DB.prepare(
      "SELECT id FROM matches WHERE id = ?"
    ).bind(matchId).first();

    if (!existing) {
      return json({
        success: false,
        message: "Pertandingan tidak ditemukan"
      }, 404);
    }

    const result =
      usaScore > opponentScore ? "WIN" :
      usaScore < opponentScore ? "LOSE" : "DRAW";

    await env.DB.prepare(`
      UPDATE matches
      SET usa_score = ?,
          opponent_score = ?,
          result = ?,
          status = 'Completed',
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(
      usaScore,
      opponentScore,
      result,
      matchId
    ).run();

    return json({
      success: true,
      message: "Hasil pertandingan berhasil disimpan",
      result
    });

  } catch (error) {
    return json({
      success: false,
      message: "Gagal menyimpan hasil pertandingan"
    }, 500);
  }
}
      // Hapus jadwal pertandingan
      if (editMatch && request.method === "DELETE") {
        try {
          const matchId = Number(editMatch[1]);

          const existing = await env.DB.prepare(
            "SELECT id FROM matches WHERE id = ?"
          ).bind(matchId).first();

          if (!existing) {
            return json({
              success: false,
              message: "Jadwal tidak ditemukan"
            }, 404);
          }

          await env.DB.prepare(
            "DELETE FROM matches WHERE id = ?"
          ).bind(matchId).run();

          return json({
            success: true,
            message: "Jadwal berhasil dihapus"
          });

        } catch (error) {
          return json({
            success: false,
            message: "Gagal menghapus jadwal"
          }, 500);
        }
      }
// Pengaturan status recruitment - khusus Super Admin
if (
  url.pathname === "/api/admin/settings/recruitment" &&
  request.method === "GET"
) {
  try {
    const setting = await env.DB.prepare(
      "SELECT value FROM site_settings WHERE key = 'recruitment_status'"
    ).first();

    return json({
      success: true,
      status: setting?.value || "CLOSED"
    });
  } catch (error) {
    return json({
      success: false,
      message: "Gagal mengambil status recruitment"
    }, 500);
  }
}

if (
  url.pathname === "/api/admin/settings/recruitment" &&
  request.method === "PUT"
) {
  try {
    const data = await request.json();
    const status = String(data.status || "").toUpperCase();

    if (!["OPEN", "CLOSED"].includes(status)) {
      return json({
        success: false,
        message: "Status recruitment tidak valid"
      }, 400);
    }

    await env.DB.prepare(`
      INSERT INTO site_settings (key, value, updated_at)
      VALUES ('recruitment_status', ?, CURRENT_TIMESTAMP)
      ON CONFLICT(key) DO UPDATE SET
        value = excluded.value,
        updated_at = CURRENT_TIMESTAMP
    `).bind(status).run();

    return json({
      success: true,
      message: "Status recruitment berhasil diperbarui",
      status
    });
  } catch (error) {
    return json({
      success: false,
      message: "Gagal memperbarui status recruitment"
    }, 500);
  }
}
      return json({
        success: true,
        message: "Autentikasi berhasil",
        admin
      });
    }
// Status recruitment untuk halaman publik
if (
  url.pathname === "/api/public/recruitment-status" &&
  request.method === "GET"
) {
  try {
    const setting = await env.DB.prepare(
      "SELECT value FROM site_settings WHERE key = 'recruitment_status'"
    ).first();

    return json({
      success: true,
      status: setting?.value || "CLOSED"
    });
  } catch (error) {
    return json({
      success: false,
      message: "Gagal mengambil status recruitment"
    }, 500);
  }
}
    // Daftar berita untuk halaman publik
    if (
      url.pathname === "/api/public/news" &&
      request.method === "GET"
    ) {
      try {
        const result = await env.DB.prepare(`
          SELECT
            id,
            category,
            title,
            excerpt,
            content,
            image_key,
            published_at
          FROM news
          WHERE status = 'Published'
          ORDER BY published_at DESC
          LIMIT 12
        `).all();

        return json({
          success: true,
          total: result.results.length,
          news: result.results
        });

      } catch (error) {
        return json({
          success: false,
          message: "Gagal mengambil berita"
        }, 500);
      }
    }

// Next Match untuk halaman publik
if (
  url.pathname === "/api/public/next-match" &&
  request.method === "GET"
) {
  const match = await env.DB.prepare(`
    SELECT id, opponent, match_type, scheduled_at, opponent_logo
    FROM matches
    WHERE status = 'Upcoming'
      AND scheduled_at >= ?
    ORDER BY scheduled_at ASC
    LIMIT 1
  `).bind(new Date().toISOString()).first();

  return json({ success: true, match: match || null });
}
// Jadwal pertandingan berikutnya untuk publik
// Riwayat hasil pertandingan untuk publik
if (
  url.pathname === "/api/public/match-results" &&
  request.method === "GET"
) {
  const results = await env.DB.prepare(`
    SELECT
      id,
      opponent,
      match_type,
      scheduled_at,
      opponent_logo,
      usa_score,
      opponent_score,
      result
    FROM matches
    WHERE status = 'Completed'
    ORDER BY scheduled_at DESC
  `).all();

  return json({
    success: true,
    results: results.results || []
  });
}
if (
  url.pathname === "/api/public/next-match" &&
  request.method === "GET"
) {
  const match = await env.DB.prepare(`
    SELECT id, opponent, match_type, scheduled_at, opponent_logo, notes
    FROM matches
    WHERE status = 'Upcoming'
      AND scheduled_at >= ?
    ORDER BY scheduled_at ASC
    LIMIT 1
  `).bind(new Date().toISOString()).first();

  return json({ success: true, match: match || null });
}
// Semua jadwal pertandingan mendatang untuk publik
if (
  url.pathname === "/api/public/upcoming-matches" &&
  request.method === "GET"
) {
  const matches = await env.DB.prepare(`
    SELECT
      id,
      opponent,
      match_type,
      scheduled_at,
      opponent_logo,
      notes
    FROM matches
    WHERE status = 'Upcoming'
      AND scheduled_at >= ?
    ORDER BY scheduled_at ASC
  `).bind(new Date().toISOString()).all();

  return json({
    success: true,
    matches: matches.results || []
  });
}
    // Creative Work untuk halaman publik
    if (
      url.pathname === "/api/public/creative-works" &&
      request.method === "GET"
    ) {
      try {
        const result = await env.DB.prepare(`
          SELECT
            id,
            category,
            title,
            description,
            cover_key,
            media_type,
            media_key,
            credits
          FROM creative_works
          WHERE status = 'Published'
          ORDER BY sort_order ASC, created_at DESC
        `).all();

        return json({
          success: true,
          total: result.results.length,
          works: result.results
        });

      } catch (error) {
        return json({
          success: false,
          message: "Gagal mengambil Creative Work"
        }, 500);
      }
    }

    // Website utama
    return env.ASSETS.fetch(request);
  }
};
