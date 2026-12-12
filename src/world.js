import * as T from 'three/webgpu';
import { asin, atan, dFdx, dFdy, fract, positionLocal, texture, vec2 } from 'three/tsl';

export const DESTINATION = new T.Vector3(0, 0, -2600);
export const ARRIVAL = 282;
export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export function randomSource(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const part = new T.Mesh(geometry, material);
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}
const finish = (parameters) => new T.MeshStandardNodeMaterial(parameters);

export async function loadMaps() {
  const loader = new T.TextureLoader();
  const paths = {
    planet: 'ironfoot.jpg',
    sky: 'sky.png',
    hull: 'plating.png',
    rock: 'basalt.jpg',
    height: 'basalt-height.png',
    engine: 'engine.png',
  };
  const maps = {};
  await Promise.all(
    Object.entries(paths).map(async ([key, file]) => {
      const map = await loader.loadAsync('./assets/' + file);
      if (key !== 'height') map.colorSpace = T.SRGBColorSpace;
      map.wrapS = T.RepeatWrapping;
      map.generateMipmaps = true;
      map.minFilter = T.LinearMipmapLinearFilter;
      maps[key] = map;
    }),
  );
  return maps;
}

// The explicit, wrapped longitude gradients prevent a false coarsest mip at the meridian.
function planetMaterial(map) {
  const direction = positionLocal.normalize();
  const uv = vec2(
    atan(direction.z, direction.x)
      .div(2 * Math.PI)
      .add(0.5),
    asin(direction.y.clamp(-1, 1)).div(Math.PI).add(0.5),
  );
  const periodicGradient = (g) => vec2(fract(g.x.add(0.5)).sub(0.5), g.y);
  const material = finish({ roughness: 0.88 });
  material.colorNode = texture(map, uv).grad(periodicGradient(dFdx(uv)), periodicGradient(dFdy(uv)));
  return material;
}

function makePlanet(scene, map) {
  const globe = mesh(scene, new T.SphereGeometry(188, 80, 48), planetMaterial(map));
  globe.position.copy(DESTINATION);
  // Rings are concentric strips with independent widths and Cassini-like gaps.
  const rings = new T.Group();
  rings.position.copy(DESTINATION);
  rings.rotation.order = 'ZXY';
  rings.rotation.z = 0.28;
  rings.rotation.x = 1.31;
  scene.add(rings);
  const rng = randomSource(83);
  for (let i = 0; i < 22; i++) {
    const r = 214 + i * 4.1;
    if (i === 8 || i === 9 || i === 17) continue;
    const tint = new T.Color().setHSL(0.097, 0.22, 0.32 + rng() * 0.32);
    const mat = new T.MeshBasicMaterial({
      color: tint,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.24 + rng() * 0.49,
      depthWrite: false,
    });
    mesh(rings, new T.RingGeometry(r, r + 1.2 + rng() * 2.8, 128), mat);
  }
  return globe;
}

