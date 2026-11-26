import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { emptyData, monthReport, recurringFor, techTotal, type Data, type Person } from "@/lib/calc";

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
const today = () => new Date().toISOString().slice(0, 10);
const KEY = "stream-vykaz";

function App() {
  const [d, setD] = useState<Data>(emptyData);
  const [ym, setYm] = useState(today().slice(0, 7));
  useEffect(() => { const s = localStorage.getItem(KEY); if (s) setD({ ...emptyData, ...JSON.parse(s) }); }, []);
  const save = (n: Data) => { setD(n); localStorage.setItem(KEY, JSON.stringify(n)); };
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

      <section className="grid gap-4 md:grid-cols-3">
        <div className="card"><div className="lbl">Příjem za měsíc</div><div className="big">{kc(r.income)}</div><div className="text-sm text-muted-foreground">{r.streamDays} streamů · {r.offDays} off</div></div>
        {(["A", "B"] as Person[]).map((p) => { const x = r[p]; const other = r[p === "A" ? "B" : "A"]; return (
          <div key={p} className="card">
            <input className="lbl bg-transparent" value={d.names[p]} onChange={(e) => save({ ...d, names: { ...d.names, [p]: e.target.value } })} />
            <div className={`big ${x.payout < 0 ? "text-destructive" : "text-primary"}`}>{kc(x.payout)}</div>
            <dl className="mt-2 grid grid-cols-2 text-sm">
              <dt>Podíl 50 %</dt><dd className="text-right">{kc(x.share)}</dd>
              <dt>Technika</dt><dd className="text-right">−{kc(x.tech)}</dd>
              <dt>Měsíční splátky</dt><dd className="text-right">−{kc(x.rec)}</dd>
              <dt>Zálohy</dt><dd className="text-right">−{kc(x.advances)}</dd>
              <dt>Osobní výdaje</dt><dd className="text-right">−{kc(x.personal)}</dd>
            </dl>
            {x.personal < other.personal && <div className="mt-2 text-sm text-primary">🏆 Šetří víc</div>}
          </div>); })}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Stream dny">
          <QuickAdd fields={["date", "num"]} onAdd={([date, n]) => save({ ...d, days: [...d.days, { id: uid(), date, income: +n, off: false }] })} />
          <button className="btn mb-2" onClick={() => save({ ...d, days: [...d.days, { id: uid(), date: today(), income: 0, off: true }] })}>+ Dnes OFF</button>
          <List rows={r.days.sort((a, b) => a.date.localeCompare(b.date)).map((x) => ({ id: x.id, cells: [x.date, x.off ? <span className="tag">OFF</span> : kc(x.income), <span>{kc(x.off ? 0 : x.income / 2)} / os.</span>], off: x.off }))}
            onToggle={(id) => save({ ...d, days: d.days.map((x) => x.id === id ? { ...x, off: !x.off } : x) })}
            onDel={(id) => save({ ...d, days: d.days.filter((x) => x.id !== id) })} />
        </Panel>

        <Panel title="Technika (rozpočet)">
          <QuickAdd fields={["text", "num"]} onAdd={([l, n]) => save({ ...d, tech: [...d.tech, { id: uid(), label: l, price: +n }] })} />
          <p className="mb-2 text-sm">Celkem {kc(techTotal(d))} · každý splácí <input className="inp w-16" type="number" value={d.techPct} onChange={(e) => save({ ...d, techPct: +e.target.value })} /> % z celku měsíčně ({kc(techTotal(d) * d.techPct / 100)}) až do své poloviny ({kc(techTotal(d) / 2)}).</p>
          <List rows={d.tech.map((t) => ({ id: t.id, cells: [t.label, kc(t.price)] }))} onDel={(id) => save({ ...d, tech: d.tech.filter((x) => x.id !== id) })} />
        </Panel>

        {(["A", "B"] as Person[]).map((p) => (
          <Panel key={p} title={`Výdaje – ${d.names[p]}`}>
            <QuickAdd fields={["text", "num"]} onAdd={([l, n]) => save({ ...d, expenses: [...d.expenses, { id: uid(), date: today(), person: p, label: l, amount: +n }] })} />
            <QuickAdd fields={["text", "num"]} label="+ Záloha" onAdd={([l, n]) => save({ ...d, expenses: [...d.expenses, { id: uid(), date: today(), person: p, label: l, amount: +n, advance: true }] })} />
            <List rows={d.expenses.filter((e) => e.person === p && e.date.startsWith(ym)).map((e) => ({ id: e.id, cells: [e.date, <span>{e.label} {e.advance && <span className="tag">záloha</span>}</span>, kc(e.amount)] }))}
              onDel={(id) => save({ ...d, expenses: d.expenses.filter((x) => x.id !== id) })} />
          </Panel>
        ))}

        <Panel title="Opakované měsíční výdaje (půjčka ze streamu)" wide>
          <RecAdd names={d.names} onAdd={(x) => save({ ...d, recurring: [...d.recurring, { id: uid(), ...x }] })} />
          <List rows={d.recurring.map((x) => ({ id: x.id, cells: [d.names[x.person], x.label, `${kc(x.monthly)}/měs od ${x.start}`, `${x.months}×`, <b>{recurringFor(x, ym) ? `tento měsíc −${kc(recurringFor(x, ym))}` : "—"}</b>] }))}
            onDel={(id) => save({ ...d, recurring: d.recurring.filter((x) => x.id !== id) })} />
        </Panel>
      </div>
    </main>
  );
}

