"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ARMS,
  COLORS,
  DEFAULT_CONFIG,
  FABRICS,
  LEGS,
  MODELS,
  dimensionsLabel,
  formatPlus,
  formatSom,
  getColor,
  getModel,
  priceLines,
  totalPrice,
  type Config,
} from "@/lib/config";
import OrderModal from "./OrderModal";
import { labelEls, type LabelId } from "@/lib/labels";
import { DEMO } from "@/lib/demo";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

type StepId = "model" | "fabric" | "color" | "arms" | "legs";
const STEPS: { id: StepId; title: string }[] = [
  { id: "model", title: "Модель" },
  { id: "fabric", title: "Ткань" },
  { id: "color", title: "Цвет" },
  { id: "arms", title: "Подлокотники" },
  { id: "legs", title: "Ножки" },
];

function useAnimatedNumber(value: number) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 600);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = a + (value - a) * eased;
      from.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return shown;
}

export default function Configurator() {
  const [config, setConfig] = useState<Config>(DEFAULT_CONFIG);
  const [exploded, setExploded] = useState(false);
  const [evening, setEvening] = useState(false);
  const [ready, setReady] = useState(false);
  const [touched, setTouched] = useState(false);
  const [tab, setTab] = useState<StepId>("model");
  const [orderOpen, setOrderOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(true);
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const [demo, setDemo] = useState(false);
  const [caption, setCaption] = useState<{ k: string; v: string; outro?: boolean } | null>(null);
  const [captionKey, setCaptionKey] = useState(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const total = totalPrice(config);
  const shownTotal = useAnimatedNumber(total);
  const set = <K extends keyof Config>(k: K, v: Config[K]) => {
    // лёгкая вибрация на Android (iOS игнорирует)
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(8);
    setConfig((c) => ({ ...c, [k]: v }));
  };

  // ?demo — режим автопоказа для записи Reels
  useEffect(() => {
    setDemo(new URLSearchParams(window.location.search).has("demo"));
  }, []);

  useEffect(() => {
    if (!demo || !ready) return;
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const run = () => {
      const s = DEMO[i];
      if (s.cfg) setConfig((c) => ({ ...c, ...s.cfg }));
      if (s.exploded !== undefined) setExploded(s.exploded);
      if (s.evening !== undefined) setEvening(s.evening);
      if (s.cap !== undefined) {
        setCaption(s.cap ? { k: s.cap[0], v: s.cap[1], outro: s.outro } : null);
        setCaptionKey((n) => n + 1);
      }
      timer = setTimeout(() => {
        i = (i + 1) % DEMO.length;
        run();
      }, s.wait);
    };
    timer = setTimeout(run, 700);
    return () => clearTimeout(timer);
  }, [demo, ready]);

  // свайп по нижней панели: вниз — свернуть, вверх — развернуть
  const onSheetTouchStart = (e: React.TouchEvent) => {
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onSheetTouchEnd = (e: React.TouchEvent) => {
    const s = touchStart.current;
    touchStart.current = null;
    if (!s) return;
    const dx = e.changedTouches[0].clientX - s.x;
    const dy = e.changedTouches[0].clientY - s.y;
    if (Math.abs(dy) < 40 || Math.abs(dy) < Math.abs(dx) * 1.5) return;
    setSheetOpen(dy < 0);
    setBreakdownOpen(false);
  };

  const options = (step: StepId, mobile: boolean) => {
    const row = mobile ? "flex gap-2 overflow-x-auto no-scrollbar px-4 pb-1 snap-x scroll-px-4" : "grid grid-cols-3 gap-2";
    switch (step) {
      case "model":
        return (
          <div className={row}>
            {MODELS.map((m) => (
              <Card key={m.id} active={config.model === m.id} onClick={() => set("model", m.id)} mobile={mobile}>
                <SeatsIcon n={m.seats} />
                <div className="mt-2 text-[13px] font-semibold">{m.short}</div>
                <div className="text-[11px] text-muted">от {formatSom(m.price)}</div>
              </Card>
            ))}
          </div>
        );
      case "fabric":
        return (
          <div className={mobile ? row : "grid grid-cols-2 gap-2"}>
            {FABRICS.map((f) => (
              <Card key={f.id} active={config.fabric === f.id} onClick={() => set("fabric", f.id)} mobile={mobile} wide>
                <div className="flex items-center gap-2.5">
                  <FabricSwatch id={f.id} color={getColor(config.color).hex} />
                  <div className="min-w-0 text-left">
                    <div className="text-[13px] font-semibold">{f.name}</div>
                    <div className="text-[11px] text-muted">{f.perSeat ? `+${formatSom(f.perSeat)} / место` : "базовая"}</div>
                  </div>
                </div>
                {!mobile && <div className="mt-2 text-left text-[11px] leading-snug text-muted">{f.note}</div>}
              </Card>
            ))}
          </div>
        );
      case "color":
        return (
          <div className={mobile ? "flex gap-3 overflow-x-auto no-scrollbar px-4 pb-1 pt-1" : "flex flex-wrap gap-3"}>
            {COLORS.map((c) => {
              const active = config.color === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => set("color", c.id)}
                  aria-label={c.name}
                  title={c.name}
                  className="group flex shrink-0 flex-col items-center gap-1.5"
                >
                  <span
                    className={`relative block h-11 w-11 rounded-full transition-transform duration-300 ${active ? "scale-110" : "group-hover:scale-105"}`}
                    style={{
                      background: `radial-gradient(circle at 35% 30%, ${c.hex}cc, ${c.hex} 60%)`,
                      boxShadow: active
                        ? `0 0 0 2px #faf7f2, 0 0 0 3.5px #1e1b17`
                        : "inset 0 0 0 1px rgba(0,0,0,0.08)",
                    }}
                  />
                  <span className={`text-[10px] leading-none ${active ? "text-ink font-semibold" : "text-muted"}`}>{c.name}</span>
                </button>
              );
            })}
          </div>
        );
      case "arms":
        return (
          <div className={row}>
            {ARMS.map((a) => (
              <Card key={a.id} active={config.arms === a.id} onClick={() => set("arms", a.id)} mobile={mobile}>
                <ArmIcon id={a.id} />
                <div className="mt-2 text-[13px] font-semibold">{a.name}</div>
                <div className="text-[11px] text-muted">{formatPlus(a.price)}</div>
              </Card>
            ))}
          </div>
        );
      case "legs":
        return (
          <div className={mobile ? row : "grid grid-cols-2 gap-2"}>
            {LEGS.map((l) => (
              <Card key={l.id} active={config.legs === l.id} onClick={() => set("legs", l.id)} mobile={mobile} wide>
                <div className="flex items-center gap-2.5">
                  <span
                    className="block h-8 w-8 shrink-0 rounded-full"
                    style={{
                      background:
                        l.kind === "metal"
                          ? `linear-gradient(135deg, ${l.hex}, #fff8 45%, ${l.hex} 70%)`
                          : `repeating-linear-gradient(100deg, ${l.hex} 0 3px, ${l.hex}dd 3px 5px)`,
                      boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.1)",
                    }}
                  />
                  <div className="text-left">
                    <div className="text-[13px] font-semibold">{l.name}</div>
                    <div className="text-[11px] text-muted">{formatPlus(l.price)}</div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        );
    }
  };

  const modelName = getModel(config.model).name;

  return (
    <main className="flex h-[100dvh] w-full flex-col overflow-hidden md:flex-row">
      {/* ===== 3D-сцена ===== */}
      <section className="relative min-h-0 flex-1">
        {/* фон: день / вечер */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,#fffdf9_0%,#f3eee6_55%,#e7e0d5_100%)]" />
        <div
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_35%_40%,#5a4636_0%,#2b231d_55%,#17130f_100%)] transition-opacity duration-1000"
          style={{ opacity: evening ? 1 : 0 }}
        />

        <div className="absolute inset-0">
          <Scene
            config={config}
            exploded={exploded}
            evening={evening}
            demo={demo}
            onReady={() => setReady(true)}
            onInteract={() => setTouched(true)}
          />
        </div>

        {/* подписи деталей (режим «Разобрать») */}
        <div className="pointer-events-none absolute inset-0 z-[5] overflow-hidden">
          {(
            [
              ["frame", "Каркас", "массив берёзы"],
              ["seat", "Сиденье", "ППУ HR-35 + синтепух"],
              ["back", "Спинка", "съёмные чехлы"],
              ["legs", "Ножки", LEGS.find((l) => l.id === config.legs)!.name.toLowerCase()],
            ] as [LabelId, string, string][]
          ).map(([id, title, text], i) => (
            <div
              key={id}
              ref={(el) => {
                if (el) labelEls[id] = el;
              }}
              className="absolute left-0 top-0 will-change-transform"
            >
              <div
                className="whitespace-nowrap rounded-full bg-white/90 px-3 py-1.5 text-[11px] leading-tight text-ink shadow-[0_6px_24px_-8px_rgba(40,30,20,0.35)] backdrop-blur transition-all duration-500"
                style={{
                  opacity: exploded ? 1 : 0,
                  transform: `translateY(${exploded ? 0 : 8}px)`,
                  transitionDelay: exploded ? `${250 + i * 90}ms` : "0ms",
                }}
              >
                <span className="font-semibold">{title}</span>
                <span className="text-muted"> · {text}</span>
              </div>
            </div>
          ))}
        </div>

        {/* шапка */}
        <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-4 md:p-7">
          <div className={`pointer-events-auto transition-colors duration-700 ${evening ? "text-cream" : "text-ink"}`}>
            <Logo />
            <div className={`mt-1 text-[11px] tracking-wide ${evening ? "text-cream/60" : "text-muted"}`}>
              Мебельное ателье · Бишкек
            </div>
          </div>
          <div className={`hidden text-right md:block ${evening ? "text-cream" : "text-ink"} transition-colors duration-700`}>
            <div className="font-display text-[34px] leading-none">Bulut Soft</div>
            <div className={`mt-1.5 text-[12px] ${evening ? "text-cream/60" : "text-muted"}`}>
              {modelName} · {dimensionsLabel(config)}
            </div>
          </div>
        </header>

        {/* подсказка */}
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-20 z-10 flex justify-center transition-opacity duration-700 md:bottom-24 ${
            ready && !touched && !exploded && !demo ? "opacity-100" : "opacity-0"
          }`}
        >
          <div className="flex items-center gap-2 rounded-full bg-white/70 px-3.5 py-2 text-[12px] text-ink/80 shadow-sm backdrop-blur">
            <RotateIcon /> Вращайте и приближайте
          </div>
        </div>

        {/* подписи автопоказа */}
        {demo && (
          <div className="pointer-events-none absolute inset-x-0 bottom-[9%] z-10 flex justify-center px-6">
            {caption && (
              <div key={captionKey} className="animate-fade-up text-center">
                <div
                  className={`text-[11px] uppercase tracking-[0.28em] transition-colors duration-700 ${
                    evening ? "text-cream/60" : "text-muted"
                  }`}
                >
                  {caption.k}
                </div>
                <div
                  className={`mt-1 font-display leading-none transition-colors duration-700 ${
                    caption.outro ? "text-[30px] md:text-[40px]" : "text-[42px] md:text-[56px]"
                  } ${evening ? "text-cream" : "text-ink"}`}
                >
                  {caption.v}
                </div>
                {!caption.outro && (
                  <div
                    className={`mt-3 text-[15px] font-semibold tabular-nums transition-colors duration-700 ${
                      evening ? "text-cream/80" : "text-ink/80"
                    }`}
                  >
                    {formatSom(shownTotal)}
                  </div>
                )}
                {caption.outro && <div className="mt-3 text-[13px] text-muted">asmantech.com</div>}
              </div>
            )}
          </div>
        )}

        {/* на весь экран (телефон) */}
        {!demo && (
          <button
            onClick={() => {
              setSheetOpen((v) => !v);
              setBreakdownOpen(false);
            }}
            aria-label={sheetOpen ? "Развернуть 3D на весь экран" : "Показать настройки"}
            className={`absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full shadow-[0_8px_24px_-12px_rgba(30,20,10,0.45)] backdrop-blur-md transition-colors active:scale-95 md:hidden ${
              evening ? "bg-white/15 text-cream" : "bg-white/80 text-ink"
            }`}
          >
            {sheetOpen ? <ExpandIcon /> : <CollapseIcon />}
          </button>
        )}

        {/* панель действий */}
        <div
          className={`absolute inset-x-0 bottom-4 z-10 flex justify-center gap-2 md:bottom-7 ${demo ? "hidden" : ""}`}
        >
          <Pill active={exploded} onClick={() => setExploded((v) => !v)} dark={evening}>
            <ExplodeIcon /> {exploded ? "Собрать" : "Разобрать"}
          </Pill>
          <Pill active={evening} onClick={() => setEvening((v) => !v)} dark={evening}>
            {evening ? <SunIcon /> : <MoonIcon />} {evening ? "День" : "Вечер"}
          </Pill>
        </div>

        {/* загрузка */}
        <div
          className={`absolute inset-0 z-30 flex flex-col items-center justify-center bg-paper transition-opacity duration-700 ${
            ready ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
        >
          <Logo big />
          <div className="mt-5 h-[2px] w-36 overflow-hidden rounded bg-line">
            <div className="h-full w-1/3 animate-[loader_1.1s_ease-in-out_infinite] rounded bg-ink" />
          </div>
          <div className="mt-3 text-[12px] text-muted">Готовим 3D-шоурум…</div>
          <style>{`@keyframes loader{0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}`}</style>
        </div>
      </section>

      {/* ===== Панель: мобильная ===== */}
      <aside
        className={`relative z-20 -mt-4 rounded-t-[22px] bg-cream pb-[max(env(safe-area-inset-bottom),10px)] shadow-[0_-10px_40px_-20px_rgba(40,30,20,0.35)] md:hidden ${
          demo ? "hidden" : ""
        }`}
        onTouchStart={onSheetTouchStart}
        onTouchEnd={onSheetTouchEnd}
      >
        {/* ручка */}
        <button
          onClick={() => {
            setSheetOpen((v) => !v);
            setBreakdownOpen(false);
          }}
          aria-label={sheetOpen ? "Свернуть панель" : "Развернуть панель"}
          className="flex w-full justify-center pb-1 pt-2.5"
        >
          <span className="h-1 w-10 rounded-full bg-[#d8cfc2]" />
        </button>

        <div
          className="grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
          style={{ gridTemplateRows: sheetOpen ? "1fr" : "0fr" }}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="flex gap-1 overflow-x-auto no-scrollbar px-3 pt-1">
              {STEPS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setTab(s.id)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] transition-colors ${
                    tab === s.id ? "bg-ink text-cream" : "text-muted"
                  }`}
                >
                  {s.title}
                </button>
              ))}
            </div>
            <div key={tab} className="animate-fade-up flex h-[124px] items-center">
              <div className="w-full">{options(tab, true)}</div>
            </div>
          </div>
        </div>

        {/* расшифровка цены */}
        <div
          className={`absolute inset-x-3 bottom-[calc(100%-8px)] origin-bottom rounded-2xl bg-white p-4 shadow-[0_20px_50px_-20px_rgba(30,20,10,0.5)] transition-all duration-300 ${
            breakdownOpen ? "translate-y-0 scale-100 opacity-100" : "pointer-events-none translate-y-2 scale-[0.98] opacity-0"
          }`}
        >
          <div className="mb-2 text-[11px] uppercase tracking-[0.16em] text-muted">Из чего складывается цена</div>
          {priceLines(config).map((l) => (
            <div key={l.label} className="flex items-baseline justify-between gap-3 py-1 text-[13px]">
              <span>
                <span className="text-muted">{l.label}: </span>
                {l.value}
              </span>
              <span className="shrink-0 tabular-nums text-muted">
                {l.label === "Модель" ? formatSom(l.price) : formatPlus(l.price)}
              </span>
            </div>
          ))}
          <div className="mt-2 flex justify-between border-t border-line pt-2 text-[13px]">
            <span className="text-muted">Размер</span>
            <span>{dimensionsLabel(config)}</span>
          </div>
        </div>

        <div className={`flex items-center justify-between gap-3 px-4 pt-3 ${sheetOpen ? "border-t border-line" : ""}`}>
          <button onClick={() => setBreakdownOpen((v) => !v)} className="text-left" aria-expanded={breakdownOpen}>
            <div className="flex items-center gap-1 text-[11px] text-muted">
              {modelName}
              <svg
                width="10"
                height="10"
                viewBox="0 0 10 10"
                className={`transition-transform duration-300 ${breakdownOpen ? "rotate-180" : ""}`}
                aria-hidden
              >
                <path d="M2 6.5 5 3.5l3 3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
            </div>
            <div className="text-[20px] font-semibold tabular-nums leading-tight">{formatSom(shownTotal)}</div>
          </button>
          <button
            onClick={() => {
              setBreakdownOpen(false);
              setOrderOpen(true);
            }}
            className="rounded-full bg-ink px-5 py-3 text-[14px] font-semibold text-cream active:scale-[0.97]"
          >
            Оформить заказ
          </button>
        </div>
      </aside>

      {/* ===== Панель: десктоп ===== */}
      <aside className={`hidden w-[420px] shrink-0 flex-col border-l border-line bg-cream ${demo ? "" : "md:flex"}`}>
        <div className="flex-1 overflow-y-auto no-scrollbar px-7 pb-6 pt-7">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted">Конфигуратор</div>
          <h1 className="mt-1 font-display text-[30px] leading-tight">Соберите свой диван</h1>
          <p className="mt-1 text-[13px] text-muted">Меняйте детали — модель и цена обновляются сразу.</p>
          {STEPS.map((s, i) => (
            <Section key={s.id} n={i + 1} title={s.title}>
              {options(s.id, false)}
            </Section>
          ))}
        </div>
        <div className="border-t border-line px-7 py-5">
          <div className="flex items-end justify-between">
            <div>
              <div className="text-[12px] text-muted">Итого · изготовление 14 дней</div>
              <div className="text-[28px] font-semibold tabular-nums leading-tight">{formatSom(shownTotal)}</div>
            </div>
            <div className="pb-1 text-right text-[11px] text-muted">{dimensionsLabel(config)}</div>
          </div>
          <button
            onClick={() => setOrderOpen(true)}
            className="mt-4 w-full rounded-full bg-ink py-3.5 text-[15px] font-semibold text-cream transition hover:bg-black active:scale-[0.99]"
          >
            Оформить заказ
          </button>
          <div className="mt-3 text-center text-[10.5px] text-muted">
            Демо-проект{" "}
            <a href="https://www.asmantech.com" target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
              Asman Tech
            </a>{" "}
            · бренд вымышленный
          </div>
        </div>
      </aside>

      <OrderModal open={orderOpen} onClose={() => setOrderOpen(false)} config={config} />
    </main>
  );
}

/* ---------- маленькие компоненты ---------- */

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="mt-7">
      <div className="mb-3 flex items-baseline gap-2">
        <span className="font-display text-[15px] text-muted">{String(n).padStart(2, "0")}</span>
        <h2 className="text-[14px] font-semibold">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Card({
  active,
  onClick,
  children,
  mobile,
  wide,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  mobile?: boolean;
  wide?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`snap-start rounded-2xl border bg-white px-3 py-3 text-center transition-all duration-300 ${
        mobile ? `shrink-0 ${wide ? "min-w-[168px]" : "min-w-[112px]"}` : ""
      } ${
        active
          ? "border-ink shadow-[0_8px_24px_-14px_rgba(30,27,23,0.6)]"
          : "border-line hover:border-[#cfc6b8]"
      }`}
    >
      <div className="flex flex-col items-center">{children}</div>
    </button>
  );
}

function Pill({ active, onClick, children, dark }: { active: boolean; onClick: () => void; children: ReactNode; dark: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 rounded-full px-4 py-2.5 text-[13px] font-medium shadow-[0_8px_24px_-12px_rgba(30,20,10,0.45)] backdrop-blur-md transition-all duration-300 active:scale-95 ${
        active ? "bg-ink text-cream" : dark ? "bg-white/15 text-cream" : "bg-white/80 text-ink"
      }`}
    >
      {children}
    </button>
  );
}

function Logo({ big }: { big?: boolean }) {
  return (
    <div className={`flex items-center gap-2 ${big ? "scale-125" : ""}`}>
      <svg width="26" height="18" viewBox="0 0 26 18" fill="none" aria-hidden>
        <path
          d="M7 17h13a5 5 0 0 0 .6-9.96A7 7 0 0 0 7.2 6.1 5.5 5.5 0 0 0 7 17Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
      <span className="text-[17px] font-bold tracking-[0.32em]">BULUT</span>
    </div>
  );
}

function SeatsIcon({ n }: { n: number }) {
  const w = 14 + n * 14;
  return (
    <svg width="58" height="26" viewBox="0 0 58 26" fill="none" aria-hidden>
      <g transform={`translate(${(58 - w) / 2} 0)`} stroke="currentColor" strokeWidth="1.4">
        <rect x="0.7" y="9" width="6" height="12" rx="2.5" />
        <rect x={w - 6.7} y="9" width="6" height="12" rx="2.5" />
        <rect x="6.7" y="3" width={w - 13.4} height="9" rx="2" />
        {Array.from({ length: n }).map((_, i) => (
          <rect key={i} x={6.7 + i * 14 + 0.5} y="12.5" width="13" height="7" rx="2" />
        ))}
        <path d={`M3 21v3.5M${w - 3} 21v3.5`} strokeLinecap="round" />
      </g>
    </svg>
  );
}

function ArmIcon({ id }: { id: string }) {
  return (
    <svg width="58" height="26" viewBox="0 0 58 26" fill="none" aria-hidden stroke="currentColor" strokeWidth="1.4">
      <rect x="18" y="12" width="26" height="8" rx="2" />
      {id === "square" && <rect x="9" y="6" width="9" height="16" rx="1.5" />}
      {id === "round" && <rect x="7" y="5" width="11" height="17" rx="5.5" />}
      {id === "slim" && <rect x="14.5" y="7" width="3.5" height="15" rx="1.2" />}
    </svg>
  );
}

function FabricSwatch({ id, color }: { id: string; color: string }) {
  const patterns: Record<string, string> = {
    linen: `repeating-linear-gradient(0deg, #0000 0 2px, #0002 2px 3px), repeating-linear-gradient(90deg, #0000 0 2px, #0002 2px 3px)`,
    velvet: `linear-gradient(135deg, #fff5 0%, #0000 45%, #0003 100%)`,
    boucle: `radial-gradient(circle at 2px 2px, #fff6 1.2px, #0000 1.6px), radial-gradient(circle at 5px 5px, #0002 1.3px, #0000 1.7px)`,
    leather: `linear-gradient(160deg, #fff7 0%, #0000 35%, #0000 70%, #0003 100%)`,
  };
  return (
    <span
      className="block h-9 w-9 shrink-0 rounded-xl"
      style={{
        backgroundColor: color,
        backgroundImage: patterns[id],
        backgroundSize: id === "boucle" ? "6px 6px" : undefined,
        boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.08)",
      }}
    />
  );
}

const icon = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
function ExplodeIcon() {
  return (
    <svg {...icon} aria-hidden>
      <path d="M12 3v5M12 16v5M3 12h5M16 12h5M5.6 5.6l3 3M15.4 15.4l3 3M18.4 5.6l-3 3M8.6 15.4l-3 3" />
    </svg>
  );
}
function MoonIcon() {
  return (
    <svg {...icon} aria-hidden>
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
    </svg>
  );
}
function SunIcon() {
  return (
    <svg {...icon} aria-hidden>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}
function ExpandIcon() {
  return (
    <svg {...icon} aria-hidden>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </svg>
  );
}
function CollapseIcon() {
  return (
    <svg {...icon} aria-hidden>
      <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
    </svg>
  );
}
function RotateIcon() {
  return (
    <svg {...icon} aria-hidden>
      <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
      <path d="M21 3v5h-5" />
    </svg>
  );
}
