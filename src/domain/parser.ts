import { clampExamDurationMinutes } from './timer';
import type {
  AttemptExam,
  AttemptProFormaRow,
  AttemptProFormaStatement,
  AttemptQuestion,
  AttemptSelectBlankDef,
  AttemptSubPart,
  Exam,
  ExamKeyStatus,
  Exhibit,
  FinancialTable,
  FinancialTableRow,
  FinancialTableRowKind,
  ParseAttemptExamResult,
  ParseExamResult,
  ProFormaRow,
  ProFormaStatement,
  Question,
  QuestionBase,
  SelectBlankDef,
  SubPart,
  ValidationIssue,
} from './types';

export const MAX_EXAM_TITLE_LENGTH = 160;
export const MAX_QUESTIONS_PER_EXAM = 250;

const FORBIDDEN_IDENTIFIER_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'toString',
  'valueOf',
  'hasOwnProperty',
]);

function isForbiddenIdentifierKey(id: string): boolean {
  return FORBIDDEN_IDENTIFIER_KEYS.has(id);
}

const FINANCIAL_ROW_KINDS = new Set<FinancialTableRowKind>([
  'heading',
  'line',
  'subtotal',
  'total',
]);

const PRO_FORMA_ROW_KINDS = new Set<ProFormaRow['kind']>([
  'section-header',
  'note',
  'numeric',
  'subtotal',
  'total',
  'dropdown',
  'dropdown-numeric',
]);

const INTERACTIVE_PRO_FORMA_KINDS = new Set<ProFormaRow['kind']>([
  'numeric',
  'subtotal',
  'total',
  'dropdown',
  'dropdown-numeric',
]);

const QUESTION_KINDS = new Set<Question['kind']>([
  'single-choice',
  'multiple-response',
  'multi-part',
  'select-blank',
  'numeric',
  'scenario',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stripCodeFences(raw: string): string {
  let cleaned = raw.replace(/^\uFEFF/, '').trim();
  const fenceMatch = cleaned.match(/^```(?:json|JSON)?\s*\r?\n([\s\S]*?)\r?\n?```\s*$/);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }
  return cleaned;
}

function coerceQuestionId(rawId: unknown): number | null {
  if (typeof rawId === 'number' && Number.isInteger(rawId) && Number.isFinite(rawId)) {
    return rawId;
  }
  if (typeof rawId === 'string') {
    const trimmed = rawId.trim();
    if (/^-?\d+$/.test(trimmed)) {
      const parsed = Number(trimmed);
      if (Number.isSafeInteger(parsed)) {
        return parsed;
      }
    }
  }
  return null;
}

function readOptionalString(
  raw: unknown,
  path: string,
  issues: ValidationIssue[],
  trim = false,
): string | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw !== 'string') {
    issues.push({ path, message: 'Must be a string when provided.' });
    return undefined;
  }
  const value = trim ? raw.trim() : raw;
  return value.trim().length > 0 ? value : undefined;
}

function readOptionalPositiveNumber(
  raw: unknown,
  path: string,
  issues: ValidationIssue[],
): number | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
    issues.push({ path, message: 'Must be a finite number greater than 0.' });
    return undefined;
  }
  return raw;
}

function readOptionalTolerance(
  raw: unknown,
  path: string,
  issues: ValidationIssue[],
): number | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) {
    issues.push({ path, message: 'tolerance must be a finite number >= 0.' });
    return undefined;
  }
  return raw;
}

function readOptionalIndent(
  raw: unknown,
  path: string,
  issues: ValidationIssue[],
): 0 | 1 | 2 | undefined {
  if (raw === undefined) return undefined;
  if (raw !== 0 && raw !== 1 && raw !== 2) {
    issues.push({ path, message: 'indent must be 0, 1, or 2 when provided.' });
    return undefined;
  }
  return raw;
}

function validateOptionsArray(
  rawOptions: unknown,
  basePath: string,
  minLength: number,
  maxLength: number | null,
  issues: ValidationIssue[],
): string[] {
  const normalized: string[] = [];
  if (!Array.isArray(rawOptions)) {
    const bound = maxLength ? `${minLength} to ${maxLength}` : `at least ${minLength}`;
    issues.push({
      path: basePath,
      message: `options must be an array of ${bound} non-empty strings.`,
    });
    return normalized;
  }

  if (
    rawOptions.length < minLength ||
    (maxLength !== null && rawOptions.length > maxLength)
  ) {
    const bound = maxLength ? `between ${minLength} and ${maxLength}` : `at least ${minLength}`;
    issues.push({
      path: basePath,
      message: `Must have ${bound} options (found ${rawOptions.length}).`,
    });
  }

  rawOptions.forEach((rawOpt, idx) => {
    if (typeof rawOpt !== 'string' || rawOpt.trim().length === 0) {
      issues.push({
        path: `${basePath}[${idx}]`,
        message: `Option ${idx} must be a non-empty string.`,
      });
    } else {
      normalized.push(rawOpt);
    }
  });

  return normalized;
}

function validateCorrectIndex(
  rawIndex: unknown,
  optionsLength: number,
  path: string,
  issues: ValidationIssue[],
): number {
  if (typeof rawIndex !== 'number' || !Number.isInteger(rawIndex)) {
    issues.push({ path, message: 'correctIndex must be an integer.' });
    return -1;
  }
  if (rawIndex < 0) {
    issues.push({ path, message: 'correctIndex must be greater than or equal to 0.' });
    return -1;
  }
  if (optionsLength > 0 && rawIndex >= optionsLength) {
    issues.push({
      path,
      message: `correctIndex ${rawIndex} is out of bounds for ${optionsLength} options (expected 0..${optionsLength - 1}).`,
    });
    return -1;
  }
  return rawIndex;
}

