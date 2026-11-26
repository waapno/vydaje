import { describe, it, expect } from "vitest";
import { emptyData, monthReport, techInstallment } from "./calc";
const d = { ...emptyData, tech: [{ id: "1", label: "PC", price: 10000 }], days: [{ id: "a", date: "2026-01-05", income: 2000, off: false }, { id: "b", date: "2026-01-06", income: 999, off: true }] };
describe("calc", () => {
  it("splits income 50/50 and ignores off days", () => { expect(monthReport(d, "2026-01").A.share).toBe(1000); });
  it("deducts 10 % of total tech price from each person monthly", () => { expect(techInstallment(d, "2026-01", "2026-01")).toBe(1000); });
  it("stops tech deduction after each half is paid", () => { expect(techInstallment(d, "2026-06", "2026-01")).toBe(0); });
  it("splits recurring shared expenses equally from their start month", () => {
    const data = {
      ...emptyData,
      sharedRecurring: [{ id: "sim", label: "SIM karty", monthly: 600, start: "2026-03" }],
    };

    expect(monthReport(data, "2026-02").A.shared).toBe(0);
    expect(monthReport(data, "2026-03").A.shared).toBe(300);
    expect(monthReport(data, "2026-03").B.shared).toBe(300);
    expect(monthReport(data, "2026-03").A.payout).toBe(-300);
    expect(monthReport(data, "2026-03").B.payout).toBe(-300);
  });
});
