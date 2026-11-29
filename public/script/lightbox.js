document.addEventListener("click", function(event) {
  const image = event.target.closest(".zoom-image");
  if (!image) return;

  event.stopPropagation();
  document.getElementById("lightboxImage").src = image.src;
  document.getElementById("imageLightbox").style.display = "flex";
});

function closeLightbox() {
  document.getElementById("imageLightbox").style.display = "none";
  document.getElementById("lightboxImage").src = "";
}
