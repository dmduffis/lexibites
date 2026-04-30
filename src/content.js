console.log("LexiBites (dev stub) content script");

document.addEventListener("mouseup", () => {
  const selected = window.getSelection().toString().trim();

  if (selected) {
    console.log("Selected text:", selected);
  }
});
