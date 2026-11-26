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
  it("splits shared stream costs but charges individual costs to one person", () => {
    const data = {
      ...emptyData,
      days: [{ id: "day", date: "2026-03-01", income: 2000, off: false }],
      streamExpenses: [
        { id: "shared", date: "2026-03-01", person: "shared" as const, label: "Benzín", amount: 600 },
        { id: "personal", date: "2026-03-01", person: "A" as const, label: "Odvoz", amount: 100 },
      ],
    };
    const report = monthReport(data, "2026-03");

    expect(report.A.streamShared).toBe(300);
    expect(report.B.streamShared).toBe(300);
    expect(report.A.streamPersonal).toBe(100);
    expect(report.B.streamPersonal).toBe(0);
    expect(report.A.payout).toBe(600);
    expect(report.B.payout).toBe(700);
  });
});
