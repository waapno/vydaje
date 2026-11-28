import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { emptyData, monthReport, recurringFor, sharedRecurringFor, techTotal, type Currency, type Data, type Day, type Person, type SharedRecurring, type StreamExpense } from "@/lib/calc";
import { readBrowserStorage, writeBrowserStorage } from "@/lib/browser-storage";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Stream výkaz – příjmy, výdaje a výplaty" },
    { name: "description", content: "Přehled příjmů ze streamů, výdajů a výplat pro dva streamery." },
    { property: "og:title", content: "Stream výkaz" },
    { property: "og:description", content: "Příjmy 50/50, splátky techniky, opakované výdaje a zálohy." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: App,
});

const uid = () => Math.random().toString(36).slice(2, 9);
const kc = (n: number) => n.toLocaleString("cs-CZ", { maximumFractionDigits: 0 }) + " Kč";
const exchangeRate = (n: number) => n.toLocaleString("cs-CZ", { maximumFractionDigits: 4 }) + " Kč";
const money = (n: number, currency: Currency) => new Intl.NumberFormat("cs-CZ", {
  style: "currency",
  currency,
  maximumFractionDigits: currency === "CZK" ? 0 : 2,
}).format(n);
const today = () => new Date().toISOString().slice(0, 10);
const KEY = "stream-vykaz";
const draftKey = (name: string) => `${KEY}:draft:${name}`;

type StorageHandlers = {
  onStorageError: (key: string, error: unknown) => void;
  onStorageSaved: (key: string) => void;
};

function saveToBrowser(key: string, value: unknown, handlers: StorageHandlers) {
  try {
    writeBrowserStorage(key, value);
    handlers.onStorageSaved(key);
  } catch (error) {
    handlers.onStorageError(key, error);
  }
}

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

