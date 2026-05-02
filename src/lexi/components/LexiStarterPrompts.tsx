type Props = {
  prompts: string[];
  onPick: (text: string) => void;
  disabled?: boolean;
};

export function LexiStarterPrompts({ prompts, onPick, disabled }: Props) {
  if (!prompts.length) return null;
  return (
    <div className="lexi-starter-card" role="group" aria-label="Suggested prompts">
      <div className="lexi-starter-card-inner">
        {prompts.map((text) => (
          <button
            key={text}
            type="button"
            className="lexi-starter-row"
            disabled={disabled}
            onClick={() => onPick(text)}
          >
            <span className="lexi-starter-chevron" aria-hidden>
              ›
            </span>
            <span className="lexi-starter-label">{text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
