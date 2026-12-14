export interface AppFooterProps {
  maxWidthClass?: string;
}

/**
 * Institutional ICAB blue footer crediting the original skeleton author
 * and current maintainer with links to their GitHub profiles.
 */
export function AppFooter({ maxWidthClass = 'max-w-6xl' }: AppFooterProps) {
  return (
    <footer className="icab-blue-ribbon mt-auto border-t-[3px] border-[#9E0B0F] text-xs text-white/85 shadow-[0_-2px_10px_rgba(0,45,78,0.12)]">
      <div
        className={`mx-auto flex flex-wrap items-center justify-between gap-2 px-4 py-4 sm:px-6 ${maxWidthClass}`}
      >
        <span className="font-medium text-white/95">
          <strong className="font-semibold text-white">CA Exam Engine</strong>{' '}
          <span className="text-white/75">· ICAB Certificate Level Practice</span>
        </span>
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-white/80">
          <span>Built on skeleton by</span>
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
