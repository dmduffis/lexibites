(() => {
  if (window.__sniplexNetflixTimeBridge) return;
  window.__sniplexNetflixTimeBridge = true;

  let overlayEnabled = false;
  const touchedTracks = new Set();
  const originalTrackModes = new WeakMap();
  let lastSubtitleKey = "";

  const normalizeLang = (value) =>
    String(value || "")
      .trim()
      .toLowerCase()
      .split(/[-_]/)[0];

  const normalizeSpaces = (value) =>
    String(value || "")
      .replace(/\r/g, "\n")
      .replace(/\u00a0/g, " ")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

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

  const getVideoElement = () => document.querySelector("video");

  const rememberTrackMode = (track) => {
    if (!track || originalTrackModes.has(track)) return;
    originalTrackModes.set(track, track.mode || "disabled");
    touchedTracks.add(track);
  };

  const restoreTouchedTracks = () => {
    for (const track of touchedTracks) {
      try {
        const mode = originalTrackModes.get(track);
        if (typeof mode === "string") track.mode = mode;
      } catch {}
    }
    touchedTracks.clear();
  };

  const readCueText = (cue) => {
    if (!cue) return "";
    if (typeof cue.text === "string") return cue.text;
    if (typeof cue.getCueAsHTML === "function") {
      try {
        return cue.getCueAsHTML()?.textContent || "";
      } catch {}
    }
    return "";
  };

  const getAudioLanguage = (player) => {
    try {
      const audioTrack =
        player?.getAudioTrack?.() ||
        player?.getCurrentAudioTrack?.() ||
        player?.getAudioTrackList?.()?.find?.((track) => track?.selected);
      return (
        audioTrack?.language ||
        audioTrack?.bcp47 ||
        audioTrack?.languageCode ||
        audioTrack?.lang ||
        ""
      );
    } catch {
      return "";
    }
  };

  const getSelectedSubtitleLanguage = (player) => {
    try {
      const track =
        player?.getTimedTextTrack?.() ||
        player?.getTextTrack?.() ||
        player?.getTextTrackList?.()?.find?.((item) => item?.selected);
      return (
        track?.language ||
        track?.bcp47 ||
        track?.languageCode ||
        track?.lang ||
        ""
      );
    } catch {
      return "";
    }
  };

  const scoreTrack = (track, audioLang, selectedLang) => {
    const kind = String(track?.kind || "").toLowerCase();
    const lang = normalizeLang(
      track?.language || track?.srclang || track?.label || track?.id,
    );
    let score = 0;
    if (kind === "subtitles" || kind === "captions") score += 20;
    if (track?.mode === "showing") score += 15;
    if (track?.mode === "hidden") score += 10;
    if (audioLang && lang === audioLang) score += 100;
    if (selectedLang && lang === selectedLang) score += 40;
    return score;
  };

  const getPreferredTextTrack = (player, video) => {
    const textTracks = Array.from(video?.textTracks || []);
    if (!textTracks.length) return null;

    const audioLang = normalizeLang(getAudioLanguage(player));
    const selectedLang = normalizeLang(getSelectedSubtitleLanguage(player));
    const subtitleTracks = textTracks.filter((track) => {
      const kind = String(track?.kind || "").toLowerCase();
      return kind === "subtitles" || kind === "captions";
    });
    const candidates = subtitleTracks.length ? subtitleTracks : textTracks;

    let best = null;
    let bestScore = -Infinity;
    for (const track of candidates) {
      const score = scoreTrack(track, audioLang, selectedLang);
      if (score > bestScore) {
        best = track;
        bestScore = score;
      }
    }

    return best;
  };

  const ensureTrackActive = (track) => {
    if (!track || !overlayEnabled) return;
    try {
      if (track.mode === "disabled") {
        rememberTrackMode(track);
        track.mode = "hidden";
      }
    } catch {}
  };

  const getSubtitlePayload = (player) => {
    const video = getVideoElement();
    if (!video) return null;

    const track = getPreferredTextTrack(player, video);
    if (!track) return null;

    ensureTrackActive(track);

    let cues = [];
    try {
      cues = Array.from(track.activeCues || []);
    } catch {}

    const cueLines = cues
      .flatMap((cue) => normalizeSpaces(readCueText(cue)).split(/\n+/))
      .map((line) => normalizeSpaces(line))
      .filter(Boolean);

    const uniqueLines = cueLines.filter(
      (line, index) => cueLines.indexOf(line) === index,
    );
    const text = uniqueLines.join("\n");
    const cueStarts = cues
      .map((cue) => cue?.startTime)
      .filter((value) => typeof value === "number" && !Number.isNaN(value));
    const cueEnds = cues
      .map((cue) => cue?.endTime)
      .filter((value) => typeof value === "number" && !Number.isNaN(value));

    return {
      text,
      lines: uniqueLines,
      subtitleLanguage:
        track.language || track.srclang || track.label || track.id || "",
      audioLanguage: getAudioLanguage(player),
      tStart: cueStarts.length ? Math.min(...cueStarts) : null,
      tEnd: cueEnds.length ? Math.max(...cueEnds) : null,
    };
  };

  const dispatchSubtitleState = (player, seconds) => {
    const payload = getSubtitlePayload(player) || {
      text: "",
      lines: [],
      subtitleLanguage: "",
      audioLanguage: getAudioLanguage(player),
      tStart: null,
      tEnd: null,
    };
    const subtitleKey = JSON.stringify([
      payload.text,
      payload.subtitleLanguage,
      payload.audioLanguage,
      payload.tStart,
      payload.tEnd,
      overlayEnabled,
    ]);
    if (subtitleKey === lastSubtitleKey) return;
    lastSubtitleKey = subtitleKey;

    window.dispatchEvent(
      new CustomEvent("sniplex:netflix-subtitles", {
        detail: {
          ...payload,
          t: typeof seconds === "number" ? seconds : null,
        },
      }),
    );
  };

  const dispatchTime = () => {
    try {
      const player = getApiPlayer();
      const ms = player?.getCurrentTime?.();
      if (typeof ms === "number" && !Number.isNaN(ms)) {
        const seconds = ms / 1000;
        window.dispatchEvent(
          new CustomEvent("sniplex:netflix-time", {
            detail: { seconds },
          }),
        );
        dispatchSubtitleState(player, seconds);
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

  window.addEventListener("sniplex:netflix-overlay-settings", (event) => {
    overlayEnabled = !!event.detail?.enabled;
    if (!overlayEnabled) restoreTouchedTracks();
    dispatchTime();
  });
})();
