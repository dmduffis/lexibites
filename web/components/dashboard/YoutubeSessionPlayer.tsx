"use client";

import {
  loadYoutubeIframeApi,
  type YtPlayer,
} from "@/components/dashboard/youtubeIframeApi";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";

export type YoutubeSessionPlayerHandle = {
  /** Call from a click handler so the browser allows unmuted playback. */
  playSegment: (start: number, end: number) => void;
};

type Props = {
  videoId: string;
  title: string;
  initialStart: number;
  initialEnd: number;
};

function runSegment(p: YtPlayer, videoId: string, start: number, end: number) {
  p.loadVideoById({
    videoId,
    startSeconds: start,
    endSeconds: end,
  });
  p.unMute();
  p.setVolume(100);
  p.playVideo();
}

export const YoutubeSessionPlayer = forwardRef<
  YoutubeSessionPlayerHandle,
  Props
>(function YoutubeSessionPlayerInner(
  { videoId, title, initialStart, initialEnd },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YtPlayer | null>(null);
  const videoIdRef = useRef(videoId);
  videoIdRef.current = videoId;

  const readyRef = useRef(false);
  const pendingRef = useRef<{ start: number; end: number } | null>(null);
  const initialRef = useRef({ start: initialStart, end: initialEnd });
  initialRef.current = { start: initialStart, end: initialEnd };

  useImperativeHandle(ref, () => ({
    playSegment(start: number, end: number) {
      const p = playerRef.current;
      if (!p || !readyRef.current) {
        pendingRef.current = { start, end };
        return;
      }
      runSegment(p, videoIdRef.current, start, end);
    },
  }));

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    let created: YtPlayer | null = null;

    void loadYoutubeIframeApi().then(() => {
      if (cancelled || !host || !window.YT?.Player) return;

      created = new window.YT.Player(host, {
        videoId,
        width: "100%",
        height: "100%",
        playerVars: {
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onReady: (e) => {
            if (cancelled) return;
            const player = e.target;
            playerRef.current = player;
            readyRef.current = true;

            const pending = pendingRef.current;
            if (pending) {
              pendingRef.current = null;
              runSegment(player, videoIdRef.current, pending.start, pending.end);
              return;
            }

            const { start, end } = initialRef.current;
            player.cueVideoById({
              videoId: videoIdRef.current,
              startSeconds: start,
              endSeconds: end,
            });
          },
        },
      });
    });

    return () => {
      cancelled = true;
      readyRef.current = false;
      pendingRef.current = null;
      playerRef.current = null;
      try {
        created?.destroy();
      } catch {
        /* noop */
      }
      created = null;
    };
  }, [videoId]);

  return (
    <div className="relative aspect-video w-full max-h-[min(60vh,560px)] bg-pitch-black">
      <div ref={hostRef} className="absolute inset-0" title={title} />
    </div>
  );
});

YoutubeSessionPlayer.displayName = "YoutubeSessionPlayer";
