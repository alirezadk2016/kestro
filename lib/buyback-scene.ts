import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const DURATION = 950;
const LAST_POSE = 3;

export type BuybackSceneRuntime = {
  readonly moving: boolean;
  readonly progress: number;
  readonly stage: number;
  readonly frames: number;
  readonly meshes: number;
  setStage: (stage: number, immediate?: boolean) => void;
  resize: (width: number, height: number, pixelRatio: number) => void;
  draw: (deltaMilliseconds?: number) => void;
  dispose: () => void;
};

/** Imported only after the photographic stage is visible and motion/data
 * preferences permit rendering. The asset supplies the actual geometry and
 * one scrubbable clip; this module adds a studio, never invented UI scenery. */
export async function createBuybackScene(
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
): Promise<BuybackSceneRuntime> {
  const response = await fetch("/models/buyback-studio.glb", { signal });
  if (!response.ok) throw new Error("Buyback model unavailable");
  const bytes = await response.arrayBuffer();
  signal.throwIfAborted();
  const gltf = await new GLTFLoader().parseAsync(bytes, new URL("/models/", location.href).href);
  const model = gltf.scene;
  let renderer: THREE.WebGLRenderer | undefined;
  let environment: THREE.WebGLRenderTarget | undefined;
  let mixer: THREE.AnimationMixer | undefined;
  let shadowLight: THREE.DirectionalLight | undefined;
  let floor: THREE.Mesh<THREE.PlaneGeometry, THREE.ShadowMaterial> | undefined;
  let disposed = false;
  const detached: THREE.Object3D[] = [];

  function dispose() {
    if (disposed) return;
    disposed = true;
    mixer?.stopAllAction();
    mixer?.uncacheRoot(model);
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    for (const root of [...gltf.scenes, ...detached])
      root.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        geometries.add(node.geometry);
        for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
          materials.add(material);
          for (const value of Object.values(material))
            if (value instanceof THREE.Texture) textures.add(value);
        }
      });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    textures.forEach((texture) => {
      texture.dispose();
      const image = texture.source.data as { close?: () => void } | undefined;
      image?.close?.();
    });
    floor?.geometry.dispose();
    floor?.material.dispose();
    shadowLight?.shadow.dispose();
    environment?.dispose();
    renderer?.renderLists.dispose();
    renderer?.dispose();
  }

  try {
    signal.throwIfAborted();
    // Authoring cameras/lights/floors are not website scenery. The web export
    // normally omits them; the prefix also protects the clean stage on re-export.
    const authoring: THREE.Object3D[] = [];
    model.traverse((node) => {
      if (/^(ENV_|LGT_|CAM_)/.test(node.name)) authoring.push(node);
    });
    authoring.forEach((node) => {
      node.removeFromParent();
      detached.push(node);
    });
    const surfaces: THREE.Mesh[] = [];
    model.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      surfaces.push(node);
      node.castShadow = true;
      node.receiveShadow = true;
    });
    const meshes = surfaces.length;
    const clip = gltf.animations.find((entry) => entry.name === "BuybackJourney");
    if (!clip || clip.duration < LAST_POSE - 0.001 || meshes < 4)
      throw new Error("Buyback model has no complete equipment journey");
    mixer = new THREE.AnimationMixer(model);
    const action = mixer.clipAction(clip);
    action.play();
    action.paused = true;

    function pose(time: number) {
      action.enabled = true;
      action.time = Math.max(0, Math.min(LAST_POSE, time));
      mixer!.update(0);
      model.updateMatrixWorld(true);
    }

    const localBounds = new Map<THREE.Mesh, THREE.Box3>();
    for (const mesh of surfaces) {
      mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) localBounds.set(mesh, mesh.geometry.boundingBox.clone());
    }
    const meshScale = new THREE.Vector3();
    const meshBox = new THREE.Box3();
    function physicalBounds(target: THREE.Box3, hiddenThreshold: number) {
      target.makeEmpty();
      for (const mesh of surfaces) {
        let ancestor: THREE.Object3D | null = mesh;
        let visible = true;
        while (ancestor) {
          if (!ancestor.visible) {
            visible = false;
            break;
          }
          ancestor = ancestor.parent;
        }
        if (!visible) continue;
        mesh.getWorldScale(meshScale);
        // The authored case is scaled to 0.0001 while absent. Its origin is
        // not a physical object and must not pull the laptop out of frame.
        if (
          Math.max(Math.abs(meshScale.x), Math.abs(meshScale.y), Math.abs(meshScale.z)) <
          hiddenThreshold
        )
          continue;
        const box = localBounds.get(mesh);
        if (box) target.union(meshBox.copy(box).applyMatrix4(mesh.matrixWorld));
      }
      return target;
    }

    // The action envelope establishes units and the invisible shadow floor.
    // Only the camera's canonical keys use physical bounds; playback never
    // recentres when a new mesh appears part-way through the action.
    const envelope = new THREE.Box3();
    const sampled = new THREE.Box3();
    for (let sample = 0; sample <= LAST_POSE; sample += 0.25) {
      pose(sample);
      envelope.union(physicalBounds(sampled, 0.001));
    }
    const center = envelope.getCenter(new THREE.Vector3());
    const size = envelope.getSize(new THREE.Vector3());
    const extent = Math.max(size.x, size.y, size.z);
    if (!Number.isFinite(extent) || extent <= 0 || envelope.isEmpty())
      throw new Error("Buyback model has invalid bounds");
    const scale = 3 / extent;
    const shifted = new THREE.Group();
    shifted.position.copy(center).negate();
    shifted.add(model);
    const subject = new THREE.Group();
    subject.scale.setScalar(scale);
    subject.add(shifted);
    const bounds = new THREE.Box3(
      envelope.min.clone().sub(center).multiplyScalar(scale),
      envelope.max.clone().sub(center).multiplyScalar(scale),
    );
    pose(0);

    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "low-power",
    });
    renderer.setClearColor(0x080f1d, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;

    const scene = new THREE.Scene();
    scene.add(subject);
    const room = new RoomEnvironment();
    const generator = new THREE.PMREMGenerator(renderer);
    try {
      environment = generator.fromScene(room, 0.06);
    } finally {
      generator.dispose();
      room.dispose();
    }
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.45;
    const ambient = new THREE.HemisphereLight(0xe8efff, 0x1d2635, 0.5);
    const key = new THREE.DirectionalLight(0xfffbf5, 2.5);
    shadowLight = key;
    key.position.set(-3, 10, 3.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, {
      left: -3.2,
      right: 3.2,
      top: 3.2,
      bottom: -3.2,
      near: 0.1,
      far: 18,
    });
    key.shadow.normalBias = 0.006;
    key.shadow.bias = -0.00005;
    key.shadow.radius = 3;
    const fill = new THREE.DirectionalLight(0xb7cbed, 0.5);
    fill.position.set(4, 2, 3);
    const rim = new THREE.DirectionalLight(0xf3f6ff, 1.1);
    rim.position.set(1.5, 4, -4);
    scene.add(ambient, key, fill, rim);
    floor = new THREE.Mesh(
      new THREE.PlaneGeometry(15, 15),
      new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.12, depthWrite: false }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = bounds.min.y - 0.005;
    floor.receiveShadow = true;
    scene.add(floor);

    const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 60);
    const azimuth = Math.atan2(0.43, 0.56);
    const direction = new THREE.Vector3();
    const right = new THREE.Vector3(Math.cos(azimuth), 0, -Math.sin(azimuth));
    const up = new THREE.Vector3();
    const aim = new THREE.Vector3();
    const corner = new THREE.Vector3();
    const elevations = [25, 27, 40, 31];
    const breathingRoom = [1.08, 1.045, 1.1, 1.15];
    const cameraBounds = [0, 1, 2, 3].map((time) => {
      pose(time);
      subject.updateMatrixWorld(true);
      const physical = physicalBounds(new THREE.Box3(), scale * 0.001);
      if (physical.isEmpty()) throw new Error("Buyback pose has no visible subject");
      return physical;
    });
    pose(0);
    subject.updateMatrixWorld(true);
    let positionPath: THREE.CubicInterpolant;
    let aimPath: THREE.CubicInterpolant;

    let stage = 0;
    let current = 0;
    let from = 0;
    let elapsed = DURATION;
    let frames = 0;
    function frameCameraPath() {
      const vertical = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const horizontal = vertical * camera.aspect;
      const positions: number[] = [];
      const targets: number[] = [];
      cameraBounds.forEach((physical, index) => {
        physical.getCenter(aim);
        const elevation = THREE.MathUtils.degToRad(elevations[index]);
        direction.set(
          Math.sin(azimuth) * Math.cos(elevation),
          Math.sin(elevation),
          Math.cos(azimuth) * Math.cos(elevation),
        );
        up.crossVectors(direction, right).normalize();
        let distance = 0;
        for (const x of [physical.min.x, physical.max.x])
          for (const y of [physical.min.y, physical.max.y])
            for (const z of [physical.min.z, physical.max.z]) {
              corner.set(x, y, z).sub(aim);
              distance = Math.max(
                distance,
                corner.dot(direction) +
                  Math.max(
                    Math.abs(corner.dot(right)) / horizontal,
                    Math.abs(corner.dot(up)) / vertical,
                  ),
              );
            }
        targets.push(...aim.toArray());
        positions.push(
          ...direction
            .clone()
            .multiplyScalar(distance * breathingRoom[index])
            .add(aim)
            .toArray(),
        );
      });
      const times = new Float64Array([0, 1, 2, 3]);
      positionPath = new THREE.CubicInterpolant(times, new Float64Array(positions), 3);
      aimPath = new THREE.CubicInterpolant(times, new Float64Array(targets), 3);
    }
    function frameSubject() {
      // A continuous, time-based camera path preserves the canonical art
      // direction without chasing bounding-box changes as the case appears.
      // Both position and aim are C1-continuous cubic curves, independent of
      // per-frame mesh inclusion, the requested target and browser frame rate.
      camera.position.fromArray(positionPath.evaluate(current));
      aim.fromArray(aimPath.evaluate(current));
      camera.lookAt(aim);
    }
    frameCameraPath();
    const runtime: BuybackSceneRuntime = {
      get moving() {
        return elapsed < DURATION && Math.abs(current - stage) > 0.00001;
      },
      get progress() {
        return current;
      },
      get stage() {
        return stage;
      },
      get frames() {
        return frames;
      },
      get meshes() {
        return meshes;
      },
      setStage(next, immediate = false) {
        const target = Math.max(0, Math.min(LAST_POSE, Math.round(next)));
        if (target === stage && !immediate) return;
        stage = target;
        from = current;
        elapsed = immediate ? DURATION : 0;
        if (immediate) {
          current = target;
          pose(current);
        }
      },
      resize(width, height, pixelRatio) {
        if (disposed || !width || !height) return;
        renderer!.setPixelRatio(Math.min(1.5, Math.max(1, pixelRatio)));
        renderer!.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        frameCameraPath();
        frameSubject();
      },
      draw(deltaMilliseconds = 0) {
        if (disposed) return;
        if (runtime.moving) {
          elapsed = Math.min(DURATION, elapsed + Math.max(0, Math.min(80, deltaMilliseconds)));
          const t = elapsed / DURATION;
          const eased = t * t * (3 - 2 * t);
          current = elapsed === DURATION ? stage : from + (stage - from) * eased;
          pose(current);
        }
        if (renderer!.getContext().isContextLost())
          throw new Error("Buyback rendering context lost");
        frameSubject();
        renderer!.shadowMap.needsUpdate = true;
        renderer!.render(scene, camera);
        frames++;
      },
      dispose,
    };
    signal.throwIfAborted();
    return runtime;
  } catch (error) {
    dispose();
    throw error;
  }
}