function App() {
  const [d, setD] = useState<Data>(emptyData);
  const [ym, setYm] = useState(today().slice(0, 7));
  const [failedStorageKeys, setFailedStorageKeys] = useState<Set<string>>(() => new Set());
  const storageError = failedStorageKeys.size > 0;
  const onStorageError = useCallback((key: string, error: unknown) => {
    console.error(`Browser storage operation failed for "${key}".`, error);
    setFailedStorageKeys((current) => new Set(current).add(key));
  }, []);
  const onStorageSaved = useCallback((key: string) => {
    setFailedStorageKeys((current) => {
      if (!current.has(key)) return current;
      const next = new Set(current);
      next.delete(key);
      return next;
    });
  }, []);
  const storageHandlers = useMemo(
    () => ({ onStorageError, onStorageSaved }),
    [onStorageError, onStorageSaved],
  );
  useEffect(() => {
    try {
      const s = localStorage.getItem(KEY);
      if (s) setD({ ...emptyData, ...JSON.parse(s) });
    } catch (error) {
      onStorageError(KEY, error);
    }
  }, [onStorageError]);
  const save = (n: Data) => {
    setD(n);
    saveToBrowser(KEY, n, storageHandlers);
  };
  const r = monthReport(d, ym);

  const exportJson = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: "application/json" })); a.download = `vykaz-${ym}.json`; a.click(); };
  const importJson = (f?: File) => f && f.text().then((t) => save({ ...emptyData, ...JSON.parse(t) }));

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="font-display text-4xl">Stream výkaz</h1><p className="text-muted-foreground">Příjmy 50/50 · technika · výdaje · výplaty</p></div>
        <div className="flex flex-wrap gap-2">
          <input type="month" className="inp" value={ym} onChange={(e) => setYm(e.target.value)} />
          <button className="btn" onClick={exportJson}>Uložit JSON</button>
          <label className="btn cursor-pointer">Načíst JSON<input type="file" accept=".json" hidden onChange={(e) => importJson(e.target.files?.[0])} /></label>
        </div>
      </header>
      <p role={storageError ? "alert" : "status"} className={`text-sm ${storageError ? "text-destructive" : "text-muted-foreground"}`}>
        {storageError
          ? "Automatické ukládání selhalo. Stáhněte si JSON jako zálohu."
          : "Změny i rozepsané formuláře se ukládají v tomto prohlížeči."}
      </p>

      <section className="grid gap-4 md:grid-cols-3">
        <div className="card"><div className="lbl">Příjem za měsíc</div><div className="big">{kc(r.income)}</div><div className="text-sm text-muted-foreground">{(["CZK", "EUR", "USD"] as Currency[]).filter((currency) => r.incomeByCurrency[currency] > 0).map((currency) => money(r.incomeByCurrency[currency], currency)).join(" · ")}</div><div className="text-sm text-muted-foreground">{r.streamDays} streamů · {r.offDays} off</div></div>
        {(["A", "B"] as Person[]).map((p) => { const x = r[p]; const other = r[p === "A" ? "B" : "A"]; return (
          <div key={p} className="card">
              <label className="block">
                <span className="lbl">Jméno – Streamer {p === "A" ? "1" : "2"}</span>
                <input
                  className="inp mt-1 w-full"
                  aria-label={`Jméno pro Streamer ${p === "A" ? "1" : "2"}`}
                  placeholder={`Streamer ${p === "A" ? "1" : "2"}`}
                  value={d.names[p]}
                  onChange={(e) => save({ ...d, names: { ...d.names, [p]: e.target.value } })}
                />
              </label>
            <div className={`big ${x.payout < 0 ? "text-destructive" : "text-primary"}`}>{kc(x.payout)}</div>
            <dl className="mt-2 grid grid-cols-2 text-sm">
              <dt>Podíl 50 %</dt><dd className="text-right">{kc(x.share)}</dd>
              <dt>Technika</dt><dd className="text-right">−{kc(x.tech)}</dd>
              <dt>Měsíční splátky</dt><dd className="text-right">−{kc(x.rec)}</dd>
              <dt>Společné výdaje (50 %)</dt><dd className="text-right">−{kc(x.shared)}</dd>
              <dt>Palivo / odvoz (společné)</dt><dd className="text-right">−{kc(x.streamShared)}</dd>
              <dt>Palivo / odvoz (individuální)</dt><dd className="text-right">−{kc(x.streamPersonal)}</dd>
              <dt>Zálohy</dt><dd className="text-right">−{kc(x.advances)}</dd>
              <dt>Osobní výdaje</dt><dd className="text-right">−{kc(x.personal)}</dd>
            </dl>
            {x.personal < other.personal && <div className="mt-2 text-sm text-primary">🏆 Šetří víc</div>}
          </div>); })}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Stream dny">
          <StreamDayAdd
            storageKey={draftKey("stream-days")}
            storageHandlers={storageHandlers}
            onAdd={(day) => save({ ...d, days: [...d.days, { id: uid(), ...day }] })}
          />
          <button className="btn mb-2" onClick={() => save({ ...d, days: [...d.days, { id: uid(), date: today(), income: 0, off: true }] })}>+ Dnes OFF</button>
          <List rows={r.days.sort((a, b) => a.date.localeCompare(b.date)).map((x) => {
            const currency = x.currency ?? "CZK";
            const rate = x.exchangeRate ?? 1;
            const incomeCzk = x.income * rate;
            return {
              id: x.id,
              cells: [
                x.date,
                x.off ? <span className="tag">OFF</span> : <span>{money(x.income, currency)}{currency !== "CZK" && <span className="text-muted-foreground"> · kurz {exchangeRate(rate)}/{currency} → {kc(incomeCzk)}</span>}</span>,
                <span>{kc(x.off ? 0 : incomeCzk / 2)} / os.</span>,
              ],
              off: x.off,
            };
          })}
            onToggle={(id) => save({ ...d, days: d.days.map((x) => x.id === id ? { ...x, off: !x.off } : x) })}
            onDel={(id) => save({ ...d, days: d.days.filter((x) => x.id !== id) })} />
        </Panel>

        <Panel title="Technika (rozpočet)">
          <QuickAdd storageKey={draftKey("tech")} storageHandlers={storageHandlers} fields={["text", "num"]} onAdd={([l, n]) => save({ ...d, tech: [...d.tech, { id: uid(), label: l, price: +n }] })} />
          <p className="mb-2 text-sm">Celkem {kc(techTotal(d))} · každý splácí <input className="inp w-16" type="number" value={d.techPct} onChange={(e) => save({ ...d, techPct: +e.target.value })} /> % z celku měsíčně ({kc(techTotal(d) * d.techPct / 100)}) až do své poloviny ({kc(techTotal(d) / 2)}).</p>
          <List rows={d.tech.map((t) => ({ id: t.id, cells: [t.label, kc(t.price)] }))} onDel={(id) => save({ ...d, tech: d.tech.filter((x) => x.id !== id) })} />
        </Panel>

        {(["A", "B"] as Person[]).map((p) => (
          <Panel key={p} title={`Výdaje – ${d.names[p]}`}>
            <QuickAdd storageKey={draftKey(`expense-${p}`)} storageHandlers={storageHandlers} fields={["text", "num"]} onAdd={([l, n]) => save({ ...d, expenses: [...d.expenses, { id: uid(), date: today(), person: p, label: l, amount: +n }] })} />
            <QuickAdd storageKey={draftKey(`advance-${p}`)} storageHandlers={storageHandlers} fields={["text", "num"]} label="+ Záloha" onAdd={([l, n]) => save({ ...d, expenses: [...d.expenses, { id: uid(), date: today(), person: p, label: l, amount: +n, advance: true }] })} />
            <List rows={d.expenses.filter((e) => e.person === p && e.date.startsWith(ym)).map((e) => ({ id: e.id, cells: [e.date, <span>{e.label} {e.advance && <span className="tag">záloha</span>}</span>, kc(e.amount)] }))}
              onDel={(id) => save({ ...d, expenses: d.expenses.filter((x) => x.id !== id) })} />
          </Panel>
        ))}

        <Panel title="Výdaje na palivo / odvoz (stream)" wide>
          <StreamExpenseAdd
            names={d.names}
            storageKey={draftKey("stream-expenses")}
            storageHandlers={storageHandlers}
            onAdd={(expense) => save({ ...d, streamExpenses: [...d.streamExpenses, { id: uid(), ...expense }] })}
          />
          <p className="mb-2 text-sm text-muted-foreground">Společné výdaje se rozdělí 50/50; individuální se odečtou jen přiřazené osobě.</p>
          <List rows={d.streamExpenses.filter((expense) => expense.date.startsWith(ym)).map((expense) => ({
            id: expense.id,
            cells: [
              expense.date,
              expense.label,
              expense.person === "shared" ? "Společné (50/50)" : d.names[expense.person],
              kc(expense.amount),
            ],
          }))} onDel={(id) => save({ ...d, streamExpenses: d.streamExpenses.filter((expense) => expense.id !== id) })} />
        </Panel>

        <Panel title="Opakované měsíční výdaje (půjčka ze streamu)" wide>
          <RecAdd storageKey={draftKey("recurring")} storageHandlers={storageHandlers} names={d.names} onAdd={(x) => save({ ...d, recurring: [...d.recurring, { id: uid(), ...x }] })} />
          <List rows={d.recurring.map((x) => ({ id: x.id, cells: [d.names[x.person], x.label, `${kc(x.monthly)}/měs od ${x.start}`, `${x.months}×`, <b>{recurringFor(x, ym) ? `tento měsíc −${kc(recurringFor(x, ym))}` : "—"}</b>] }))}
            onDel={(id) => save({ ...d, recurring: d.recurring.filter((x) => x.id !== id) })} />
        </Panel>

        <Panel title="Pevné společné měsíční výdaje (50/50)" wide>
          <SharedRecurringAdd
            storageKey={draftKey("shared-recurring")}
            storageHandlers={storageHandlers}
            onAdd={(x) => save({ ...d, sharedRecurring: [...d.sharedRecurring, { id: uid(), ...x }] })}
          />
          <List rows={d.sharedRecurring.map((x) => {
            const eachShare = sharedRecurringFor(x, ym) / 2;
            return {
              id: x.id,
              cells: [x.label, `${kc(x.monthly)}/měs celkem`, x.start, <b>{eachShare ? `−${kc(eachShare)} / osobu` : `začne ${x.start}`}</b>],
            };
          })} onDel={(id) => save({ ...d, sharedRecurring: d.sharedRecurring.filter((x) => x.id !== id) })} />
        </Panel>
      </div>
    </main>
  );
}