function validateFinancialTable(
  rawTable: unknown,
  basePath: string,
  issues: ValidationIssue[],
): FinancialTable | null {
  if (!isRecord(rawTable)) {
    issues.push({ path: basePath, message: 'Each FinancialTable must be an object.' });
    return null;
  }

  const id = readOptionalString(rawTable.id, `${basePath}.id`, issues, true);
  const title = readOptionalString(rawTable.title, `${basePath}.title`, issues, true);
  const subtitle = readOptionalString(
    rawTable.subtitle,
    `${basePath}.subtitle`,
    issues,
    true,
  );

  const columns: string[] = [];
  if (!Array.isArray(rawTable.columns) || rawTable.columns.length < 2) {
    issues.push({
      path: `${basePath}.columns`,
      message: 'FinancialTable columns must be an array with at least 2 columns.',
    });
  }
  if (Array.isArray(rawTable.columns)) {
    rawTable.columns.forEach((col, colIdx) => {
      if (typeof col !== 'string' || col.trim().length === 0) {
        issues.push({
          path: `${basePath}.columns[${colIdx}]`,
          message: 'Column header must be a non-empty string.',
        });
      } else {
        columns.push(col);
      }
    });
  }

  const columnCount = Array.isArray(rawTable.columns) ? rawTable.columns.length : 0;

  let numericColumns: number[] | undefined;
  if (rawTable.numericColumns !== undefined) {
    if (!Array.isArray(rawTable.numericColumns)) {
      issues.push({
        path: `${basePath}.numericColumns`,
        message: 'numericColumns must be an array of column indices.',
      });
    } else {
      numericColumns = [];
      rawTable.numericColumns.forEach((colIdx, idx) => {
        if (
          typeof colIdx !== 'number' ||
          !Number.isInteger(colIdx) ||
          colIdx < 0 ||
          (columnCount > 0 && colIdx >= columnCount)
        ) {
          issues.push({
            path: `${basePath}.numericColumns[${idx}]`,
            message: 'numericColumns entries must be valid column indices.',
          });
        } else {
          numericColumns!.push(colIdx);
        }
      });
    }
  }

  const rows: FinancialTableRow[] = [];
  if (!Array.isArray(rawTable.rows) || rawTable.rows.length === 0) {
    issues.push({
      path: `${basePath}.rows`,
      message: 'FinancialTable rows must be a non-empty array.',
    });
  } else {
    rawTable.rows.forEach((rawRow, rowIdx) => {
      const rowPath = `${basePath}.rows[${rowIdx}]`;
      if (!isRecord(rawRow)) {
        issues.push({ path: rowPath, message: 'Each table row must be an object.' });
        return;
      }

      let label = '';
      if (typeof rawRow.label !== 'string' || rawRow.label.trim().length === 0) {
        issues.push({
          path: `${rowPath}.label`,
          message: 'Table row label must be a non-empty string.',
        });
      } else {
        label = rawRow.label;
      }

      let kind: FinancialTableRowKind | undefined;
      if (rawRow.kind !== undefined) {
        if (
          typeof rawRow.kind !== 'string' ||
          !FINANCIAL_ROW_KINDS.has(rawRow.kind as FinancialTableRowKind)
        ) {
          issues.push({
            path: `${rowPath}.kind`,
            message: 'Row kind must be heading, line, subtotal, or total.',
          });
        } else {
          kind = rawRow.kind as FinancialTableRowKind;
        }
      }

      const indent = readOptionalIndent(rawRow.indent, `${rowPath}.indent`, issues);

      let values: string[] | undefined;
      const expectedValuesLen = Math.max(0, columnCount - 1);
      if (kind === 'heading') {
        if (rawRow.values !== undefined) {
          if (!Array.isArray(rawRow.values)) {
            issues.push({
              path: `${rowPath}.values`,
              message: 'Row values must be an array of strings.',
            });
          } else if (
            rawRow.values.length > 0 &&
            columnCount >= 2 &&
            rawRow.values.length !== expectedValuesLen
          ) {
            issues.push({
              path: `${rowPath}.values`,
              message: `Heading row values must be empty or match columns.length - 1 (${expectedValuesLen}).`,
            });
          } else {
            const validStrings: string[] = [];
            rawRow.values.forEach((v, vIdx) => {
              if (typeof v !== 'string') {
                issues.push({
                  path: `${rowPath}.values[${vIdx}]`,
                  message: 'Row cell value must be a string.',
                });
              } else {
                validStrings.push(v);
              }
            });
            if (validStrings.length > 0) {
              values = validStrings;
            }
          }
        }
      } else {
        if (!Array.isArray(rawRow.values)) {
          issues.push({
            path: `${rowPath}.values`,
            message: 'Non-heading table row must include a values array.',
          });
        } else {
          if (columnCount >= 2 && rawRow.values.length !== expectedValuesLen) {
            issues.push({
              path: `${rowPath}.values`,
              message: `Row values length (${rawRow.values.length}) must equal columns.length - 1 (${expectedValuesLen}).`,
            });
          }
          values = [];
          rawRow.values.forEach((v, vIdx) => {
            if (typeof v !== 'string') {
              issues.push({
                path: `${rowPath}.values[${vIdx}]`,
                message: 'Row cell value must be a string.',
              });
            } else {
              values!.push(v);
            }
          });
        }
      }

      const normalizedRow: FinancialTableRow = { label };
      if (values !== undefined) normalizedRow.values = values;
      if (kind !== undefined) normalizedRow.kind = kind;
      if (indent !== undefined) normalizedRow.indent = indent;
      rows.push(normalizedRow);
    });
  }

  const table: FinancialTable = { columns, rows };
  if (id !== undefined) table.id = id;
  if (title !== undefined) table.title = title;
  if (subtitle !== undefined) table.subtitle = subtitle;
  if (numericColumns !== undefined) table.numericColumns = numericColumns;
  return table;
}

function validateFinancialTables(
  rawTables: unknown,
  basePath: string,
  issues: ValidationIssue[],
): FinancialTable[] | undefined {
  if (rawTables === undefined) return undefined;
  if (!Array.isArray(rawTables)) {
    issues.push({ path: basePath, message: 'tables must be an array when provided.' });
    return undefined;
  }

  const tables: FinancialTable[] = [];
  rawTables.forEach((rawTable, idx) => {
    const table = validateFinancialTable(rawTable, `${basePath}[${idx}]`, issues);
    if (table) tables.push(table);
  });
  return tables;
}

function validateExhibits(
  rawExhibits: unknown,
  basePath: string,
  issues: ValidationIssue[],
  exhibitIds: Set<string>,
): Exhibit[] | undefined {
  if (rawExhibits === undefined) return undefined;
  if (!Array.isArray(rawExhibits)) {
    issues.push({ path: basePath, message: 'exhibits must be an array when provided.' });
    return undefined;
  }

  const exhibits: Exhibit[] = [];
  rawExhibits.forEach((rawExhibit, idx) => {
    const exhibitPath = `${basePath}[${idx}]`;
    if (!isRecord(rawExhibit)) {
      issues.push({ path: exhibitPath, message: 'Each Exhibit must be an object.' });
      return;
    }

    let id = '';
    if (typeof rawExhibit.id !== 'string' || rawExhibit.id.trim().length === 0) {
      issues.push({
        path: `${exhibitPath}.id`,
        message: 'Exhibit id must be a non-empty string.',
      });
    } else {
      id = rawExhibit.id.trim();
      if (exhibitIds.has(id)) {
        issues.push({
          path: `${exhibitPath}.id`,
          message: `Duplicate Exhibit id "${id}".`,
        });
      } else {
        exhibitIds.add(id);
      }
    }

    const title = readOptionalString(
      rawExhibit.title,
      `${exhibitPath}.title`,
      issues,
      true,
    );
    const text = readOptionalString(rawExhibit.text, `${exhibitPath}.text`, issues);
    const tables = validateFinancialTables(
      rawExhibit.tables,
      `${exhibitPath}.tables`,
      issues,
    );

    let notes: string[] | undefined;
    if (rawExhibit.notes !== undefined) {
      if (!Array.isArray(rawExhibit.notes)) {
        issues.push({
          path: `${exhibitPath}.notes`,
          message: 'Exhibit notes must be an array of strings when provided.',
        });
      } else {
        notes = [];
        rawExhibit.notes.forEach((note, nIdx) => {
          if (typeof note !== 'string' || note.trim().length === 0) {
            issues.push({
              path: `${exhibitPath}.notes[${nIdx}]`,
              message: 'Each note must be a non-empty string.',
            });
          } else {
            notes!.push(note);
          }
        });
      }
    }

    const hasContent =
      text !== undefined ||
      (tables !== undefined && tables.length > 0) ||
      (notes !== undefined && notes.length > 0);
    if (!hasContent) {
      issues.push({
        path: exhibitPath,
        message: 'Exhibit must contain text, tables, or notes.',
      });
    }

    if (id) {
      const exhibit: Exhibit = { id };
      if (title !== undefined) exhibit.title = title;
      if (text !== undefined) exhibit.text = text;
      if (tables !== undefined && tables.length > 0) exhibit.tables = tables;
      if (notes !== undefined && notes.length > 0) exhibit.notes = notes;
      exhibits.push(exhibit);
    }
  });

  return exhibits;
}

