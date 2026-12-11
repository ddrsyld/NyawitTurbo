import * as THREE from 'three';

export interface DroneRig {
  group: THREE.Group;
  body: THREE.Group;
  rotors: THREE.Group[];
  turboRing: THREE.Mesh;
  sensorLight: THREE.Mesh;
  shadow: THREE.Mesh;
}

export interface SawitTreeRig {
  group: THREE.Group;
  trunk: THREE.Group;
  crown: THREE.Group;
  fruits: THREE.Group;
  matureHalo: THREE.Mesh;
}

export interface SimpleCropRig {
  group: THREE.Group;
  foliage: THREE.Group;
  blossoms?: THREE.Group;
  readyAccent?: THREE.Mesh;
}

function makeLowPolyMaterial(
  color: number,
  roughness: number,
  metalness = 0.05,
  emissive = 0x000000,
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
    flatShading: true,
  });
}

/**
 * Low-poly 3D Agronomi Quadcopter Drone (10+ composite parts).
 */
export function createDrone3D(): DroneRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const matHull = makeLowPolyMaterial(0x059669, 0.36, 0.28);
  const matTrim = makeLowPolyMaterial(0xf59e0b, 0.28, 0.48);
  const matCarbon = makeLowPolyMaterial(0x1e293b, 0.65, 0.42);
  const matBrass = makeLowPolyMaterial(0xd97706, 0.25, 0.78);
  const matTank = makeLowPolyMaterial(0x0284c7, 0.32, 0.15);
  const matBlade = makeLowPolyMaterial(0xe2e8f0, 0.4, 0.2);
  const matRotorBlur = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.22,
    roughness: 0.5,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const matSensor = makeLowPolyMaterial(0x38bdf8, 0.15, 0.1, 0x38bdf8, 0.9);

  // 1. Main faceted hexagonal chassis hull
  const hullGeo = new THREE.CylinderGeometry(0.2, 0.24, 0.12, 6);
  const hull = new THREE.Mesh(hullGeo, matHull);
  hull.scale.set(1.0, 1.0, 1.32);
  hull.castShadow = true;
  body.add(hull);

  // 2. Top amber battery / avionics canopy
  const topCapGeo = new THREE.CylinderGeometry(0.11, 0.16, 0.08, 6);
  const topCap = new THREE.Mesh(topCapGeo, matTrim);
  topCap.position.set(0, 0.085, -0.02);
  topCap.scale.set(0.95, 1.0, 1.25);
  topCap.castShadow = true;
  body.add(topCap);

  // 3. Nose sensor / camera gimbal
  const gimbalMount = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.1), matCarbon);
  gimbalMount.position.set(0, -0.05, 0.22);
  body.add(gimbalMount);

  const sensorLight = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), matSensor);
  sensorLight.position.set(0, -0.06, 0.26);
  body.add(sensorLight);

  // 4. Underslung irrigation tank + spray nozzle
  const tankGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.26, 7);
  tankGeo.rotateX(Math.PI / 2);
  const tank = new THREE.Mesh(tankGeo, matTank);
  tank.position.set(0, -0.12, 0);
  tank.castShadow = true;
  body.add(tank);

  const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.06, 6), matBrass);
  nozzle.rotation.x = Math.PI;
  nozzle.position.set(0, -0.2, 0);
  body.add(nozzle);

  // 5. Landing skids (left & right)
  for (const side of [-1, 1]) {
    const skid = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.36), matCarbon);
    skid.position.set(side * 0.15, -0.21, 0);
    body.add(skid);

    for (const zOff of [-0.1, 0.1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.14, 0.025), matCarbon);
      strut.position.set(side * 0.13, -0.14, zOff);
      strut.rotation.z = side * 0.18;
      body.add(strut);
    }
  }

  // 6. Four diagonal arms, motor pods, and spinning rotor blades
  const rotors: THREE.Group[] = [];
  const armAngles = [
    Math.PI * 0.25,
    Math.PI * 0.75,
    Math.PI * 1.25,
    Math.PI * 1.75,
  ];
  const armDist = 0.38;

  armAngles.forEach((angle, idx) => {
    const dx = Math.cos(angle) * armDist;
    const dz = Math.sin(angle) * armDist;

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.032, armDist * 1.05), matCarbon);
    arm.position.set(dx * 0.5, 0.02, dz * 0.5);
    arm.rotation.y = Math.atan2(dx, dz);
    arm.castShadow = true;
    body.add(arm);

    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.075, 6), matBrass);
    motor.position.set(dx, 0.05, dz);
    motor.castShadow = true;
    body.add(motor);

    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(dx, 0.098, dz);

    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.012, 0.038), matBlade);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.012, 0.32), matBlade);
    const hub = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.03, 6), matTrim);
    hub.position.y = 0.012;

    const blurDisc = new THREE.Mesh(new THREE.CircleGeometry(0.165, 12), matRotorBlur);
    blurDisc.rotation.x = -Math.PI / 2;
    blurDisc.position.y = -0.002;

    rotorGroup.add(blade1, blade2, hub, blurDisc);
    rotorGroup.userData.spinDir = idx % 2 === 0 ? 1 : -1;
    body.add(rotorGroup);
    rotors.push(rotorGroup);
  });

  // 7. Turbo Energy halo ring (visible when Energi > 0)
  const turboRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.018, 6, 16),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.7 })
  );
  turboRing.rotation.x = Math.PI / 2;
  turboRing.position.y = -0.02;
  turboRing.visible = false;
  body.add(turboRing);

  // 8. Ground contact shadow disc so tile position is always clear
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.32, 14),
    new THREE.MeshBasicMaterial({
      color: 0x050a07,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  return { group: root, body, rotors, turboRing, sensorLight, shadow };
}

/**
 * Creates one arched low-poly pinnate oil palm frond (pelepah sawit).
 */
function createLowPolyFrond(
  length: number,
  matSpine: THREE.Material,
  matLeaf: THREE.Material
): THREE.Group {
  const frond = new THREE.Group();

  // Segment 1 (ascending petiole from crown)
  const seg1Len = length * 0.46;
  const seg1 = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, seg1Len), matSpine);
  seg1.position.set(0, 0.04, seg1Len * 0.5);
  seg1.rotation.x = -0.18;
  frond.add(seg1);

  // Leaf blades along segment 1
  for (let i = 0; i < 3; i++) {
    const zPos = seg1Len * (0.38 + i * 0.25);
    const bladeSpan = length * (0.28 + i * 0.06);
    for (const side of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.045, bladeSpan, 4), matLeaf);
      blade.position.set(side * bladeSpan * 0.42, 0.035 + i * 0.01, zPos);
      blade.rotation.z = side * -1.25;
      blade.rotation.y = side * 0.32;
      blade.scale.set(0.55, 1, 1.35);
      blade.castShadow = true;
      frond.add(blade);
    }
  }

  // Segment 2 (drooping outer rachis)
  const tipGroup = new THREE.Group();
  tipGroup.position.set(0, 0.08, seg1Len * 0.94);
  tipGroup.rotation.x = 0.42;

  const seg2Len = length * 0.56;
  const seg2 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, seg2Len), matSpine);
  seg2.position.set(0, 0, seg2Len * 0.5);
  tipGroup.add(seg2);

  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const zPos = seg2Len * (0.15 + t * 0.72);
    const bladeSpan = length * (0.34 - t * 0.16);
    for (const side of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.042, bladeSpan, 4), matLeaf);
      blade.position.set(side * bladeSpan * 0.44, -0.01, zPos);
      blade.rotation.z = side * -1.35;
      blade.rotation.y = side * 0.35;
      blade.scale.set(0.5, 1, 1.3);
      blade.castShadow = true;
      tipGroup.add(blade);
    }
  }

  frond.add(tipGroup);
  return frond;
}

