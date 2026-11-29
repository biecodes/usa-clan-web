  let allCreativeWorks = [];

function filterCreative(category) {
  const filtered = category === "All"
    ? allCreativeWorks
    : allCreativeWorks.filter(work => work.category === category);

  renderCreativeWorks(filtered);
}

function renderCreativeWorks(works) {
  const gallery = document.getElementById("gal");

  gallery.innerHTML = works.map(work => {
    const mediaUrl = work.media_key
      ? `/media/${encodeURIComponent(work.media_key)}`
      : "";

    const coverUrl = work.cover_key
      ? `/media/${encodeURIComponent(work.cover_key)}`
      : "";

    let media = "";

    if (work.media_type === "image") {
      media = `<img src="${mediaUrl}" alt="${work.title}" class="zoom-image" style="cursor:zoom-in;">`;
    } else if (work.media_type === "video") {
      media = `<video controls preload="metadata" poster="${coverUrl}">
        <source src="${mediaUrl}">
      </video>`;
    } else if (work.media_type === "audio") {
      media = `<div class="audio-cover">
        ${coverUrl ? `<img src="${coverUrl}" alt="${work.title}">` : ""}
        <audio controls preload="metadata">
          <source src="${mediaUrl}">
        </audio>
      </div>`;
    }

    return `
      <article class="creative-card">
        ${media}
        <div class="creative-info">
          <small>${work.category}</small>
          <h3>${work.title}</h3>
          <p>${work.description || ""}</p>
          ${work.credits ? `<small>Credits: ${work.credits}</small>` : ""}
        </div>
      </article>
    `;
  }).join("") || "<p>Belum ada karya.</p>";
}
async function loadCreativeWorks() {
  const gallery = document.getElementById("gal");

  try {
    const response = await fetch("/api/public/creative-works");
    const data = await response.json();
    allCreativeWorks = data.works;

    if (!data.success) {
      throw new Error("Gagal memuat karya");
    }

    gallery.innerHTML = data.works.map(work => {
      const mediaUrl = work.media_key
        ? `/media/${encodeURIComponent(work.media_key)}`
        : "";

      const coverUrl = work.cover_key
        ? `/media/${encodeURIComponent(work.cover_key)}`
        : "";

      let media = "";

      if (work.media_type === "image") {
media = `<img src="${mediaUrl}" alt="${work.title}" class="zoom-image" style="cursor:zoom-in;">`;      } else if (work.media_type === "video") {
        media = `<video controls preload="metadata" poster="${coverUrl}">
          <source src="${mediaUrl}">
        </video>`;
      } else if (work.media_type === "audio") {
        media = `<div class="audio-cover">
          ${coverUrl ? `<img src="${coverUrl}" alt="${work.title}">` : ""}
          <audio controls preload="metadata">
            <source src="${mediaUrl}">
          </audio>
        </div>`;
      }

      return `
        <article class="creative-card">
          ${media}
          <div class="creative-info">
            <small>${work.category}</small>
            <h3>${work.title}</h3>
            <p>${work.description || ""}</p>
            ${work.credits ? `<small>Credits: ${work.credits}</small>` : ""}
          </div>
        </article>
      `;
    }).join("") || "<p>Belum ada karya yang dipublikasikan.</p>";

  } catch (error) {
    gallery.innerHTML = "<p>Creative Work belum dapat dimuat.</p>";
    console.error(error);
  }
}

loadCreativeWorks();
