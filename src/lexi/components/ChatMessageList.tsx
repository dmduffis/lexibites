import { useEffect, useRef } from "react";
import type { ChatMessageRow } from "../../lib/lexiApi";
import { TypingIndicator } from "./TypingIndicator";

type Props = {
  messages: Pick<ChatMessageRow, "role" | "content">[];
  thinking?: boolean;
};

export function ChatMessageList({ messages, thinking }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, thinking]);

  return (
    <div className="lexi-msg-list">
      {messages.length === 0 && !thinking ? (
        <p className="lexi-empty-hint">Your conversation with Lexi will show here.</p>
      ) : null}
      {messages.map((m, i) => (
        <div
          key={`${m.role}-${i}-${m.content.slice(0, 12)}`}
          className={
            m.role === "user" ? "lexi-bubble lexi-bubble-user" : "lexi-bubble lexi-bubble-assistant"
          }
        >
          {m.role === "assistant" ? (
            <div className="lexi-bubble-meta">Lexi</div>
          ) : null}
          {m.content}
        </div>
      ))}
      {thinking ? <TypingIndicator /> : null}
      <div ref={bottomRef} />
    </div>
  );
}
