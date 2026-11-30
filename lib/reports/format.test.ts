import { describe, expect, it } from "vitest";
import { formatReportDate, reportFileName } from "./format";

describe("report formatting", () => {
  it("uses São Paulo time for the header and the file name", () => {
    // 2026-11-30 01:30 UTC is still 29/11 22:30 in São Paulo.
    const date = new Date("2026-11-30T01:30:00Z");
    expect(formatReportDate(date)).toBe("29/11/2026, 22:30");
    expect(reportFileName("clientes", date)).toBe("clientes-2026-11-29.pdf");
  });
});
