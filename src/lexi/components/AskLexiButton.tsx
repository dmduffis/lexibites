type Props = {
  onClick: () => void;
  disabled?: boolean;
  children?: React.ReactNode;
};

export function AskLexiButton({ onClick, disabled, children = "Ask Lexi" }: Props) {
  return (
    <button
      type="button"
      className="lexi-send"
      style={{
        background: "linear-gradient(180deg, #fb923c 0%, #ea580c 100%)",
      }}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
