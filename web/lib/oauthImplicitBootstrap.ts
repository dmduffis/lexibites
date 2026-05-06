/**
 * Supabase often redirects to Site URL with `#access_token=…` (implicit).
 * `createBrowserClient` is PKCE-only and rejects that fragment; hydration runs too late.
 * This runs synchronously via `next/script` strategy `beforeInteractive`.
 */
export const LEXI_IMPLICIT_AT_KEY = "__lexi_implicit_at";
export const LEXI_IMPLICIT_RT_KEY = "__lexi_implicit_rt";

export function implicitOAuthBootstrapInlineScript(): string {
  const AT = LEXI_IMPLICIT_AT_KEY;
  const RT = LEXI_IMPLICIT_RT_KEY;
  return [
    "(function(){",
    "try{",
    'var p=window.location.pathname||"";',
    'if(p.indexOf("/auth/hash-bridge")!==-1)return;',
    'var q=window.location.search||"";',
    'if(q.indexOf("code=")!==-1)return;',
    'var h=(window.location.hash||"").replace(/^#/,"");',
    'if(!h||h.indexOf("access_token=")===-1)return;',
    "var hp=new URLSearchParams(h);",
    'if(hp.get("error"))return;',
    'var at=hp.get("access_token");',
    'var rt=hp.get("refresh_token");',
    "if(!at||!rt)return;",
    `sessionStorage.setItem("${AT}",at);`,
    `sessionStorage.setItem("${RT}",rt);`,
    'window.location.replace("/auth/hash-bridge");',
    "}catch(e){}",
    "})();",
  ].join("");
}