// Flat triangular panels share a silhouette but have individual normals and planar UVs.
function panelSolid(points, faces) {
  const positions = [],
    uv = [];
  for (const face of faces) {
    for (const i of face) {
      const [x, y, z] = points[i];
      positions.push(x, y, z);
      uv.push(x * 0.19 + 0.5, -z * 0.15 + y * 0.07 + 0.5);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function makeShip(scene, maps) {
  const root = new T.Group(),
    hull = new T.Group();
  scene.add(root);
  root.add(hull);
  const body = finish({ map: maps.hull, metalness: 0.18, roughness: 0.41, side: T.DoubleSide });
  const blue = finish({ color: 0x2463c1, metalness: 0.31, roughness: 0.36, side: T.DoubleSide });
  const dark = finish({ color: 0x46536b, metalness: 0.58, roughness: 0.36 });
  const glass = finish({ color: 0x509be7, metalness: 0.36, roughness: 0.19, emissive: 0x092543 });
  const hullGeo = panelSolid(
    [
      [0, 0, -3.1],
      [-0.94, 0, 0.95],
      [0.94, 0, 0.95],
      [0, 0.61, 0.55],
      [0, -0.42, 0.55],
    ],
    [
      [0, 3, 2],
      [0, 1, 3],
      [0, 4, 1],
      [0, 2, 4],
      [1, 2, 3],
      [1, 4, 2],
    ],
  );
  mesh(hull, hullGeo, body);
  const canopy = mesh(hull, new T.SphereGeometry(1, 20, 12), glass, 0, 0.4, -0.69);
  canopy.scale.set(0.53, 0.44, 1.18);
  const flames = [];
  const navLight = new T.MeshBasicMaterial({ color: 0xc8edff });
  const tip = new T.SphereGeometry(0.074, 8, 6);
  for (const side of [-1, 1]) {
    const wing = new T.Group();
    hull.add(wing);
    wing.scale.x = side;
    const shape = panelSolid(
      [
        [0.46, 0.1, -1.3],
        [3.15, -0.12, 1.38],
        [2.85, -0.1, 1.78],
        [0.55, 0.08, 1.12],
        [1.02, 0.24, 0.28],
      ],
      [
        [0, 4, 1],
        [1, 4, 2],
        [2, 4, 3],
        [3, 4, 0],
      ],
    );
    mesh(wing, shape, body);
    const stripe = panelSolid(
      [
        [1.72, 0.138, -0.05],
        [2.32, 0.035, 0.504],
        [2.32, 0.002, 1.7],
        [1.72, 0.112, 1.52],
      ],
      [
        [0, 1, 2],
        [2, 3, 0],
      ],
    );
    mesh(wing, stripe, blue);
    const fin = panelSolid(
      [
        [1.17, 0.08, 0.65],
        [1.48, 1.14, 1.47],
        [1.45, 0.15, 1.58],
      ],
      [[0, 1, 2]],
    );
    mesh(wing, fin, blue);
    mesh(wing, tip, navLight, 3.12, -0.12, 1.39);
    const nacelle = new T.Group();
    nacelle.position.set(1.1, 0, 1.16);
    wing.add(nacelle);
    const barrel = mesh(nacelle, new T.CylinderGeometry(0.34, 0.45, 1.3, 12), dark);
    barrel.rotation.x = Math.PI / 2;
    const nozzle = mesh(nacelle, new T.TorusGeometry(0.32, 0.085, 8, 18), blue, 0, 0, 0.68);
    const glow = mesh(
      nozzle,
      new T.CircleGeometry(0.29, 24),
      finish({ color: 0x183e47, emissive: 0x51bdff, emissiveMap: maps.engine, emissiveIntensity: 2.8 }),
      0,
      0,
      0.02,
    );
    const flame = mesh(
      glow,
      new T.ConeGeometry(0.24, 0.98, 12),
      new T.MeshBasicMaterial({ color: 0x208aff, transparent: true, opacity: 0.83 }),
      0,
      0,
      0.34,
    );
    flame.rotation.x = Math.PI / 2;
    flames.push(flame);
  }
  return { root, hull, flames };
}

function asteroidGeometry() {
  const shape = new T.IcosahedronGeometry(1, 2),
    p = shape.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const f =
      0.87 + 0.12 * Math.sin(4 * x + 2 * y) * Math.cos(3 * z - y) + 0.066 * Math.sin(8 * z + 7 * x);
    p.setXYZ(i, x * f, y * f, z * f);
  }
  shape.computeVertexNormals();
  return shape;
}

function makeBelt(scene, maps) {
  const rng = randomSource(1415),
    stones = [];
  const add = (x, y, z, r, drift) => {
    const scale = v(r * (0.68 + 0.38 * rng()), r * (0.69 + 0.36 * rng()), r);
    stones.push({
      home: v(x, y, z),
      position: v(),
      scale,
      radius: r * 0.91,
      phase: rng() * 6.28,
      drift,
      spin: v(rng() * 0.46 + 0.09, rng() * 0.55 + 0.12, rng() * 0.27),
      active: true,
    });
  };
  for (const z of [78, 176, 294, 447, 585, 772, 995, 1198, 1549, 1990]) add(0, 0, -z, 2.8, 0);
  // These rocks graze the ship while leaving its centreline clear.
  // Steer away, or line up an early shot to clear a gap.
  let side = 1;
  for (const distance of [385, 680, 920, 1130, 1400, 1710, 1870, 2120]) {
    add(3.15 * side, 0, -distance, 2.8, 0);
    side *= -1;
  }
  for (let i = 0; i < 157; i++) {
    const a = rng() * 2 * Math.PI,
      rad = 8 + rng() * 39;
    add(Math.cos(a) * rad, Math.sin(a) * rad * 0.73, -28 - rng() * 2300, 1.2 + rng() * 3.4, rng() * 2.0);
  }
  const inst = new T.InstancedMesh(
    asteroidGeometry(),
    finish({ map: maps.rock, bumpMap: maps.height, bumpScale: 0.24, roughness: 0.95 }),
    stones.length,
  );
  const dummy = new T.Object3D();
  stones.forEach((s, i) =>
    inst.setColorAt(
      i,
      new T.Color().setHSL(rng() < 0.5 ? 0.59 : 0.075, 0.06 + rng() * 0.23, 0.61 + rng() * 0.37),
    ),
  );
  inst.instanceMatrix.setUsage(T.DynamicDrawUsage);
  inst.frustumCulled = false;
  scene.add(inst);
  function update(t) {
    stones.forEach((s, i) => {
      s.position.copy(s.home);
      s.position.x += s.drift * Math.sin(t * 0.31 + s.phase);
      s.position.y += s.drift * 0.38 * Math.cos(t * 0.46 + s.phase);
      dummy.position.copy(s.position);
      dummy.rotation.set(s.phase + t * s.spin.x, s.phase * 0.5 + t * s.spin.y, t * s.spin.z);
      if (s.active) dummy.scale.copy(s.scale);
      else dummy.scale.setScalar(0);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { stones, update };
}

export function makeWorld(scene, maps) {
  const sky = mesh(
    scene,
    new T.SphereGeometry(3650, 48, 32),
    new T.MeshBasicMaterial({ map: maps.sky, side: T.BackSide, depthWrite: false }),
  );
  const sun = new T.DirectionalLight(0xffefd8, 4.1);
  sun.position.set(-7, 5, 3);
  scene.add(sun);
  scene.add(new T.HemisphereLight(0xd9e7ff, 0x484c61, 0.93));
  return {
    sky,
    planet: makePlanet(scene, maps.planet),
    ship: makeShip(scene, maps),
    belt: makeBelt(scene, maps),
  };
}