/**
 * Low-poly 3D fruiting Oil Palm Tree (Sawit Tenera or Sawit Unggul DxP).
 */
export function createSawitTree3D(variant: 'tenera' | 'unggul'): SawitTreeRig {
  const isUnggul = variant === 'unggul';
  const group = new THREE.Group();
  const trunk = new THREE.Group();
  const crown = new THREE.Group();
  const fruits = new THREE.Group();

  const matBark = makeLowPolyMaterial(isUnggul ? 0x452b19 : 0x573722, 0.92, 0.02);
  const matRing = makeLowPolyMaterial(0x362012, 0.95, 0.02);
  const matSpine = makeLowPolyMaterial(0x3f6212, 0.75, 0.04);
  const matFrondA = makeLowPolyMaterial(isUnggul ? 0x15803d : 0x16a34a, 0.68, 0.04);
  const matFrondB = makeLowPolyMaterial(isUnggul ? 0x22c55e : 0x4ade80, 0.64, 0.05);

  const matFruitMain = makeLowPolyMaterial(
    isUnggul ? 0xf59e0b : 0xea580c,
    0.42,
    0.1,
    isUnggul ? 0xb45309 : 0x9a3412,
    0.28
  );
  const matFruitBright = makeLowPolyMaterial(
    isUnggul ? 0xfbbf24 : 0xf97316,
    0.36,
    0.12,
    isUnggul ? 0xd97706 : 0xc2410c,
    0.35
  );

  // 1. Grounded basal root flare (y=0 bottom-center)
  const rootBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.19, 0.14, 6),
    matBark
  );
  rootBase.position.y = 0.07;
  rootBase.castShadow = true;
  rootBase.receiveShadow = true;
  trunk.add(rootBase);

  // 2. Segmented oil palm trunk with frond-base collars (pelepah)
  const totalHeight = isUnggul ? 0.96 : 0.78;
  const segCount = isUnggul ? 4 : 3;
  const segH = (totalHeight - 0.12) / segCount;

  for (let s = 0; s < segCount; s++) {
    const t0 = s / segCount;
    const t1 = (s + 1) / segCount;
    const rBottom = 0.125 - t0 * 0.03;
    const rTop = 0.125 - t1 * 0.03;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, segH, 6), matBark);
    seg.position.y = 0.14 + segH * (s + 0.5);
    seg.rotation.y = (s * Math.PI) / 6;
    seg.castShadow = true;
    trunk.add(seg);

    // Characteristic sawit frond-stub collar
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop * 1.18, rTop * 0.95, 0.055, 6),
      matRing
    );
    collar.position.y = 0.14 + segH * (s + 1) - 0.02;
    collar.rotation.y = (s * Math.PI) / 6 + 0.3;
    trunk.add(collar);
  }

  group.add(trunk);

  // 3. Crown positioned at top of trunk
  crown.position.y = totalHeight;
  group.add(crown);

  // Central spear shoot (pucuk daun muda)
  const spear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.36, 5), matFrondB);
  spear.position.y = 0.2;
  spear.castShadow = true;
  crown.add(spear);

  // Lower tier spreading fronds
  const lowerCount = isUnggul ? 6 : 5;
  for (let i = 0; i < lowerCount; i++) {
    const frond = createLowPolyFrond(
      isUnggul ? 0.66 : 0.56,
      matSpine,
      i % 2 === 0 ? matFrondA : matFrondB
    );
    frond.rotation.y = (i / lowerCount) * Math.PI * 2;
    frond.rotation.x = 0.22;
    crown.add(frond);
  }

  // Upper tier upright arching fronds
  const upperCount = isUnggul ? 5 : 4;
  for (let i = 0; i < upperCount; i++) {
    const frond = createLowPolyFrond(
      isUnggul ? 0.54 : 0.46,
      matSpine,
      i % 2 === 0 ? matFrondB : matFrondA
    );
    frond.rotation.y = ((i + 0.5) / upperCount) * Math.PI * 2;
    frond.rotation.x = -0.35;
    frond.position.y = 0.05;
    crown.add(frond);
  }

  // 4. Fruit bunches (Tandan Buah Segar / TBS) nestled visibly beneath the crown!
  const bunchCount = isUnggul ? 5 : 3;
  fruits.position.y = -0.05;
  for (let b = 0; b < bunchCount; b++) {
    const angle = (b / bunchCount) * Math.PI * 2 + 0.35;
    const bunch = new THREE.Group();
    const dist = 0.135;
    bunch.position.set(Math.cos(angle) * dist, -0.03, Math.sin(angle) * dist);

    // Clustered faceted fruitlets forming a distinct TBS bunch
    const core = new THREE.Mesh(
      new THREE.DodecahedronGeometry(isUnggul ? 0.088 : 0.076, 0),
      matFruitMain
    );
    core.scale.set(0.95, 1.25, 0.95);
    core.castShadow = true;
    bunch.add(core);

    for (let f = 0; f < 3; f++) {
      const fa = (f / 3) * Math.PI * 2;
      const fruitlet = new THREE.Mesh(
        new THREE.IcosahedronGeometry(isUnggul ? 0.044 : 0.038, 0),
        f % 2 === 0 ? matFruitBright : matFruitMain
      );
      fruitlet.position.set(Math.cos(fa) * 0.042, (f - 1) * 0.03, Math.sin(fa) * 0.042);
      bunch.add(fruitlet);
    }

    fruits.add(bunch);
  }
  crown.add(fruits);

  // Subtle harvest-ready ring around tree base
  const matureHalo = new THREE.Mesh(
    new THREE.RingGeometry(0.36, 0.43, 18),
    new THREE.MeshBasicMaterial({
      color: isUnggul ? 0xfbbf24 : 0xfb923c,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  matureHalo.rotation.x = -Math.PI / 2;
  matureHalo.position.y = 0.022;
  matureHalo.visible = false;
  group.add(matureHalo);

  return { group, trunk, crown, fruits, matureHalo };
}

/**
 * Low-poly wild Alang-Alang / Rumput cluster.
 */
export function createRumput3D(): SimpleCropRig {
  const group = new THREE.Group();
  const foliage = new THREE.Group();
  const blossoms = new THREE.Group();

  const matBladeA = makeLowPolyMaterial(0x65a30d, 0.85, 0.02);
  const matBladeB = makeLowPolyMaterial(0x84cc16, 0.8, 0.02);
  const matSeed = makeLowPolyMaterial(0xfde047, 0.5, 0.05, 0xca8a04, 0.2);

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const dist = 0.06 + (i % 2) * 0.08;
    const h = 0.24 + (i % 3) * 0.07;

    const blade = new THREE.Mesh(
      new THREE.ConeGeometry(0.042, h, 4),
      i % 2 === 0 ? matBladeA : matBladeB
    );
    blade.position.set(Math.cos(angle) * dist, h * 0.45, Math.sin(angle) * dist);
    blade.rotation.z = Math.cos(angle) * -0.25;
    blade.rotation.x = Math.sin(angle) * 0.25;
    blade.castShadow = true;
    foliage.add(blade);

    if (i % 2 === 0) {
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), matSeed);
      tip.position.set(Math.cos(angle) * (dist + 0.04), h * 0.92, Math.sin(angle) * (dist + 0.04));
      blossoms.add(tip);
    }
  }

  group.add(foliage);
  foliage.add(blossoms);
  return { group, foliage, blossoms };
}

