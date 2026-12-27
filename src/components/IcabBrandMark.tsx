import caCircleIconUrl from '../assets/ca-circle-icon.png';
import logoCapsuleUrl from '../assets/logo-capsule.png';

export interface IcabBrandMarkProps {
  variant?: 'capsule' | 'circle';
  size?: 'xs' | 'sm' | 'md';
}

const CIRCLE_SIZE_CLASSES: Record<NonNullable<IcabBrandMarkProps['size']>, string> = {
  xs: 'h-6 w-6',
  sm: 'h-8 w-8',
  md: 'h-9 w-9',
};

const CAPSULE_SIZE_CLASSES: Record<NonNullable<IcabBrandMarkProps['size']>, string> = {
  xs: 'h-6',
  sm: 'h-7',
  md: 'h-7 lg:h-9',
};

/**
 * CA Bangladesh Mock Test Platform brand mark featuring the Elevated Sky Glass
 * capsule logo (header) and crimson circle "CA" icon (exam navbar / footer),
 * each wrapped with a clipped diagonal glass sheen on hover/focus.
 */
export function IcabBrandMark({
  variant = 'capsule',
  size = 'md',
}: IcabBrandMarkProps) {
  if (variant === 'circle') {
    return (
      <span className={`icab-brand-shine-circle shrink-0 ${CIRCLE_SIZE_CLASSES[size]}`}>
        <img
          src={caCircleIconUrl}
          alt=""
          aria-hidden="true"
          className="block h-full w-full select-none object-cover"
        />
      </span>
    );
  }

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
