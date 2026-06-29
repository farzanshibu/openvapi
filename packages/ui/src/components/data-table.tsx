"use client";

import * as React from "react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./table";

export interface DataTableColumn<T> {
  key: string;
  header: React.ReactNode;
  // Cell renderer; defaults to String(row[key]) when omitted.
  cell?: (row: T) => React.ReactNode;
  // Opt out of click-to-sort for this column (defaults to sortable).
  sortable?: boolean;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  empty?: React.ReactNode;
  // Rows per page. Pagination renders only when rows exceed this. Omit/0 = off.
  pageSize?: number;
}

type SortState = { key: string; dir: "asc" | "desc" } | null;

// Generic table with client-side sorting (click a header to cycle
// asc -> desc -> off) and simple pagination. Constraint is `object` so plain
// interface row types satisfy it — interfaces lack an implicit index signature.
export function DataTable<T extends object>({
  columns,
  rows,
  getRowKey,
  onRowClick,
  empty = "No data",
  pageSize = 0,
}: DataTableProps<T>) {
  const [sort, setSort] = React.useState<SortState>(null);
  const [page, setPage] = React.useState(0);

  const toggleSort = (key: string) => {
    setPage(0);
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  };

  const sorted = React.useMemo(() => {
    if (!sort) return rows;
    const { key, dir } = sort;
    const factor = dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const av = (a as Record<string, unknown>)[key];
      const bv = (b as Record<string, unknown>)[key];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === "number" && typeof bv === "number") {
        return (av - bv) * factor;
      }
      return String(av).localeCompare(String(bv)) * factor;
    });
  }, [rows, sort]);

  const usePaging = pageSize > 0 && sorted.length > pageSize;
  const pageCount = usePaging ? Math.ceil(sorted.length / pageSize) : 1;
  const safePage = Math.min(page, pageCount - 1);
  const visible = usePaging
    ? sorted.slice(safePage * pageSize, safePage * pageSize + pageSize)
    : sorted;

  return (
    <div className="flex flex-col gap-3">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((col) => {
              const sortable = col.sortable !== false;
              const active = sort?.key === col.key;
              return (
                <TableHead
                  key={col.key}
                  onClick={sortable ? () => toggleSort(col.key) : undefined}
                  className={sortable ? "cursor-pointer select-none" : undefined}
                >
                  <span className="inline-flex items-center gap-1">
                    {col.header}
                    {active ? (
                      <span aria-hidden className="text-xs">
                        {sort?.dir === "asc" ? "▲" : "▼"}
                      </span>
                    ) : null}
                  </span>
                </TableHead>
              );
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={columns.length}
                className="text-center text-muted-foreground"
              >
                {empty}
              </TableCell>
            </TableRow>
          ) : (
            visible.map((row) => (
              <TableRow
                key={getRowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={onRowClick ? "cursor-pointer" : undefined}
              >
                {columns.map((col) => (
                  <TableCell key={col.key}>
                    {col.cell
                      ? col.cell(row)
                      : String(
                          (row as Record<string, unknown>)[col.key] ?? "",
                        )}
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {usePaging ? (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Page {safePage + 1} of {pageCount}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              className="rounded-md border px-2 py-1 disabled:opacity-50"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={safePage === 0}
            >
              Previous
            </button>
            <button
              type="button"
              className="rounded-md border px-2 py-1 disabled:opacity-50"
              onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
              disabled={safePage >= pageCount - 1}
            >
              Next
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
