import { IcabBrandMark } from './IcabBrandMark';

export interface AppFooterProps {
  maxWidthClass?: string;
  onOpenGuide?: () => void;
}

/**
 * Institutional ICAB blue footer crediting the original skeleton author
 * and current maintainer with links to their GitHub profiles.
 */
export function AppFooter({
  maxWidthClass = 'max-w-6xl',
  onOpenGuide,
}: AppFooterProps) {
  return (
    <footer className="icab-blue-ribbon mt-auto border-t-[3px] border-[#9E0B0F] text-xs text-white/85 shadow-[0_-2px_10px_rgba(0,45,78,0.12)]">
      <div
        className={`mx-auto flex flex-col items-center gap-2 px-4 py-4 text-center sm:px-6 md:flex-row md:justify-between md:text-left ${maxWidthClass}`}
      >
        <span className="group inline-flex items-center gap-2 font-medium text-white/95">
          <IcabBrandMark variant="circle" size="xs" />
          <strong className="font-semibold text-white">CA Exam Engine</strong>{' '}
          <span className="text-white/75">
            · Mock Test Platform · Not affiliated with ICAB
          </span>
        </span>
        <p className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-white/80 md:justify-end">
          <a
            href="/guide/"
            onClick={(e) => {
              if (
                onOpenGuide &&
                e.button === 0 &&
                !e.metaKey &&
                !e.ctrlKey &&
                !e.shiftKey &&
                !e.altKey
              ) {
                e.preventDefault();
                onOpenGuide();
              }
            }}
            className="font-semibold text-white underline decoration-white/40 underline-offset-4 transition-colors duration-150 hover:text-[#d8f1ff] hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Exam Guides &amp; FAQ
          </a>
          <span aria-hidden="true" className="text-white/50">
            ·
          </span>
          <span>Skeleton by</span>
          <a
            href="https://github.com/siyam-eng"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-white underline decoration-white/40 underline-offset-4 transition-colors duration-150 hover:text-[#d8f1ff] hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Siyam Ahmed
          </a>
          <span aria-hidden="true" className="text-white/50">
            ·
          </span>
          <span>Managed by</span>
          <a
            href="https://github.com/sifatahmedx"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-white underline decoration-white/40 underline-offset-4 transition-colors duration-150 hover:text-[#d8f1ff] hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Sifat Ahmed
          </a>
        </p>
      </div>
    </footer>
  );
}
