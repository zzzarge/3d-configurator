"use client";

import { useEffect, useState } from "react";
import { dimensionsLabel, formatPlus, formatSom, getColor, priceLines, totalPrice, type Config } from "@/lib/config";

export default function OrderModal({ open, onClose, config }: { open: boolean; onClose: () => void; config: Config }) {
  const [sent, setSent] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    if (!open) return;
    setSent(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const lines = priceLines(config);
  const color = getColor(config.color);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center transition-opacity duration-300 md:items-center ${
        open ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
      aria-hidden={!open}
    >
      <div className="absolute inset-0 bg-[#1e1b17]/40 backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Оформление заказа"
        className={`relative w-full max-w-[440px] rounded-t-[26px] bg-cream p-6 pb-[max(env(safe-area-inset-bottom),24px)] shadow-2xl transition-transform duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] md:rounded-[26px] md:pb-6 ${
          open ? "translate-y-0" : "translate-y-10"
        }`}
      >
        <button
          onClick={onClose}
          aria-label="Закрыть"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-black/5"
        >
          ✕
        </button>

        {sent ? (
          <div className="py-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-ink text-2xl text-cream">✓</div>
            <h3 className="mt-5 font-display text-[28px] leading-tight">Спасибо{name ? `, ${name}` : ""}!</h3>
            <p className="mt-2 text-[14px] text-muted">
              Менеджер свяжется с вами, чтобы уточнить детали и привезти образцы ткани.
            </p>
            <p className="mt-4 text-[11px] text-muted">Это демо: заявка никуда не отправляется.</p>
            <button onClick={onClose} className="mt-6 rounded-full bg-ink px-6 py-3 text-[14px] font-semibold text-cream">
              Вернуться к дивану
            </button>
          </div>
        ) : (
          <>
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted">Ваш диван</div>
            <h3 className="mt-1 font-display text-[28px] leading-tight">Bulut Soft</h3>
            <div className="mt-1 flex items-center gap-2 text-[12px] text-muted">
              <span className="inline-block h-3 w-3 rounded-full" style={{ background: color.hex }} />
              {dimensionsLabel(config)}
            </div>

            <ul className="mt-5 divide-y divide-line border-y border-line">
              {lines.map((l) => (
                <li key={l.label} className="flex items-center justify-between gap-4 py-2.5 text-[13px]">
                  <div>
                    <div className="text-muted">{l.label}</div>
                    <div className="font-medium">{l.value}</div>
                  </div>
                  <div className="shrink-0 tabular-nums text-muted">{l.label === "Модель" ? formatSom(l.price) : formatPlus(l.price)}</div>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="text-[13px] text-muted">Итого</span>
              <span className="text-[26px] font-semibold tabular-nums">{formatSom(totalPrice(config))}</span>
            </div>

            <form
              className="mt-5 space-y-2.5"
              onSubmit={(e) => {
                e.preventDefault();
                setSent(true);
              }}
            >
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ваше имя"
                className="w-full rounded-xl border border-line bg-white px-4 py-3 text-[14px] outline-none focus:border-ink"
              />
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+996 ___ ___ ___"
                inputMode="tel"
                className="w-full rounded-xl border border-line bg-white px-4 py-3 text-[14px] outline-none focus:border-ink"
              />
              <button type="submit" className="w-full rounded-full bg-ink py-3.5 text-[15px] font-semibold text-cream">
                Отправить заявку
              </button>
              <p className="text-center text-[11px] text-muted">Демо-версия — данные никуда не отправляются</p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
