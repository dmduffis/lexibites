type Props = {
  onClick: () => void;
  disabled?: boolean;
  children?: React.ReactNode;
};

/** Presentational — primary save action styling for reuse */
export function SaveWordButton({ onClick, disabled, children = "Save Word" }: Props) {
  return (
    <button type="button" className="lexi-send" disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}
