---
status: accepted
---

# Structured JSON Financial Tables and discriminated-union Question schema

We represent accounting schedules using a structured JSON `FinancialTable` schema (`columns`, `numericColumns`, and typed rows with `kind: 'heading' | 'line' | 'subtotal' | 'total'` and `indent`) and model Questions as a six-variant discriminated union (`'single-choice' | 'multiple-response' | 'multi-part' | 'select-blank' | 'numeric' | 'scenario'`), while preserving ADR-0003's XSS-safe custom inline markup (`**bold**`, `*italic*`, `__underline__`, `\n`) for prose cells and prompts.

## Considered Options

- **Markdown pipe tables or raw HTML `<table>` markup inside question text**: Breaks ADR-0003's zero-raw-HTML XSS guarantee if HTML is allowed, lacks semantic subtotal/total ruling and multi-level accounting indentation in Markdown, and makes LLM extraction error-prone.
- **Single flat Question object with optional fields**: Simpler initial type definition, but lets invalid combinations slip past TypeScript and makes per-kind validation, scoring, and `stripAnswerSecrets` Answer Isolation error-prone.

## Consequences

- Renderers remain React-node-only with zero `dangerouslySetInnerHTML`, keeping LLM-generated Custom Exams safe against XSS by construction.
- Financial statements in Exhibits and Questions render consistently with right-aligned currency columns, subtotal underlines, and double-underlined totals.
- Parser validation, `stripAnswerSecrets`, scoring, and UI components switch exhaustively on `question.kind`, ensuring compile-time completeness across all six Question formats.
