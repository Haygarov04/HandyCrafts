"use client";

import { useState } from "react";

/** The switch that stops orders for hand-painted figurines and leaves only the paint-it-yourself kit. */
export default function PaintedToggle({ initial }: { initial: boolean }) {
  const [paused, setPaused] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggle() {
    const next = !paused;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/manage/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paintedPaused: next }) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Не се записа.");
      setPaused(next);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Не се записа.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`rounded-3xl p-5 ${paused ? "bg-amber-50" : "bg-white"}`}>
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base">Само „Оцвети сам“</h2>
          <p className="mt-1 text-sm text-ink/60">
            {paused
              ? "Включено: ръчно оцветените фигурки и ключодържатели са сиви в студиото и не могат да се поръчат. Продава се само „Оцвети сам“."
              : "Изключено: продават се всички продукти."}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={paused}
          aria-label="Само „Оцвети сам“"
          onClick={toggle}
          disabled={busy}
          className={`relative h-8 w-14 shrink-0 rounded-full transition disabled:opacity-50 ${paused ? "bg-ember" : "bg-ink/20"}`}
        >
          <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${paused ? "left-7" : "left-1"}`} />
        </button>
      </div>
      {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
    </section>
  );
}