function Panel({ title, children, wide }: { title: string; children: React.ReactNode; wide?: boolean }) {
  return <section className={`card ${wide ? "lg:col-span-2" : ""}`}><h2 className="mb-3 font-display text-xl">{title}</h2>{children}</section>;
}

function QuickAdd({ fields, onAdd, label = "+ Přidat" }: { fields: ("date" | "text" | "num")[]; onAdd: (v: [string, string]) => void; label?: string }) {
  const init = fields.map((f) => (f === "date" ? today() : ""));
  const [v, setV] = useState(init);
  return (
    <form className="mb-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v.some((x) => !x)) return; onAdd(v as [string, string]); setV(init); }}>
      {fields.map((f, i) => <input key={i} className="inp flex-1" type={f === "num" ? "number" : f} placeholder={f === "num" ? "Kč" : "Popis"} value={v[i]} onChange={(e) => setV(v.map((x, j) => (j === i ? e.target.value : x)))} />)}
      <button className="btn btn-primary">{label}</button>
    </form>
  );
}

function RecAdd({ names, onAdd }: { names: Record<Person, string>; onAdd: (x: { person: Person; label: string; monthly: number; start: string; months: number }) => void }) {
  const [x, setX] = useState({ person: "A" as Person, label: "", total: "", start: today(), months: "1" });
  const monthly = +x.total / Math.max(1, +x.months);
  return (
    <form className="mb-2 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (!x.label || !x.total) return; onAdd({ person: x.person, label: x.label, monthly, start: x.start, months: +x.months }); setX({ ...x, label: "", total: "" }); }}>
      <select className="inp" value={x.person} onChange={(e) => setX({ ...x, person: e.target.value as Person })}><option value="A">{names.A}</option><option value="B">{names.B}</option></select>
      <input className="inp flex-1" placeholder="Co (např. káva)" value={x.label} onChange={(e) => setX({ ...x, label: e.target.value })} />
      <input className="inp w-28" type="number" placeholder="Celkem Kč" value={x.total} onChange={(e) => setX({ ...x, total: e.target.value })} />
      <input className="inp" type="date" value={x.start} onChange={(e) => setX({ ...x, start: e.target.value })} />
      <input className="inp w-20" type="number" min={1} value={x.months} onChange={(e) => setX({ ...x, months: e.target.value })} />
      <span className="self-center text-sm text-muted-foreground">měs. → {kc(monthly || 0)}/měs</span>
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