function Panel({ title, children, wide }: { title: string; children: React.ReactNode; wide?: boolean }) {
  return <section className={`card ${wide ? "lg:col-span-2" : ""}`}><h2 className="mb-3 font-display text-xl">{title}</h2>{children}</section>;
}

type StreamDayDraft = { date: string; amount: string; currency: Currency; exchangeRate: string };

function isStreamDayDraft(value: unknown): value is StreamDayDraft {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const draft = value as Record<string, unknown>;
  return typeof draft["date"] === "string"
    && typeof draft["amount"] === "string"
    && (draft["currency"] === "CZK" || draft["currency"] === "EUR" || draft["currency"] === "USD")
    && typeof draft["exchangeRate"] === "string";
}

function StreamDayAdd({
  onAdd,
  storageKey,
  storageHandlers,
}: {
  onAdd: (day: Omit<Day, "id">) => void;
  storageKey: string;
  storageHandlers: StorageHandlers;
}) {
  const [day, setDay] = useState<StreamDayDraft>({ date: today(), amount: "", currency: "CZK", exchangeRate: "" });
  useEffect(() => {
    try {
      const saved = readBrowserStorage(storageKey, isStreamDayDraft);
      if (saved) setDay(saved);
    } catch (error) {
      storageHandlers.onStorageError(storageKey, error);
    }
  }, [storageKey, storageHandlers]);
  const update = (next: StreamDayDraft) => {
    setDay(next);
    saveToBrowser(storageKey, next, storageHandlers);
  };
  const rate = day.currency === "CZK" ? 1 : Number(day.exchangeRate);
  return (
    <form className="mb-2 flex flex-wrap gap-2" onSubmit={(e) => {
      e.preventDefault();
      const amount = Number(day.amount);
      if (!day.date || !Number.isFinite(amount) || amount <= 0) return;
      if (day.currency !== "CZK" && (!Number.isFinite(rate) || rate <= 0)) return;
      onAdd({
        date: day.date,
        income: amount,
        off: false,
        currency: day.currency,
        ...(day.currency !== "CZK" ? { exchangeRate: rate } : {}),
      });
      update({ ...day, amount: "" });
    }}>
      <input className="inp" type="date" aria-label="Datum streamu" value={day.date} onChange={(e) => update({ ...day, date: e.target.value })} />
      <input className="inp w-28" type="number" min={0.01} step="any" placeholder="Částka" aria-label="Příjem ze streamu" value={day.amount} onChange={(e) => update({ ...day, amount: e.target.value })} required />
      <select className="inp" aria-label="Měna příjmu" value={day.currency} onChange={(e) => update({ ...day, currency: e.target.value as Currency })}>
        <option value="CZK">Kč</option>
        <option value="EUR">EUR €</option>
        <option value="USD">USD $</option>
      </select>
      {day.currency !== "CZK" && <input className="inp w-36" type="number" min={0.0001} step="any" placeholder={`Kurz Kč / ${day.currency}`} aria-label={`Kurz Kč za 1 ${day.currency}`} value={day.exchangeRate} onChange={(e) => update({ ...day, exchangeRate: e.target.value })} required />}
      <button className="btn btn-primary">+ Přidat stream</button>
    </form>
  );
}

