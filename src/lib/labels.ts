// Подписи деталей в режиме «Разобрать»: 3D-якоря + DOM-элементы, позиция пишется прямо в style каждый кадр.
import type * as THREE from "three";

export type LabelId = "frame" | "seat" | "back" | "legs";
export const anchors: Partial<Record<LabelId, THREE.Object3D>> = {};
export const labelEls: Partial<Record<LabelId, HTMLDivElement>> = {};

export const anchorRef = (id: LabelId) => (o: THREE.Object3D | null) => {
  if (o) anchors[id] = o;
};
