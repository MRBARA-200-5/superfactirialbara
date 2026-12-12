import * as THREE from 'three';
import { TrackConfig } from '../types/game';

export interface TrackSample {
  t: number;
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  lengthAt: number;
}

export interface BoostPad {
  position: THREE.Vector3;
  t: number;
  radius: number;
}

export interface BuiltTrack {
  group: THREE.Group;
  samples: TrackSample[];
  totalLength: number;
  trackWidth: number;
  boostPads: BoostPad[];
  minimapPath: Array<[number, number]>;
  findClosestSample: (
    x: number,
    z: number,
    hintIdx?: number,
  ) => {
    sampleIndex: number;
    t: number;
    lateralOffset: number;
    surfaceY: number;
    tangent: THREE.Vector3;
    right: THREE.Vector3;
    point: THREE.Vector3;
  };
  sampleAtT: (t: number) => {
    point: THREE.Vector3;
    tangent: THREE.Vector3;
    right: THREE.Vector3;
  };
  dispose: () => void;
}

function createAsphaltTexture(
  asphaltHex: string,
  curbA: string,
  curbB: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base asphalt
  ctx.fillStyle = asphaltHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 35 + Math.floor(Math.random() * 40);
    ctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Rumble curbs on left & right edges (0..32 and 480..512)
  const stripes = 8;
  const stripeH = 512 / stripes;
  for (let s = 0; s < stripes; s++) {
    ctx.fillStyle = s % 2 === 0 ? curbA : curbB;
    ctx.fillRect(0, s * stripeH, 28, stripeH);
    ctx.fillRect(484, s * stripeH, 28, stripeH);
  }

  // Crisp edge lines
  ctx.fillStyle = '#fafaf9';
  ctx.fillRect(30, 0, 6, 512);
  ctx.fillRect(476, 0, 6, 512);

  // Dashed center lane lines
  ctx.fillStyle = 'rgba(250, 204, 21, 0.78)';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(252, y, 8, 34);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createCheckeredBannerTexture(
  trackName: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 1024, 256);

  // Top & bottom checkered borders
  const sq = 32;
  for (let x = 0; x < 1024; x += sq) {
    const even = (x / sq) % 2 === 0;
    ctx.fillStyle = even ? '#fafaf9' : '#18181b';
    ctx.fillRect(x, 0, sq, sq);
    ctx.fillStyle = !even ? '#fafaf9' : '#18181b';
    ctx.fillRect(x, 224, sq, sq);
  }

  // Gold bar & title
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 42, 1024, 172);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`$ ${trackName.toUpperCase()} $`, 512, 114);
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('MR. SUPERFACTIRIALBARA GRAND PRIX', 512, 172);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createGroundTexture(groundHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = groundHex;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 4, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 36);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function buildTrack(
  config: TrackConfig,
  maxAnisotropy: number,
): BuiltTrack {
  const disposables: Array<{ dispose: () => void }> = [];
  const group = new THREE.Group();

  const curvePts = config.controlPoints.map(
    ([x, y, z]) => new THREE.Vector3(x, y, z),
  );
  const curve = new THREE.CatmullRomCurve3(curvePts, true, 'centripetal', 0.5);
  const totalLength = curve.getLength();

  const SAMPLE_COUNT = 360;
  const samples: TrackSample[] = [];
  const minimapPath: Array<[number, number]> = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const t = i / SAMPLE_COUNT;
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    // Horizontal right vector so road stays level laterally
    const flatTangent = new THREE.Vector3(tangent.x, 0, tangent.z).normalize();
    const right = new THREE.Vector3().crossVectors(flatTangent, up).normalize();
    samples.push({
      t,
      point,
      tangent,
      right,
      lengthAt: t * totalLength,
    });
    if (i % 3 === 0) {
      minimapPath.push([point.x, point.z]);
    }
  }

  // 1. Wide Ground Plane extending cleanly to horizon fog
  const groundTex = createGroundTexture(config.groundHex, maxAnisotropy);
  const groundGeo = new THREE.PlaneGeometry(2200, 2200);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: 0.94,
    metalness: 0.02,
  });
  disposables.push(groundTex, groundGeo, groundMat);
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.y = -0.35;
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // 2. Road Ribbon BufferGeometry
  const halfW = config.trackWidth * 0.5;
  const roadVerts: number[] = [];
  const roadUvs: number[] = [];
  const roadIndices: number[] = [];

  for (let i = 0; i <= SAMPLE_COUNT; i++) {
    const s = samples[i % SAMPLE_COUNT];
    const leftPt = s.point.clone().addScaledVector(s.right, -halfW);
    const rightPt = s.point.clone().addScaledVector(s.right, halfW);
    roadVerts.push(leftPt.x, leftPt.y + 0.05, leftPt.z);
    roadVerts.push(rightPt.x, rightPt.y + 0.05, rightPt.z);

    const vCoord = (i / SAMPLE_COUNT) * (totalLength / 18);
    roadUvs.push(0, vCoord, 1, vCoord);

    if (i < SAMPLE_COUNT) {
      const base = i * 2;
      roadIndices.push(base, base + 1, base + 2);
      roadIndices.push(base + 1, base + 3, base + 2);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(roadVerts, 3),
  );
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);
  roadGeo.computeVertexNormals();

  const asphaltTex = createAsphaltTexture(
    config.asphaltHex,
    config.curbColorA,
    config.curbColorB,
    maxAnisotropy,
  );
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.82,
    metalness: 0.06,
  });
  disposables.push(roadGeo, asphaltTex, roadMat);

  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // 3. Elevated Track Bed Skirt (so hills sit solidly on ground)
  const skirtVerts: number[] = [];
  const skirtIndices: number[] = [];
  for (let i = 0; i <= SAMPLE_COUNT; i++) {
    const s = samples[i % SAMPLE_COUNT];
    const outerL = s.point.clone().addScaledVector(s.right, -(halfW + 1.4));
    const outerR = s.point.clone().addScaledVector(s.right, halfW + 1.4);
    skirtVerts.push(outerL.x, outerL.y + 0.02, outerL.z);
    skirtVerts.push(outerL.x, -0.5, outerL.z);
    skirtVerts.push(outerR.x, outerR.y + 0.02, outerR.z);
    skirtVerts.push(outerR.x, -0.5, outerR.z);

    if (i < SAMPLE_COUNT) {
      const b = i * 4;
      // Left wall
      skirtIndices.push(b, b + 4, b + 1);
      skirtIndices.push(b + 1, b + 4, b + 5);
      // Right wall
      skirtIndices.push(b + 2, b + 3, b + 6);
      skirtIndices.push(b + 3, b + 7, b + 6);
    }
  }
  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(skirtVerts, 3),
  );
  skirtGeo.setIndex(skirtIndices);
  skirtGeo.computeVertexNormals();
  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0x3f3f46,
    roughness: 0.9,
    metalness: 0.08,
  });
  disposables.push(skirtGeo, skirtMat);
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);

  // 4. Low Perimeter Track Barrier Posts (InstancedMesh)
  const postCount = 120;
  const postGeo = new THREE.BoxGeometry(0.45, 0.95, 2.2);
  const postMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.45,
    metalness: 0.25,
  });
  disposables.push(postGeo, postMat);
  const postInst = new THREE.InstancedMesh(postGeo, postMat, postCount * 2);
  const dummy = new THREE.Object3D();
  const cA = new THREE.Color(config.curbColorA);
  const cB = new THREE.Color(config.curbColorB);

  for (let i = 0; i < postCount; i++) {
    const sIdx = Math.floor((i / postCount) * SAMPLE_COUNT);
    const s = samples[sIdx];
    const yaw = Math.atan2(s.tangent.x, s.tangent.z);

    [-1, 1].forEach((side, sOffset) => {
      const pos = s.point
        .clone()
        .addScaledVector(s.right, side * (halfW + 0.95));
      dummy.position.set(pos.x, pos.y + 0.48, pos.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      const idx = i * 2 + sOffset;
      postInst.setMatrixAt(idx, dummy.matrix);
      postInst.setColorAt(idx, i % 2 === 0 ? cA : cB);
    });
  }
  postInst.instanceMatrix.needsUpdate = true;
  if (postInst.instanceColor) postInst.instanceColor.needsUpdate = true;
  postInst.computeBoundingSphere();
  group.add(postInst);

  // 5. Start / Finish Gantry Arch at t = 0
  const startSample = samples[0];
  const gantryGroup = new THREE.Group();
  gantryGroup.position.copy(startSample.point);
  gantryGroup.rotation.y = Math.atan2(
    startSample.tangent.x,
    startSample.tangent.z,
  );

  const pillarGeo = new THREE.BoxGeometry(1.4, 9.5, 1.4);
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.78,
    roughness: 0.24,
  });
  const bannerGeo = new THREE.BoxGeometry(config.trackWidth + 3.2, 2.8, 0.8);
  const bannerTex = createCheckeredBannerTexture(config.name, maxAnisotropy);
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.35,
    metalness: 0.2,
  });
  disposables.push(pillarGeo, pillarMat, bannerGeo, bannerTex, bannerMat);

  const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
  leftPillar.position.set(-(halfW + 1.2), 4.75, 0);
  leftPillar.castShadow = true;
  const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
  rightPillar.position.set(halfW + 1.2, 4.75, 0);
  rightPillar.castShadow = true;
  const topBanner = new THREE.Mesh(bannerGeo, bannerMat);
  topBanner.position.set(0, 8.6, 0);
  topBanner.castShadow = true;
  gantryGroup.add(leftPillar, rightPillar, topBanner);

  // Checkered Start Line Strip on road
  const startStripGeo = new THREE.PlaneGeometry(config.trackWidth - 1.5, 2.8);
  const startStripMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  disposables.push(startStripGeo, startStripMat);
  const startStrip = new THREE.Mesh(startStripGeo, startStripMat);
  startStrip.rotation.x = -Math.PI / 2;
  startStrip.position.y = 0.08;
  gantryGroup.add(startStrip);
  group.add(gantryGroup);

  // 6. Glowing Speed Boost Pads on key straights
  const boostTs = [0.16, 0.42, 0.68, 0.88];
  const boostPads: BoostPad[] = [];
  const padGeo = new THREE.PlaneGeometry(4.4, 7.2);
  const padMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.82,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  disposables.push(padGeo, padMat);

  boostTs.forEach((bt, idx) => {
    const s = samples[Math.floor(bt * SAMPLE_COUNT) % SAMPLE_COUNT];
    const lat = (idx % 2 === 0 ? -1 : 1) * 3.5;
    const pos = s.point.clone().addScaledVector(s.right, lat);
    const padMesh = new THREE.Mesh(padGeo, padMat);
    padMesh.position.set(pos.x, pos.y + 0.09, pos.z);
    padMesh.rotation.order = 'YXZ';
    padMesh.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
    padMesh.rotation.x = -Math.PI / 2;
    group.add(padMesh);
    boostPads.push({ position: pos, t: bt, radius: 4.1 });
  });

  // 7. Natural Outdoor Perimeter Scenery (InstancedMesh trees / rocks / light towers)
  const sceneryCount = 130;
  const trunkGeo = new THREE.CylinderGeometry(0.45, 0.7, 4.2, 8);
  const crownGeo =
    config.sceneryType === 'canyon'
      ? new THREE.DodecahedronGeometry(3.8, 0)
      : new THREE.ConeGeometry(3.2, 7.6, 8);

  const trunkMat = new THREE.MeshStandardMaterial({
    color: config.sceneryType === 'canyon' ? 0x7c2d12 : 0x5c4033,
    roughness: 0.9,
  });
  const crownMat = new THREE.MeshStandardMaterial({
    color:
      config.sceneryType === 'canyon'
        ? 0xc2410c
        : config.sceneryType === 'night_gp'
          ? 0xfacc15
          : 0x15803d,
    roughness: config.sceneryType === 'night_gp' ? 0.25 : 0.85,
    metalness: config.sceneryType === 'night_gp' ? 0.75 : 0.02,
    emissive: config.sceneryType === 'night_gp' ? 0xf59e0b : 0x000000,
    emissiveIntensity: config.sceneryType === 'night_gp' ? 0.35 : 0,
  });
  disposables.push(trunkGeo, crownGeo, trunkMat, crownMat);

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, sceneryCount);
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, sceneryCount);

  let placed = 0;
  let attempts = 0;
  const baseTint = new THREE.Color(crownMat.color);
  while (placed < sceneryCount && attempts < 1400) {
    attempts++;
    const angle = (attempts * 2.39996) % (Math.PI * 2);
    const radius = 55 + ((attempts * 17) % 340);
    const x = 110 + Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    // Ensure far enough from track ribbon
    let tooClose = false;
    for (let j = 0; j < SAMPLE_COUNT; j += 4) {
      const sp = samples[j].point;
      const dx = x - sp.x;
      const dz = z - sp.z;
      if (dx * dx + dz * dz < (halfW + 14) * (halfW + 14)) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const scale = 0.85 + Math.random() * 0.45;
    dummy.position.set(x, 1.8 * scale, z);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(
      x,
      config.sceneryType === 'canyon' ? 2.4 * scale : 6.2 * scale,
      z,
    );
    dummy.updateMatrix();
    crownInst.setMatrixAt(placed, dummy.matrix);

    const tint = baseTint.clone().offsetHSL(
      (Math.random() - 0.5) * 0.04,
      (Math.random() - 0.5) * 0.1,
      (Math.random() - 0.5) * 0.1,
    );
    crownInst.setColorAt(placed, tint);
    placed++;
  }
  trunkInst.count = placed;
  crownInst.count = placed;
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  group.add(trunkInst, crownInst);

  // Spatial lookup helpers
  const _tmpDiff = new THREE.Vector3();

  function findClosestSample(x: number, z: number, hintIdx?: number) {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIdx !== undefined && hintIdx >= 0 && hintIdx < SAMPLE_COUNT) {
      const windowRange = 28;
      for (let off = -windowRange; off <= windowRange; off++) {
        const idx = (hintIdx + off + SAMPLE_COUNT) % SAMPLE_COUNT;
        const p = samples[idx].point;
        const dx = x - p.x;
        const dz = z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
    }

    // Fallback full scan if far from hint
    if (bestDistSq > 900) {
      for (let i = 0; i < SAMPLE_COUNT; i++) {
        const p = samples[i].point;
        const dx = x - p.x;
        const dz = z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }

    const s = samples[bestIdx];
    _tmpDiff.set(x - s.point.x, 0, z - s.point.z);
    const lateralOffset = _tmpDiff.dot(s.right);

    return {
      sampleIndex: bestIdx,
      t: s.t,
      lateralOffset,
      surfaceY: s.point.y,
      tangent: s.tangent,
      right: s.right,
      point: s.point,
    };
  }

  function sampleAtT(t: number) {
    const wrapped = ((t % 1) + 1) % 1;
    const fIdx = wrapped * SAMPLE_COUNT;
    const i0 = Math.floor(fIdx) % SAMPLE_COUNT;
    const s = samples[i0];
    return {
      point: s.point,
      tangent: s.tangent,
      right: s.right,
    };
  }

  return {
    group,
    samples,
    totalLength,
    trackWidth: config.trackWidth,
    boostPads,
    minimapPath,
    findClosestSample,
    sampleAtT,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