function QuickAdd({
  fields,
  onAdd,
  label = "+ Přidat",
  storageKey,
  storageHandlers,
}: {
  fields: ("date" | "text" | "num")[];
  onAdd: (v: [string, string]) => void;
  label?: string;
  storageKey: string;
  storageHandlers: StorageHandlers;
}) {
  const fieldCount = fields.length;
  const init = fields.map((f) => (f === "date" ? today() : ""));
  const [v, setV] = useState<string[]>(init);
  useEffect(() => {
    try {
      const saved = readBrowserStorage(storageKey, (value): value is string[] =>
        isStringArray(value) && value.length === fieldCount,
      );
      if (saved) setV(saved);
    } catch (error) {
      storageHandlers.onStorageError(storageKey, error);
    }
  }, [storageKey, fieldCount, storageHandlers]);
  const update = (next: string[]) => {
    setV(next);
    saveToBrowser(storageKey, next, storageHandlers);
  };
  return (
    <form className="mb-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v.some((x) => !x)) return; onAdd(v as [string, string]); update(init); }}>
      {fields.map((f, i) => <input key={i} className="inp flex-1" type={f === "num" ? "number" : f} placeholder={f === "num" ? "Kč" : "Popis"} value={v[i]} onChange={(e) => update(v.map((x, j) => (j === i ? e.target.value : x)))} />)}
      <button className="btn btn-primary">{label}</button>
    </form>
  );
}

