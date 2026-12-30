import { memo, useMemo } from 'react';
import type { FinancialTable as FinancialTableModel, FinancialTableRowKind } from '../domain/types';
import { RichText } from './RichText';

export interface FinancialTableProps {
  table: FinancialTableModel;
  className?: string;
}

export const FINANCIAL_INDENT_CLASS: Record<0 | 1 | 2, string> = {
  0: 'pl-3.5',
  1: 'pl-7',
  2: 'pl-11',
};

function getRowCellClass(kind: FinancialTableRowKind): string {
  switch (kind) {
    case 'heading':
      return 'bg-slate-50/70 font-semibold text-slate-900';
    case 'subtotal':
      return 'border-t border-b border-slate-400 bg-slate-50/40 font-semibold text-slate-900';
    case 'total':
      return 'border-t border-slate-500 border-b-4 border-double border-slate-800 bg-slate-50/70 font-bold text-slate-950';
    case 'line':
    default:
      return 'border-b border-slate-100 text-slate-800';
  }
}

/**
 * Crisp accounting table renderer with indentation, right-aligned tabular numeric columns,
 * subtotal/total double-underline borders, and XSS-safe RichText rendering (ADR-0003).
 */
export const FinancialTable = memo(function FinancialTable({
  table,
  className = '',
}: FinancialTableProps) {
  const numericColumnSet = useMemo(
    () =>
      new Set<number>(
        table.numericColumns ??
          table.columns.map((_, idx) => idx).filter((idx) => idx !== 0),
      ),
    [table.numericColumns, table.columns],
  );

  return (
    <div
      className={`exam-reading-font overflow-hidden rounded-lg border border-slate-200 bg-white ${className}`.trim()}
    >
      {(table.title || table.subtitle) && (
        <div className="border-b border-slate-200 bg-slate-50/80 px-3.5 py-2.5">
          {table.title && (
            <h4 className="text-sm font-semibold text-slate-900">
              <RichText text={table.title} />
            </h4>
          )}
          {table.subtitle && (
            <p className="mt-0.5 text-xs text-slate-600">
              <RichText text={table.subtitle} />
            </p>
          )}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-300 bg-slate-50 text-slate-700">
              {table.columns.map((col, colIdx) => {
                const isNumeric = numericColumnSet.has(colIdx);
                return (
                  <th
                    key={colIdx}
                    scope="col"
                    className={`px-3.5 py-2 font-semibold ${
                      isNumeric ? 'text-right tabular-nums' : 'text-left'
                    }`}
                  >
                    <RichText text={col} />
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rowIdx) => {
              const kind: FinancialTableRowKind = row.kind ?? 'line';
              const indent = row.indent ?? 0;
              const indentClass = FINANCIAL_INDENT_CLASS[indent] ?? FINANCIAL_INDENT_CLASS[0];
              const rowCellClass = getRowCellClass(kind);
              const values = row.values ?? [];

              if (kind === 'heading' && values.length === 0) {
                return (
                  <tr key={rowIdx} data-row-kind={kind}>
                    <td
                      colSpan={table.columns.length}
                      className={`py-2 pr-3.5 ${indentClass} ${rowCellClass}`}
                    >
                      <RichText text={row.label} />
                    </td>
                  </tr>
                );
              }

              return (
                <tr key={rowIdx} data-row-kind={kind}>
                  <td className={`py-2 pr-3.5 ${indentClass} ${rowCellClass}`}>
                    <RichText text={row.label} />
                  </td>
                  {table.columns.slice(1).map((_, offsetIdx) => {
                    const colIdx = offsetIdx + 1;
                    const isNumeric = numericColumnSet.has(colIdx);
                    const cellValue = values[offsetIdx] ?? '';
                    return (
                      <td
                        key={colIdx}
                        className={`px-3.5 py-2 ${rowCellClass} ${
                          isNumeric ? 'text-right tabular-nums whitespace-nowrap' : 'text-left'
                        }`}
                      >
                        {cellValue !== '' ? <RichText text={cellValue} /> : null}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
});
