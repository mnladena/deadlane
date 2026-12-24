// Draws a Run. Never changes it. All meshes are created once and reused by every run.
import * as THREE from 'three';
import type { ObstacleKind, Run } from './sim.ts';
import type { RoomType } from './dungeon.ts';
import { STEP, TUNING as T, steps } from './tuning.ts';

export const LANE = 1.6;
const HAZARD = 0xff4a3d;
const COIN = 0xffd23f;
const DOOR_COLOR: Record<RoomType, number> = { safe: 0x4fd18b, treasure: COIN, cursed: 0xb06bff };
const FLESH = 0xc3cda4;
/** Seconds a smashed zombie, its splinters and a broken shield stay in the air. */
const FLIGHT = 0.6;
const FOG = [0x14161f, 0x1c1426, 0x0f2024, 0x261616, 0x1a1f12];
const box = new THREE.BoxGeometry(1, 1, 1);

function pool(scene: THREE.Scene, color: number, count: number, fog = true) {
  const mesh = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color, fog }), count);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const m = new THREE.Matrix4();
  let n = 0;
  return {
    begin() { n = 0; },
    put(x: number, y: number, z: number, sx: number, sy: number, sz: number) {
      if (n < count) mesh.setMatrixAt(n++, m.makeScale(sx, sy, sz).setPosition(x, y, z));
    },
    /** Same, but placed inside `parent`. */
    part(parent: THREE.Matrix4, x: number, y: number, z: number, sx: number, sy: number, sz: number) {
      if (n < count) mesh.setMatrixAt(n++, m.makeScale(sx, sy, sz).setPosition(x, y, z).premultiply(parent));
    },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; },
  };
}

