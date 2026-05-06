import { ChatInput } from "./ChatInput";
import { ChatMessageList } from "./ChatMessageList";
import { LexiMarkIcon } from "./LexiMarkIcon";
import { LexiStarterPrompts } from "./LexiStarterPrompts";
import type { ChatMessageRow } from "../../lib/lexiApi";

type BubbleMsg = Pick<ChatMessageRow, "role" | "content">;

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  /** When set (and not toolbar “Chat”), shown as a rounded pill — the word in focus. */
  headerPill?: string | null;
  messages: BubbleMsg[];
  thinking: boolean;
  input: string;
  onInput: (v: string) => void;
  onSend: () => void;
  /** Disables only the Send button (typing stays enabled when false). */
  sendBusy: boolean;
  /** Disables the textarea (e.g. no session yet). */
  inputLocked: boolean;
  error: string | null;
  starterPrompts?: string[];
  onStarterPrompt?: (text: string) => void;
  inputPlaceholder?: string;
  /** Shown as a slim context strip above the composer (e.g. subtitle line). */
  composerContext?: string | null;
  onClearComposerContext?: () => void;
  /** Chrome extension: Google OAuth from the drawer (via background `chrome.identity`). */
  onGoogleSignIn?: () => void;
  googleSignInBusy?: boolean;
  /** Open Lexi web `/login` (magic link + Google) in a new tab. */
  onOpenWebSignIn?: () => void;
};

function looksLikeAuthError(error: string | null): boolean {
  if (!error?.trim()) return false;
  return /\bsign\s*in\b|\bsign\s*up\b|log\s*in|not authenticated|unauthor|jwt|oauth|session expired|must log|permission denied/i.test(
    error,
  );
}

export function LexiChatDrawer({
  open,
  onClose,
  title,
  headerPill,
  messages,
  thinking,
  input,
  onInput,
  onSend,
  sendBusy,
  inputLocked,
  error,
  starterPrompts = [],
  onStarterPrompt,
  inputPlaceholder,
  composerContext,
  onClearComposerContext,
  onGoogleSignIn,
  googleSignInBusy = false,
  onOpenWebSignIn,
}: Props) {
  const showInlineAuthHelp = Boolean(
    inputLocked &&
      onGoogleSignIn &&
      error &&
      looksLikeAuthError(error),
  );

  return (
    <>
      <aside
        className={`lexi-drawer ${open ? "lexi-open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lexi-drawer-title"
      >
        <header className="lexi-drawer-head">
          <div>
            <div id="lexi-drawer-title" className="lexi-drawer-title">
              <span className="lexi-drawer-title-mark" aria-hidden>
                <LexiMarkIcon />
              </span>
              {headerPill?.trim() ? (
                <span className="lexi-drawer-title-text lexi-drawer-title-text--with-pill">
                  <span className="lexi-drawer-name">Lexi</span>
                  <span className="lexi-drawer-title-pill" title={headerPill.trim()}>
                    {headerPill.trim()}
                  </span>
                </span>
              ) : (
                <span className="lexi-drawer-title-text">{title}</span>
              )}
            </div>
          </div>
          <button type="button" className="lexi-icon-btn" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>
        <ChatMessageList messages={messages} thinking={thinking} />
        <footer className="lexi-chat-foot">
          {showInlineAuthHelp ? (
            <div className="lexi-auth-notice" role="status" aria-live="polite">
              <p className="lexi-auth-notice-title">Sign in required</p>
              <p className="lexi-auth-notice-copy">
                Continue with Google here (quick), open the Lexi extension popup for email &
                password, or use the browser page for magic link + Google.
              </p>
              <button
                type="button"
                className="lexi-auth-google-btn"
                disabled={googleSignInBusy}
                onClick={onGoogleSignIn}
              >
                {googleSignInBusy ? "Connecting…" : "Continue with Google"}
              </button>
              {onOpenWebSignIn ? (
                <button
                  type="button"
                  className="lexi-auth-web-btn"
                  onClick={onOpenWebSignIn}
                >
                  Sign in in browser (magic link)
                </button>
              ) : null}
            </div>
          ) : null}
          {error ? <div className="lexi-chat-error">{error}</div> : null}
          <p className="lexi-chat-foot-hints" aria-hidden="true">
            <span>↑↓</span> suggestions · <span>Enter</span> send ·{" "}
            <span>Esc</span> close
          </p>
          {starterPrompts.length > 0 && onStarterPrompt ? (
            <LexiStarterPrompts
              prompts={starterPrompts}
              onPick={onStarterPrompt}
              disabled={sendBusy || inputLocked}
            />
          ) : null}
          <ChatInput
            value={input}
            onChange={onInput}
            onSend={onSend}
            sendBusy={sendBusy}
            inputLocked={inputLocked}
            placeholder={inputPlaceholder}
            contextLine={composerContext ?? undefined}
            onClearContext={onClearComposerContext}
          />
        </footer>
      </aside>
    </>
  );
}
