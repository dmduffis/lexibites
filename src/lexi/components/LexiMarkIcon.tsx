/** Lexi header mark (shared brand icon). */
export function LexiMarkIcon() {
  const iconSrc =
    typeof chrome !== "undefined" && chrome?.runtime?.getURL
      ? chrome.runtime.getURL("logo/lexicat_round_icon.png")
      : "/logo/lexicat_round_icon.png";

  return (
    <img
      src={iconSrc}
      className="lexi-mark-icon"
      alt=""
      aria-hidden
    />
  );
}
