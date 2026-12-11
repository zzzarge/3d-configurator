"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import Sofa from "./Sofa";
import { sofaWidth, type Config } from "@/lib/config";
import { anchors, labelEls, type LabelId } from "@/lib/labels";

const damp = THREE.MathUtils.damp;
const TARGET = new THREE.Vector3(0, 0.38, 0);

type Props = {
  config: Config;
  exploded: boolean;
  evening: boolean;
  demo?: boolean;
  onReady?: () => void;
  onInteract?: () => void;
};

export default function Scene({ config, exploded, evening, demo = false, onReady, onInteract }: Props) {
  const [dpr, setDpr] = useState(() => (typeof window === "undefined" ? 1.5 : Math.min(window.devicePixelRatio, 1.75)));
  const [autoRotate, setAutoRotate] = useState(true);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSmall = typeof window !== "undefined" && window.innerWidth < 768;
  // На телефоне камера чуть выше — диван выглядит объёмнее и занимает больше места по вертикали
  const [startPos] = useState<[number, number, number]>(() =>
    typeof window !== "undefined" && window.innerWidth < window.innerHeight ? [2.5, 2.25, 3.9] : [3.2, 1.7, 4.4]
  );

  useEffect(() => () => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
  }, []);

  return (
    <Canvas
      dpr={dpr}
      camera={{ fov: 30, position: startPos, near: 0.1, far: 60 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      style={{ touchAction: "none" }}
      onCreated={({ gl }) => {
        gl.toneMappingExposure = 0.82;
      }}
    >
      <PerformanceMonitor
        onIncline={() => setDpr(Math.min(window.devicePixelRatio, 2))}
        onDecline={() => setDpr(1)}
        flipflops={3}
        onFallback={() => setDpr(1)}
      />
      <Lights evening={evening} />
      <Sofa config={config} exploded={exploded} />
      <ContactShadows
        position={[0, 0, 0]}
        scale={7}
        blur={2.6}
        far={1.6}
        opacity={evening ? 0.6 : 0.42}
        resolution={isSmall ? 256 : 512}
        color="#3b2a1a"
      />
      <OrbitControls
        makeDefault
        target={TARGET}
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={1.8}
        maxDistance={14}
        minPolarAngle={0.35}
        maxPolarAngle={1.48}
        autoRotate={demo || (autoRotate && !exploded)}
        autoRotateSpeed={demo ? 0.9 : 0.55}
        onStart={() => {
          setAutoRotate(false);
          if (idleTimer.current) clearTimeout(idleTimer.current);
          onInteract?.();
        }}
        onEnd={() => {
          idleTimer.current = setTimeout(() => setAutoRotate(true), 7000);
        }}
      />
      <CameraRig width={sofaWidth(config)} exploded={exploded} />
      <ReadySignal onReady={onReady} />
      <LabelProjector />
    </Canvas>
  );
}

const LABEL_IDS: LabelId[] = ["frame", "seat", "back", "legs"];
function LabelProjector() {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    for (const id of LABEL_IDS) {
      const o = anchors[id];
      const el = labelEls[id];
      if (!o || !el) continue;
      o.getWorldPosition(v).project(camera);
      const x = (v.x * 0.5 + 0.5) * size.width;
      const y = (-v.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
  });
  return null;
}

function ReadySignal({ onReady }: { onReady?: () => void }) {
  const frames = useRef(0);
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    if (++frames.current > 3) {
      done.current = true;
      onReady?.();
    }
  });
  return null;
}

/** Плавно подстраивает дистанцию камеры, чтобы модель целиком помещалась в кадр. */
function CameraRig({ width, exploded }: { width: number; exploded: boolean }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const animating = useRef(true);

  const desired = useMemo(() => {
    const fov = (camera.fov * Math.PI) / 180;
    const aspect = size.width / size.height;
    // На вертикальном экране вписываем плотнее — диван крупнее
    const portrait = aspect < 0.9;
    const W = width + (exploded ? 1.1 : portrait ? 0.65 : 0.25);
    const H = exploded ? 1.75 : 1.05;
    const dW = W / 2 / (Math.tan(fov / 2) * aspect);
    const dH = H / 2 / Math.tan(fov / 2);
    const d = portrait ? Math.max(dW, dH) * 0.98 + 0.3 : Math.max(dW, dH) * 1.12 + 0.55;
    return THREE.MathUtils.clamp(d, 2.6, 14);
  }, [camera, size, width, exploded]);

  useEffect(() => {
    animating.current = true;
  }, [desired]);

  useEffect(() => {
    if (!controls) return;
    const stop = () => (animating.current = false);
    controls.addEventListener("start", stop);
    return () => controls.removeEventListener("start", stop);
  }, [controls]);

  const off = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, delta) => {
    if (!animating.current) return;
    const target = controls ? controls.target : TARGET;
    off.copy(camera.position).sub(target);
    const len = off.length();
    const next = damp(len, desired, 2.6, Math.min(delta, 0.05));
    off.setLength(next);
    camera.position.copy(target).add(off);
    if (Math.abs(next - desired) < 0.004) animating.current = false;
  });
  return null;
}

/** Студийный свет (день) и тёплый вечерний свет с торшером. Без внешних HDRI. */
function Lights({ evening }: { evening: boolean }) {
  const scene = useThree((s) => s.scene);
  const key = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const lamp = useRef<THREE.PointLight>(null);
  const dayKey = useMemo(() => new THREE.Color("#ffffff"), []);
  const eveKey = useMemo(() => new THREE.Color("#ffc59a"), []);

  useEffect(() => {
    scene.environmentIntensity = 1;
  }, [scene]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    scene.environmentIntensity = damp(scene.environmentIntensity, evening ? 0.32 : 1, 3, dt);
    if (key.current) {
      key.current.intensity = damp(key.current.intensity, evening ? 0.3 : 1.1, 3, dt);
      key.current.color.lerp(evening ? eveKey : dayKey, 1 - Math.exp(-3 * dt));
    }
    if (hemi.current) hemi.current.intensity = damp(hemi.current.intensity, evening ? 0.1 : 0.3, 3, dt);
    if (lamp.current) lamp.current.intensity = damp(lamp.current.intensity, evening ? 11 : 0, 3, dt);
  });

  return (
    <>
      <hemisphereLight ref={hemi} intensity={0.3} color="#ffffff" groundColor="#d9cfc1" />
      <directionalLight ref={key} position={[3, 5, 2.5]} intensity={1.1} />
      <pointLight ref={lamp} position={[-1.9, 1.5, 1.1]} color="#ffad5e" intensity={0} distance={7} decay={1.6} />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#ece7df"]} />
        <Lightformer form="rect" intensity={1.8} position={[0, 4.5, 0.5]} rotation-x={Math.PI / 2} scale={[7, 4, 1]} />
        <Lightformer form="rect" intensity={1.3} position={[-4.5, 1.6, 2]} rotation-y={Math.PI / 2} scale={[5, 2.2, 1]} />
        <Lightformer form="rect" intensity={0.8} position={[4.5, 1.4, -1]} rotation-y={-Math.PI / 2} scale={[5, 2.2, 1]} />
        <Lightformer form="ring" color="#fff1dc" intensity={1.6} position={[2.5, 2.2, 4.5]} scale={1.6} />
      </Environment>
    </>
  );
}
