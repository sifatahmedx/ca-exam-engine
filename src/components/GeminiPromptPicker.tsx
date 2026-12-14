import { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy } from 'lucide-react';
import {
  EXTRACTION_PROMPT_AI_ANSWERS,
  EXTRACTION_PROMPT_WITH_ANSWERS,
} from '../data/extractionPrompt';

export type GeminiPromptMode = 'ai-answers' | 'with-answers';

export interface GeminiPromptPickerProps {
  open?: boolean;
  defaultShowPreview?: boolean;
  compact?: boolean;
}

const PROMPT_OPTIONS: readonly {
  id: GeminiPromptMode;
  title: string;
  subtitle: string;
  badge: string;
  prompt: string;
}[] = [
  {
    id: 'ai-answers',
    title: 'Question Paper Only',
    subtitle: 'Gemini solves the paper and generates the answers.',
    badge: 'AI Answers',
    prompt: EXTRACTION_PROMPT_AI_ANSWERS,
  },
  {
    id: 'with-answers',
    title: 'Question Paper + Answer Sheet',
    subtitle: 'Attach both (or a marked paper) — Gemini uses your official answers.',
    badge: 'Official Answers',
    prompt: EXTRACTION_PROMPT_WITH_ANSWERS,
  },
];

/**
 * Simple 2-option Google Gemini prompt picker with one-click copy and optional preview.
 */
export function GeminiPromptPicker({
  open = true,
  defaultShowPreview = false,
  compact = false,
}: GeminiPromptPickerProps) {
  const [selectedMode, setSelectedMode] = useState<GeminiPromptMode>('ai-answers');
  const [showPreview, setShowPreview] = useState(defaultShowPreview);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  useEffect(() => {
    if (!open) {
      setCopied(false);
      setCopyFailed(false);
      setShowPreview(defaultShowPreview);
    }
  }, [open, defaultShowPreview]);

  const activeOption =
    PROMPT_OPTIONS.find((opt) => opt.id === selectedMode) ?? PROMPT_OPTIONS[0];

  async function handleCopy() {
    setCopyFailed(false);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(activeOption.prompt);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = activeOption.prompt;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (!ok) throw new Error('Copy command rejected');
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopyFailed(true);
    }
  }

  return (
    <div className="space-y-2.5">
      {/* Prompt Mode Selector */}
      <div
        role="group"
        aria-label="Choose Gemini prompt type"
        className="grid gap-2 sm:grid-cols-2"
      >
        {PROMPT_OPTIONS.map((option) => {
          const isSelected = option.id === selectedMode;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                setSelectedMode(option.id);
                setCopied(false);
                setCopyFailed(false);
              }}
              className={`flex flex-col items-start rounded-lg border p-3 text-left transition-all ${
                isSelected
                  ? 'border-[#00629E] bg-[#F1F7FB] ring-1 ring-[#00629E]/30'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/80'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span
                  className={`text-xs font-semibold sm:text-[13px] ${
                    isSelected ? 'text-[#004F81]' : 'text-slate-900'
                  }`}
                >
                  {option.title}
                </span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    option.id === 'ai-answers'
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-sky-100 text-[#004F81]'
                  }`}
                >
                  {option.badge}
                </span>
              </div>
              <span className="mt-1 text-[11px] leading-snug text-slate-600">
                {option.subtitle}
              </span>
            </button>
          );
        })}
      </div>

      {/* Copy & Preview Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#00629E] px-4 py-1.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#004F81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629E]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Prompt
              </>
            )}
          </button>

          <button
            type="button"
            aria-expanded={showPreview}
            onClick={() => setShowPreview((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629E]"
          >
            {showPreview ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                Hide prompt
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                Show prompt
              </>
            )}
          </button>
        </div>

        {copyFailed && (
          <span className="text-xs font-medium text-rose-600">
            Clipboard blocked — click Show prompt to copy manually.
          </span>
        )}
      </div>

      {showPreview && (
        <pre
          className={`whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-800 select-all ${
            compact ? 'max-h-56 overflow-y-auto' : ''
          }`}
        >
          {activeOption.prompt}
        </pre>
      )}
    </div>
  );
}
