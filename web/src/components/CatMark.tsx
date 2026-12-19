/* eslint-disable @next/next/no-img-element */
// The schemeow logo: the kaomoji cat, cut from the original picture.
// `head` is just the ear and face, for small sizes; the full cat is for big moments.

export default function CatMark({ size, head = false, meow = false, className = '' }: { size?: number; head?: boolean; meow?: boolean; className?: string }) {
  const src = head ? '/cat-head.png' : meow ? '/cat-meow.png' : '/cat.png';
  return <img src={src} alt="" aria-hidden height={size} style={size ? { height: size, width: 'auto' } : undefined} className={`inline-block shrink-0 select-none ${className}`} draggable={false} />;
}
