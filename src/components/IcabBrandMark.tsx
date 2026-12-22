import logoHeaderWhiteUrl from '../assets/logo-header-white.png';

export interface IcabBrandMarkProps {
  size?: 'sm' | 'md';
}

/**
 * CA Bangladesh Mock Test Platform header logo in transparent dark-header styling
 * (crisp white lettering and divider with the crimson square crest untouched) so it
 * sits directly on blue header banners without a white plaque or CSS invert filters.
 */
export function IcabBrandMark({ size = 'md' }: IcabBrandMarkProps) {
  const isSmall = size === 'sm';

  return (
    <img
      src={logoHeaderWhiteUrl}
      alt=""
      aria-hidden="true"
      className={
        isSmall
          ? 'block h-7 w-auto shrink-0 select-none'
          : 'block h-9 w-auto shrink-0 select-none'
      }
    />
  );
}
