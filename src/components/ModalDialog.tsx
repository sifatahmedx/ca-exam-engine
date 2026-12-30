import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  maxWidthClass?: string;
  children: ReactNode;
  footer?: ReactNode;
  dismissOnBackdrop?: boolean;
}

function restoreFocusIfNeeded(
  target: HTMLElement | null,
  dialog?: HTMLDialogElement | null,
): void {
  if (!target || !target.isConnected || typeof target.focus !== 'function') return;
  const active = document.activeElement;
  if (
    !active ||
    active === document.body ||
    active === document.documentElement ||
    (dialog ? dialog.contains(active) : false)
  ) {
    try {
      target.focus({ preventScroll: true });
    } catch {
      target.focus();
    }
  }
}

/**
 * Accessible native <dialog> modal wrapper.
 * Uses showModal() in real browsers with a safe fallback for jsdom test environments,
 * cleanly calls dialog.close() on open->false transitions, and restores keyboard focus
 * back to the triggering element on close.
 */
export function ModalDialog({
  open,
  onClose,
  title,
  description,
  maxWidthClass = 'max-w-lg',
  children,
  footer,
  dismissOnBackdrop = true,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const closingProgrammaticallyRef = useRef(false);
  const pressedOutsideRef = useRef(false);
  const openRef = useRef(open);
  openRef.current = open;
  const titleId = useId();
  const descriptionId = useId();

  // Capture trigger element before commit mounts any [autoFocus] child inside the dialog.
  if (open && !previousFocusRef.current && typeof document !== 'undefined') {
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      active !== document.body &&
      !dialogRef.current?.contains(active)
    ) {
      previousFocusRef.current = active;
    }
  }

  useLayoutEffect(() => {
    if (!open) {
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      restoreFocusIfNeeded(prev);
      return;
    }

    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') {
        try {
          dialog.showModal();
        } catch {
          dialog.setAttribute('open', '');
        }
      } else {
        dialog.setAttribute('open', '');
      }
    }

    return () => {
      closingProgrammaticallyRef.current = true;
      try {
        if (dialog.open) {
          if (typeof dialog.close === 'function') {
            dialog.close();
          } else {
            dialog.removeAttribute('open');
          }
        }
      } finally {
        closingProgrammaticallyRef.current = false;
      }

      restoreFocusIfNeeded(previousFocusRef.current, dialog);
    };
  }, [open]);

  if (!open) {
    return null;
  }

  const isPointerOutside = (e: React.PointerEvent<HTMLDialogElement>): boolean => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const rect = dialog.getBoundingClientRect();
    // In jsdom getBoundingClientRect returns all zeros; never auto-dismiss on synthetic 0x0 rect.
    if (rect.width === 0 && rect.height === 0) return false;
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        const dialog = dialogRef.current;
        if (openRef.current && !closingProgrammaticallyRef.current && (!dialog || !dialog.open)) {
          onClose();
        }
      }}
      onPointerDown={(e) => {
        if (!dismissOnBackdrop) return;
        pressedOutsideRef.current = isPointerOutside(e);
      }}
      onPointerUp={(e) => {
        if (!dismissOnBackdrop) return;
        if (pressedOutsideRef.current && isPointerOutside(e)) {
          onClose();
        }
        pressedOutsideRef.current = false;
      }}
      className={`m-auto w-[calc(100%-2rem)] ${maxWidthClass} rounded-xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl`}
    >
      <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 id={titleId} className="text-base font-semibold text-slate-900 leading-snug">
            {title}
          </h2>
          {description && (
            <p id={descriptionId} className="mt-1 text-sm text-slate-600 leading-normal">
              {description}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6cbf]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>

      {footer && (
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 rounded-b-xl">
          {footer}
        </div>
      )}
    </dialog>
  );
}
