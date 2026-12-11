// Сценарий автопоказа для Reels: открыть сайт с ?demo — диван сам меняет опции по кругу.
import type { Config } from "./config";

export type DemoStep = {
  wait: number; // сколько держать этот шаг, мс
  cfg?: Partial<Config>;
  exploded?: boolean;
  evening?: boolean;
  cap?: [string, string] | null; // [подзаголовок, заголовок]
  outro?: boolean; // финальная карточка студии
};

export const DEMO: DemoStep[] = [
  {
    wait: 2600,
    cfg: { model: "sofa3", fabric: "boucle", color: "milk", arms: "round", legs: "oak" },
    exploded: false,
    evening: false,
    cap: ["Bulut Soft", "Соберите свой диван"],
  },
  { wait: 1800, cfg: { color: "sand" }, cap: ["Цвет", "Песочный"] },
  { wait: 1800, cfg: { color: "terracotta" }, cap: ["Цвет", "Терракота"] },
  { wait: 1800, cfg: { color: "sage" }, cap: ["Цвет", "Шалфей"] },
  { wait: 2300, cfg: { fabric: "velvet", color: "navy" }, cap: ["Ткань", "Велюр"] },
  { wait: 2100, cfg: { legs: "brass" }, cap: ["Ножки", "Латунь"] },
  { wait: 2100, cfg: { arms: "slim" }, cap: ["Подлокотники", "Тонкие"] },
  {
    wait: 2500,
    cfg: { model: "armchair", fabric: "leather", color: "terracotta", arms: "square", legs: "walnut" },
    cap: ["Модель", "Кресло"],
  },
  {
    wait: 2500,
    cfg: { model: "sofa2", fabric: "boucle", color: "mustard", arms: "round", legs: "oak" },
    cap: ["Модель", "2-местный"],
  },
  { wait: 3800, exploded: true, cap: ["Что внутри", "Разобрать"] },
  { wait: 2000, exploded: false, cap: null },
  {
    wait: 3200,
    evening: true,
    cfg: { model: "sofa3", fabric: "velvet", color: "terracotta" },
    cap: ["Свет", "Вечер"],
  },
  { wait: 3400, evening: false, outro: true, cap: ["Asman Tech", "3D-конфигуратор для вашего магазина"] },
];
