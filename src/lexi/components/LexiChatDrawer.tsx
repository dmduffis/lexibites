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
};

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
}: Props) {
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
