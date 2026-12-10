// Каталог опций и расчёт цены. Бренд BULUT — вымышленный.

export type ModelId = "armchair" | "sofa2" | "sofa3";
export type FabricId = "linen" | "velvet" | "boucle" | "leather";
export type ArmsId = "square" | "round" | "slim";
export type LegsId = "oak" | "walnut" | "black" | "brass";

export type Config = {
  model: ModelId;
  fabric: FabricId;
  color: string;
  arms: ArmsId;
  legs: LegsId;
};

export const MODELS: { id: ModelId; name: string; short: string; seats: number; price: number }[] = [
  { id: "armchair", name: "Кресло", short: "Кресло", seats: 1, price: 38000 },
  { id: "sofa2", name: "Диван 2-местный", short: "2-местный", seats: 2, price: 64000 },
  { id: "sofa3", name: "Диван 3-местный", short: "3-местный", seats: 3, price: 86000 },
];

export const FABRICS: { id: FabricId; name: string; note: string; perSeat: number }[] = [
  { id: "linen", name: "Рогожка", note: "Плотное плетение, практичная", perSeat: 0 },
  { id: "velvet", name: "Велюр", note: "Бархатистая, с мягким блеском", perSeat: 4500 },
  { id: "boucle", name: "Букле", note: "Фактурные петельки, тренд", perSeat: 6500 },
  { id: "leather", name: "Кожа", note: "Гладкая, легко чистится", perSeat: 14000 },
];

export const COLORS: { id: string; name: string; hex: string }[] = [
  { id: "milk", name: "Молочный", hex: "#e8e0d3" },
  { id: "sand", name: "Песочный", hex: "#c9b18e" },
  { id: "terracotta", name: "Терракота", hex: "#b0603d" },
  { id: "mustard", name: "Горчичный", hex: "#c08f35" },
  { id: "sage", name: "Шалфей", hex: "#97a38b" },
  { id: "olive", name: "Оливковый", hex: "#646b46" },
  { id: "rose", name: "Пыльная роза", hex: "#c4958c" },
  { id: "navy", name: "Глубокий синий", hex: "#2e3c56" },
  { id: "graphite", name: "Графит", hex: "#47474a" },
];

export const ARMS: { id: ArmsId; name: string; price: number; width: number; height: number; radius: number }[] = [
  { id: "square", name: "Прямые", price: 0, width: 0.17, height: 0.62, radius: 0.045 },
  { id: "round", name: "Округлые", price: 3500, width: 0.21, height: 0.6, radius: 0.1 },
  { id: "slim", name: "Тонкие", price: 2000, width: 0.075, height: 0.56, radius: 0.03 },
];

export const LEGS: { id: LegsId; name: string; price: number; hex: string; kind: "wood" | "metal" }[] = [
  { id: "oak", name: "Дуб", price: 0, hex: "#c39a69", kind: "wood" },
  { id: "walnut", name: "Орех", price: 2500, hex: "#5c3d29", kind: "wood" },
  { id: "black", name: "Чёрный металл", price: 1800, hex: "#202020", kind: "metal" },
  { id: "brass", name: "Латунь", price: 4900, hex: "#c9a35a", kind: "metal" },
];

export const DEFAULT_CONFIG: Config = {
  model: "sofa3",
  fabric: "boucle",
  color: "sage",
  arms: "round",
  legs: "oak",
};

export const getModel = (id: ModelId) => MODELS.find((m) => m.id === id)!;
export const getFabric = (id: FabricId) => FABRICS.find((f) => f.id === id)!;
export const getColor = (id: string) => COLORS.find((c) => c.id === id) ?? COLORS[0];
export const getArms = (id: ArmsId) => ARMS.find((a) => a.id === id)!;
export const getLegs = (id: LegsId) => LEGS.find((l) => l.id === id)!;

// Геометрия (в метрах) — общая для 3D и для подписи размеров
export const DIM = {
  cushionW: 0.7,
  depth: 0.92,
  legH: 0.14,
  baseH: 0.2,
  backH: 0.5,
};

export function sofaWidth(c: Config) {
  const n = getModel(c.model).seats;
  return n * DIM.cushionW + 2 * getArms(c.arms).width;
}

export function dimensionsLabel(c: Config) {
  const w = Math.round(sofaWidth(c) * 100);
  const d = Math.round(DIM.depth * 100);
  const h = Math.round((DIM.legH + DIM.baseH + DIM.backH) * 100);
  return `${w} × ${d} × ${h} см`;
}

export function priceLines(c: Config) {
  const m = getModel(c.model);
  const f = getFabric(c.fabric);
  const a = getArms(c.arms);
  const l = getLegs(c.legs);
  return [
    { label: "Модель", value: m.name, price: m.price },
    { label: "Ткань", value: `${f.name}, ${getColor(c.color).name.toLowerCase()}`, price: f.perSeat * m.seats },
    { label: "Подлокотники", value: a.name, price: a.price },
    { label: "Ножки", value: l.name, price: l.price },
  ];
}

export const totalPrice = (c: Config) => priceLines(c).reduce((s, l) => s + l.price, 0);

const fmt = new Intl.NumberFormat("ru-RU");
export const formatSom = (n: number) => `${fmt.format(Math.round(n))} сом`;
export const formatPlus = (n: number) => (n === 0 ? "включено" : `+${fmt.format(n)} сом`);