/**
 * Low-poly Kacangan Mucuna cover crop.
 */
export function createKacangan3D(): SimpleCropRig {
  const group = new THREE.Group();
  const foliage = new THREE.Group();
  const blossoms = new THREE.Group();

  const matLeafA = makeLowPolyMaterial(0x15803d, 0.78, 0.03);
  const matLeafB = makeLowPolyMaterial(0x22c55e, 0.72, 0.04);
  const matFlower = makeLowPolyMaterial(0xc084fc, 0.45, 0.05, 0x9333ea, 0.2);

  const offsets = [
    { x: -0.14, z: 0.08, s: 1.0 },
    { x: 0.14, z: 0.1, s: 0.9 },
    { x: 0.02, z: -0.14, s: 1.05 },
    { x: 0.0, z: 0.02, s: 0.85 },
  ];

  offsets.forEach((o, i) => {
    const mound = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.14 * o.s, 0),
      i % 2 === 0 ? matLeafA : matLeafB
    );
    mound.position.set(o.x, 0.08, o.z);
    mound.scale.set(1.2, 0.62, 1.2);
    mound.castShadow = true;
    foliage.add(mound);

    const flower = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), matFlower);
    flower.position.set(o.x, 0.16, o.z);
    blossoms.add(flower);
  });

  group.add(foliage);
  foliage.add(blossoms);
  return { group, foliage, blossoms };
}

