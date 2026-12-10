"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { anchorRef } from "@/lib/labels";
import * as THREE from "three";
import { DIM, getArms, getColor, getLegs, getModel, type Config } from "@/lib/config";
import { getFabricNormal } from "@/lib/fabricTextures";

const damp = THREE.MathUtils.damp;
type V3 = [number, number, number];

/** Узел, который плавно едет к своей позиции (+ смещение при «разборке») и плавно появляется/исчезает. */
function Part({
  pos,
  off = [0, 0, 0],
  tilt = [0, 0, 0],
  e,
  show = true,
  children,
}: {
  pos: V3;
  off?: V3;
  tilt?: V3;
  e: RefObject<number>;
  show?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<THREE.Group>(null);
  const init = useRef({ pos, show });
  useLayoutEffect(() => {
    const g = ref.current!;
    g.position.set(...init.current.pos);
    g.scale.setScalar(init.current.show ? 1 : 0.0001);
  }, []);
  useFrame((_, delta) => {
    const g = ref.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    const k = e.current;
    g.position.x = damp(g.position.x, pos[0] + off[0] * k, 6, dt);
    g.position.y = damp(g.position.y, pos[1] + off[1] * k, 6, dt);
    g.position.z = damp(g.position.z, pos[2] + off[2] * k, 6, dt);
    g.rotation.set(tilt[0] * k, tilt[1] * k, tilt[2] * k);
    const s = damp(g.scale.x, show ? 1 : 0.0001, 9, dt);
    g.scale.setScalar(s);
    g.visible = s > 0.01;
  });
  return <group ref={ref}>{children}</group>;
}

/** Плавно растягивает содержимое по X (для основания и спинки при смене модели). */
function StretchX({ x, children }: { x: number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const init = useRef(x);
  useLayoutEffect(() => {
    ref.current!.scale.x = init.current;
  }, []);
  useFrame((_, delta) => {
    if (ref.current) ref.current.scale.x = damp(ref.current.scale.x, x, 6, Math.min(delta, 0.05));
  });
  return <group ref={ref}>{children}</group>;
}

const SLOTS = [0, 1, 2];
const WHITE = new THREE.Color("#ffffff");

export default function Sofa({ config, exploded }: { config: Config; exploded: boolean }) {
  const seats = getModel(config.model).seats;
  const arms = getArms(config.arms);
  const legs = getLegs(config.legs);
  const { cushionW: cw, depth: D, legH, baseH, backH } = DIM;

  const innerW = seats * cw;
  const totalW = innerW + 2 * arms.width;
  const seatTop = legH + baseH;

  // Материалы: один на всю обивку, один на ножки. Цвет плавно перетекает.
  const fabricMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: getColor(config.color).hex,
        roughness: 0.9,
        sheen: 0.05,
        sheenRoughness: 0.5,
        clearcoat: 0.001,
        normalMap: getFabricNormal(config.fabric),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const legMat = useMemo(() => new THREE.MeshStandardMaterial({ color: legs.hex }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const target = useMemo(() => new THREE.Color(), []);
  const legTarget = useMemo(() => new THREE.Color(), []);
  const sheenTarget = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    const m = fabricMat;
    m.normalMap = getFabricNormal(config.fabric);
    // sheen и clearcoat никогда не обнуляем — чтобы не было перекомпиляции шейдера и подлагивания
    switch (config.fabric) {
      case "velvet":
        Object.assign(m, { roughness: 0.82, sheen: 1, sheenRoughness: 0.35, clearcoat: 0.001 });
        m.normalScale.set(0.6, 0.6);
        break;
      case "boucle":
        Object.assign(m, { roughness: 1, sheen: 0.35, sheenRoughness: 0.8, clearcoat: 0.001 });
        m.normalScale.set(1.25, 1.25);
        break;
      case "linen":
        Object.assign(m, { roughness: 0.92, sheen: 0.15, sheenRoughness: 0.7, clearcoat: 0.001 });
        m.normalScale.set(0.9, 0.9);
        break;
      case "leather":
        Object.assign(m, { roughness: 0.42, sheen: 0.05, sheenRoughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.35 });
        m.normalScale.set(0.35, 0.35);
        break;
    }
    m.needsUpdate = false;
  }, [config.fabric, fabricMat]);

  useEffect(() => {
    if (legs.kind === "wood") Object.assign(legMat, { roughness: 0.55, metalness: 0 });
    else if (legs.id === "brass") Object.assign(legMat, { roughness: 0.22, metalness: 1 });
    else Object.assign(legMat, { roughness: 0.38, metalness: 0.75 });
  }, [legs, legMat]);

  // «Разборка» и вступительная анимация
  const e = useRef(0);
  const root = useRef<THREE.Group>(null);
  const intro = useRef(0);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    e.current = damp(e.current, exploded ? 1 : 0, 4.5, dt);
    intro.current = damp(intro.current, 1, 2.6, dt);
    if (root.current) {
      const t = intro.current;
      root.current.rotation.y = (1 - t) * -0.9;
      root.current.position.y = (1 - t) * 0.25;
      root.current.scale.setScalar(0.85 + 0.15 * t);
    }
    const k = 1 - Math.exp(-7 * dt);
    target.set(getColor(config.color).hex);
    fabricMat.color.lerp(target, k);
    sheenTarget.copy(fabricMat.color).lerp(WHITE, 0.35);
    fabricMat.sheenColor.copy(sheenTarget);
    legTarget.set(legs.hex);
    legMat.color.lerp(legTarget, k);
  });

  const lastX = (i: number) => -innerW / 2 + cw / 2 + Math.min(i, seats - 1) * cw;
  const spread = (i: number) => (Math.min(i, seats - 1) - (seats - 1) / 2) * 0.12;

  // Ножки: 4 по углам + 2 средние для 3-местного
  const lx = totalW / 2 - 0.075;
  const lz = D / 2 - 0.08;
  const legSpots: { p: V3; show: boolean }[] = [
    { p: [-lx, 0, lz], show: true },
    { p: [lx, 0, lz], show: true },
    { p: [-lx, 0, -lz], show: true },
    { p: [lx, 0, -lz], show: true },
    { p: [0, 0, lz], show: seats === 3 },
    { p: [0, 0, -lz], show: seats === 3 },
  ];

  return (
    <group ref={root}>
      {/* Основание (каркас) */}
      <Part pos={[0, legH + baseH / 2, 0]} e={e}>
        <StretchX x={innerW + 0.02}>
          <RoundedBox args={[1, baseH, D]} radius={0.04} smoothness={4} material={fabricMat} />
        </StretchX>
        <group position={[0, 0, D / 2 + 0.05]} ref={anchorRef("frame")} />
      </Part>

      {/* Спинка-рама */}
      <Part pos={[0, seatTop + backH / 2 - 0.01, -D / 2 + 0.1]} off={[0, 0.12, -0.38]} e={e}>
        <StretchX x={innerW + 0.02}>
          <RoundedBox args={[1, backH, 0.2]} radius={0.05} smoothness={4} material={fabricMat} />
        </StretchX>
      </Part>

      {/* Подушки сиденья */}
      {SLOTS.map((i) => (
        <Part
          key={`seat-${i}`}
          pos={[lastX(i), seatTop + 0.085, D / 2 - 0.35]}
          off={[spread(i), 0.34, 0.42]}
          e={e}
          show={i < seats}
        >
          <RoundedBox args={[cw - 0.012, 0.17, 0.66]} radius={0.065} smoothness={5} material={fabricMat} />
          {i === Math.floor((seats - 1) / 2) && <group position={[0, 0.16, 0.2]} ref={anchorRef("seat")} />}
        </Part>
      ))}

      {/* Подушки спинки */}
      {SLOTS.map((i) => (
        <Part
          key={`back-${i}`}
          pos={[lastX(i), seatTop + 0.17 + 0.21, -D / 2 + 0.3]}
          off={[spread(i), 0.62, 0.12]}
          tilt={[0.12, 0, 0]}
          e={e}
          show={i < seats}
        >
          <group rotation={[-0.16, 0, 0]}>
            <RoundedBox args={[cw - 0.012, 0.44, 0.2]} radius={0.085} smoothness={5} material={fabricMat} />
          </group>
          {i === seats - 1 && <group position={[0.1, 0.3, 0.1]} ref={anchorRef("back")} />}
        </Part>
      ))}

      {/* Подлокотники */}
      {[-1, 1].map((side) => (
        <Part
          key={`arm-${side}`}
          pos={[side * (innerW / 2 + arms.width / 2), legH + arms.height / 2, 0]}
          off={[side * 0.42, 0.1, 0]}
          tilt={[0, 0, side * -0.08]}
          e={e}
        >
          <ArmMesh key={arms.id} args={[arms.width, arms.height, D]} radius={arms.radius} material={fabricMat} />
        </Part>
      ))}

      {/* Ножки */}
      {legSpots.map((s, i) => (
        <Part key={`leg-${i}`} pos={[s.p[0], s.p[1], s.p[2]]} off={[s.p[0] * 0.12, -0.22, s.p[2] * 0.15]} e={e} show={s.show}>
          <Leg kind={legs.kind} material={legMat} />
          {i === 1 && <group position={[0.05, -0.05, 0.08]} ref={anchorRef("legs")} />}
        </Part>
      ))}
    </group>
  );
}