type RecurringDraft = { person: Person; label: string; total: string; start: string; months: string };

function isRecurringDraft(value: unknown): value is RecurringDraft {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const draft = value as Record<string, unknown>;
  return (draft["person"] === "A" || draft["person"] === "B")
    && typeof draft["label"] === "string"
    && typeof draft["total"] === "string"
    && typeof draft["start"] === "string"
    && typeof draft["months"] === "string";
}

function RecAdd({
  names,
  onAdd,
  storageKey,
  storageHandlers,
}: {
  names: Record<Person, string>;
  onAdd: (x: { person: Person; label: string; monthly: number; start: string; months: number }) => void;
  storageKey: string;
  storageHandlers: StorageHandlers;
}) {
  const [x, setX] = useState<RecurringDraft>({ person: "A", label: "", total: "", start: today(), months: "1" });
  useEffect(() => {
    try {
      const saved = readBrowserStorage(storageKey, isRecurringDraft);
      if (saved) setX(saved);
    } catch (error) {
      storageHandlers.onStorageError(storageKey, error);
    }
  }, [storageKey, storageHandlers]);
  const update = (next: RecurringDraft) => {
    setX(next);
    saveToBrowser(storageKey, next, storageHandlers);
  };
  const monthly = +x.total / Math.max(1, +x.months);
  return (
    <form className="mb-2 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (!x.label || !x.total) return; onAdd({ person: x.person, label: x.label, monthly, start: x.start, months: +x.months }); update({ ...x, label: "", total: "" }); }}>
      <select className="inp" value={x.person} onChange={(e) => update({ ...x, person: e.target.value as Person })}><option value="A">{names.A}</option><option value="B">{names.B}</option></select>
      <input className="inp flex-1" placeholder="Co (např. káva)" value={x.label} onChange={(e) => update({ ...x, label: e.target.value })} />
      <input className="inp w-28" type="number" placeholder="Celkem Kč" value={x.total} onChange={(e) => update({ ...x, total: e.target.value })} />
      <input className="inp" type="date" value={x.start} onChange={(e) => update({ ...x, start: e.target.value })} />
      <input className="inp w-20" type="number" min={1} value={x.months} onChange={(e) => update({ ...x, months: e.target.value })} />
      <span className="self-center text-sm text-muted-foreground">měs. → {kc(monthly || 0)}/měs</span>
      <button className="btn btn-primary">+ Přidat</button>
    </form>
  );
}

type SharedRecurringDraft = { label: string; monthly: string; start: string };

function isSharedRecurringDraft(value: unknown): value is SharedRecurringDraft {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const draft = value as Record<string, unknown>;
  return typeof draft["label"] === "string"
    && typeof draft["monthly"] === "string"
    && typeof draft["start"] === "string";
}

function SharedRecurringAdd({
  onAdd,
  storageKey,
  storageHandlers,
}: {
  onAdd: (expense: Omit<SharedRecurring, "id">) => void;
  storageKey: string;
  storageHandlers: StorageHandlers;
}) {
  const [expense, setExpense] = useState<SharedRecurringDraft>({
    label: "",
    monthly: "",
    start: today().slice(0, 7),
  });
  useEffect(() => {
    try {
      const saved = readBrowserStorage(storageKey, isSharedRecurringDraft);
      if (saved) setExpense(saved);
    } catch (error) {
      storageHandlers.onStorageError(storageKey, error);
    }
  }, [storageKey, storageHandlers]);
  const update = (next: SharedRecurringDraft) => {
    setExpense(next);
    saveToBrowser(storageKey, next, storageHandlers);
  };
  return (
    <form className="mb-2 flex flex-wrap gap-2" onSubmit={(e) => {
      e.preventDefault();
      if (!expense.label.trim() || !expense.monthly || +expense.monthly <= 0 || !expense.start) return;
      onAdd({ label: expense.label.trim(), monthly: +expense.monthly, start: expense.start });
      update({ ...expense, label: "", monthly: "" });
    }}>
      <input className="inp flex-1" placeholder="Popis (např. SIM karty)" value={expense.label} onChange={(e) => update({ ...expense, label: e.target.value })} />
      <input className="inp w-28" type="number" min={0.01} step="any" placeholder="Kč / měsíc" value={expense.monthly} onChange={(e) => update({ ...expense, monthly: e.target.value })} />
      <input className="inp" type="month" value={expense.start} onChange={(e) => update({ ...expense, start: e.target.value })} />
      <span className="self-center text-sm text-muted-foreground">Každému se odečte polovina.</span>
      <button className="btn btn-primary">+ Přidat</button>
    </form>
  );
}

