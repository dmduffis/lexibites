"use client";

import { createClient } from "@/lib/supabase/client";
import {
  clearPostLoginNext,
  readPostLoginNext,
} from "@/lib/postLoginNextClient";
import {
  LEXI_IMPLICIT_AT_KEY,
  LEXI_IMPLICIT_RT_KEY,
} from "@/lib/oauthImplicitBootstrap";
import {
  resolvePostLoginRedirectUrl,
  sanitizePostLoginNextParam,
} from "@/lib/postLoginRedirect";
import { useEffect, useState } from "react";

export default function OAuthHashBridgePage() {
  const [message, setMessage] = useState("Finishing sign-in…");

  useEffect(() => {
    void (async () => {
      let at: string | null = null;
      let rt: string | null = null;
      try {
        at = sessionStorage.getItem(LEXI_IMPLICIT_AT_KEY);
        rt = sessionStorage.getItem(LEXI_IMPLICIT_RT_KEY);
        sessionStorage.removeItem(LEXI_IMPLICIT_AT_KEY);
        sessionStorage.removeItem(LEXI_IMPLICIT_RT_KEY);
      } catch {
        /* ignore */
      }

      if (!at || !rt) {
        window.location.replace("/login");
        return;
      }

      const main = createClient();
      const { error } = await main.auth.setSession({
        access_token: at,
        refresh_token: rt,
      });

      if (error) {
        setMessage(error.message);
        return;
      }

      const nextQuery =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("next")
          : null;
      const rawStored = readPostLoginNext(nextQuery);
      clearPostLoginNext();

      const nextParam = rawStored
        ? sanitizePostLoginNextParam(rawStored)
        : null;
      const target = resolvePostLoginRedirectUrl(
        nextParam,
        window.location.origin,
      );
      window.location.replace(target);
    })();
  }, []);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center bg-light-linen px-6">
      <p className="text-[16px] leading-[1.4] text-pitch-black">{message}</p>
    </div>
  );
}
