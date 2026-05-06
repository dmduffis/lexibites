import { POST_LOGIN_NEXT_COOKIE } from "@/lib/postLoginRedirect";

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
  const nk = POST_LOGIN_NEXT_COOKIE;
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
    `var nk="${nk}";`,
    "try{",
    'var ex=sessionStorage.getItem(nk);',
    'if(!ex||!String(ex).trim()){',
    'var cs=(document.cookie||"").split("; ");',
    'for(var i=0;i<cs.length;i++){',
    'var ent=cs[i];',
    `if(ent.indexOf(nk+"=")===0){`,
    'var cv=decodeURIComponent(ent.substring(nk.length+1));',
    'if(cv&&cv.trim())sessionStorage.setItem(nk,cv.trim());',
    "break;",
    "}",
    "}",
    "}",
    "}catch(e1){}",
    'var bridge="/auth/hash-bridge";',
    'try{',
    'var nx2="";',
    'try{nx2=(sessionStorage.getItem(nk)||"").trim();}catch(e2){}',
    'if(nx2){bridge+="?next="+encodeURIComponent(nx2);}',
    "}catch(e3){}",
    "window.location.replace(bridge);",
    "}catch(e){}",
    "})();",
  ].join("");
}
