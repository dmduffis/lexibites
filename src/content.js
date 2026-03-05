console.log("Sniplex content script loaded");

document.addEventListener("mouseup", () => {
  const selected = window.getSelection().toString().trim();

  if (selected) {
    console.log("Selected text:", selected);
  }
});