function validateSelectBlankBlock(
  rawTemplate: unknown,
  rawBlanks: unknown,
  basePath: string,
  issues: ValidationIssue[],
  requireAnswers: true,
): { template: string; blanks: SelectBlankDef[] };
function validateSelectBlankBlock(
  rawTemplate: unknown,
  rawBlanks: unknown,
  basePath: string,
  issues: ValidationIssue[],
  requireAnswers: false,
): { template: string; blanks: AttemptSelectBlankDef[] };
function validateSelectBlankBlock(
  rawTemplate: unknown,
  rawBlanks: unknown,
  basePath: string,
  issues: ValidationIssue[],
  requireAnswers: boolean,
): { template: string; blanks: Array<SelectBlankDef | AttemptSelectBlankDef> } {
  let template = '';
  if (typeof rawTemplate !== 'string' || rawTemplate.trim().length === 0) {
    issues.push({
      path: `${basePath}.template`,
      message: 'template must be a non-empty string containing {{id}} placeholders.',
    });
  } else {
    template = rawTemplate;
  }

  const blanks: Array<SelectBlankDef | AttemptSelectBlankDef> = [];
  const blankIds = new Set<string>();

  if (!Array.isArray(rawBlanks) || rawBlanks.length === 0) {
    issues.push({
      path: `${basePath}.blanks`,
      message: 'blanks must be a non-empty array.',
    });
  } else {
    rawBlanks.forEach((rawBlank, idx) => {
      const blankPath = `${basePath}.blanks[${idx}]`;
      if (!isRecord(rawBlank)) {
        issues.push({ path: blankPath, message: 'Each blank must be an object.' });
        return;
      }

      let id = '';
      if (typeof rawBlank.id !== 'string' || rawBlank.id.trim().length === 0) {
        issues.push({
          path: `${blankPath}.id`,
          message: 'Blank id must be a non-empty string.',
        });
      } else {
        id = rawBlank.id.trim();
        if (isForbiddenIdentifierKey(id)) {
          issues.push({
            path: `${blankPath}.id`,
            message: `Blank id "${id}" is a reserved identifier and cannot be used.`,
          });
        } else if (blankIds.has(id)) {
          issues.push({
            path: `${blankPath}.id`,
            message: `Duplicate blank id "${id}".`,
          });
        } else {
          blankIds.add(id);
          if (template && !template.includes(`{{${id}}}`)) {
            issues.push({
              path: `${blankPath}.id`,
              message: `Placeholder {{${id}}} is missing from template.`,
            });
          }
        }
      }

      const options = validateOptionsArray(
        rawBlank.options,
        `${blankPath}.options`,
        2,
        null,
        issues,
      );

      if (requireAnswers) {
        const correctIndex = validateCorrectIndex(
          rawBlank.correctIndex,
          options.length,
          `${blankPath}.correctIndex`,
          issues,
        );

        if (id) {
          blanks.push({ id, options, correctIndex });
        }
      } else if (id) {
        blanks.push({ id, options });
      }
    });
  }

  if (template) {
    const placeholderRe = /\{\{([^}]+)\}\}/g;
    let match: RegExpExecArray | null;
    while ((match = placeholderRe.exec(template)) !== null) {
      const token = match[1].trim();
      if (token !== match[1] || !blankIds.has(token)) {
        issues.push({
          path: `${basePath}.template`,
          message: `Template placeholder {{${match[1]}}} does not match any blank id.`,
        });
      }
    }
  }

  return { template, blanks };
}

function validateSubPart(
  rawPart: unknown,
  basePath: string,
  issues: ValidationIssue[],
  seenPartIds: Set<string>,
  requireAnswers: true,
): SubPart | null;
function validateSubPart(
  rawPart: unknown,
  basePath: string,
  issues: ValidationIssue[],
  seenPartIds: Set<string>,
  requireAnswers: false,
): AttemptSubPart | null;
function validateSubPart(
  rawPart: unknown,
  basePath: string,
  issues: ValidationIssue[],
  seenPartIds: Set<string>,
  requireAnswers: boolean,
): SubPart | AttemptSubPart | null {
  if (!isRecord(rawPart)) {
    issues.push({ path: basePath, message: 'Each SubPart must be an object.' });
    return null;
  }

  let id = '';
  if (typeof rawPart.id !== 'string' || rawPart.id.trim().length === 0) {
    issues.push({ path: `${basePath}.id`, message: 'SubPart id must be a non-empty string.' });
  } else {
    id = rawPart.id.trim();
    if (isForbiddenIdentifierKey(id)) {
      issues.push({
        path: `${basePath}.id`,
        message: `SubPart id "${id}" is a reserved identifier and cannot be used.`,
      });
    } else if (seenPartIds.has(id)) {
      issues.push({ path: `${basePath}.id`, message: `Duplicate SubPart id "${id}".` });
    } else {
      seenPartIds.add(id);
    }
  }

  const label = readOptionalString(rawPart.label, `${basePath}.label`, issues, true);
  const marks = readOptionalPositiveNumber(rawPart.marks, `${basePath}.marks`, issues);
  const explanation = requireAnswers
    ? readOptionalString(rawPart.explanation, `${basePath}.explanation`, issues)
    : undefined;

  const kind = rawPart.kind;
  if (kind === 'single-choice') {
    const prompt = readOptionalString(rawPart.prompt, `${basePath}.prompt`, issues);
    const options = validateOptionsArray(
      rawPart.options,
      `${basePath}.options`,
      2,
      5,
      issues,
    );
    if (requireAnswers) {
      const correctIndex = validateCorrectIndex(
        rawPart.correctIndex,
        options.length,
        `${basePath}.correctIndex`,
        issues,
      );
      const part: SubPart = {
        id,
        kind: 'single-choice',
        options,
        correctIndex,
      };
      if (label !== undefined) part.label = label;
      if (prompt !== undefined) part.prompt = prompt;
      if (marks !== undefined) part.marks = marks;
      if (explanation !== undefined) part.explanation = explanation;
      return part;
    }
    const part: AttemptSubPart = {
      id,
      kind: 'single-choice',
      options,
    };
    if (label !== undefined) part.label = label;
    if (prompt !== undefined) part.prompt = prompt;
    if (marks !== undefined) part.marks = marks;
    return part;
  }

  if (kind === 'select-blank') {
    if (requireAnswers) {
      const { template, blanks } = validateSelectBlankBlock(
        rawPart.template,
        rawPart.blanks,
        basePath,
        issues,
        true,
      );
      const part: SubPart = {
        id,
        kind: 'select-blank',
        template,
        blanks,
      };
      if (label !== undefined) part.label = label;
      if (marks !== undefined) part.marks = marks;
      if (explanation !== undefined) part.explanation = explanation;
      return part;
    }
    const { template, blanks } = validateSelectBlankBlock(
      rawPart.template,
      rawPart.blanks,
      basePath,
      issues,
      false,
    );
    const part: AttemptSubPart = {
      id,
      kind: 'select-blank',
      template,
      blanks,
    };
    if (label !== undefined) part.label = label;
    if (marks !== undefined) part.marks = marks;
    return part;
  }

  if (kind === 'numeric') {
    const prompt = readOptionalString(rawPart.prompt, `${basePath}.prompt`, issues);
    const unitPrefix = readOptionalString(
      rawPart.unitPrefix,
      `${basePath}.unitPrefix`,
      issues,
      true,
    );
    const unitSuffix = readOptionalString(
      rawPart.unitSuffix,
      `${basePath}.unitSuffix`,
      issues,
      true,
    );
    if (requireAnswers) {
      let correctValue = 0;
      if (typeof rawPart.correctValue !== 'number' || !Number.isFinite(rawPart.correctValue)) {
        issues.push({
          path: `${basePath}.correctValue`,
          message: 'correctValue must be a finite number.',
        });
      } else {
        correctValue = rawPart.correctValue;
      }
      const tolerance = readOptionalTolerance(
        rawPart.tolerance,
        `${basePath}.tolerance`,
        issues,
      );
      const part: SubPart = {
        id,
        kind: 'numeric',
        correctValue,
      };
      if (label !== undefined) part.label = label;
      if (prompt !== undefined) part.prompt = prompt;
      if (tolerance !== undefined) part.tolerance = tolerance;
      if (unitPrefix !== undefined) part.unitPrefix = unitPrefix;
      if (unitSuffix !== undefined) part.unitSuffix = unitSuffix;
      if (marks !== undefined) part.marks = marks;
      if (explanation !== undefined) part.explanation = explanation;
      return part;
    }
    const part: AttemptSubPart = {
      id,
      kind: 'numeric',
    };
    if (label !== undefined) part.label = label;
    if (prompt !== undefined) part.prompt = prompt;
    if (unitPrefix !== undefined) part.unitPrefix = unitPrefix;
    if (unitSuffix !== undefined) part.unitSuffix = unitSuffix;
    if (marks !== undefined) part.marks = marks;
    return part;
  }

  issues.push({
    path: `${basePath}.kind`,
    message: 'SubPart kind must be single-choice, select-blank, or numeric.',
  });
  return null;
}

