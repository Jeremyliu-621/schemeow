// The schemeow logo: a kaomoji cat. Lines are left-aligned so small font-width differences
// between systems don't break it. Japanese-capable monospace fonts first, for the classic look.

export const CAT = ['\u3000 ／l、', '（ﾟ､ ｡ ７', '\u3000l、 ~ヽ', '\u3000じしf_, )ノ'];

export const CAT_FONT = `'MS Gothic','Osaka-Mono','Noto Sans Mono CJK JP','Hiragino Kaku Gothic ProN','Yu Gothic',ui-monospace,monospace`;

export default function CatMark({ size = 7, className = '' }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block whitespace-pre select-none ${className}`}
      style={{ fontFamily: CAT_FONT, fontSize: size, lineHeight: 1.12, letterSpacing: 0 }}
    >
      {CAT.join('\n')}
    </span>
  );
}

export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2 text-[15px] font-semibold tracking-tight ${className}`}>
      <CatMark size={9} className="text-ink" />
      schemeow
    </span>
  );
}
