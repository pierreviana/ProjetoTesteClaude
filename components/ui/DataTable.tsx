"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { nextSort, type SortState } from "@/lib/sorting";

// Data table with (1) sortable columns and (2) resizable columns.
//
// Sorting: lists are paginated, so a list passes `sortAction` (a bound Server
// Action) and the server sorts the whole result; tables whose rows are all on
// screen (e.g. the PDV items) pass `sortValues` and sort locally instead.
//
// Resizing: drag the handle on a header's right edge (or focus it and use the
// arrow keys; double-click resets). Widths are a per-viewer convenience saved
// in localStorage per table and applied straight to the DOM (no React state),
// so server and client HTML are identical (no hydration mismatch — gotcha #8).

export interface DataTableColumn {
  header: string;
  align?: "left" | "right";
  /** Hide on small screens (keeps the table readable on phones). */
  hideOnMobile?: boolean;
  /** Visually hidden header (e.g. thumbnail column). */
  srOnly?: boolean;
  /** Allowlisted sort key for this column (omit = not sortable). */
  sortKey?: string;
}

export interface DataTableRow {
  key: string;
  cells: ReactNode[];
  /** Raw values per column, for local sorting (tables without `sortAction`). */
  sortValues?: (string | number | null)[];
}

export interface DataTableProps {
  columns: DataTableColumn[];
  rows: DataTableRow[];
  /** Accessible table caption (visually hidden). */
  caption: string;
  /** Stable id used to remember column widths (e.g. "clientes"). */
  tableId: string;
  /** Current server-side sort (paginated lists). */
  sort?: SortState;
  /** Bound Server Action receiving the clicked sort key. */
  sortAction?: (field: string) => Promise<void>;
}

const MIN_WIDTH = 56;
const STEP = 16;
const storageKey = (tableId: string) => `table-widths:${tableId}`;

function readWidths(tableId: string): number[] | null {
  try {
    const raw = window.localStorage.getItem(storageKey(tableId));
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) && parsed.every((value) => typeof value === "number" && value >= MIN_WIDTH) ? parsed : null;
  } catch {
    return null; // private mode / blocked storage: just don't remember
  }
}

function writeWidths(tableId: string, widths: number[] | null): void {
  try {
    if (widths) window.localStorage.setItem(storageKey(tableId), JSON.stringify(widths));
    else window.localStorage.removeItem(storageKey(tableId));
  } catch {
    // ignore storage failures
  }
}

function compare(a: string | number | null | undefined, b: string | number | null | undefined): number {
  if (a == null || a === "") return b == null || b === "" ? 0 : 1; // empty values last
  if (b == null || b === "") return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "pt-BR", { numeric: true, sensitivity: "base" });
}

function SortIcon({ dir }: { dir?: "asc" | "desc" }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 12" className={`size-3 shrink-0 ${dir ? "text-brand" : "text-brand/40"}`}>
      <path d="M6 2 9 5H3z" fill="currentColor" opacity={dir === "desc" ? 0.3 : 1} />
      <path d="M6 10 3 7h6z" fill="currentColor" opacity={dir === "asc" ? 0.3 : 1} />
    </svg>
  );
}