function validateProFormaStatement(
  rawProForma: unknown,
  basePath: string,
  issues: ValidationIssue[],
  requireAnswers: true,
): ProFormaStatement | null;
function validateProFormaStatement(
  rawProForma: unknown,
  basePath: string,
  issues: ValidationIssue[],
  requireAnswers: false,
): AttemptProFormaStatement | null;
function validateProFormaStatement(
  rawProForma: unknown,
  basePath: string,
  issues: ValidationIssue[],
  requireAnswers: boolean,
): ProFormaStatement | AttemptProFormaStatement | null {
  if (!isRecord(rawProForma)) {
    issues.push({ path: basePath, message: 'proForma must be an object.' });
    return null;
  }

  let title = '';
  if (typeof rawProForma.title !== 'string' || rawProForma.title.trim().length === 0) {
    issues.push({
      path: `${basePath}.title`,
      message: 'ProFormaStatement title must be a non-empty string.',
    });
  } else {
    title = rawProForma.title.trim();
  }

  const subtitle = readOptionalString(
    rawProForma.subtitle,
    `${basePath}.subtitle`,
    issues,
    true,
  );
  const valueColumnHeader = readOptionalString(
    rawProForma.valueColumnHeader,
    `${basePath}.valueColumnHeader`,
    issues,
    true,
  );

  const rows: Array<ProFormaRow | AttemptProFormaRow> = [];
  const seenRowIds = new Set<string>();
  let interactiveCount = 0;

  if (!Array.isArray(rawProForma.rows) || rawProForma.rows.length === 0) {
    issues.push({
      path: `${basePath}.rows`,
      message: 'ProFormaStatement rows must be a non-empty array.',
    });
  } else {
    rawProForma.rows.forEach((rawRow, idx) => {
      const rowPath = `${basePath}.rows[${idx}]`;
      if (!isRecord(rawRow)) {
        issues.push({ path: rowPath, message: 'Each ProFormaRow must be an object.' });
        return;
      }

      let id = '';
      if (typeof rawRow.id !== 'string' || rawRow.id.trim().length === 0) {
        issues.push({ path: `${rowPath}.id`, message: 'Row id must be a non-empty string.' });
      } else {
        id = rawRow.id.trim();
        if (isForbiddenIdentifierKey(id)) {
          issues.push({
            path: `${rowPath}.id`,
            message: `Row id "${id}" is a reserved identifier and cannot be used.`,
          });
        } else if (seenRowIds.has(id)) {
          issues.push({ path: `${rowPath}.id`, message: `Duplicate ProFormaRow id "${id}".` });
        } else {
          seenRowIds.add(id);
        }
      }

      const rawKind = rawRow.kind;
      if (
        typeof rawKind !== 'string' ||
        !PRO_FORMA_ROW_KINDS.has(rawKind as ProFormaRow['kind'])
      ) {
        issues.push({
          path: `${rowPath}.kind`,
          message:
            'ProFormaRow kind must be section-header, note, numeric, subtotal, total, dropdown, or dropdown-numeric.',
        });
        return;
      }
      const kind = rawKind as ProFormaRow['kind'];

      if (INTERACTIVE_PRO_FORMA_KINDS.has(kind)) {
        interactiveCount += 1;
      }

      const allowsEmptyLabel = kind === 'dropdown' || kind === 'dropdown-numeric';
      let label = '';
      if (typeof rawRow.label !== 'string') {
        issues.push({ path: `${rowPath}.label`, message: 'Row label must be a string.' });
      } else if (!allowsEmptyLabel && rawRow.label.trim().length === 0) {
        issues.push({
          path: `${rowPath}.label`,
          message: 'Row label must be a non-empty string.',
        });
      } else {
        label = rawRow.label;
      }

      const indent = readOptionalIndent(rawRow.indent, `${rowPath}.indent`, issues);

      if (kind === 'section-header') {
        const row: ProFormaRow = { id, kind: 'section-header', label };
        if (indent !== undefined) row.indent = indent;
        rows.push(row);
        return;
      }

      if (kind === 'note') {
        const value = readOptionalString(rawRow.value, `${rowPath}.value`, issues);
        const row: ProFormaRow = { id, kind: 'note', label };
        if (value !== undefined) row.value = value;
        if (indent !== undefined) row.indent = indent;
        rows.push(row);
        return;
      }

      const marks = readOptionalPositiveNumber(rawRow.marks, `${rowPath}.marks`, issues);
      const explanation = requireAnswers
        ? readOptionalString(rawRow.explanation, `${rowPath}.explanation`, issues)
        : undefined;

      if (kind === 'numeric' || kind === 'subtotal' || kind === 'total') {
        const unitPrefix = readOptionalString(
          rawRow.unitPrefix,
          `${rowPath}.unitPrefix`,
          issues,
          true,
        );
        const unitSuffix = readOptionalString(
          rawRow.unitSuffix,
          `${rowPath}.unitSuffix`,
          issues,
          true,
        );
        if (requireAnswers) {
          let correctValue = 0;
          if (
            typeof rawRow.correctValue !== 'number' ||
            !Number.isFinite(rawRow.correctValue)
          ) {
            issues.push({
              path: `${rowPath}.correctValue`,
              message: 'correctValue must be a finite number.',
            });
          } else {
            correctValue = rawRow.correctValue;
          }
          const tolerance = readOptionalTolerance(
            rawRow.tolerance,
            `${rowPath}.tolerance`,
            issues,
          );
          const row: ProFormaRow = { id, kind, label, correctValue };
          if (indent !== undefined) row.indent = indent;
          if (tolerance !== undefined) row.tolerance = tolerance;
          if (marks !== undefined) row.marks = marks;
          if (unitPrefix !== undefined) row.unitPrefix = unitPrefix;
          if (unitSuffix !== undefined) row.unitSuffix = unitSuffix;
          if (explanation !== undefined) row.explanation = explanation;
          rows.push(row);
          return;
        }
        const row: AttemptProFormaRow = { id, kind, label };
        if (indent !== undefined) row.indent = indent;
        if (marks !== undefined) row.marks = marks;
        if (unitPrefix !== undefined) row.unitPrefix = unitPrefix;
        if (unitSuffix !== undefined) row.unitSuffix = unitSuffix;
        rows.push(row);
        return;
      }

      if (kind === 'dropdown') {
        const options = validateOptionsArray(
          rawRow.options,
          `${rowPath}.options`,
          2,
          null,
          issues,
        );
        if (requireAnswers) {
          const correctIndex = validateCorrectIndex(
            rawRow.correctIndex,
            options.length,
            `${rowPath}.correctIndex`,
            issues,
          );
          const row: ProFormaRow = { id, kind: 'dropdown', label, options, correctIndex };
          if (indent !== undefined) row.indent = indent;
          if (marks !== undefined) row.marks = marks;
          if (explanation !== undefined) row.explanation = explanation;
          rows.push(row);
          return;
        }
        const row: AttemptProFormaRow = { id, kind: 'dropdown', label, options };
        if (indent !== undefined) row.indent = indent;
        if (marks !== undefined) row.marks = marks;
        rows.push(row);
        return;
      }

      // dropdown-numeric
      const options = validateOptionsArray(
        rawRow.options,
        `${rowPath}.options`,
        2,
        null,
        issues,
      );
      const unitPrefix = readOptionalString(
        rawRow.unitPrefix,
        `${rowPath}.unitPrefix`,
        issues,
        true,
      );
      const unitSuffix = readOptionalString(
        rawRow.unitSuffix,
        `${rowPath}.unitSuffix`,
        issues,
        true,
      );
      if (requireAnswers) {
        const correctIndex = validateCorrectIndex(
          rawRow.correctIndex,
          options.length,
          `${rowPath}.correctIndex`,
          issues,
        );
        let correctValue = 0;
        if (
          typeof rawRow.correctValue !== 'number' ||
          !Number.isFinite(rawRow.correctValue)
        ) {
          issues.push({
            path: `${rowPath}.correctValue`,
            message: 'correctValue must be a finite number.',
          });
        } else {
          correctValue = rawRow.correctValue;
        }
        const tolerance = readOptionalTolerance(
          rawRow.tolerance,
          `${rowPath}.tolerance`,
          issues,
        );
        const row: ProFormaRow = {
          id,
          kind: 'dropdown-numeric',
          label,
          options,
          correctIndex,
          correctValue,
        };
        if (indent !== undefined) row.indent = indent;
        if (tolerance !== undefined) row.tolerance = tolerance;
        if (marks !== undefined) row.marks = marks;
        if (unitPrefix !== undefined) row.unitPrefix = unitPrefix;
        if (unitSuffix !== undefined) row.unitSuffix = unitSuffix;
        if (explanation !== undefined) row.explanation = explanation;
        rows.push(row);
        return;
      }
      const row: AttemptProFormaRow = {
        id,
        kind: 'dropdown-numeric',
        label,
        options,
      };
      if (indent !== undefined) row.indent = indent;
      if (marks !== undefined) row.marks = marks;
      if (unitPrefix !== undefined) row.unitPrefix = unitPrefix;
      if (unitSuffix !== undefined) row.unitSuffix = unitSuffix;
      rows.push(row);
    });

    if (rawProForma.rows.length > 0 && interactiveCount === 0) {
      issues.push({
        path: `${basePath}.rows`,
        message: 'ProFormaStatement must include at least one interactive row.',
      });
    }
  }

  const proForma = { title, rows } as ProFormaStatement | AttemptProFormaStatement;
  if (subtitle !== undefined) proForma.subtitle = subtitle;
  if (valueColumnHeader !== undefined) proForma.valueColumnHeader = valueColumnHeader;
  return proForma;
}

