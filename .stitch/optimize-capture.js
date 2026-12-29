(async () => {
  for (const img of document.images) {
    try {
      await img.decode();
      if (!img.naturalWidth) continue;
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1200 / img.naturalWidth);
      canvas.width = img.naturalWidth * scale;
      canvas.height = img.naturalHeight * scale;
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      img.src = canvas.toDataURL("image/webp", 0.65);
    } catch {}
  }
})();
