"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, Html, Sparkles } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import { useMemo, useRef, type MutableRefObject } from "react";
import { clamp, seg, ease, lerp, T, type StoryRef } from "@/lib/story";
import type { CorePhase } from "./QuantumCore";

type Story = MutableRefObject<StoryRef>;

const PHASE_COLOR: Record<CorePhase, string> = {
  idle: "#35c6f0", charge: "#ffa726", crack: "#ff4d6a", shatter: "#ff4d6a", shield: "#00e6a7",
};
const UP = new THREE.Vector3(0, 1, 0);

/** Hexagon outline with rounded corners (quadratic bezier at each vertex). */
function roundedHexShape(r: number, corner: number) {
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = Math.PI / 6 + (i * Math.PI) / 3;
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
  });
  const s = new THREE.Shape();
  pts.forEach((c, i) => {
    const p = pts[(i + 5) % 6], n = pts[(i + 1) % 6];
    const a = c.clone().lerp(p, corner / c.distanceTo(p));
    const b = c.clone().lerp(n, corner / c.distanceTo(n));
    if (i === 0) s.moveTo(a.x, a.y); else s.lineTo(a.x, a.y);
    s.quadraticCurveTo(c.x, c.y, b.x, b.y);
  });
  s.closePath();
  return s;
}

/** Shared accent material + colour, retinted by Q-Day phase (cyan → amber → red → green). */
function useAccent() {
  return useMemo(() => {
    const color = new THREE.Color(PHASE_COLOR.idle);
    const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    const beam = new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    return { color, mat, beam };
  }, []);
}
type Accent = ReturnType<typeof useAccent>;