export function DataTable({ columns, rows, caption, tableId, sort, sortAction }: DataTableProps) {
  const tableRef = useRef<HTMLTableElement>(null);
  const colRefs = useRef<(HTMLTableColElement | null)[]>([]);
  const [pending, startTransition] = useTransition();
  const [localSort, setLocalSort] = useState<SortState | undefined>(undefined);
  const activeSort = sortAction ? sort : localSort;

  // Local sorting (only when the whole data set is on screen).
  const visibleRows = useMemo(() => {
    if (sortAction || !localSort) return rows;
    const index = columns.findIndex((column) => column.sortKey === localSort.field);
    if (index < 0) return rows;
    const sorted = [...rows].sort((a, b) => compare(a.sortValues?.[index], b.sortValues?.[index]));
    return localSort.dir === "desc" ? sorted.reverse() : sorted;
  }, [rows, columns, localSort, sortAction]);

  // ---- column widths (DOM only) ----
  function applyWidths(widths: number[] | null): void {
    const table = tableRef.current;
    if (!table) return;
    colRefs.current.forEach((col, index) => {
      if (col) col.style.width = widths ? `${widths[index]}px` : "";
    });
    table.style.tableLayout = widths ? "fixed" : "";
    table.style.width = widths ? `${Math.max(widths.reduce((sum, width) => sum + width, 0), table.parentElement?.clientWidth ?? 0)}px` : "";
  }

  function currentWidths(): number[] {
    const headers = tableRef.current?.querySelectorAll<HTMLTableCellElement>("thead th") ?? [];
    return Array.from(headers, (th) => Math.max(MIN_WIDTH, Math.round(th.getBoundingClientRect().width) || MIN_WIDTH));
  }

  useEffect(() => {
    const saved = readWidths(tableId);
    if (saved && saved.length === columns.length) applyWidths(saved);
  }, [tableId, columns.length]);

  function resize(index: number, width: number): void {
    const widths = currentWidths();
    widths[index] = Math.max(MIN_WIDTH, Math.round(width));
    applyWidths(widths);
    return writeWidths(tableId, widths);
  }

  function onPointerDown(event: PointerEvent<HTMLSpanElement>, index: number): void {
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startWidth = currentWidths()[index] ?? MIN_WIDTH;
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    const move = (moveEvent: globalThis.PointerEvent) => resize(index, startWidth + moveEvent.clientX - startX);
    const up = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      target.removeEventListener("pointercancel", up);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
    target.addEventListener("pointercancel", up);
  }

  function onHandleKey(event: KeyboardEvent<HTMLSpanElement>, index: number): void {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const width = currentWidths()[index] ?? MIN_WIDTH;
    resize(index, width + (event.key === "ArrowRight" ? STEP : -STEP));
  }

  function resetWidths(): void {
    applyWidths(null);
    writeWidths(tableId, null);
  }

  function onSort(field: string): void {
    if (sortAction) {
      startTransition(() => sortAction(field));
    } else {
      setLocalSort((current) => nextSort(current, field));
    }
  }

  const cellClass = (column: DataTableColumn) =>
    `${column.align === "right" ? "text-right" : "text-left"} ${column.hideOnMobile ? "hidden md:table-cell" : ""}`;

  return (
    <div className="w-full overflow-x-auto rounded-2xl bg-white ring-1 ring-gray-100" aria-busy={pending}>
      <table ref={tableRef} className={`w-full min-w-full text-sm transition-opacity ${pending ? "opacity-60" : ""}`}>
        <caption className="sr-only">{caption}</caption>
        <colgroup>
          {columns.map((column, index) => (
            <col
              key={column.header}
              ref={(element) => {
                colRefs.current[index] = element;
              }}
              className={column.hideOnMobile ? "hidden md:table-column" : undefined}
            />
          ))}
        </colgroup>
        <thead className="bg-brand-soft">
          <tr>
            {columns.map((column, index) => {
              const dir = activeSort && activeSort.field === column.sortKey ? activeSort.dir : undefined;
              const label = column.srOnly ? <span className="sr-only">{column.header}</span> : column.header;
              return (
                <th
                  key={column.header}
                  scope="col"
                  aria-sort={column.sortKey ? (dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none") : undefined}
                  className={`relative select-none px-4 py-3 font-display text-xs font-medium uppercase tracking-wide text-brand ${cellClass(column)}`}
                >
                  {column.sortKey ? (
                    <button
                      type="button"
                      onClick={() => onSort(column.sortKey!)}
                      disabled={pending}
                      title={`Ordenar por ${column.header}`}
                      className={`inline-flex max-w-full items-center gap-1.5 uppercase hover:text-brand-hover ${column.align === "right" ? "flex-row-reverse" : ""}`}
                    >
                      <span className="truncate">{label}</span>
                      <SortIcon dir={dir} />
                    </button>
                  ) : (
                    label
                  )}
                  {/* Resize handle (pointer drag, arrow keys, double-click resets). */}
                  <span
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={`Ajustar largura da coluna ${column.header} (setas ← →; duplo clique restaura)`}
                    tabIndex={0}
                    onPointerDown={(event) => onPointerDown(event, index)}
                    onKeyDown={(event) => onHandleKey(event, index)}
                    onDoubleClick={resetWidths}
                    className="absolute inset-y-1 -right-1 z-10 w-2 cursor-col-resize touch-none rounded after:absolute after:inset-y-1 after:left-1/2 after:w-px after:bg-brand/20 hover:after:bg-brand focus-visible:outline-2 focus-visible:outline-brand"
                  />
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {visibleRows.map((row) => (
            <tr key={row.key} className="transition-colors hover:bg-gray-50">
              {row.cells.map((cell, index) => (
                <td key={columns[index]?.header ?? index} className={`overflow-hidden px-4 py-3 align-middle text-gray-600 ${cellClass(columns[index]!)}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
