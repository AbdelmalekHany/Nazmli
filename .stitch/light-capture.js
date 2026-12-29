(() => {
  const placeholder = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='2' height='2'%3E%3C/svg%3E";

  document.querySelectorAll("img").forEach(img => {
    img.removeAttribute("srcset");
    img.removeAttribute("sizes");
    img.src = placeholder;
  });

  document.querySelectorAll("picture source").forEach(source => {
    source.removeAttribute("srcset");
  });

  document.querySelectorAll("*").forEach(el => {
    el.style.setProperty("background-image", "none", "important");
  });

  document.querySelectorAll("video").forEach(video => {
    video.removeAttribute("poster");
    video.pause();
  });
})();
