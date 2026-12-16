import { boldParts } from '../changelog';

/** Text with its **bold** words set in bold, as the changelog and the guide are written. */
export function BoldText({ text }: { text: string }) {
  return (
    <>
      {boldParts(text).map((p, i) =>
        p.bold ? (
          <strong key={i} className="font-extrabold">
            {p.text}
          </strong>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}