function validateExamInternal(data: unknown, requireAnswers: true): ParseExamResult;
function validateExamInternal(data: unknown, requireAnswers: false): ParseAttemptExamResult;
function validateExamInternal(
  data: unknown,
  requireAnswers: boolean,
): ParseExamResult | ParseAttemptExamResult {
  const issues: ValidationIssue[] = [];

  if (!isRecord(data)) {
    return {
      ok: false,
      issues: [{ path: 'root', message: 'Exam JSON root must be a JSON object.' }],
    };
  }

  // examTitle
  let examTitle = '';
  if (typeof data.examTitle !== 'string' || data.examTitle.trim().length === 0) {
    issues.push({
      path: 'examTitle',
      message: 'examTitle must be a non-empty string.',
    });
  } else {
    examTitle = data.examTitle.trim();
    if (examTitle.length > MAX_EXAM_TITLE_LENGTH) {
      issues.push({
        path: 'examTitle',
        message: `examTitle must be at most ${MAX_EXAM_TITLE_LENGTH} characters.`,
      });
    }
  }

  // subject (optional)
  let examSubject: string | undefined;
  if (data.subject !== undefined) {
    if (typeof data.subject !== 'string' || data.subject.trim().length === 0) {
      issues.push({
        path: 'subject',
        message: 'subject must be a non-empty string when provided.',
      });
    } else {
      examSubject = data.subject.trim();
    }
  }

  // durationMinutes
  let durationMinutes = 0;
  if (
    typeof data.durationMinutes !== 'number' ||
    !Number.isFinite(data.durationMinutes) ||
    data.durationMinutes <= 0
  ) {
    issues.push({
      path: 'durationMinutes',
      message: 'durationMinutes must be a positive number greater than 0.',
    });
  } else {
    durationMinutes = clampExamDurationMinutes(data.durationMinutes);
  }

  // passPercentage (optional, 0..100, default 50)
  let passPercentage = 50;
  if (data.passPercentage !== undefined) {
    if (
      typeof data.passPercentage !== 'number' ||
      !Number.isFinite(data.passPercentage) ||
      data.passPercentage < 0 ||
      data.passPercentage > 100
    ) {
      issues.push({
        path: 'passPercentage',
        message: 'passPercentage must be a number between 0 and 100.',
      });
    } else {
      passPercentage = data.passPercentage;
    }
  }

  // keyStatus (optional: 'official' | 'unofficial-ai')
  let keyStatus: ExamKeyStatus | undefined;
  if (data.keyStatus !== undefined) {
    if (data.keyStatus !== 'official' && data.keyStatus !== 'unofficial-ai') {
      issues.push({
        path: 'keyStatus',
        message: 'keyStatus must be "official" or "unofficial-ai" when provided.',
      });
    } else {
      keyStatus = data.keyStatus;
    }
  }

  // exhibits (optional)
  const exhibitIds = new Set<string>();
  const normalizedExhibits = validateExhibits(
    data.exhibits,
    'exhibits',
    issues,
    exhibitIds,
  );

  // questions (required, 1..MAX_QUESTIONS_PER_EXAM)
  const seenQuestionIds = new Set<number>();
  const normalizedQuestions: Array<Question | AttemptQuestion> = [];

  if (!Array.isArray(data.questions) || data.questions.length === 0) {
    issues.push({
      path: 'questions',
      message: 'questions must be a non-empty array.',
    });
  } else if (data.questions.length > MAX_QUESTIONS_PER_EXAM) {
    issues.push({
      path: 'questions',
      message: `Exam cannot exceed ${MAX_QUESTIONS_PER_EXAM} questions (found ${data.questions.length}).`,
    });
  } else {
    data.questions.forEach((rawQuestion, idx) => {
      const basePath = `questions[${idx}]`;
      if (!isRecord(rawQuestion)) {
        issues.push({
          path: basePath,
          message: 'Each Question must be an object.',
        });
        return;
      }

      // id
      const coercedId = coerceQuestionId(rawQuestion.id);
      if (coercedId === null) {
        issues.push({
          path: `${basePath}.id`,
          message: 'Question id must be an integer (or numeric string).',
        });
      } else if (seenQuestionIds.has(coercedId)) {
        issues.push({
          path: `${basePath}.id`,
          message: `Duplicate Question id ${coercedId}.`,
        });
      } else {
        seenQuestionIds.add(coercedId);
      }

      // subject
      let subject = '';
      if (typeof rawQuestion.subject !== 'string' || rawQuestion.subject.trim().length === 0) {
        issues.push({
          path: `${basePath}.subject`,
          message: 'Question subject must be a non-empty string.',
        });
      } else {
        subject = rawQuestion.subject.trim();
      }

      // section (optional)
      let section: string | undefined;
      if (rawQuestion.section !== undefined) {
        if (typeof rawQuestion.section !== 'string') {
          issues.push({
            path: `${basePath}.section`,
            message: 'Question section must be a string when provided.',
          });
        } else if (rawQuestion.section.trim().length > 0) {
          section = rawQuestion.section.trim();
        }
      }

      // marks (optional, default 1)
      let marks = 1;
      if (rawQuestion.marks !== undefined) {
        if (
          typeof rawQuestion.marks !== 'number' ||
          !Number.isFinite(rawQuestion.marks) ||
          rawQuestion.marks <= 0
        ) {
          issues.push({
            path: `${basePath}.marks`,
            message: 'marks must be a finite number greater than 0.',
          });
        } else {
          marks = rawQuestion.marks;
        }
      }

      // question text
      let questionText = '';
      if (typeof rawQuestion.question !== 'string' || rawQuestion.question.trim().length === 0) {
        issues.push({
          path: `${basePath}.question`,
          message: 'Question text must be a non-empty string.',
        });
      } else {
        questionText = rawQuestion.question;
      }

      // tables (optional)
      const tables = validateFinancialTables(
        rawQuestion.tables,
        `${basePath}.tables`,
        issues,
      );

      // exhibitId (optional)
      let exhibitId: string | undefined;
      if (rawQuestion.exhibitId !== undefined) {
        if (
          typeof rawQuestion.exhibitId !== 'string' ||
          rawQuestion.exhibitId.trim().length === 0
        ) {
          issues.push({
            path: `${basePath}.exhibitId`,
            message: 'exhibitId must be a non-empty string when provided.',
          });
        } else {
          const trimmedRef = rawQuestion.exhibitId.trim();
          if (!exhibitIds.has(trimmedRef)) {
            issues.push({
              path: `${basePath}.exhibitId`,
              message: `exhibitId "${trimmedRef}" does not match any entry in exhibits[].`,
            });
          } else {
            exhibitId = trimmedRef;
          }
        }
      }

      // exhibitIds (optional)
      let questionExhibitIds: string[] | undefined;
      if (rawQuestion.exhibitIds !== undefined) {
        if (!Array.isArray(rawQuestion.exhibitIds) || rawQuestion.exhibitIds.length === 0) {
          issues.push({
            path: `${basePath}.exhibitIds`,
            message: 'exhibitIds must be a non-empty array of strings when provided.',
          });
        } else {
          questionExhibitIds = [];
          rawQuestion.exhibitIds.forEach((rawRef, refIdx) => {
            if (typeof rawRef !== 'string' || rawRef.trim().length === 0) {
              issues.push({
                path: `${basePath}.exhibitIds[${refIdx}]`,
                message: 'exhibitIds entries must be non-empty strings.',
              });
            } else {
              const trimmedRef = rawRef.trim();
              if (!exhibitIds.has(trimmedRef)) {
                issues.push({
                  path: `${basePath}.exhibitIds[${refIdx}]`,
                  message: `exhibitIds entry "${trimmedRef}" does not match any entry in exhibits[].`,
                });
              } else {
                questionExhibitIds!.push(trimmedRef);
              }
            }
          });
        }
      }

      // explanation (optional; omitted in attempt mode)
      const explanation = requireAnswers
        ? readOptionalString(rawQuestion.explanation, `${basePath}.explanation`, issues)
        : undefined;

      // kind
      const rawKind = rawQuestion.kind;
      if (typeof rawKind !== 'string' || !QUESTION_KINDS.has(rawKind as Question['kind'])) {
        issues.push({
          path: `${basePath}.kind`,
          message:
            'Question kind must be single-choice, multiple-response, multi-part, select-blank, numeric, or scenario.',
        });
        return;
      }
      const kind = rawKind as Question['kind'];

      const base: Omit<QuestionBase, 'explanation'> & { explanation?: string } = {
        id: coercedId ?? -1,
        subject,
        marks,
        question: questionText,
      };
      if (section !== undefined) base.section = section;
      if (tables !== undefined && tables.length > 0) base.tables = tables;
      if (exhibitId !== undefined) base.exhibitId = exhibitId;
      if (questionExhibitIds !== undefined && questionExhibitIds.length > 0) {
        base.exhibitIds = questionExhibitIds;
      }
      if (requireAnswers && explanation !== undefined) base.explanation = explanation;

      if (kind === 'single-choice') {
        const options = validateOptionsArray(
          rawQuestion.options,
          `${basePath}.options`,
          2,
          5,
          issues,
        );
        if (requireAnswers) {
          const correctIndex = validateCorrectIndex(
            rawQuestion.correctIndex,
            options.length,
            `${basePath}.correctIndex`,
            issues,
          );
          if (coercedId !== null) {
            normalizedQuestions.push({
              ...base,
              kind: 'single-choice',
              options,
              correctIndex,
            });
          }
        } else if (coercedId !== null) {
          normalizedQuestions.push({
            ...base,
            kind: 'single-choice',
            options,
          });
        }
        return;
      }

      if (kind === 'multiple-response') {
        const options = validateOptionsArray(
          rawQuestion.options,
          `${basePath}.options`,
          2,
          6,
          issues,
        );
        if (requireAnswers) {
          const correctIndices: number[] = [];
          const seenCorrect = new Set<number>();

          if (!Array.isArray(rawQuestion.correctIndices)) {
            issues.push({
              path: `${basePath}.correctIndices`,
              message: 'correctIndices must be an array of at least 2 unique option indices.',
            });
          } else {
            if (rawQuestion.correctIndices.length < 2) {
              issues.push({
                path: `${basePath}.correctIndices`,
                message: 'multiple-response must have at least 2 correctIndices.',
              });
            }
            rawQuestion.correctIndices.forEach((rawIdx, cIdx) => {
              if (typeof rawIdx !== 'number' || !Number.isInteger(rawIdx)) {
                issues.push({
                  path: `${basePath}.correctIndices[${cIdx}]`,
                  message: 'correctIndices entries must be integers.',
                });
              } else if (rawIdx < 0 || (options.length > 0 && rawIdx >= options.length)) {
                issues.push({
                  path: `${basePath}.correctIndices[${cIdx}]`,
                  message: `correctIndices entry ${rawIdx} is out of bounds for ${options.length} options.`,
                });
              } else if (seenCorrect.has(rawIdx)) {
                issues.push({
                  path: `${basePath}.correctIndices[${cIdx}]`,
                  message: `Duplicate correctIndex ${rawIdx} in correctIndices.`,
                });
              } else {
                seenCorrect.add(rawIdx);
                correctIndices.push(rawIdx);
              }
            });
          }

          if (coercedId !== null) {
            normalizedQuestions.push({
              ...base,
              kind: 'multiple-response',
              options,
              correctIndices,
            });
          }
        } else {
          let requiredSelections = 0;
          const rawReq = rawQuestion.requiredSelections;
          if (
            typeof rawReq === 'number' &&
            Number.isInteger(rawReq) &&
            rawReq >= 1 &&
            (options.length === 0 || rawReq <= options.length)
          ) {
            requiredSelections = rawReq;
          } else {
            issues.push({
              path: `${basePath}.requiredSelections`,
              message:
                'requiredSelections must be an integer between 1 and options.length.',
            });
          }
          if (coercedId !== null) {
            normalizedQuestions.push({
              ...base,
              kind: 'multiple-response',
              options,
              requiredSelections,
            });
          }
        }
        return;
      }

      if (kind === 'multi-part') {
        const seenPartIds = new Set<string>();
        if (requireAnswers) {
          const parts: SubPart[] = [];
          if (!Array.isArray(rawQuestion.parts) || rawQuestion.parts.length === 0) {
            issues.push({
              path: `${basePath}.parts`,
              message: 'multi-part question must have a non-empty parts array.',
            });
          } else {
            rawQuestion.parts.forEach((rawPart, pIdx) => {
              const part = validateSubPart(
                rawPart,
                `${basePath}.parts[${pIdx}]`,
                issues,
                seenPartIds,
                true,
              );
              if (part) parts.push(part);
            });
          }

          if (coercedId !== null) {
            normalizedQuestions.push({
              ...base,
              kind: 'multi-part',
              parts,
            });
          }
        } else {
          const parts: AttemptSubPart[] = [];
          if (!Array.isArray(rawQuestion.parts) || rawQuestion.parts.length === 0) {
            issues.push({
              path: `${basePath}.parts`,
              message: 'multi-part question must have a non-empty parts array.',
            });
          } else {
            rawQuestion.parts.forEach((rawPart, pIdx) => {
              const part = validateSubPart(
                rawPart,
                `${basePath}.parts[${pIdx}]`,
                issues,
                seenPartIds,
                false,
              );
              if (part) parts.push(part);
            });
          }

          if (coercedId !== null) {
            normalizedQuestions.push({
              ...base,
              kind: 'multi-part',
              parts,
            });
          }
        }
        return;
      }

      if (kind === 'select-blank') {
        if (requireAnswers) {
          const { template, blanks } = validateSelectBlankBlock(
            rawQuestion.template,
            rawQuestion.blanks,
            basePath,
            issues,
            true,
          );
          if (coercedId !== null) {
            normalizedQuestions.push({
              ...base,
              kind: 'select-blank',
              template,
              blanks,
            });
          }
        } else {
          const { template, blanks } = validateSelectBlankBlock(
            rawQuestion.template,
            rawQuestion.blanks,
            basePath,
            issues,
            false,
          );
          if (coercedId !== null) {
            normalizedQuestions.push({
              ...base,
              kind: 'select-blank',
              template,
              blanks,
            });
          }
        }
        return;
      }

      if (kind === 'numeric') {
        const unitPrefix = readOptionalString(
          rawQuestion.unitPrefix,
          `${basePath}.unitPrefix`,
          issues,
          true,
        );
        const unitSuffix = readOptionalString(
          rawQuestion.unitSuffix,
          `${basePath}.unitSuffix`,
          issues,
          true,
        );
        const label = readOptionalString(
          rawQuestion.label,
          `${basePath}.label`,
          issues,
          true,
        );

        if (requireAnswers) {
          let correctValue = 0;
          if (
            typeof rawQuestion.correctValue !== 'number' ||
            !Number.isFinite(rawQuestion.correctValue)
          ) {
            issues.push({
              path: `${basePath}.correctValue`,
              message: 'correctValue must be a finite number.',
            });
          } else {
            correctValue = rawQuestion.correctValue;
          }
          const tolerance = readOptionalTolerance(
            rawQuestion.tolerance,
            `${basePath}.tolerance`,
            issues,
          );

          if (coercedId !== null) {
            const numericQ: Question = {
              ...base,
              kind: 'numeric',
              correctValue,
            };
            if (tolerance !== undefined) numericQ.tolerance = tolerance;
            if (unitPrefix !== undefined) numericQ.unitPrefix = unitPrefix;
            if (unitSuffix !== undefined) numericQ.unitSuffix = unitSuffix;
            if (label !== undefined) numericQ.label = label;
            normalizedQuestions.push(numericQ);
          }
        } else if (coercedId !== null) {
          const numericQ: AttemptQuestion = {
            ...base,
            kind: 'numeric',
          };
          if (unitPrefix !== undefined) numericQ.unitPrefix = unitPrefix;
          if (unitSuffix !== undefined) numericQ.unitSuffix = unitSuffix;
          if (label !== undefined) numericQ.label = label;
          normalizedQuestions.push(numericQ);
        }
        return;
      }

      // scenario
      const inlineExhibitIds = new Set<string>();
      const inlineExhibits = validateExhibits(
        rawQuestion.exhibits,
        `${basePath}.exhibits`,
        issues,
        inlineExhibitIds,
      );
      const proForma = requireAnswers
        ? validateProFormaStatement(
            rawQuestion.proForma,
            `${basePath}.proForma`,
            issues,
            true,
          )
        : validateProFormaStatement(
            rawQuestion.proForma,
            `${basePath}.proForma`,
            issues,
            false,
          );

      const resolvedExhibitCount =
        (inlineExhibits?.length ?? 0) +
        (exhibitId ? 1 : 0) +
        (questionExhibitIds?.length ?? 0);
      if (resolvedExhibitCount === 0) {
        issues.push({
          path: `${basePath}.exhibits`,
          message:
            'Scenario question must provide inline exhibits[] or reference Exam exhibits via exhibitId / exhibitIds.',
        });
      }

      if (coercedId !== null && proForma) {
        const scenarioQ = {
          ...base,
          kind: 'scenario',
          proForma,
        } as Question | AttemptQuestion;
        if (inlineExhibits && inlineExhibits.length > 0 && scenarioQ.kind === 'scenario') {
          scenarioQ.exhibits = inlineExhibits;
        }
        normalizedQuestions.push(scenarioQ);
      }
    });
  }

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  const exam = {
    examTitle,
    durationMinutes,
    passPercentage,
    questions: normalizedQuestions,
  } as Exam | AttemptExam;
  if (examSubject !== undefined) exam.subject = examSubject;
  if (keyStatus !== undefined) exam.keyStatus = keyStatus;
  if (normalizedExhibits && normalizedExhibits.length > 0) {
    exam.exhibits = normalizedExhibits;
  }

  return { ok: true, exam } as ParseExamResult | ParseAttemptExamResult;
}

