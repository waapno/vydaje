import { describe, it, expect } from "vitest";
import { emptyData, monthReport, techInstallment } from "./calc";
const d = { ...emptyData, tech: [{ id: "1", label: "PC", price: 10000 }], days: [{ id: "a", date: "2026-01-05", income: 2000, off: false }, { id: "b", date: "2026-01-06", income: 999, off: true }] };
describe("calc", () => {
  it("splits income 50/50 and ignores off days", () => { expect(monthReport(d, "2026-01").A.share).toBe(1000); });
  it("converts EUR and USD income to CZK using each stream's saved rate", () => {
    const data = {
      ...emptyData,
      days: [
        { id: "eur", date: "2026-01-05", income: 100, off: false, currency: "EUR" as const, exchangeRate: 25 },
        { id: "usd", date: "2026-01-06", income: 20, off: false, currency: "USD" as const, exchangeRate: 23 },
        { id: "czk", date: "2026-01-07", income: 100, off: false },
      ],
    };
    const report = monthReport(data, "2026-01");

    expect(report.income).toBe(3060);
    expect(report.incomeByCurrency).toEqual({ CZK: 100, EUR: 100, USD: 20 });
    expect(report.A.share).toBe(1530);
  });
  it("rejects foreign-currency income without a valid exchange rate", () => {
    const data = {
      ...emptyData,
      days: [{ id: "eur", date: "2026-01-05", income: 100, off: false, currency: "EUR" as const }],
    };

    expect(() => monthReport(data, "2026-01")).toThrow("Stream eur has an invalid exchange rate.");
  });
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
