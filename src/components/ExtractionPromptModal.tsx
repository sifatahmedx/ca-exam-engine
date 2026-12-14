import { GeminiPromptPicker } from './GeminiPromptPicker';
import { ModalDialog } from './ModalDialog';

export interface ExtractionPromptModalProps {
  open: boolean;
  onClose: () => void;
}

export function ExtractionPromptModal({ open, onClose }: ExtractionPromptModalProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Gemini Exam Prompts"
      description="Have Google Gemini generate your Exam JSON from PDF using one of the two prompts below, then upload or paste that JSON in Add Exam."
      maxWidthClass="max-w-2xl"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6cbf]"
        >
          Close
        </button>
      }
    >
      <GeminiPromptPicker open={open} defaultShowPreview />
    </ModalDialog>
  );
}
