import type { ReactNode } from 'react';

export type Column<Row> = { title: string; isNumber?: boolean; cell: (row: Row) => ReactNode };

type DataTableProps<Row> = { columns: Column<Row>[]; rows: Row[]; keyOf: (row: Row) => string; empty: string };

const classOf = (column: { isNumber?: boolean }) => (column.isNumber ? 'num' : undefined);

export default function DataTable<Row>({ columns, rows, keyOf, empty }: DataTableProps<Row>) {
  if (rows.length === 0) return <p className="usage-none">{empty}</p>;

  return (
    <div className="usage-scroll">
      <table>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.title} className={classOf(column)}>
                {column.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={keyOf(row)}>
              {columns.map((column) => (
                <td key={column.title} className={classOf(column)}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
