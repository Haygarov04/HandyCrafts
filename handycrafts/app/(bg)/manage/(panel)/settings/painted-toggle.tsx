"use client";

import { useState } from "react";

type Key = "pausePeople" | "pausePets";

const rows: { key: Key; title: string; on: string; off: string }[] = [
  {
    key: "pausePeople",
    title: "Хора: само „Оцвети сам“",
    on: "Включено: ръчно оцветените фигурки на хора са сиви в студиото и не могат да се поръчат.",
    off: "Изключено: фигурките на хора се поръчват и оцветени, и „Оцвети сам“.",
  },
  {
    key: "pausePets",
    title: "Животни: само „Оцвети сам“",
    on: "Включено: ръчно оцветените фигурки и ключодържатели на животни са сиви в студиото и не могат да се поръчат.",
    off: "Изключено: фигурките на животни се поръчват и оцветени, и „Оцвети сам“.",
  },
];

/** Switches that stop orders for hand-painted pieces, for people and for pets separately; the kit stays. */
export default function PaintedToggle({ initial }: { initial: Record<Key, boolean> }) {
  const [state, setState] = useState(initial);
  const [busy, setBusy] = useState<Key | null>(null);
  const [error, setError] = useState("");

  async function toggle(key: Key) {
    const next = !state[key];
    setBusy(key);
    setError("");
    try {
      const res = await fetch("/api/manage/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [key]: next }) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Не се записа.");
      setState((prev) => ({ ...prev, [key]: next }));
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Не се записа.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="space-y-3">
      {rows.map((row) => {
        const on = state[row.key];
        return (
          <div key={row.key} className={`rounded-3xl p-5 ${on ? "bg-amber-50" : "bg-white"}`}>
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base">{row.title}</h2>
                <p className="mt-1 text-sm text-ink/60">{on ? row.on : row.off}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={row.title}
                onClick={() => toggle(row.key)}
                disabled={busy !== null}
                className={`relative h-8 w-14 shrink-0 rounded-full transition disabled:opacity-50 ${on ? "bg-ember" : "bg-ink/20"}`}
              >
                <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-7" : "left-1"}`} />
              </button>
            </div>
          </div>
        );
      })}
      {error ? <p className="px-1 text-sm text-red-700">{error}</p> : null}
    </section>
  );
}
