(() => {
  if (window.__sniplexNetflixTimeBridge) return;
  window.__sniplexNetflixTimeBridge = true;
  const getApiPlayer = () => {
    try {
      const api = window.netflix?.appContext?.state?.playerApp?.getAPI?.();
      const videoPlayer = api?.videoPlayer;
      const sessionId = videoPlayer?.getAllPlayerSessionIds?.()?.[0];
      const player = sessionId
        ? videoPlayer.getVideoPlayerBySessionId(sessionId)
        : null;
      return player || null;
    } catch {
      return null;
    }
  };

  const dispatchTime = () => {
    try {
      const player = getApiPlayer();
      const ms = player?.getCurrentTime?.();
      if (typeof ms === "number" && !Number.isNaN(ms)) {
        window.dispatchEvent(
          new CustomEvent("sniplex:netflix-time", {
            detail: { seconds: ms / 1000 },
          }),
        );
        return true;
      }
    } catch {}
    return false;
  };

  const attach = () => {
    try {
      const player = getApiPlayer();
      if (!player) return false;
      dispatchTime();
      player.addEventListener?.("currenttimechanged", dispatchTime);
      return true;
    } catch {
      return false;
    }
  };

  if (attach()) return;

  let tries = 0;
  const timer = setInterval(() => {
    tries += 1;
    if (attach() || tries > 80) clearInterval(timer);
  }, 1000);
})();
