export interface IcabBrandMarkProps {
  size?: 'xs' | 'sm' | 'md';
}

const CAPSULE_SIZE_CLASSES: Record<NonNullable<IcabBrandMarkProps['size']>, string> = {
  xs: 'h-5',
  sm: 'h-6',
  md: 'h-[26px] lg:h-8',
};

const LOGO_CAPSULE_SRC = `${import.meta.env.BASE_URL}logo-capsule.png`;

/**
 * CA Bangladesh Mock Test Platform header capsule logo wrapped with a
 * shine-only diagonal glass sweep matching the Leaderboard button animation.
 */
export function IcabBrandMark({ size = 'md' }: IcabBrandMarkProps) {
  return (
    <span className={`icab-brand-shine-pill shrink-0 ${CAPSULE_SIZE_CLASSES[size]}`}>
      <img
        src={LOGO_CAPSULE_SRC}
        alt=""
        aria-hidden="true"
        width={846}
        height={249}
        className="block h-full w-auto select-none"
      />
    </span>
  );
}
