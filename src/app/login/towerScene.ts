/**
 * Three.js background for the login page: a construction site at golden hour where a
 * glass-and-concrete tower rises floor by floor, with a curved drive out to the street,
 * a car at the entrance and two shade trees.
 *
 * The site is modelled in Blender by scripts/blender/build_login_site.py and exported to
 * public/models/buildora-site.glb, with soft contact shading baked into
 * public/models/buildora-site-ao.jpg.
 *
 * - setBeamCount(n): typing the password hurries the build along (kept under its old name
 *   for the page that calls it).
 * - flyover(): camera flies up past the roof; resolves when the move is finished.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const MODEL_URL = '/models/buildora-site.glb';
const AO_URL = '/models/buildora-site-ao.jpg';
const DRACO_PATH = '/draco/';
// Free CC0 sunset sky from Poly Haven ("Qwantani Sunset (Pure Sky)", 1k), used for lighting and reflections.
const HDRI_URL = '/hdri/qwantani_sunset_puresky_1k.hdr';

export interface BuildingSceneApi {
  setBeamCount: (n: number) => void;
  flyover: () => Promise<void>;
  dispose: () => void;
}

/* ---------- small helpers ---------- */

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const seg = (t: number, start: number, dur: number) => clamp01((t - start) / dur);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t: number) => {
  const c1 = 1.1;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

/** Road surfaces are left out of the AO bake (see NO_BAKE in the Blender script). */
const NO_AO = new Set(['Asphalt', 'LaneMark', 'Paving', 'Curb', 'Grass', 'BushCore']);
/** Material names of the Poly Haven assets (they keep their own textures and skip the AO bake). */
const ASSET_PREFIXES = ['island_tree'];

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/* ---------- dimensions (keep in sync with scripts/blender/build_login_site.py) ---------- */

const FLOORS = 14;
const FLOOR_H = 1.7;
const GLASS_FLOORS = 12;
const ROOF_Y = FLOORS * FLOOR_H;
const FLOOR_STEP = 0.45; // seconds between floors
const BUILD_START = 0.5;
const BUILD_END = BUILD_START + FLOORS * FLOOR_STEP + 2.2;

const LOOK_TARGET = v(2, 15.5, 0);

type Mode = 'grow' | 'drop' | 'slide' | 'pop' | 'show';
interface Animated {
  node: THREE.Object3D;
  start: number;
  dur: number;
  mode: Mode;
  basePos: THREE.Vector3;
  baseScale: THREE.Vector3;
}

const floorStart = (f: number) => BUILD_START + f * FLOOR_STEP;

/** When each named part of the model appears, and how. */
function schedule(name: string): { start: number; dur: number; mode: Mode } | null {
  const m = /^F(\d\d)_(\w+)$/.exec(name);
  if (m) {
    const s = floorStart(Number(m[1]));
    switch (m[2]) {
      case 'columns':
        return { start: s, dur: 0.3, mode: 'grow' };
      case 'slab':
        return { start: s + 0.2, dur: 0.32, mode: 'drop' };
      case 'props':
        return { start: s + 0.35, dur: 0.3, mode: 'grow' };
      case 'interior':
        return { start: s + 0.4, dur: 0.3, mode: 'grow' };
      case 'balcony':
        return { start: s + 0.3, dur: 0.3, mode: 'pop' };
      case 'glass':
      case 'frames':
        return { start: s + 0.55, dur: 0.45, mode: 'slide' };
      case 'balconyglass':
        return { start: s + 0.55, dur: 0.3, mode: 'grow' };
      case 'lights':
        return { start: s + 0.75, dur: 0.2, mode: 'pop' };
    }
    return { start: s, dur: 0.3, mode: 'pop' };
  }
  const screens = floorStart(GLASS_FLOORS) + 0.4;
  if (name === 'Screens' || name === 'ScreensMesh') return { start: screens, dur: 1.4, mode: 'grow' };
  if (name === 'ScreensSign') return { start: screens + 1.3, dur: 0.4, mode: 'pop' };
  if (name === 'Rebar') return { start: floorStart(FLOORS - 1) + 0.5, dur: 0, mode: 'show' };
  return null;
}

export function createBuildingScene(
  container: HTMLElement,
  onFirstFrame: () => void,
  onFail: () => void = () => {},
): BuildingSceneApi {
  // Throws if WebGL is unavailable; the caller falls back to the photo.
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.25);
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const horizon = new THREE.Color('#f2c69e');
  scene.fog = new THREE.Fog(horizon, 110, 330);

  const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.5, 1500);
  let disposed = false;

  /* ---------- sky ---------- */

  const sunGlowDir = v(-0.82, 0.1, -0.56).normalize();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color('#3d7ad4') },
      mid: { value: new THREE.Color('#a3c0e8') },
      horizon: { value: horizon.clone() },
      sunColor: { value: new THREE.Color('#ffc27a') },
      sunDir: { value: sunGlowDir },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 top;
      uniform vec3 mid;
      uniform vec3 horizon;
      uniform vec3 sunColor;
      uniform vec3 sunDir;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(horizon, mid, smoothstep(-0.02, 0.2, h));
        col = mix(col, top, smoothstep(0.2, 0.7, h));
        float s = max(dot(d, sunDir), 0.0);
        col += sunColor * (pow(s, 6.0) * 0.45 + pow(s, 120.0) * 0.9);
        if (h < 0.0) col = mix(horizon, vec3(0.45, 0.4, 0.34), smoothstep(0.0, -0.3, h));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), skyMat);
  scene.add(sky);

  // Painted-sky reflections until the photographed sky has loaded.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(sky.geometry, skyMat));
  let envRT = pmrem.fromScene(envScene, 0.02);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.6;

  new HDRLoader().load(
    HDRI_URL,
    (tex) => {
      if (disposed) {
        tex.dispose();
        return;
      }
      const rt = pmrem.fromEquirectangular(tex);
      tex.dispose();
      envRT.dispose();
      envRT = rt;
      scene.environment = rt.texture;
      scene.environmentIntensity = 0.3;
    },
    undefined,
    () => {
      // Keep the painted-sky environment if the file can't load.
    },
  );

  /* ---------- lights ---------- */

  scene.add(new THREE.HemisphereLight('#d3e3f6', '#7a5c3e', 0.55));
  const sun = new THREE.DirectionalLight('#ffc38a', 3.6);
  sun.position.copy(LOOK_TARGET).add(v(-48, 34, 32));
  sun.target.position.copy(LOOK_TARGET);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -46;
  sun.shadow.camera.right = 46;
  sun.shadow.camera.top = 40;
  sun.shadow.camera.bottom = -44;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 200;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  /* ---------- ground and distant city (kept procedural: cheap and fogged) ---------- */

  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpP = new THREE.Vector3();
  const tmpS = new THREE.Vector3();
  const unitBox = new THREE.BoxGeometry(1, 1, 1);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 1400),
    new THREE.MeshStandardMaterial({ color: '#66703f', roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.31;
  ground.receiveShadow = true;
  scene.add(ground);

  const site = new THREE.Mesh(
    new THREE.CircleGeometry(30, 64),
    new THREE.MeshStandardMaterial({ color: '#a8977e', roughness: 1 }),
  );
  site.rotation.x = -Math.PI / 2;
  site.position.y = -0.29;
  site.receiveShadow = true;
  scene.add(site);

  const rand = mulberry32(20261221);
  {
    const cityMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
    const positions: { x: number; z: number; w: number; d: number; h: number }[] = [];
    while (positions.length < 190) {
      const a = rand() * Math.PI * 2;
      const r = 115 + rand() * 230;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (z > -20) continue; // skyline only behind the site
      const far = (r - 115) / 230;
      const tall = far > 0.45 && rand() < 0.3;
      positions.push({ x, z, w: 5 + rand() * 7, d: 5 + rand() * 7, h: tall ? 22 + rand() * 24 : 5 + rand() * 11 });
    }
    const city = new THREE.InstancedMesh(unitBox, cityMat, positions.length);
    const cA = new THREE.Color('#9fb0c8');
    const cB = new THREE.Color('#d2cabf');
    const c = new THREE.Color();
    positions.forEach((p, i) => {
      tmpM.compose(tmpP.set(p.x, p.h / 2, p.z), tmpQ.identity(), tmpS.set(p.w, p.h, p.d));
      city.setMatrixAt(i, tmpM);
      city.setColorAt(i, c.copy(cA).lerp(cB, rand()));
    });
    scene.add(city);
  }

  /* ---------- model state (filled in once the Blender model has loaded) ---------- */

  const animated: Animated[] = [];
  let rebar: THREE.Object3D | null = null;
  let modelReady = false;

  /** Our tuned materials replace the exported ones by name; opaque ones get the baked AO. */
  function tuneMaterial(src: THREE.Material, ao: THREE.Texture | null): THREE.Material {
    const name = src.name;
    if (name === 'CarBody') {
      // Metallic paint under a clear coat, so the sky and sunset slide across the body.
      return new THREE.MeshPhysicalMaterial({
        name,
        color: '#163a63',
        metalness: 0.55,
        roughness: 0.32,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.6,
        aoMap: ao ?? undefined,
      });
    }
    if (name === 'CarGlass') {
      return new THREE.MeshPhysicalMaterial({
        name,
        color: '#0d1318',
        metalness: 0.2,
        roughness: 0.04,
        clearcoat: 1,
        envMapIntensity: 2.2,
      });
    }
    if (name === 'Chrome') {
      return new THREE.MeshStandardMaterial({ name, color: '#d9dde2', metalness: 1, roughness: 0.18, envMapIntensity: 1.8 });
    }
    if (name === 'HeadLight') {
      return new THREE.MeshBasicMaterial({ name, color: new THREE.Color('#fff6e6').multiplyScalar(2.2) });
    }
    if (name === 'TailLight') {
      return new THREE.MeshBasicMaterial({ name, color: new THREE.Color('#d0161a').multiplyScalar(1.6) });
    }
    if (name === 'Glass') {
      return new THREE.MeshPhysicalMaterial({
        name,
        color: '#c4d7e4',
        roughness: 0.02,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        envMapIntensity: 2.6,
      });
    }
    if (name === 'RailGlass') {
      return new THREE.MeshPhysicalMaterial({
        name,
        color: '#d8ebf5',
        roughness: 0.05,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      });
    }
    if (name === 'ScreenMesh') {
      return new THREE.MeshStandardMaterial({
        name,
        color: '#f08a1c',
        roughness: 0.7,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
    }
    if (name === 'CeilingLight') {
      // Brighter than white on purpose: the bloom pass makes these glow.
      return new THREE.MeshBasicMaterial({ name, color: new THREE.Color('#fff0d4').multiplyScalar(4) });
    }
    if (name === 'RoomLit') {
      return new THREE.MeshStandardMaterial({
        name,
        color: '#2a1d14',
        emissive: '#ffa340',
        emissiveIntensity: 1.5,
        roughness: 0.8,
      });
    }
    const std = src as THREE.MeshStandardMaterial;
    if (std.isMeshStandardMaterial && ASSET_PREFIXES.some((p) => name.startsWith(p))) {
      // Poly Haven trees (and bushes built from their leaves): leaf cards are cut out, not blended,
      // so they sort correctly, show from both sides and cast leafy shadows.
      if (std.transparent || std.alphaTest > 0) {
        std.transparent = false;
        std.depthWrite = true;
        // Leaves are tiny on screen: their blurred mip levels average the alpha down, so cut low and let
        // alpha-to-coverage (the composer renders with 4x MSAA) soften the edges.
        std.alphaTest = 0.2;
        std.alphaToCoverage = true;
        std.side = THREE.DoubleSide;
      }
      std.needsUpdate = true;
      return std;
    }
    if (std.isMeshStandardMaterial) {
      if (ao && !NO_AO.has(name)) {
        std.aoMap = ao;
        std.aoMapIntensity = 1;
      }
      if (name === 'Signage') {
        std.emissive = new THREE.Color('#ffffff');
        std.emissiveIntensity = 0.35;
      }
      std.needsUpdate = true;
    }
    return src;
  }

  const draco = new DRACOLoader().setDecoderPath(DRACO_PATH).setDecoderConfig({ type: 'wasm' });
  const gltfLoader = new GLTFLoader().setDRACOLoader(draco);
  const aoPromise = new THREE.TextureLoader()
    .loadAsync(AO_URL)
    .then((t) => {
      t.flipY = false;
      t.channel = 1; // the "AO" UV set (TEXCOORD_1)
      t.colorSpace = THREE.NoColorSpace;
      return t;
    })
    .catch(() => null);

  Promise.all([gltfLoader.loadAsync(MODEL_URL), aoPromise])
    .then(([gltf, ao]) => {
      if (disposed) {
        ao?.dispose();
        return;
      }
      const root = gltf.scene;
      const cache = new Map<THREE.Material, THREE.Material>();
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const swap = (m: THREE.Material) => {
          if (!cache.has(m)) cache.set(m, tuneMaterial(m, ao));
          return cache.get(m)!;
        };
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const seeThrough = mats.every((m) => m.transparent || m.name === 'CeilingLight');
        mesh.castShadow = !seeThrough;
        mesh.receiveShadow = !seeThrough;
      });

      for (const child of [...root.children]) {
        if (child.name === 'Rebar') {
          rebar = child;
          child.visible = false;
          continue;
        }
        const sch = schedule(child.name);
        if (!sch) continue;
        animated.push({ node: child, ...sch, basePos: child.position.clone(), baseScale: child.scale.clone() });
        child.visible = false;
      }

      scene.add(root);

      renderer.compile(scene, camera);
      modelReady = true;
      startTime = performance.now();
      last = startTime;
    })
    .catch((err) => {
      console.warn('3D site model failed to load; using the photo background.', err);
      if (!disposed) onFail();
    });

  /* ---------- tower build-up ---------- */

  let buildSpeed = 1;
  let buildT = 0;
  let towerSettled = false;

  function updateTower(t: number) {
    for (const a of animated) {
      const raw = a.dur > 0 ? seg(t, a.start, a.dur) : t >= a.start ? 1 : 0;
      const { node, basePos, baseScale } = a;
      if (raw <= 0) {
        node.visible = false;
        continue;
      }
      node.visible = true;
      node.position.copy(basePos);
      node.scale.copy(baseScale);
      const p = easeOutCubic(raw);
      switch (a.mode) {
        case 'grow':
          node.scale.y = baseScale.y * Math.max(p, 1e-3);
          break;
        case 'drop':
          node.position.y = basePos.y + (1 - easeOutBack(raw)) * 4;
          break;
        case 'slide':
          node.scale.y = baseScale.y * Math.max(p, 1e-3);
          node.position.y = basePos.y - (1 - p) * 0.9;
          break;
        case 'pop':
          node.scale.copy(baseScale).multiplyScalar(Math.max(p, 1e-3));
          break;
        case 'show':
          break;
      }
    }
    if (rebar) rebar.visible = t >= floorStart(FLOORS - 1) + 0.5;
  }

  /* ---------- camera / input state ---------- */

  let mouseX = 0;
  let mouseY = 0;
  let smX = 0;
  let smY = 0;
  const onPointer = (e: PointerEvent) => {
    mouseX = (e.clientX / window.innerWidth) * 2 - 1;
    mouseY = (e.clientY / window.innerHeight) * 2 - 1;
  };
  window.addEventListener('pointermove', onPointer, { passive: true });

  let fly: { t0: number; fromPos: THREE.Vector3; fromLook: THREE.Vector3; resolve: () => void; done: boolean } | null =
    null;
  const flyToPos = v(-9, ROOF_Y + 15, 21);
  const flyToLook = v(1, ROOF_Y - 1, -1);
  const lookNow = LOOK_TARGET.clone();

  /* ---------- post-processing: glow on lit windows, tone mapping, anti-aliasing ---------- */

  const composerTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, composerTarget);
  composer.setPixelRatio(pixelRatio);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.4, 0.5, 2.2);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  /* ---------- sizing ---------- */

  function resize() {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    camera.aspect = w / h;
    // Shift the frame so the tower sits left of centre, clear of the sign-in card.
    camera.setViewOffset(w, h, w * (w >= 1100 ? 0.04 : 0.02), 0, w, h);
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  /* ---------- frame loop ---------- */

  let startTime = performance.now();
  let last = startTime;
  let firstFrameSent = false;
  function frame(now: number) {
    if (!modelReady) return; // nothing to show until the site has loaded
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const elapsed = (now - startTime) / 1000;

    if (!towerSettled) {
      buildT += dt * buildSpeed;
      updateTower(buildT);
      if (buildT > BUILD_END) {
        updateTower(BUILD_END + 1);
        towerSettled = true;
      }
    }

    // Camera
    const mk = 1 - Math.exp(-dt * 2.5);
    smX = lerp(smX, mouseX, mk);
    smY = lerp(smY, mouseY, mk);
    const intro = easeOutCubic(clamp01(elapsed / 4));
    const yaw = -0.34 + 0.045 * Math.sin(elapsed * 0.08) + smX * 0.05;
    const R = lerp(60, 76, intro);
    const camY = lerp(2.5, 4.5, intro) - smY * 1.2;
    tmpP.set(LOOK_TARGET.x + R * Math.sin(yaw), camY, LOOK_TARGET.z + R * Math.cos(yaw));
    lookNow.set(LOOK_TARGET.x + smX * 0.6, LOOK_TARGET.y - smY * 0.4, LOOK_TARGET.z);

    if (fly) {
      const p = easeInOutCubic(clamp01((elapsed - fly.t0) / 1.7));
      camera.position.lerpVectors(fly.fromPos, flyToPos, p);
      lookNow.lerpVectors(fly.fromLook, flyToLook, p);
      if (p >= 1 && !fly.done) {
        fly.done = true;
        fly.resolve();
      }
    } else {
      camera.position.copy(tmpP);
    }
    camera.lookAt(lookNow);

    composer.render(dt);
    if (!firstFrameSent) {
      firstFrameSent = true;
      onFirstFrame();
    }
  }

  renderer.setAnimationLoop(frame);

  /* ---------- public API ---------- */

  return {
    setBeamCount(n: number) {
      if (n > 0 && !towerSettled) buildSpeed = Math.max(buildSpeed, 3);
    },
    flyover() {
      if (disposed || !modelReady) return Promise.resolve();
      buildSpeed = 8;
      return new Promise<void>((resolve) => {
        const elapsed = (performance.now() - startTime) / 1000;
        fly = { t0: elapsed, fromPos: camera.position.clone(), fromLook: lookNow.clone(), resolve, done: false };
      });
    },
    dispose() {
      disposed = true;
      if (fly && !fly.done) fly.resolve();
      renderer.setAnimationLoop(null);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointer);
      const geos = new Set<THREE.BufferGeometry>();
      const mats = new Set<THREE.Material>();
      const texs = new Set<THREE.Texture>();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) geos.add(m.geometry);
        if (m.material) {
          for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
            mats.add(mat);
            const ao = (mat as THREE.MeshStandardMaterial).aoMap;
            if (ao) texs.add(ao);
          }
        }
      });
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
      draco.dispose();
      composer.dispose();
      composerTarget.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