/** Подлокотник с маленькой «пружинкой» при смене формы. */
function ArmMesh({ args, radius, material }: { args: V3; radius: number; material: THREE.Material }) {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    ref.current!.scale.set(0.6, 0.85, 1);
  }, []);
  useFrame((_, delta) => {
    const g = ref.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    g.scale.x = damp(g.scale.x, 1, 8, dt);
    g.scale.y = damp(g.scale.y, 1, 8, dt);
  });
  return (
    <group ref={ref}>
      <RoundedBox args={args} radius={radius} smoothness={6} material={material} />
    </group>
  );
}

function Leg({ kind, material }: { kind: "wood" | "metal"; material: THREE.Material }) {
  const h = DIM.legH;
  if (kind === "wood")
    return (
      <mesh position={[0, h / 2, 0]} material={material}>
        <cylinderGeometry args={[0.024, 0.015, h, 24]} />
      </mesh>
    );
  return (
    <group>
      <mesh position={[0, h / 2 + 0.006, 0]} material={material}>
        <cylinderGeometry args={[0.011, 0.011, h - 0.012, 20]} />
      </mesh>
      <mesh position={[0, 0.006, 0]} material={material}>
        <cylinderGeometry args={[0.02, 0.022, 0.012, 24]} />
      </mesh>
    </group>
  );
}