/* ------------------------------------------------------------------ */
/*  Device: base, lifting lid, dial, LED, policy readout               */
/* ------------------------------------------------------------------ */
function Device({ story, mobile }: { story: Story; mobile: boolean }) {
  const root = useRef<THREE.Group>(null!);
  const lid = useRef<THREE.Group>(null!);
  const knob = useRef<THREE.Group>(null!);
  const led = useRef<THREE.Mesh>(null!);
  const readout = useRef<HTMLDivElement>(null!);
  const verdict = useRef<HTMLDivElement>(null!);

  const seg_ = mobile ? 5 : 12;
  const baseGeo = useMemo(() => new THREE.ExtrudeGeometry(roundedHexShape(3, 0.6), { depth: 1, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.1, bevelSegments: 5, curveSegments: seg_ }), [seg_]);
  const lidGeo = useMemo(() => new THREE.ExtrudeGeometry(roundedHexShape(2.96, 0.6), { depth: 0.16, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.06, bevelSegments: 4, curveSegments: seg_ }), [seg_]);
  const tickMesh = useRef<THREE.InstancedMesh>(null!);

  useMemo(() => {
    // tick marks are positioned once in the first frame (see below)
  }, []);

  useFrame((state) => {
    const s = story.current;
    const p = s.p, t = state.clock.elapsedTime;
    const lift = ease(seg(p, T.core[0] - 0.03, T.core[1] + 0.02));

    // slow turn through the story, settling dial-forward for the close-up
    root.current.rotation.y = lerp(-0.62 + p * 1.6, 0.0, ease(seg(p, 0.18, 0.36))) + lift * 0.18;
    root.current.position.y = Math.sin(t * 0.6) * 0.05;

    lid.current.position.set(0, 1.12 + lift * 2.5, -lift * 1.05);
    lid.current.rotation.set(-lift * 0.34, lift * 0.08, lift * -0.06);

    knob.current.rotation.y = p * 38;
    (led.current.material as THREE.MeshBasicMaterial).color.setScalar(0.65 + Math.sin(t * 2.1) * 0.35);

    if (tickMesh.current && !tickMesh.current.userData.set) {
      const m = new THREE.Matrix4();
      for (let i = 0; i < 56; i++) {
        const a = (i / 56) * Math.PI * 2;
        m.compose(new THREE.Vector3(Math.cos(a) * 0.74, 0, Math.sin(a) * 0.74), new THREE.Quaternion().setFromAxisAngle(UP, -a), new THREE.Vector3(1, 1, 1));
        tickMesh.current.setMatrixAt(i, m);
      }
      tickMesh.current.instanceMatrix.needsUpdate = true;
      tickMesh.current.userData.set = true;
    }

    if (readout.current) {
      readout.current.style.opacity = String(s.policy);
      if (verdict.current) {
        const blocked = s.blocked > 0.5;
        verdict.current.textContent = blocked ? "BLOCKED · MAX 50/TX" : "CHECKING…";
        verdict.current.style.color = blocked ? "#ff6b84" : "#7fa6c8";
      }
    }
  });

  return (
    <group ref={root}>
      {/* base shell (blue underglow like the reference) */}
      <mesh geometry={baseGeo} rotation={[-Math.PI / 2, 0, 0]} castShadow>
        <meshPhysicalMaterial color="#050b16" metalness={0.6} roughness={0.42} clearcoat={0.25} envMapIntensity={0.4} emissive="#0b2f78" emissiveIntensity={0.42} />
      </mesh>

      {/* lid */}
      <group ref={lid} position={[0, 1.12, 0]}>
        <mesh geometry={lidGeo} rotation={[-Math.PI / 2, 0, 0]}>
          <meshPhysicalMaterial color="#03060a" metalness={0.5} roughness={0.3} clearcoat={1} clearcoatRoughness={0.1} envMapIntensity={0.5} />
        </mesh>

        {/* dial */}
        <group position={[-1.3, 0.22, 1.15]}>
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.78, 0.82, 0.06, 48]} />
            <meshStandardMaterial color="#0b1118" metalness={0.8} roughness={0.35} />
          </mesh>
          <group ref={knob}>
            <mesh position={[0, 0.17, 0]}>
              <cylinderGeometry args={[0.5, 0.52, 0.28, 56]} />
              <meshPhysicalMaterial color="#10161d" metalness={0.9} roughness={0.28} clearcoat={0.4} />
            </mesh>
            <mesh position={[0, 0.315, 0]}>
              <cylinderGeometry args={[0.42, 0.42, 0.02, 56]} />
              <meshStandardMaterial color="#05080c" metalness={0.5} roughness={0.5} />
            </mesh>
            <mesh position={[0.3, 0.33, 0]}>
              <boxGeometry args={[0.1, 0.012, 0.025]} />
              <meshBasicMaterial color="#9fd8ff" toneMapped={false} />
            </mesh>
          </group>
          <instancedMesh ref={tickMesh} args={[undefined, undefined, 56]} position={[0, 0.07, 0]}>
            <boxGeometry args={[0.012, 0.012, 0.06]} />
            <meshBasicMaterial color="#8cc6e8" toneMapped={false} />
          </instancedMesh>
        </group>

        {/* status LED */}
        <mesh ref={led} position={[1.55, 0.24, -1.2]}>
          <sphereGeometry args={[0.05, 16, 16]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </mesh>

        {/* policy readout, printed on the lid surface */}
        <Html transform position={[0.25, 0.24, 0.55]} rotation={[-Math.PI / 2, 0, -0.14]} scale={0.22} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
          <div ref={readout} style={{ opacity: 0, fontFamily: "var(--font-readout), monospace", color: "#dfe9f2", whiteSpace: "nowrap", letterSpacing: "0.12em", textShadow: "0 0 12px rgba(120,200,255,0.35)" }}>
            <div style={{ fontSize: 30, fontWeight: 700 }}>POLICY ENGINE</div>
            <div style={{ fontSize: 40 }}>SEND 500 QOR</div>
            <div ref={verdict} style={{ fontSize: 26 }}>CHECKING…</div>
          </div>
        </Html>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Interior: platform, emitters, crystal, beams, shatter, shield      */
/* ------------------------------------------------------------------ */
const CRYSTAL_Y = 2.0;
const EMITTER_R = 1.85;
const SHIELD_R = 1.45;

function Interior({ story, mobile, accent }: { story: Story; mobile: boolean; accent: Accent }) {
  const crystal = useRef<THREE.Group>(null!);
  const crystalMat = useRef<THREE.MeshPhysicalMaterial>(null!);
  const light = useRef<THREE.PointLight>(null!);
  const emitters = useRef<(THREE.Group | null)[]>([]);
  const beams = useRef<(THREE.Mesh | null)[]>([]);
  const beamsOut = useRef<(THREE.Mesh | null)[]>([]);
  const shards = useRef<THREE.InstancedMesh>(null!);
  const shieldA = useRef<THREE.Mesh>(null!);
  const shieldB = useRef<THREE.Mesh>(null!);
  const sparksRef = useRef<THREE.Points>(null!);
  const ring = useRef<THREE.Mesh>(null!);

  const phaseSince = useRef({ phase: "idle" as CorePhase, at: 0 });
  const N_SHARDS = mobile ? 40 : 90;
  const sh = useMemo(() => ({
    pos: Array.from({ length: N_SHARDS }, () => new THREE.Vector3()),
    vel: Array.from({ length: N_SHARDS }, () => new THREE.Vector3()),
    rot: Array.from({ length: N_SHARDS }, () => new THREE.Euler()),
    spin: Array.from({ length: N_SHARDS }, () => new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(6)),
    size: Array.from({ length: N_SHARDS }, () => 0.5 + Math.random() * 1.2),
    done: false,
  }), [N_SHARDS]);

  const N_SPARKS = mobile ? 60 : 160;
  const sparks = useMemo(() => ({
    pos: new Float32Array(N_SPARKS * 3),
    vel: new Float32Array(N_SPARKS * 3),
    life: new Float32Array(N_SPARKS),
    head: 0,
  }), [N_SPARKS]);

  const tmp = useMemo(() => ({
    d: new THREE.Object3D(), v: new THREE.Vector3(), w: new THREE.Vector3(), q: new THREE.Quaternion(), target: new THREE.Color(),
  }), []);

  const crystalGeo = useMemo(() => new THREE.IcosahedronGeometry(0.5, 1), []);

  useFrame((state, dt) => {
    const s = story.current;
    const t = state.clock.elapsedTime;
    const open = ease(seg(s.p, T.core[0] - 0.02, T.core[1] + 0.02));
    const ph = s.phase;

    if (phaseSince.current.phase !== ph) {
      phaseSince.current = { phase: ph, at: t };
      if (ph === "shatter") {
        sh.done = false;
        for (let i = 0; i < N_SHARDS; i++) {
          sh.pos[i].set(0, CRYSTAL_Y, 0);
          sh.vel[i].set(Math.random() - 0.5, Math.random() - 0.35, Math.random() - 0.5).normalize().multiplyScalar(1.2 + Math.random() * 3.6);
        }
      }
    }
    const since = t - phaseSince.current.at;

    // retint everything to the current phase colour
    tmp.target.set(PHASE_COLOR[ph]);
    accent.color.lerp(tmp.target, 1 - Math.pow(0.001, dt));
    accent.mat.color.copy(accent.color);
    accent.beam.color.copy(accent.color);

    // crystal
    const shattered = ph === "shatter" && since > 0.06;
    const reform = ph === "shield" ? ease(seg(since, 0.2, 1.3)) : 1;
    const crystalOn = open > 0.01 && !shattered;
    crystal.current.visible = crystalOn;
    crystal.current.position.set(0, CRYSTAL_Y + Math.sin(t * 0.9) * 0.06, 0);
    crystal.current.rotation.y = t * 0.35;
    const k = 0.9 + open * 0.1;
    crystal.current.scale.setScalar(k * (ph === "shield" ? 0.55 + 0.45 * reform : 1) * (1 + Math.sin(t * 1.6) * 0.025));
    if (crystalMat.current) {
      crystalMat.current.emissive.copy(accent.color);
      crystalMat.current.color.copy(accent.color).lerp(new THREE.Color("#ffffff"), 0.55);
      crystalMat.current.emissiveIntensity = (ph === "crack" ? 2.4 + Math.sin(t * 40) * 0.6 : ph === "charge" ? 1.8 : 1.3) * Math.min(1, open * 1.5);
    }
    light.current.color.copy(accent.color);
    light.current.intensity = (crystalOn ? 7 : 0) * open * (1 + Math.sin(t * 1.6) * 0.1);
    ring.current.visible = open > 0.01;

    // beam power by phase
    const power = ph === "idle" ? 0.35 : ph === "charge" ? Math.min(1, 0.4 + since * 0.2) : ph === "crack" ? 1 : ph === "shatter" ? Math.max(0.15, 1 - since) : 0.7;
    const crackJit = ph === "crack" ? 0.85 + Math.sin(t * 31) * 0.1 + Math.sin(t * 17.3) * 0.08 : 1;
    const shieldOn = ph === "shield" && since > 0.4;
    const cPos = crystal.current.position;

    // emitters + beams
    for (let i = 0; i < 3; i++) {
      const e = emitters.current[i], b = beams.current[i], bo = beamsOut.current[i];
      if (!e || !b || !bo) continue;
      const a = (i * Math.PI * 2) / 3 + 0.6 + t * 0.09 + Math.sin(t * 0.37 + i * 2.1) * 0.1;
      const r = EMITTER_R * (1 + Math.sin(t * 0.43 + i * 1.7) * 0.03);
      e.position.set(Math.cos(a) * r, 1.62 + Math.sin(t * 0.8 + i) * 0.03, Math.sin(a) * r);
      e.lookAt(cPos);
      e.visible = open > 0.01;

      const head = tmp.v.copy(e.position);
      const dir = tmp.w.copy(cPos).sub(head);
      const full = dir.length();
      dir.normalize();
      const len = shieldOn ? full - SHIELD_R * ease(seg(since, 0.4, 1.4)) : full;
      b.visible = open > 0.3 && len > 0.05;
      if (b.visible) {
        b.position.copy(head).addScaledVector(dir, len / 2);
        b.quaternion.setFromUnitVectors(UP, dir);
        const rad = (0.012 + power * 0.035) * crackJit;
        b.scale.set(rad, len, rad);
      }
      bo.visible = open > 0.3 && !shieldOn && ph !== "shatter";
      if (bo.visible) {
        const L = 9;
        bo.position.copy(cPos).addScaledVector(dir, L / 2);
        bo.quaternion.setFromUnitVectors(UP, dir);
        const rad = (0.008 + power * 0.016);
        bo.scale.set(rad, L, rad);
      }

      // deflection sparks at the shield surface
      if (shieldOn && Math.random() < 0.5) {
        const i3 = sparks.head * 3;
        const hit = tmp.w.copy(dir).multiplyScalar(-SHIELD_R).add(cPos);
        sparks.pos[i3] = hit.x; sparks.pos[i3 + 1] = hit.y; sparks.pos[i3 + 2] = hit.z;
        const out = hit.clone().sub(cPos).normalize();
        sparks.vel[i3] = out.x * 1.6 + (Math.random() - 0.5) * 2;
        sparks.vel[i3 + 1] = out.y * 1.6 + (Math.random() - 0.5) * 2;
        sparks.vel[i3 + 2] = out.z * 1.6 + (Math.random() - 0.5) * 2;
        sparks.life[sparks.head] = 1;
        sparks.head = (sparks.head + 1) % N_SPARKS;
      }
    }

    // shards (shatter)
    const sm = shards.current;
    if (sm) {
      const active = (ph === "shatter" || ph === "shield") && !sh.done && s.p >= T.shatter - 0.01;
      sm.visible = active;
      if (active) {
        const age = ph === "shatter" ? since : since + 1;
        for (let i = 0; i < N_SHARDS; i++) {
          sh.pos[i].addScaledVector(sh.vel[i], dt);
          sh.vel[i].multiplyScalar(0.985);
          sh.vel[i].y -= 0.5 * dt;
          sh.rot[i].x += sh.spin[i].x * dt; sh.rot[i].y += sh.spin[i].y * dt; sh.rot[i].z += sh.spin[i].z * dt;
          tmp.d.position.copy(sh.pos[i]);
          tmp.d.rotation.copy(sh.rot[i]);
          tmp.d.scale.setScalar(sh.size[i] * Math.max(0, 1 - age / 3.2));
          tmp.d.updateMatrix();
          sm.setMatrixAt(i, tmp.d.matrix);
        }
        sm.instanceMatrix.needsUpdate = true;
        if (age > 3.3) sh.done = true;
      }
      (sm.material as THREE.MeshBasicMaterial).color.set(ph === "shield" ? "#9fffe0" : "#ff7a92");
    }

    // shield
    const g = ph === "shield" ? ease(seg(since, 0, 1.3)) : 0;
    for (const [m, speed, scale] of [[shieldA.current, 0.18, 1], [shieldB.current, -0.28, 0.78]] as const) {
      if (!m) continue;
      m.visible = g > 0.01;
      m.position.copy(cPos);
      m.scale.setScalar(SHIELD_R * scale * g);
      m.rotation.y = t * speed; m.rotation.x = t * speed * 0.6;
      (m.material as THREE.MeshBasicMaterial).color.copy(accent.color);
    }

    // sparks integrate
    const sp = sparksRef.current;
    if (sp) {
      const posAttr = sp.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < N_SPARKS; i++) {
        if (sparks.life[i] > 0) {
          sparks.life[i] -= dt * 1.4;
          const i3 = i * 3;
          sparks.pos[i3] += sparks.vel[i3] * dt; sparks.pos[i3 + 1] += sparks.vel[i3 + 1] * dt; sparks.pos[i3 + 2] += sparks.vel[i3 + 2] * dt;
          sparks.vel[i3] *= 0.97; sparks.vel[i3 + 1] *= 0.97; sparks.vel[i3 + 2] *= 0.97;
        } else {
          sparks.pos[i * 3 + 1] = -50;
        }
      }
      posAttr.array.set(sparks.pos);
      posAttr.needsUpdate = true;
    }
  });

  const emitterGlow = <sphereGeometry args={[0.075, 12, 12]} />;

  return (
    <group>
      {/* platform + glowing ring */}
      <mesh position={[0, 1.12, 0]}>
        <cylinderGeometry args={[2.15, 2.2, 0.1, mobile ? 40 : 72]} />
        <meshStandardMaterial color="#08121e" metalness={0.8} roughness={0.34} envMapIntensity={0.45} />
      </mesh>
      <mesh ref={ring} position={[0, 1.18, 0]} rotation={[Math.PI / 2, 0, 0]} material={accent.mat}>
        <torusGeometry args={[2.1, 0.028, 8, mobile ? 64 : 128]} />
      </mesh>
      <mesh position={[0, 1.19, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.55, 1.2, 6, 1]} />
        <meshBasicMaterial color="#0f2b46" transparent opacity={0.55} />
      </mesh>

      {/* emitters */}
      {[0, 1, 2].map((i) => (
        <group key={i} ref={(el) => { emitters.current[i] = el; }}>
          <mesh position={[0, -0.28, 0]}>
            <cylinderGeometry args={[0.05, 0.08, 0.5, 10]} />
            <meshStandardMaterial color="#1a2633" metalness={0.9} roughness={0.35} />
          </mesh>
          {[0.2, 0.14, 0.085].map((r, k) => (
            <mesh key={k} rotation={[0, 0, 0]} position={[0, 0, 0.02 * k]}>
              <torusGeometry args={[r, 0.022, 10, 28]} />
              <meshStandardMaterial color="#aab9c8" metalness={0.95} roughness={0.22} />
            </mesh>
          ))}
          <mesh position={[0, 0, 0.07]} material={accent.mat}>{emitterGlow}</mesh>
        </group>
      ))}

      {/* beams: emitter → crystal, and the continuation through it */}
      {[0, 1, 2].map((i) => (
        <mesh key={`b${i}`} ref={(el) => { beams.current[i] = el; }} material={accent.beam}>
          <cylinderGeometry args={[1, 1, 1, 6, 1, true]} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh key={`o${i}`} ref={(el) => { beamsOut.current[i] = el; }} material={accent.beam}>
          <cylinderGeometry args={[1, 1, 1, 6, 1, true]} />
        </mesh>
      ))}

      {/* the key crystal */}
      <group ref={crystal} position={[0, CRYSTAL_Y, 0]}>
        <mesh geometry={crystalGeo} scale={[0.78, 1.4, 0.78]}>
          {mobile
            ? <meshStandardMaterial ref={crystalMat as never} flatShading color="#bff4ff" emissive="#35c6f0" emissiveIntensity={1.3} roughness={0.15} metalness={0.1} />
            : <meshPhysicalMaterial ref={crystalMat} flatShading color="#bff4ff" emissive="#35c6f0" emissiveIntensity={1.3} roughness={0.05} metalness={0} transmission={0.55} thickness={0.8} ior={1.55} clearcoat={1} />}
        </mesh>
      </group>
      <pointLight ref={light} position={[0, CRYSTAL_Y, 0]} distance={9} decay={1.6} />

      {/* shatter shards */}
      <instancedMesh ref={shards} args={[undefined, undefined, N_SHARDS]} frustumCulled={false} visible={false}>
        <tetrahedronGeometry args={[0.13]} />
        <meshBasicMaterial color="#ff7a92" toneMapped={false} />
      </instancedMesh>

      {/* post-quantum lattice shield */}
      <mesh ref={shieldA} visible={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial wireframe transparent opacity={0.5} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh ref={shieldB} visible={false}>
        <icosahedronGeometry args={[1, 0]} />
        <meshBasicMaterial wireframe transparent opacity={0.35} toneMapped={false} depthWrite={false} />
      </mesh>

      {/* deflection sparks */}
      <points ref={sparksRef} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[sparks.pos, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.06} color="#9fffe0" transparent opacity={0.9} depthWrite={false} toneMapped={false} sizeAttenuation />
      </points>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Camera: one persistent world, one continuous camera path           */
/* ------------------------------------------------------------------ */
const KEYS: { p: number; pos: [number, number, number]; look: [number, number, number] }[] = [
  { p: 0.0, pos: [0.4, 6.4, 8.2], look: [0, 0.4, 0] },
  { p: 0.12, pos: [-0.6, 6.9, 7.4], look: [0, 0.3, 0] },
  { p: 0.3, pos: [-1.0, 5.2, 6.0], look: [-0.5, 0.6, 0.4] },
  { p: 0.37, pos: [-1.9, 3.1, 4.6], look: [-1.1, 1.0, 1.1] },
  { p: 0.45, pos: [-1.5, 3.4, 4.9], look: [-0.9, 1.0, 0.9] },
  { p: 0.55, pos: [0.0, 7.0, 9.0], look: [0, 0.8, 0] },
  { p: 0.66, pos: [0.0, 4.6, 7.2], look: [0, 1.7, 0] },
  { p: 0.8, pos: [0.0, 3.9, 6.4], look: [0, 1.9, 0] },
  { p: 0.93, pos: [0.0, 3.4, 5.6], look: [0, 2.0, 0] },
];

function CameraRig({ story }: { story: Story }) {
  const look = useRef(new THREE.Vector3());
  useFrame((state, dt) => {
    const s = story.current;
    let i = 0;
    while (i < KEYS.length - 2 && s.p > KEYS[i + 1].p) i++;
    const a = KEYS[i], b = KEYS[Math.min(i + 1, KEYS.length - 1)];
    const f = ease(clamp((s.p - a.p) / Math.max(1e-4, b.p - a.p)));
    const px = s.reduced ? 0 : state.pointer.x, py = s.reduced ? 0 : state.pointer.y;
    const lt = new THREE.Vector3(lerp(a.look[0], b.look[0], f), lerp(a.look[1], b.look[1], f), lerp(a.look[2], b.look[2], f));
    const target = new THREE.Vector3(
      lerp(a.pos[0], b.pos[0], f) + px * 0.35,
      lerp(a.pos[1], b.pos[1], f) + py * 0.2,
      lerp(a.pos[2], b.pos[2], f),
    );
    // portrait screens see far less horizontally: pull the camera back so the device still fits
    const aspect = state.size.width / state.size.height;
    const pull = Math.max(1, 1.6 / aspect) ** 0.62;
    target.sub(lt).multiplyScalar(pull).add(lt);
    // ease the camera so it feels weighted
    state.camera.position.lerp(target, 1 - Math.pow(0.0005, dt));
    look.current.lerp(lt, 1 - Math.pow(0.0005, dt));
    state.camera.lookAt(look.current);
  });
  return null;
}

/* ------------------------------------------------------------------ */
export default function Scene3D({ story, visible, onReady }: { story: Story; visible: boolean; onReady?: () => void }) {
  const mobile = story.current.mobile;
  const accent = useAccent();
  // diagnostic switch while tuning: ?fx=off | nobloom | novig
  const fx = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("fx") : null;

  return (
    <Canvas
      frameloop={visible ? "always" : "never"}
      dpr={mobile ? [1, 1.5] : [1, 2]}
      camera={{ fov: 36, position: [0.4, 6.4, 8.2], near: 0.1, far: 60 }}
      gl={{ antialias: !mobile, powerPreference: "high-performance" }}
      onCreated={(state) => {
        if (process.env.NODE_ENV !== "production") (window as unknown as { __r3f: unknown }).__r3f = state;
        onReady?.();
      }}
      style={{ position: "absolute", inset: 0 }}
    >
      <color attach="background" args={["#01040a"]} />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.2} position={[0, 6, 2]} scale={[10, 4, 1]} rotation-x={Math.PI / 2} color="#cfe6ff" />
        <Lightformer form="rect" intensity={3} position={[-6, 2, 3]} scale={[2, 8, 1]} rotation-y={Math.PI / 2} color="#3a8fff" />
        <Lightformer form="rect" intensity={2.4} position={[6, 1.5, -2]} scale={[2, 8, 1]} rotation-y={-Math.PI / 2} color="#14c8c0" />
        <Lightformer form="ring" intensity={1.4} position={[0, 2, -6]} scale={6} color="#ffffff" />
      </Environment>
      <ambientLight intensity={0.08} />
      <directionalLight position={[3, 8, 4]} intensity={0.22} color="#bcd8ff" />

      <Device story={story} mobile={mobile} />
      <Interior story={story} mobile={mobile} accent={accent} />
      <Sparkles count={mobile ? 50 : 130} scale={[16, 9, 14]} size={2.2} speed={0.15} opacity={0.55} color="#9fdcff" position={[0, 2, 0]} />
      <CameraRig story={story} />

      {!mobile && fx !== "off" && (
        <EffectComposer multisampling={0}>
          {fx !== "novig" ? <Bloom intensity={0.95} luminanceThreshold={0.4} luminanceSmoothing={0.25} mipmapBlur /> : <></>}
          {fx !== "nobloom" ? <Vignette eskil={false} offset={0.2} darkness={0.7} /> : <></>}
        </EffectComposer>
      )}
    </Canvas>
  );
}