export function validateExamData(data: unknown): ParseExamResult {
  return validateExamInternal(data, true);
}

export function validateAttemptExamData(data: unknown): ParseAttemptExamResult {
  return validateExamInternal(data, false);
}

export function parseExamJson(rawInput: string): ParseExamResult {
  const cleaned = stripCodeFences(rawInput);
  if (cleaned.length === 0) {
    return {
      ok: false,
      issues: [{ path: 'root', message: 'Exam JSON input is empty.' }],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Unknown syntax error';
    return {
      ok: false,
      issues: [{ path: 'root', message: `Invalid JSON syntax: ${detail}` }],
    };
  }

  return validateExamData(parsed);
}

export function cloneTable(table: FinancialTable): FinancialTable {
  return {
    ...table,
    columns: [...table.columns],
    ...(table.numericColumns ? { numericColumns: [...table.numericColumns] } : {}),
    rows: table.rows.map((row) => ({
      ...row,
      ...(row.values ? { values: [...row.values] } : {}),
    })),
  };
}

export function cloneExhibit(exhibit: Exhibit): Exhibit {
  return {
    ...exhibit,
    ...(exhibit.tables ? { tables: exhibit.tables.map(cloneTable) } : {}),
    ...(exhibit.notes ? { notes: [...exhibit.notes] } : {}),
  };
}

function stripBlankSecrets(blanks: readonly SelectBlankDef[]): AttemptSelectBlankDef[] {
  return blanks.map(({ correctIndex: _c, ...rest }) => ({
    ...rest,
    options: [...rest.options],
  }));
}

function stripSubPartSecrets(part: SubPart): AttemptSubPart {
  if (part.kind === 'single-choice') {
    const { correctIndex: _c, explanation: _e, ...rest } = part;
    return { ...rest, options: [...rest.options] };
  }
  if (part.kind === 'select-blank') {
    const { explanation: _e, blanks, ...rest } = part;
    return { ...rest, blanks: stripBlankSecrets(blanks) };
  }
  const { correctValue: _cv, tolerance: _t, explanation: _e, ...rest } = part;
  return { ...rest };
}

function stripProFormaRowSecrets(row: ProFormaRow): AttemptProFormaRow {
  switch (row.kind) {
    case 'section-header':
    case 'note':
      return { ...row };
    case 'numeric':
    case 'subtotal':
    case 'total': {
      const { correctValue: _cv, tolerance: _t, explanation: _e, ...rest } = row;
      return { ...rest };
    }
    case 'dropdown': {
      const { correctIndex: _ci, explanation: _e, ...rest } = row;
      return { ...rest, options: [...rest.options] };
    }
    case 'dropdown-numeric': {
      const {
        correctIndex: _ci,
        correctValue: _cv,
        tolerance: _t,
        explanation: _e,
        ...rest
      } = row;
      return { ...rest, options: [...rest.options] };
    }
  }
}

function stripQuestionSecrets(question: Question): AttemptQuestion {
  const baseClone = {
    ...(question.tables ? { tables: question.tables.map(cloneTable) } : {}),
    ...(question.exhibitIds ? { exhibitIds: [...question.exhibitIds] } : {}),
  };

  if (question.kind === 'single-choice') {
    const { correctIndex: _c, explanation: _e, ...rest } = question;
    return { ...rest, ...baseClone, options: [...rest.options] };
  }

  if (question.kind === 'multiple-response') {
    const { correctIndices, explanation: _e, ...rest } = question;
    return {
      ...rest,
      ...baseClone,
      options: [...rest.options],
      requiredSelections: correctIndices.length,
    };
  }

  if (question.kind === 'multi-part') {
    const { explanation: _e, parts, ...rest } = question;
    return {
      ...rest,
      ...baseClone,
      parts: parts.map(stripSubPartSecrets),
    };
  }

  if (question.kind === 'select-blank') {
    const { explanation: _e, blanks, ...rest } = question;
    return {
      ...rest,
      ...baseClone,
      blanks: stripBlankSecrets(blanks),
    };
  }

  if (question.kind === 'numeric') {
    const { correctValue: _cv, tolerance: _t, explanation: _e, ...rest } = question;
    return { ...rest, ...baseClone };
  }

  const { explanation: _e, proForma, exhibits, ...rest } = question;
  return {
    ...rest,
    ...baseClone,
    ...(exhibits ? { exhibits: exhibits.map(cloneExhibit) } : {}),
    proForma: {
      ...proForma,
      rows: proForma.rows.map(stripProFormaRowSecrets),
    },
  };
}

/**
 * Strips all answer keys, tolerances, and explanations from an Exam at Question,
 * SubPart, SelectBlankDef, and ProFormaRow levels to enforce Answer Isolation
 * while an Attempt is in progress.
 */
export function stripAnswerSecrets(exam: Exam): AttemptExam {
  return {
    examTitle: exam.examTitle,
    ...(exam.subject !== undefined ? { subject: exam.subject } : {}),
    durationMinutes: exam.durationMinutes,
    ...(exam.passPercentage !== undefined ? { passPercentage: exam.passPercentage } : {}),
    ...(exam.keyStatus !== undefined ? { keyStatus: exam.keyStatus } : {}),
    ...(exam.exhibits ? { exhibits: exam.exhibits.map(cloneExhibit) } : {}),
    questions: exam.questions.map(stripQuestionSecrets),
  };
}