export function createView(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' });
  const scene = new THREE.Scene();
  const fog = new THREE.Fog(FOG[0], 20, 55);
  scene.fog = fog;
  const background = new THREE.Color(FOG[0]);
  scene.background = background;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x404050, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(2, 6, 5);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(60, 0.5, 0.1, 120);
  camera.position.set(0, 5.5, 7);
  camera.lookAt(0, 0.5, -8);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(LANE * 3, 200), new THREE.MeshLambertMaterial({ color: 0x3a3f52 }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16), new THREE.MeshBasicMaterial({ color: 0x0a0b10 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  scene.add(shadow);
  const body = new THREE.Mesh(box, new THREE.MeshLambertMaterial({ color: 0x5ec8ff }));
  scene.add(body);
  const shell = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 }));
  body.add(shell);

  const stone = pool(scene, 0x565d78, 80);
  const lines = pool(scene, 0x5b6280, 60);
  const hazard = pool(scene, HAZARD, 220);
  const coins = pool(scene, COIN, 120);
  const dust = pool(scene, 0xa9a290, 6);
  const black = pool(scene, 0x08090d, 12, false);
  const doors: Record<RoomType, ReturnType<typeof pool>> = {
    safe: pool(scene, DOOR_COLOR.safe, 8, false),
    treasure: pool(scene, DOOR_COLOR.treasure, 12, false),
    cursed: pool(scene, DOOR_COLOR.cursed, 8, false),
  };
  const flesh = pool(scene, FLESH, 140);
  const rags = pool(scene, 0x5f6b4c, 40);
  const eyes = pool(scene, 0xffffff, 60, false);
  const glass = pool(scene, 0xffffff, 10, false);
  const pools = [stone, lines, hazard, coins, dust, black, flesh, rags, eyes, glass, ...Object.values(doors)];

  function putDoor(type: RoomType, lane: number, z: number) {
    const x = (lane - 1) * LANE, p = doors[type];
    black.put(x, 1.3, z, LANE, 2.6, 0.1);
    p.put(x - 0.7, 1.3, z, 0.14, 2.6, 0.3);
    p.put(x + 0.7, 1.3, z, 0.14, 2.6, 0.3);
    p.put(x, 2.6, z, LANE - 0.06, 0.16, 0.3);
    // Shapes differ, not just colours: plus, stack of coins, skull.
    if (type === 'safe') { p.put(x, 3.5, z, 1.2, 0.4, 0.2); p.put(x, 3.5, z, 0.4, 1.2, 0.2); }
    else if (type === 'treasure') for (const i of [0, 1, 2]) p.put(x, 3.08 + i * 0.4, z, 1.2 - i * 0.25, 0.28, 0.2);
    else {
      p.put(x, 3.7, z, 1.1, 0.8, 0.2);
      p.put(x, 3.15, z, 0.6, 0.35, 0.2);
      black.put(x - 0.25, 3.65, z + 0.1, 0.25, 0.3, 0.1);
      black.put(x + 0.25, 3.65, z + 0.1, 0.25, 0.3, 0.1);
    }
  }

  const frame = new THREE.Matrix4(), angles = new THREE.Euler(), size3 = new THREE.Vector3();
  /** Turns around `pivot` metres above the feet. Faces the camera; `ry` = PI faces the player. */
  function putZombie(x: number, y: number, z: number, rx: number, ry: number, rz: number, { pivot = 0, scale = 1, solid = true, arms = 0 } = {}) {
    frame.makeRotationFromEuler(angles.set(rx, ry, rz, 'YXZ')).setPosition(x, y + pivot, z).scale(size3.setScalar(scale));
    for (const side of [-1, 1]) {
      eyes.part(frame, side * 0.12, 1.32 - pivot, 0.24, 0.14, 0.12, 0.04);
      if (solid) flesh.part(frame, side * 0.33, 0.95 - pivot + side * arms, 0.42, 0.17, 0.17, 0.8);
    }
    if (!solid) return;
    rags.part(frame, 0, 0.52 - pivot, 0, 0.62, 1.04, 0.36);
    flesh.part(frame, 0, 1.28 - pivot, 0, 0.46, 0.46, 0.46);
  }

  /** Little boxes thrown out from a point, `age` seconds ago. */
  function burst(p: ReturnType<typeof pool>, x: number, y: number, z: number, age: number) {
    const size = 0.2 * (1 - age / FLIGHT);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + 0.4, v = 3 + i % 3;
      p.put(x + Math.cos(a) * v * age, y + (Math.sin(a) * v + 2) * age - 8 * age * age, z + (i % 2) * age, size, size, size);
    }
  }

  /** Knocked up and out over the nearest wall, staying ahead of the player for as long as it is seen. */
  function putSmashed(lane: number, z: number, age: number) {
    const x = (lane - 1) * LANE, side = lane - 1 || (Math.floor(z) % 2 ? 1 : -1);
    const t = age / FLIGHT, out = 1 - (1 - t) ** 3;
    putZombie(x + (side * 4.4 - x) * out, 2.6 * Math.sin(t * 2), -T.hitDepth - 5 * out, -9 * t, 0, -side * 7 * t, { pivot: 0.75, scale: 1 - t ** 3 });
    burst(flesh, x, 1, -T.hitDepth, age);
  }

  /** What the last frame showed, so the horde and the shield can move on from there. */
  let shown: { run: Run | null; time: number; z: number; x: number; shield: boolean; broke: number };
  /** Where the bottom edge of the screen meets the ground. */
  let edge = 2;
  function putHorde(s: Run, time: number) {
    // Level 0 is out of sight, 1 lifts heads and arms over the bottom edge, 2 is at the player's back.
    const target = [edge + 3.2, edge + 0.75, 2.1][s.hordeLevel];
    if (shown?.run !== s) shown = { run: s, time, z: target, x: s.x, shield: s.shield, broke: -Infinity };
    const dt = time - shown.time;
    shown.time = time;
    shown.z += (target - shown.z) * (1 - Math.exp(-dt * (target < shown.z ? 7 : 1.5)));
    shown.x += (s.x - shown.x) * (1 - Math.exp(-dt * 10));
    // The nearest two flank the player as the camera sees it, so the body between them stays visible in every lane.
    const mid = (shown.x - 1) * LANE * (1 - shown.z / camera.position.z);
    [[mid - 0.8, 0], [mid + 0.8, 0], [-1.9, 0.7], [-0.95, 0.8], [0, 0.6], [0.95, 0.75], [1.9, 0.65]].forEach(([x, back], i) => {
      const run = time * 11 + i * 2.1;
      putZombie(x, Math.abs(Math.sin(run)) * 0.1, shown.z + back, 0.2, Math.PI, Math.sin(run) * 0.08, { arms: Math.sin(run) * 0.08 });
    });
    if (shown.shield && !s.shield) shown.broke = time;
    shown.shield = s.shield;
    const age = time - shown.broke;
    if (age < FLIGHT) burst(glass, (s.x - 1) * LANE, 1, 0, age);
  }

  function putObstacle(lane: number, z: number, kind: ObstacleKind) {
    const x = (lane - 1) * LANE;
    if (kind === 'L') hazard.put(x, 0.3, z, 1.35, 0.6, 0.6);
    else if (kind === 'W') hazard.put(x, 1.3, z, 1.35, 2.6, 0.6);
    else {
      hazard.put(x, 1.75, z, 1.35, 1.1, 0.6);
      stone.put(x - 0.72, 1.15, z, 0.1, 2.3, 0.3);
      stone.put(x + 0.72, 1.15, z, 0.1, 2.3, 0.3);
    }
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep all three lanes on screen whatever the portrait aspect ratio is.
    const half = Math.max(0.32 / camera.aspect, Math.tan(Math.PI / 6));
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half));
    camera.updateProjectionMatrix();
    edge = camera.position.z - camera.position.y / Math.tan(Math.atan(half) + Math.atan(1 / 3));
  }

  function draw(s: Run, ahead: number, shake: number) {
    // `ahead` is the unspent part of a step: smooth motion on displays that are not 60 Hz.
    const z = s.dead ? s.z : s.z + ahead * s.speed;
    const time = s.tick * STEP + (s.dead ? 0 : ahead);
    const dark = s.roomType === 'cursed';
    fog.color.setHex(dark ? 0x07060b : FOG[(s.floor - 1) % FOG.length]);
    background.copy(fog.color);
    fog.near = dark ? 6 : 20;
    fog.far = dark ? 34 : 55;
    camera.position.x = shake * Math.sin(s.z * 9) * 0.25;
    for (const p of pools) p.begin();
    for (let i = 0; i < 14; i++) {
      const wz = 5 - (i * 5 - z % 5);
      lines.put(0, 0.01, wz, LANE * 3, 0.01, 0.08);
      if (i % 2 === Math.floor(z / 5) % 2) for (const side of [-1, 1]) stone.put(side * (LANE * 1.5 + 0.5), 1.5, wz, 0.5, 3, 0.5);
    }
    for (const side of [-0.5, 0.5]) lines.put(side * LANE, 0.012, -30, 0.05, 0.01, 90);
    for (const o of s.obstacles) {
      const d = o.z - z;
      if (d <= -4 || d >= 60) continue;
      const seen = !dark || d < T.darkSight * s.speed;
      if (o.smashed !== undefined) {
        const age = time - o.smashed * STEP;
        if (age < FLIGHT) putSmashed(o.lane, o.z, Math.max(0, age));
      } else if (o.kind === 'Z') {
        // Sways, then lunges in the last half second: the cue for when to jump or slide.
        const lunge = Math.min(1, Math.max(0, (0.5 - d / s.speed) / 0.15)), sway = Math.sin(time * 4 + o.z);
        putZombie((o.lane - 1) * LANE, 0, -d, 0.6 * lunge, sway * 0.12, sway * 0.09, { solid: seen, arms: sway * 0.05 });
      } else if (seen) putObstacle(o.lane, -d, o.kind);
    }
    for (const c of s.coinItems) {
      const d = c.z - z;
      if (d < 60) coins.put((c.lane - 1) * LANE, 0.55, -d, 0.42, 0.42, 0.14);
    }
    const rewardAhead = s.rewardZ - z;
    if (rewardAhead < 60) {
      // Shares the treasure doors' pool because that one ignores fog, so the line stays clear in the dark.
      const line = doors.treasure;
      line.put(0, 0.03, -rewardAhead, LANE * 3, 0.03, 0.5);
      for (const side of [-1, 1]) line.put(side * (LANE * 1.5 + 0.12), 0.7, -rewardAhead, 0.2, 1.4, 0.2);
    }
    const doorAhead = s.door.z - z;
    if (doorAhead < (T.doorSight + 0.5) * s.speed) s.door.order.forEach((t, lane) => putDoor(t, lane, -doorAhead));
    // Six puffs behind the feet, so nothing ahead is covered. Their age comes from the tick alone.
    if (s.slide > 0) for (let i = 0; i < 6; i++) {
      const age = (s.tick + i * 3) % 18 / 18, size = 0.3 * (1 - age) + 0.06;
      dust.put((s.x - 1) * LANE + (i % 2 ? 1 : -1) * (0.25 + age * 0.35), 0.1 + age * 0.3, 0.7 + age * 0.9, size, size, size);
    }
    putHorde(s, time);
    for (const p of pools) p.end();

    const p = s.air / steps(T.jumpTime);
    const y = s.air > 0 ? 1.3 * (1 - (2 * p - 1) ** 4) : 0;
    const h = s.slide > 0 ? 0.6 : 1.5;
    body.scale.set(0.7, h, s.slide > 0 ? 1.1 : 0.5);
    body.position.set((s.x - 1) * LANE, y + h / 2, 0);
    body.rotation.z = (s.x - s.lane) * 0.35;
    body.visible = s.immune === 0 || Math.floor(s.immune * STEP * 10) % 2 === 0;
    shell.visible = s.shield;
    shell.scale.set(1.5, 1.15, 1.6);
    shadow.position.x = body.position.x;
    shadow.scale.setScalar(1 - y * 0.35);
    renderer.render(scene, camera);
  }

  resize();
  return { draw, resize, renderer, scene, camera };
}