/**
 * Low-poly Turnera flowers + Biogas Energy Collector unit.
 */
export function createBiogas3D(): SimpleCropRig {
  const group = new THREE.Group();
  const foliage = new THREE.Group();
  const blossoms = new THREE.Group();

  const matLeaf = makeLowPolyMaterial(0x166534, 0.76, 0.03);
  const matPetal = makeLowPolyMaterial(0xfacc15, 0.4, 0.08, 0xeab308, 0.25);
  const matBase = makeLowPolyMaterial(0x334155, 0.5, 0.65);
  const matBrass = makeLowPolyMaterial(0xd97706, 0.28, 0.8);
  const matCore = makeLowPolyMaterial(0xfde047, 0.2, 0.1, 0xfacc15, 0.9);

  // Turnera shrub on left side
  const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), matLeaf);
  bush.position.set(-0.14, 0.1, 0.05);
  bush.scale.set(1.15, 0.75, 1.15);
  bush.castShadow = true;
  foliage.add(bush);

  const flowerOffsets = [
    [-0.22, 0.22, 0.08],
    [-0.08, 0.24, -0.02],
    [-0.16, 0.2, 0.16],
    [-0.06, 0.19, 0.12],
  ];
  for (const [fx, fy, fz] of flowerOffsets) {
    const fl = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), matPetal);
    fl.position.set(fx, fy, fz);
    fl.scale.set(1.1, 0.6, 1.1);
    blossoms.add(fl);
  }

  // Compact Biogas Collector on right side
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.22), matBase);
  pedestal.position.set(0.16, 0.04, -0.04);
  pedestal.castShadow = true;
  foliage.add(pedestal);

  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.22, 6), matBrass);
  tank.position.set(0.16, 0.18, -0.04);
  tank.castShadow = true;
  foliage.add(tank);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), matCore);
  core.position.set(0.16, 0.34, -0.04);
  foliage.add(core);

  group.add(foliage);
  foliage.add(blossoms);
  return { group, foliage, blossoms, readyAccent: core };
}
