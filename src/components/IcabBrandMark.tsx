import icabLogoDarkUrl from '../assets/icab-logo-dark.svg';

export interface IcabBrandMarkProps {
  size?: 'sm' | 'md';
}

/**
 * Official ICAB logo SVG in transparent dark-header styling (white lettering
 * with the signature ICAB red crest emblem) so it sits cleanly directly on
 * ICAB blue and red header banners without a white rectangular plaque.
 */
export function IcabBrandMark({ size = 'md' }: IcabBrandMarkProps) {
  const isSmall = size === 'sm';

  return (
    <img
      src={icabLogoDarkUrl}
      alt=""
      aria-hidden="true"
      className={
        isSmall
          ? 'block h-8 w-auto shrink-0 select-none'
          : 'block h-11 w-auto shrink-0 select-none'
      }
    />
  );
}
