import { useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Upload,
  User,
  X,
} from 'lucide-react';
import { parseExamJson } from '../domain/parser';
import type { Exam, ValidationIssue } from '../domain/types';
import {
  loadSavedStudentName,
  normalizeStudentName,
  saveStudentName,
} from '../storage/leaderboard';
import { GeminiPromptPicker } from './GeminiPromptPicker';
import { ModalDialog } from './ModalDialog';

export interface AddExamModalProps {
  open: boolean;
  onClose: () => void;
  onImportExam: (exam: Exam, addedBy: string) => Promise<void> | void;
}

export function AddExamModal({ open, onClose, onImportExam }: AddExamModalProps) {
  const [loaderMode, setLoaderMode] = useState<'paste' | 'file'>('paste');
  const [uploaderName, setUploaderName] = useState(() =>
    open ? loadSavedStudentName() : '',
  );
  const [nameError, setNameError] = useState<string | null>(null);
  const [rawJson, setRawJson] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [validationIssues, setValidationIssues] = useState<ValidationIssue[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploaderInputRef = useRef<HTMLInputElement | null>(null);
  const pasteTabRef = useRef<HTMLButtonElement | null>(null);
  const fileTabRef = useRef<HTMLButtonElement | null>(null);
  const uploaderNameId = useId();
  const pasteTextareaId = useId();
  const instructionsPanelId = useId();

  useEffect(() => {
    if (open) {
      setUploaderName(loadSavedStudentName());
      setNameError(null);
    } else {
      setLoaderMode('paste');
      setRawJson('');
      setIsDragging(false);
      setIsSaving(false);
      setShowInstructions(false);
      setNameError(null);
      setValidationIssues([]);
    }
  }, [open]);

  function requireUploaderName(): string | null {
    const normalized = normalizeStudentName(uploaderName);
    if (!normalized) {
      setNameError('Please enter your name so it can be assigned to this exam.');
      uploaderInputRef.current?.focus();
      return null;
    }
    setNameError(null);
    return normalized;
  }

  async function importValidExam(exam: Exam, addedBy: string) {
    setIsSaving(true);
    setValidationIssues([]);
    saveStudentName(addedBy);
    try {
      await onImportExam(exam, addedBy);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleParseRawJson() {
    if (isSaving) return;
    const addedBy = requireUploaderName();
    if (!addedBy) return;
    const result = parseExamJson(rawJson);
    if (result.ok) {
      await importValidExam(result.exam, addedBy);
    } else {
      setValidationIssues(result.issues);
    }
  }

  async function handleFile(file: File | null | undefined) {
    if (isSaving) return;
    if (!file) return;
    const addedBy = requireUploaderName();
    if (!addedBy) return;
    setValidationIssues([]);
    try {
      const text = await file.text();
      const result = parseExamJson(text);
      if (result.ok) {
        await importValidExam(result.exam, addedBy);
      } else {
        setValidationIssues(result.issues);
      }
    } catch (error) {
      setValidationIssues([
        {
          path: 'file',
          message:
            error instanceof Error
              ? `Could not read file: ${error.message}`
              : 'Could not read the selected file.',
        },
      ]);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Add Exam"
      description="First have Google Gemini prepare your exam using a prompt below, then paste or upload Gemini's reply here so the website can add it."
      maxWidthClass="max-w-2xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6cbf]"
          >
            Cancel
          </button>
          {loaderMode === 'paste' && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleParseRawJson()}
              className="icab-btn-dynamic icab-glass-blue rounded-full px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629E]"
            >
              {isSaving ? 'Adding…' : 'Add Exam'}
            </button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        {/* Validation Error Alert */}
        {validationIssues.length > 0 && (
          <section
            role="alert"
            aria-label="Exam validation errors"
            className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-rose-900"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-sm font-semibold text-rose-900">
                    Could not load Exam ({validationIssues.length}{' '}
                    {validationIssues.length === 1 ? 'issue' : 'issues'})
                  </h3>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-rose-800">
                    {validationIssues.map((issue, idx) => (
                      <li key={`${issue.path}-${idx}`}>
                        <span className="font-mono text-xs font-medium text-rose-900">
                          {issue.path}
                        </span>
                        {': '}
                        {issue.message}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setValidationIssues([])}
                aria-label="Dismiss validation errors"
                className="rounded-md p-1 text-rose-600 hover:bg-rose-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}

        {/* Author Attribution (shared exam owner name) */}
        <div className="space-y-1.5 rounded-xl border border-[#b8d4e0] bg-[#f4f8fa] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor={uploaderNameId}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#004F81]"
            >
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Your Name <span className="text-rose-600">*</span>
              </span>
            </label>
            <span className="text-[11px] text-slate-600">
              Displayed as &ldquo;Added by &lt;Name&gt;&rdquo; on Cloudflare
            </span>
          </div>
          <input
            ref={uploaderInputRef}
            id={uploaderNameId}
            type="text"
            required
            maxLength={40}
            value={uploaderName}
            onChange={(e) => {
              setUploaderName(e.target.value);
              if (nameError && e.target.value.trim().length > 0) {
                setNameError(null);
              }
            }}
            placeholder="e.g. Sifat Ahmed"
            aria-invalid={Boolean(nameError)}
            className={`w-full rounded-lg border bg-white px-3 py-2 text-base font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 sm:text-sm ${
              nameError
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                : 'border-slate-300 focus:border-[#00629E] focus:ring-[#00629E]/20'
            }`}
          />
          {nameError && (
            <p role="alert" className="text-xs font-medium text-rose-700">
              {nameError}
            </p>
          )}
        </div>

        {/* Step 1: Copy prompt for Google Gemini */}
        <section
          aria-label="Step 1: Copy prompt for Google Gemini"
          className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#004F81]">
              Step 1 · Copy a prompt for Google Gemini
            </h3>
            <button
              type="button"
              aria-expanded={showInstructions}
              aria-controls={instructionsPanelId}
              onClick={() => setShowInstructions((prev) => !prev)}
              className="icab-btn-dynamic icab-glass-info inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-[#004F81] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629E]"
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>How it works</span>
              {showInstructions ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>

          {showInstructions && (
            <div
              id={instructionsPanelId}
              className="icab-glass-info-panel space-y-2 rounded-xl p-3.5 text-xs leading-relaxed text-slate-700"
            >
              <p className="font-semibold text-[#004F81]">
                Quick guide: Making to uploading JSON
              </p>
              <ol className="list-decimal space-y-1.5 pl-4">
                <li>
                  <span className="font-semibold text-slate-900">Copy a prompt:</span>{' '}
                  Pick <span className="font-medium">Without Answers</span> (Gemini solves)
                  or <span className="font-medium">With Answers</span> (uses your key) and
                  click <span className="font-medium">Copy Prompt</span>.
                </li>
                <li>
                  <span className="font-semibold text-slate-900">
                    Upload in Google Gemini:
                  </span>{' '}
                  Attach an ICAB exam PDF or any{' '}
                  <span className="font-medium">ICAEW / Kaplan / BPP question bank</span>
                  , paste the prompt, and send.
                </li>
                <li>
                  <span className="font-semibold text-slate-900">
                    Auto-builds ICAB 2025 exam:
                  </span>{' '}
                  For question banks, it automatically picks moderately hard-to-complex
                  questions, follows ICAB Syllabus 2025 topic weights, excludes non-ICAB
                  topics, and localizes to Tk./BD &amp; IAS/IFRS without changing source
                  numbers.
                </li>
                <li>
                  <span className="font-semibold text-slate-900">Add JSON here:</span>{' '}
                  Enter your name above, paste Gemini&apos;s JSON reply under{' '}
                  <span className="font-medium">Paste from Gemini</span> (or save as{' '}
                  <code className="font-mono text-[11px]">.json</code> and use{' '}
                  <span className="font-medium">Upload File</span>), then click{' '}
                  <span className="font-medium">Add Exam</span>.
                </li>
              </ol>
            </div>
          )}

          <GeminiPromptPicker open={open} compact />
        </section>

        {/* Step 2: Paste or upload Gemini's reply */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Step 2 · Add Gemini&apos;s reply
            </h3>

            {/* Mode Switcher */}
            <div
              role="tablist"
              aria-label="Custom Exam input mode"
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'End') {
                  e.preventDefault();
                  setLoaderMode('file');
                  fileTabRef.current?.focus();
                } else if (e.key === 'ArrowLeft' || e.key === 'Home') {
                  e.preventDefault();
                  setLoaderMode('paste');
                  pasteTabRef.current?.focus();
                }
              }}
              className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5"
            >
              <button
                ref={pasteTabRef}
                type="button"
                role="tab"
                tabIndex={loaderMode === 'paste' ? 0 : -1}
                aria-selected={loaderMode === 'paste'}
                onClick={() => setLoaderMode('paste')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629E] ${
                  loaderMode === 'paste'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Paste from Gemini
              </button>
              <button
                ref={fileTabRef}
                type="button"
                role="tab"
                tabIndex={loaderMode === 'file' ? 0 : -1}
                aria-selected={loaderMode === 'file'}
                onClick={() => setLoaderMode('file')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629E] ${
                  loaderMode === 'file'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Upload File
              </button>
            </div>
          </div>

          {loaderMode === 'paste' ? (
            <div className="space-y-2">
              <label htmlFor={pasteTextareaId} className="sr-only">
                Paste Gemini&apos;s reply
              </label>
              <textarea
                id={pasteTextareaId}
                rows={7}
                value={rawJson}
                onChange={(e) => setRawJson(e.target.value)}
                placeholder="Paste what Google Gemini gave you here..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50/60 p-3 font-mono text-base leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#00629E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00629E]/20 sm:text-sm"
              />
              <p className="text-xs text-slate-500">
                Paste Gemini&apos;s full reply as-is — extra formatting is cleaned up
                automatically.
              </p>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (isSaving) return;
                const file = e.dataTransfer.files?.[0];
                void handleFile(file);
              }}
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-7 text-center transition-colors ${
                isDragging
                  ? 'border-[#00629E] bg-[#e7f3f5]/60'
                  : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
              }`}
            >
              <Upload className="h-7 w-7 text-slate-400" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-slate-800">
                Drop your exam file here
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Or choose a saved file from your device
              </p>
              <input
                ref={fileInputRef}
                type="file"
                disabled={isSaving}
                accept=".json,application/json"
                aria-label="Choose Exam JSON file"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  void handleFile(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                disabled={isSaving}
                onClick={() => fileInputRef.current?.click()}
                className="mt-3.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00629E]"
              >
                {isSaving ? 'Adding…' : 'Choose File'}
              </button>
            </div>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
