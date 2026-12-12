import * as THREE from 'three';
import {
  BoostColorId,
  ChassisId,
  SpoilerStyleId,
  WheelStyleId,
} from '../types/game';

export interface CarBuildConfig {
  chassis: ChassisId;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  capyFurHex: string;
  wheelStyle: WheelStyleId;
  spoilerStyle: SpoilerStyleId;
  boostColor: BoostColorId;
  metalness: number;
  roughness: number;
  clearcoat: number;
  racerNumber: number;
  isPlayer: boolean;
  showDollarHat: boolean;
  isRainbowSkin?: boolean;
  maxAnisotropy: number;
}

export interface BuiltCarRig {
  group: THREE.Group;
  wheelMeshes: THREE.Mesh[];
  frontWheelPivots: THREE.Group[];
  flameMeshes: THREE.Mesh[];
  brakeLightMesh: THREE.Mesh;
  dispose: () => void;
}

const BOOST_HEX_MAP: Record<BoostColorId, number> = {
  gold: 0xfacc15,
  cyan: 0x22d3ee,
  crimson: 0xef4444,
  emerald: 0x10b981,
  rainbow: 0xf472b6,
};

function createGradationLiveryTexture(
  primaryHex: string,
  secondaryHex: string,
  accentHex: string,
  racerNumber: number,
  isRainbow: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (isRainbow) {
    grad.addColorStop(0.0, '#f43f5e');
    grad.addColorStop(0.2, '#f97316');
    grad.addColorStop(0.4, '#facc15');
    grad.addColorStop(0.6, '#10b981');
    grad.addColorStop(0.8, '#06b6d4');
    grad.addColorStop(1.0, '#8b5cf6');
  } else {
    grad.addColorStop(0.0, primaryHex);
    grad.addColorStop(0.55, primaryHex);
    grad.addColorStop(1.0, secondaryHex);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Racing twin stripes down center
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(212, 0, 28, 512);
  ctx.fillRect(272, 0, 28, 512);
  ctx.globalAlpha = 1;

  // Number circle on hood/roof
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(256, 256, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(racerNumber), 256, 259);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createDollarHatTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fde047';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#a16207';
  ctx.font = 'bold 165px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', 128, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let sharedShadowTex: THREE.CanvasTexture | null = null;
let sharedHatTex: THREE.CanvasTexture | null = null;

export function buildRaceCar(config: CarBuildConfig): BuiltCarRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();

  const liveryTex = createGradationLiveryTexture(
    config.primaryHex,
    config.secondaryHex,
    config.accentHex,
    config.racerNumber,
    Boolean(config.isRainbowSkin),
    config.maxAnisotropy,
  );
  disposables.push(liveryTex);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: liveryTex,
    metalness: config.metalness,
    roughness: config.roughness,
    clearcoat: config.clearcoat,
    clearcoatRoughness: 0.12,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    metalness: 0.35,
    roughness: 0.7,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(config.accentHex),
    metalness: 0.85,
    roughness: 0.18,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    metalness: 0.1,
    roughness: 0.08,
    transparent: true,
    opacity: 0.55,
    clearcoat: 1.0,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x141416,
    metalness: 0.05,
    roughness: 0.88,
  });

  const rimColor =
    config.wheelStyle === 'chrome_dish'
      ? 0xe2e8f0
      : config.wheelStyle === 'turbo_aero'
        ? 0x27272a
        : 0xfbbf24;
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    metalness: config.wheelStyle === 'turbo_aero' ? 0.45 : 0.92,
    roughness: config.wheelStyle === 'turbo_aero' ? 0.35 : 0.16,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef3c7,
    emissiveIntensity: 1.6,
    roughness: 0.15,
  });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xdc2626,
    emissiveIntensity: 1.1,
    roughness: 0.25,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: BOOST_HEX_MAP[config.boostColor],
    transparent: true,
    opacity: 0.85,
  });

  disposables.push(
    bodyMat,
    trimMat,
    accentMat,
    glassMat,
    tireMat,
    rimMat,
    headlightMat,
    brakeLightMat,
    flameMat,
  );

  // 1. Contact shadow grounded on track surface
  if (!sharedShadowTex) {
    sharedShadowTex = createContactShadowTexture();
  }
  const shadowGeo = new THREE.PlaneGeometry(3.1, 5.1);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: sharedShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  disposables.push(shadowGeo, shadowMat);
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  // 2. Sculpted Chassis Profile (ExtrudeGeometry with bevels for silhouette variety)
  const bodyShape = new THREE.Shape();
  if (config.chassis === 'formula_bara') {
    bodyShape.moveTo(-2.15, 0.24);
    bodyShape.lineTo(1.7, 0.24);
    bodyShape.lineTo(2.3, 0.35);
    bodyShape.lineTo(2.15, 0.55);
    bodyShape.lineTo(0.85, 0.65);
    bodyShape.lineTo(0.15, 0.92);
    bodyShape.lineTo(-1.1, 0.96);
    bodyShape.lineTo(-1.95, 0.72);
    bodyShape.lineTo(-2.15, 0.24);
  } else if (config.chassis === 'hyper_wedge') {
    bodyShape.moveTo(-2.2, 0.26);
    bodyShape.lineTo(2.25, 0.24);
    bodyShape.lineTo(2.35, 0.44);
    bodyShape.lineTo(0.6, 0.78);
    bodyShape.lineTo(-0.55, 0.95);
    bodyShape.lineTo(-1.85, 0.85);
    bodyShape.lineTo(-2.2, 0.26);
  } else if (config.chassis === 'baja_bara') {
    bodyShape.moveTo(-2.0, 0.42);
    bodyShape.lineTo(1.95, 0.42);
    bodyShape.lineTo(2.1, 0.72);
    bodyShape.lineTo(1.15, 0.92);
    bodyShape.lineTo(0.45, 1.32);
    bodyShape.lineTo(-1.05, 1.32);
    bodyShape.lineTo(-1.85, 0.95);
    bodyShape.lineTo(-2.0, 0.42);
  } else if (config.chassis === 'muscle_gold') {
    bodyShape.moveTo(-2.15, 0.3);
    bodyShape.lineTo(2.15, 0.3);
    bodyShape.lineTo(2.2, 0.78);
    bodyShape.lineTo(0.95, 0.88);
    bodyShape.lineTo(0.35, 1.24);
    bodyShape.lineTo(-0.95, 1.24);
    bodyShape.lineTo(-1.7, 0.92);
    bodyShape.lineTo(-2.15, 0.75);
    bodyShape.lineTo(-2.15, 0.3);
  } else {
    // super_gt
    bodyShape.moveTo(-2.15, 0.28);
    bodyShape.lineTo(2.15, 0.28);
    bodyShape.lineTo(2.24, 0.56);
    bodyShape.lineTo(1.1, 0.82);
    bodyShape.lineTo(0.38, 1.16);
    bodyShape.lineTo(-0.92, 1.18);
    bodyShape.lineTo(-1.85, 0.86);
    bodyShape.lineTo(-2.15, 0.65);
    bodyShape.lineTo(-2.15, 0.28);
  }

  // Note: ExtrudeGeometry extrudes along +Z, so we rotate so length is along -Z (forward)
  const chassisWidth = config.chassis === 'formula_bara' ? 1.28 : 1.78;
  const extrudeGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: chassisWidth,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  extrudeGeo.center();
  // Currently X = car length, Y = height, Z = width. Rotate Y by +90deg so +X becomes -Z (forward)
  extrudeGeo.rotateY(Math.PI / 2);
  extrudeGeo.computeBoundingBox();
  const minY = extrudeGeo.boundingBox ? extrudeGeo.boundingBox.min.y : 0;
  const chassisBaseLift = config.chassis === 'baja_bara' ? 0.42 : 0.28;
  extrudeGeo.translate(0, -minY + chassisBaseLift, 0);
  disposables.push(extrudeGeo);

  const hullMesh = new THREE.Mesh(extrudeGeo, bodyMat);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  root.add(hullMesh);

  // 3. Carbon Side Skirts & Front Splitter
  const skirtGeo = new THREE.BoxGeometry(
    config.chassis === 'formula_bara' ? 1.56 : 1.98,
    0.1,
    4.35,
  );
  disposables.push(skirtGeo);
  const skirtMesh = new THREE.Mesh(skirtGeo, trimMat);
  skirtMesh.position.set(0, chassisBaseLift - 0.02, 0.02);
  skirtMesh.castShadow = true;
  root.add(skirtMesh);

  // Front Aero Nose / Splitter
  const splitterGeo = new THREE.BoxGeometry(1.94, 0.08, 0.65);
  disposables.push(splitterGeo);
  const splitter = new THREE.Mesh(splitterGeo, accentMat);
  splitter.position.set(0, chassisBaseLift + 0.02, -2.18);
  root.add(splitter);

  // 4. Open-Top Windshield Visor (leaves space for Mr. Superfactirialbara's head!)
  const windshieldGeo = new THREE.BoxGeometry(1.32, 0.34, 0.62);
  disposables.push(windshieldGeo);
  const windshield = new THREE.Mesh(windshieldGeo, glassMat);
  windshield.position.set(0, chassisBaseLift + 0.72, -0.58);
  windshield.rotation.x = -0.52;
  root.add(windshield);

  // 5. Headlights & Brake Light Bar
  const headGeo = new THREE.BoxGeometry(0.36, 0.14, 0.12);
  disposables.push(headGeo);
  const headL = new THREE.Mesh(headGeo, headlightMat);
  headL.position.set(-0.62, chassisBaseLift + 0.32, -2.22);
  const headR = new THREE.Mesh(headGeo, headlightMat);
  headR.position.set(0.62, chassisBaseLift + 0.32, -2.22);
  root.add(headL, headR);

  const tailGeo = new THREE.BoxGeometry(1.48, 0.14, 0.12);
  disposables.push(tailGeo);
  const brakeLightMesh = new THREE.Mesh(tailGeo, brakeLightMat);
  brakeLightMesh.position.set(0, chassisBaseLift + 0.44, 2.2);
  root.add(brakeLightMesh);

  // 6. Twin Exhausts & Boost Flame Cones
  const pipeGeo = new THREE.CylinderGeometry(0.09, 0.1, 0.35, 12);
  pipeGeo.rotateX(Math.PI / 2);
  const flameGeo = new THREE.ConeGeometry(0.14, 0.75, 10);
  flameGeo.rotateX(Math.PI / 2);
  disposables.push(pipeGeo, flameGeo);

  const flameMeshes: THREE.Mesh[] = [];
  [-0.36, 0.36].forEach((xOff) => {
    const pipe = new THREE.Mesh(pipeGeo, trimMat);
    pipe.position.set(xOff, chassisBaseLift + 0.16, 2.22);
    root.add(pipe);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(xOff, chassisBaseLift + 0.16, 2.65);
    flame.visible = false;
    root.add(flame);
    flameMeshes.push(flame);
  });

  // 7. Customizable Spoiler / Wing
  if (config.spoilerStyle !== 'none') {
    const spoilerGroup = new THREE.Group();
    spoilerGroup.position.set(0, chassisBaseLift + 0.88, 1.92);

    const pylonGeo = new THREE.BoxGeometry(0.08, 0.38, 0.28);
    disposables.push(pylonGeo);

    if (config.spoilerStyle === 'gt_wing') {
      const bladeGeo = new THREE.BoxGeometry(1.96, 0.08, 0.42);
      const endPlateGeo = new THREE.BoxGeometry(0.06, 0.28, 0.48);
      disposables.push(bladeGeo, endPlateGeo);
      const blade = new THREE.Mesh(bladeGeo, trimMat);
      blade.position.y = 0.2;
      const pL = new THREE.Mesh(pylonGeo, trimMat);
      pL.position.x = -0.52;
      const pR = new THREE.Mesh(pylonGeo, trimMat);
      pR.position.x = 0.52;
      const eL = new THREE.Mesh(endPlateGeo, accentMat);
      eL.position.set(-0.98, 0.18, 0);
      const eR = new THREE.Mesh(endPlateGeo, accentMat);
      eR.position.set(0.98, 0.18, 0);
      spoilerGroup.add(blade, pL, pR, eL, eR);
    } else if (config.spoilerStyle === 'dollar_crown') {
      const bladeGeo = new THREE.BoxGeometry(2.02, 0.1, 0.44);
      const crestGeo = new THREE.BoxGeometry(0.46, 0.34, 0.12);
      disposables.push(bladeGeo, crestGeo);
      const blade = new THREE.Mesh(bladeGeo, accentMat);
      blade.position.y = 0.22;
      const pL = new THREE.Mesh(pylonGeo, trimMat);
      pL.position.x = -0.55;
      const pR = new THREE.Mesh(pylonGeo, trimMat);
      pR.position.x = 0.55;
      if (!sharedHatTex) {
        sharedHatTex = createDollarHatTexture(config.maxAnisotropy);
      }
      const crestMat = new THREE.MeshStandardMaterial({
        map: sharedHatTex,
        metalness: 0.7,
        roughness: 0.25,
      });
      disposables.push(crestMat);
      const crest = new THREE.Mesh(crestGeo, crestMat);
      crest.position.set(0, 0.4, 0);
      spoilerGroup.add(blade, pL, pR, crest);
    } else if (config.spoilerStyle === 'twin_fin') {
      const finGeo = new THREE.BoxGeometry(0.1, 0.45, 0.65);
      disposables.push(finGeo);
      const fL = new THREE.Mesh(finGeo, accentMat);
      fL.position.set(-0.72, 0.1, -0.05);
      fL.rotation.z = 0.18;
      const fR = new THREE.Mesh(finGeo, accentMat);
      fR.position.set(0.72, 0.1, -0.05);
      fR.rotation.z = -0.18;
      spoilerGroup.add(fL, fR);
    } else {
      // street_lip
      const lipGeo = new THREE.BoxGeometry(1.74, 0.16, 0.24);
      disposables.push(lipGeo);
      const lip = new THREE.Mesh(lipGeo, accentMat);
      lip.position.set(0, -0.08, 0.1);
      lip.rotation.x = 0.35;
      spoilerGroup.add(lip);
    }
    root.add(spoilerGroup);
  }

  // 8. 3D Capybara Driver + Iconic "$" Hat (Mr. Superfactirialbara)
  const capyGroup = new THREE.Group();
  capyGroup.position.set(0, chassisBaseLift + 0.72, 0.12);

  const furMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(config.capyFurHex),
    roughness: 0.88,
    metalness: 0.02,
  });
  const darkEyeMat = new THREE.MeshStandardMaterial({
    color: 0x111111,
    roughness: 0.2,
    metalness: 0.1,
  });
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0x2b1d14,
    roughness: 0.7,
  });
  disposables.push(furMat, darkEyeMat, noseMat);

  // Torso
  const torsoGeo = new THREE.SphereGeometry(0.32, 14, 12);
  torsoGeo.scale(1.0, 1.05, 1.15);
  // Head (classic blocky-cute capybara snout!)
  const headGeo2 = new THREE.BoxGeometry(0.42, 0.36, 0.54);
  const earGeo = new THREE.SphereGeometry(0.075, 10, 8);
  const eyeGeo = new THREE.SphereGeometry(0.048, 10, 8);
  const noseGeo = new THREE.BoxGeometry(0.14, 0.09, 0.06);
  const wheelRingGeo = new THREE.TorusGeometry(0.18, 0.03, 8, 18);
  disposables.push(torsoGeo, headGeo2, earGeo, eyeGeo, noseGeo, wheelRingGeo);

  const torso = new THREE.Mesh(torsoGeo, furMat);
  torso.position.set(0, 0.05, 0.12);

  const head = new THREE.Mesh(headGeo2, furMat);
  head.position.set(0, 0.34, -0.02);
  head.castShadow = true;

  const earL = new THREE.Mesh(earGeo, furMat);
  earL.position.set(-0.19, 0.51, 0.12);
  const earR = new THREE.Mesh(earGeo, furMat);
  earR.position.set(0.19, 0.51, 0.12);

  const eyeL = new THREE.Mesh(eyeGeo, darkEyeMat);
  eyeL.position.set(-0.18, 0.4, -0.18);
  const eyeR = new THREE.Mesh(eyeGeo, darkEyeMat);
  eyeR.position.set(0.18, 0.4, -0.18);

  const nose = new THREE.Mesh(noseGeo, noseMat);
  nose.position.set(0, 0.33, -0.29);

  const steeringWheel = new THREE.Mesh(wheelRingGeo, trimMat);
  steeringWheel.position.set(0, 0.16, -0.32);
  steeringWheel.rotation.x = 0.4;

  capyGroup.add(torso, head, earL, earR, eyeL, eyeR, nose, steeringWheel);

  // Iconic Yellow "$" Hat + Double Orange/Yellow Brim from user's image!
  if (config.showDollarHat) {
    if (!sharedHatTex) {
      sharedHatTex = createDollarHatTexture(config.maxAnisotropy);
    }
    const hatCrownMat = new THREE.MeshStandardMaterial({
      map: sharedHatTex,
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.15,
    });
    const hatBrimTopMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.45,
      metalness: 0.15,
    });
    const hatBrimBotMat = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      roughness: 0.5,
      metalness: 0.1,
    });
    const hatCrownGeo = new THREE.BoxGeometry(0.32, 0.3, 0.3);
    const hatBrimTopGeo = new THREE.BoxGeometry(0.56, 0.08, 0.52);
    const hatBrimBotGeo = new THREE.BoxGeometry(0.52, 0.08, 0.48);
    disposables.push(
      hatCrownMat,
      hatBrimTopMat,
      hatBrimBotMat,
      hatCrownGeo,
      hatBrimTopGeo,
      hatBrimBotGeo,
    );

    const brimBot = new THREE.Mesh(hatBrimBotGeo, hatBrimBotMat);
    brimBot.position.set(0, 0.55, 0.02);
    const brimTop = new THREE.Mesh(hatBrimTopGeo, hatBrimTopMat);
    brimTop.position.set(0, 0.62, 0.02);
    const crown = new THREE.Mesh(hatCrownGeo, hatCrownMat);
    crown.position.set(-0.07, 0.8, 0.04);
    crown.castShadow = true;

    capyGroup.add(brimBot, brimTop, crown);
  }

  root.add(capyGroup);

  // 9. Four Wheels (Front wheels inside steering pivots)
  const wheelRadius = config.chassis === 'baja_bara' ? 0.46 : 0.39;
  const wheelWidth = config.chassis === 'formula_bara' ? 0.34 : 0.3;
  const tireGeo = new THREE.CylinderGeometry(
    wheelRadius,
    wheelRadius,
    wheelWidth,
    20,
  );
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(
    wheelRadius * 0.62,
    wheelRadius * 0.62,
    wheelWidth + 0.02,
    12,
  );
  rimGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(
    wheelWidth + 0.04,
    wheelRadius * 1.08,
    0.07,
  );
  disposables.push(tireGeo, rimGeo, spokeGeo);

  const wheelMeshes: THREE.Mesh[] = [];
  const frontWheelPivots: THREE.Group[] = [];

  const wheelX = config.chassis === 'formula_bara' ? 0.94 : 0.98;
  const wheelPositions: Array<{ x: number; z: number; isFront: boolean }> = [
    { x: -wheelX, z: -1.42, isFront: true },
    { x: wheelX, z: -1.42, isFront: true },
    { x: -wheelX, z: 1.4, isFront: false },
    { x: wheelX, z: 1.4, isFront: false },
  ];

  wheelPositions.forEach(({ x, z, isFront }) => {
    const tireMesh = new THREE.Mesh(tireGeo, tireMat);
    tireMesh.castShadow = true;
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    const spoke1 = new THREE.Mesh(spokeGeo, accentMat);
    const spoke2 = new THREE.Mesh(spokeGeo, accentMat);
    spoke2.rotation.x = Math.PI / 2;
    tireMesh.add(rimMesh, spoke1, spoke2);
    wheelMeshes.push(tireMesh);

    if (isFront) {
      const pivot = new THREE.Group();
      pivot.position.set(x, wheelRadius, z);
      pivot.add(tireMesh);
      frontWheelPivots.push(pivot);
      root.add(pivot);
    } else {
      tireMesh.position.set(x, wheelRadius, z);
      root.add(tireMesh);
    }
  });

  return {
    group: root,
    wheelMeshes,
    frontWheelPivots,
    flameMeshes,
    brakeLightMesh,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
