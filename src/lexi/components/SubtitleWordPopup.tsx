/**
 * Presentational shell for the subtitle word panel (mirrors in-page menu content).
 * The live popup on watch pages is still rendered by `public/content.js`; this
 * component documents the contract for a future full React port.
 */
type Props = {
  word: string;
  translation?: string;
  contextSentence: string;
};

export function SubtitleWordPopup({ word, translation, contextSentence }: Props) {
  return (
    <section className="lexi-word-popup" aria-label="Word details">
      <strong>{word}</strong>
      {translation ? <p>{translation}</p> : null}
      <p>{contextSentence}</p>
    </section>
  );
}
