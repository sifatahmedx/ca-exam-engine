import logoCapsuleUrl from '../assets/logo-capsule.png';

export interface IcabBrandMarkProps {
  size?: 'xs' | 'sm' | 'md';
}

const CAPSULE_SIZE_CLASSES: Record<NonNullable<IcabBrandMarkProps['size']>, string> = {
  xs: 'h-5',
  sm: 'h-6',
  md: 'h-[26px] lg:h-8',
};

/**
 * CA Bangladesh Mock Test Platform header capsule logo wrapped with a
 * shine-only diagonal glass sweep matching the Leaderboard button animation.
 */
export function IcabBrandMark({ size = 'md' }: IcabBrandMarkProps) {
  return (
    <span className={`icab-brand-shine-pill shrink-0 ${CAPSULE_SIZE_CLASSES[size]}`}>
      <img
        src={logoCapsuleUrl}
        alt=""
        aria-hidden="true"
        className="block h-full w-auto select-none"
      />
    </span>
  );
}
