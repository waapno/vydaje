export type Person = "A" | "B";
export type Currency = "CZK" | "EUR" | "USD";
export type Day = { id: string; date: string; income: number; off: boolean; currency?: Currency; exchangeRate?: number; note?: string };
export type Expense = { id: string; date: string; person: Person; label: string; amount: number; advance?: boolean };
export type StreamExpense = { id: string; date: string; person: Person | "shared"; label: string; amount: number };
export type Recurring = { id: string; person: Person; label: string; monthly: number; start: string; months: number };
export type SharedRecurring = { id: string; label: string; monthly: number; start: string };
export type Tech = { id: string; label: string; price: number };
export type Data = { names: Record<Person, string>; techPct: number; days: Day[]; expenses: Expense[]; streamExpenses: StreamExpense[]; recurring: Recurring[]; sharedRecurring: SharedRecurring[]; tech: Tech[] };

export const emptyData: Data = { names: { A: "Streamer 1", B: "Streamer 2" }, techPct: 10, days: [], expenses: [], streamExpenses: [], recurring: [], sharedRecurring: [], tech: [] };

const mIndex = (ym: string) => { const [y, m] = ym.split("-").map(Number); return (y ?? 0) * 12 + (m ?? 1) - 1; };

export function techTotal(d: Data) { return d.tech.reduce((s, t) => s + t.price, 0); }

function incomeInCzk(day: Day) {
  const currency = day.currency ?? "CZK";
  if (currency === "CZK") return day.income;
  if (typeof day.exchangeRate !== "number" || !Number.isFinite(day.exchangeRate) || day.exchangeRate <= 0) {
    throw new Error(`Stream ${day.id} has an invalid exchange rate.`);
  }
  return day.income * day.exchangeRate;
}

/** Each person owes half the tech; each month pays techPct % of the TOTAL tech price until their half is paid. */
export function techInstallment(d: Data, ym: string, firstYm: string) {
  const total = techTotal(d), half = total / 2, rate = (total * d.techPct) / 100;
  if (!rate) return 0;
  const n = mIndex(ym) - mIndex(firstYm);
  if (n < 0) return 0;
  return Math.max(0, Math.min(rate, half - rate * n));
}

/** Recurring payment for a given month; first month pro-rated from start day. */
export function recurringFor(r: Recurring, ym: string) {
  const n = mIndex(ym) - mIndex(r.start.slice(0, 7));
  if (n < 0 || n >= r.months) return 0;
  return r.monthly;
}

export function sharedRecurringFor(r: SharedRecurring, ym: string) {
  return mIndex(ym) < mIndex(r.start) ? 0 : r.monthly;
}

export function monthReport(d: Data, ym: string) {
  const firstYm = [...d.days.map((x) => x.date), ...d.tech.map(() => "9999")].filter((x) => x !== "9999").sort()[0]?.slice(0, 7) ?? ym;
  const days = d.days.filter((x) => x.date.startsWith(ym));
  const income = days.reduce((s, x) => s + (x.off ? 0 : incomeInCzk(x)), 0);
  const incomeByCurrency = days.reduce<Record<Currency, number>>((totals, day) => {
    if (!day.off) totals[day.currency ?? "CZK"] += day.income;
    return totals;
  }, { CZK: 0, EUR: 0, USD: 0 });
  const tech = techInstallment(d, ym, firstYm);
  const shared = d.sharedRecurring.reduce((sum, expense) => sum + sharedRecurringFor(expense, ym), 0) / 2;
  const streamExpenses = d.streamExpenses.filter((expense) => expense.date.startsWith(ym));
  const sharedStream = streamExpenses.filter((expense) => expense.person === "shared").reduce((sum, expense) => sum + expense.amount, 0) / 2;
  const per = (p: Person) => {
    const exp = d.expenses.filter((e) => e.person === p && e.date.startsWith(ym));
    const personal = exp.filter((e) => !e.advance).reduce((s, e) => s + e.amount, 0);
    const advances = exp.filter((e) => e.advance).reduce((s, e) => s + e.amount, 0);
    const rec = d.recurring.filter((r) => r.person === p).reduce((s, r) => s + recurringFor(r, ym), 0);
    const streamPersonal = streamExpenses.filter((expense) => expense.person === p).reduce((sum, expense) => sum + expense.amount, 0);
    const share = income / 2;
    return {
      share,
      tech,
      rec,
      shared,
      streamShared: sharedStream,
      streamPersonal,
      personal,
      advances,
      payout: share - tech - rec - shared - sharedStream - streamPersonal - advances - personal,
    };
  };
  return { income, incomeByCurrency, days, streamDays: days.filter((x) => !x.off).length, offDays: days.filter((x) => x.off).length, A: per("A"), B: per("B") };
}