type StreamExpenseDraft = { date: string; person: Person | "shared"; label: string; amount: string };

function isStreamExpenseDraft(value: unknown): value is StreamExpenseDraft {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const draft = value as Record<string, unknown>;
  return typeof draft["date"] === "string"
    && (draft["person"] === "shared" || draft["person"] === "A" || draft["person"] === "B")
    && typeof draft["label"] === "string"
    && typeof draft["amount"] === "string";
}

function StreamExpenseAdd({
  names,
  onAdd,
  storageKey,
  storageHandlers,
}: {
  names: Record<Person, string>;
  onAdd: (expense: Omit<StreamExpense, "id">) => void;
  storageKey: string;
  storageHandlers: StorageHandlers;
}) {
  const [expense, setExpense] = useState<StreamExpenseDraft>({
    date: today(),
    person: "shared",
    label: "",
    amount: "",
  });
  useEffect(() => {
    try {
      const saved = readBrowserStorage(storageKey, isStreamExpenseDraft);
      if (saved) setExpense(saved);
    } catch (error) {
      storageHandlers.onStorageError(storageKey, error);
    }
  }, [storageKey, storageHandlers]);
  const update = (next: StreamExpenseDraft) => {
    setExpense(next);
    saveToBrowser(storageKey, next, storageHandlers);
  };
  return (
    <form className="mb-2 flex flex-wrap gap-2" onSubmit={(e) => {
      e.preventDefault();
      if (!expense.date || !expense.label.trim() || !expense.amount || +expense.amount <= 0) return;
      onAdd({
        date: expense.date,
        person: expense.person,
        label: expense.label.trim(),
        amount: +expense.amount,
      });
      update({ ...expense, label: "", amount: "" });
    }}>
      <input className="inp" type="date" value={expense.date} onChange={(e) => update({ ...expense, date: e.target.value })} />
      <input className="inp flex-1" placeholder="Popis (např. benzín, odvoz)" value={expense.label} onChange={(e) => update({ ...expense, label: e.target.value })} />
      <input className="inp w-28" type="number" min={0.01} step="any" placeholder="Kč" value={expense.amount} onChange={(e) => update({ ...expense, amount: e.target.value })} />
      <select className="inp" value={expense.person} onChange={(e) => update({ ...expense, person: e.target.value as Person | "shared" })}>
        <option value="shared">Společné (50/50)</option>
        <option value="A">{names.A}</option>
        <option value="B">{names.B}</option>
      </select>
      <button className="btn btn-primary">+ Přidat</button>
    </form>
  );
}

function List({ rows, onDel, onToggle }: { rows: { id: string; cells: React.ReactNode[]; off?: boolean }[]; onDel: (id: string) => void; onToggle?: (id: string) => void }) {
  if (!rows.length) return <p className="text-sm text-muted-foreground">Zatím nic.</p>;
  return (
    <table className="w-full text-sm"><tbody>
      {rows.map((r) => <tr key={r.id} className={`border-t ${r.off ? "opacity-60" : ""}`}>
        {r.cells.map((c, i) => <td key={i} className="py-1.5 pr-2">{c}</td>)}
        <td className="text-right whitespace-nowrap">{onToggle && <button className="px-1 text-muted-foreground" onClick={() => onToggle(r.id)}>off/on</button>}<button className="px-1 text-destructive" onClick={() => onDel(r.id)}>✕</button></td>
      </tr>)}
    </tbody></table>
  );
}
