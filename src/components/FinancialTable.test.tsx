import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { FinancialTable as FinancialTableModel } from '../domain/types';
import { FINANCIAL_INDENT_CLASS, FinancialTable } from './FinancialTable';

describe('FinancialTable', () => {
  afterEach(() => {
    cleanup();
  });

  const sampleTable: FinancialTableModel = {
    title: 'ABC Ltd — Statement of Financial Position',
    subtitle: 'As at **30 June 2020**',
    columns: ['Particulars', '2020 (Tk.)', '2019 (Tk.)'],
    rows: [
      { label: 'Assets', kind: 'heading' },
      {
        label: 'Property, plant & equipment',
        values: ['900,000', '700,000'],
        kind: 'line',
        indent: 1,
      },
      {
        label: 'Cash and cash equivalents',
        values: ['250,000', '150,000'],
        kind: 'line',
        indent: 2,
      },
      {
        label: 'Subtotal current assets',
        values: ['250,000', '150,000'],
        kind: 'subtotal',
        indent: 1,
      },
      {
        label: 'Total Assets',
        values: ['1,150,000', '850,000'],
        kind: 'total',
      },
    ],
  };

  it('renders title, subtitle, columns, and right-aligned tabular numeric columns by default', () => {
    const { container } = render(<FinancialTable table={sampleTable} />);

    expect(
      screen.getByText('ABC Ltd — Statement of Financial Position'),
    ).toBeInTheDocument();
    expect(container.querySelector('strong')?.textContent).toBe('30 June 2020');

    const headers = screen.getAllByRole('columnheader');
    expect(headers).toHaveLength(3);
    expect(headers[0].className).toContain('text-left');
    expect(headers[1].className).toContain('text-right');
    expect(headers[1].className).toContain('tabular-nums');
    expect(headers[2].className).toContain('text-right');
  });

  it('applies indentation, subtotal borders, and double bottom border on total rows', () => {
    const { container } = render(<FinancialTable table={sampleTable} />);

    const headingRow = container.querySelector('tr[data-row-kind="heading"]');
    expect(headingRow?.querySelector('td')?.getAttribute('colspan')).toBe('3');

    const lineCells = container.querySelectorAll('tr[data-row-kind="line"] td');
    expect(lineCells[0].className).toContain('pl-7');
    expect(lineCells[3].className).toContain('pl-11');

    const subtotalCells = container.querySelectorAll('tr[data-row-kind="subtotal"] td');
    expect(subtotalCells[0].className).toContain('border-t');
    expect(subtotalCells[0].className).toContain('border-b');

    const totalCells = container.querySelectorAll('tr[data-row-kind="total"] td');
    expect(totalCells[0].className).toContain('border-t');
    expect(totalCells[0].className).toContain('border-double');
    expect(totalCells[0].className).toContain('border-b-4');
  });

  it('renders labels and cell values via RichText without injecting raw HTML (ADR-0003)', () => {
    const xssTable: FinancialTableModel = {
      columns: ['Line Item', 'Amount'],
      rows: [
        {
          label: '<script>alert(1)</script>**Bold**',
          values: ['<img src=x onerror=alert(1)>100'],
          kind: 'line',
        },
      ],
    };

    const { container } = render(<FinancialTable table={xssTable} />);
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('strong')?.textContent).toBe('Bold');
    expect(container.textContent).toContain('<script>alert(1)</script>');
    expect(container.textContent).toContain('<img src=x onerror=alert(1)>100');
  });

  it('exports unified indentation classes consistent with ScenarioWorkspace', () => {
    expect(FINANCIAL_INDENT_CLASS).toEqual({
      0: 'pl-3.5',
      1: 'pl-7',
      2: 'pl-11',
    });

    const { container } = render(<FinancialTable table={sampleTable} />);
    const totalCell = container.querySelector('tr[data-row-kind="total"] td');
    expect(totalCell?.className).toContain('pl-3.5');
  });
});
