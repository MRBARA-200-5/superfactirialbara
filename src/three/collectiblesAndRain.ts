import * as THREE from 'three';
import { BuiltTrack } from './trackBuilder';

interface TrackCollectible {
  kind: 'coin' | 'money_gold';
  mesh: THREE.Object3D;
  basePos: THREE.Vector3;
  respawnTimer: number;
  active: boolean;
}

interface RainDrop {
  x: number;
  y: number;
  z: number;
  vy: number;
  rot: number;
  rotSpeed: number;
  isCatchableCoin: boolean;
  scale: number;
}

interface BurstParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export class CollectiblesAndRainSystem {
  public readonly group = new THREE.Group();
  private collectibles: TrackCollectible[] = [];
  private disposables: Array<{ dispose: () => void }> = [];

  // Instanced Falling Gold Rain
  private readonly RAIN_COUNT = 180;
  private rainDrops: RainDrop[] = [];
  private rainCoinsInst: THREE.InstancedMesh;
  private rainStreaksInst: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();

  // Instanced Gold Pickup Burst Particles
  private readonly BURST_COUNT = 64;
  private bursts: BurstParticle[] = [];
  private burstInst: THREE.InstancedMesh;
  private burstCursor = 0;

  // Gold Rain Shower Cycle
  public rainShowerActive = true;
  public rainShowerTimer = 18;

  constructor(track: BuiltTrack, maxAnisotropy: number) {
    // 1. Embossed "$" Gold Coin Texture
    const coinTex = this.createDollarCoinTexture(maxAnisotropy);
    const coinGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.18, 18);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({
      map: coinTex,
      color: 0xfacc15,
      emissive: 0x854d0e,
      emissiveIntensity: 0.35,
      metalness: 0.92,
      roughness: 0.16,
    });

    // Money Gold ($ Gold Bullion / Cash Stack)
    const bullionGeo = new THREE.BoxGeometry(1.55, 0.72, 0.92);
    const bullionBandGeo = new THREE.BoxGeometry(0.42, 0.78, 0.98);
    const bullionMat = new THREE.MeshStandardMaterial({
      map: coinTex,
      color: 0xfde047,
      emissive: 0xca8a04,
      emissiveIntensity: 0.55,
      metalness: 0.95,
      roughness: 0.14,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.45,
      metalness: 0.2,
    });

    this.disposables.push(
      coinTex,
      coinGeo,
      coinMat,
      bullionGeo,
      bullionBandGeo,
      bullionMat,
      bandMat,
    );

    // Place 48 Gold Coins along racing lines
    const COIN_TOTAL = 48;
    for (let i = 0; i < COIN_TOTAL; i++) {
      const t = (i / COIN_TOTAL + 0.03) % 1;
      const s = track.sampleAtT(t);
      const lane = Math.sin(i * 0.85) * (track.trackWidth * 0.28);
      const pos = s.point.clone().addScaledVector(s.right, lane);
      pos.y += 1.05;

      const mesh = new THREE.Mesh(coinGeo, coinMat);
      mesh.position.copy(pos);
      this.group.add(mesh);
      this.collectibles.push({
        kind: 'coin',
        mesh,
        basePos: pos,
        respawnTimer: 0,
        active: true,
      });
    }

    // Place 14 Money Gold ($) Bullion Stacks on apexes & straights
    const MONEY_TOTAL = 14;
    for (let i = 0; i < MONEY_TOTAL; i++) {
      const t = (i / MONEY_TOTAL + 0.06) % 1;
      const s = track.sampleAtT(t);
      const lane = (i % 2 === 0 ? 1 : -1) * (track.trackWidth * 0.22);
      const pos = s.point.clone().addScaledVector(s.right, lane);
      pos.y += 1.25;

      const bullionGroup = new THREE.Group();
      const bar = new THREE.Mesh(bullionGeo, bullionMat);
      const band = new THREE.Mesh(bullionBandGeo, bandMat);
      bullionGroup.add(bar, band);
      bullionGroup.position.copy(pos);
      this.group.add(bullionGroup);

      this.collectibles.push({
        kind: 'money_gold',
        mesh: bullionGroup,
        basePos: pos,
        respawnTimer: 0,
        active: true,
      });
    }

    // 2. Falling Gold Rain System (Instanced coins + golden rain streaks)
    const rainCoinGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.12, 12);
    rainCoinGeo.rotateX(Math.PI / 2);
    const rainCoinMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xeab308,
      emissiveIntensity: 0.55,
      metalness: 0.95,
      roughness: 0.14,
    });

    const streakGeo = new THREE.CylinderGeometry(0.035, 0.015, 2.2, 6);
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.72,
    });

    this.disposables.push(rainCoinGeo, rainCoinMat, streakGeo, streakMat);

    this.rainCoinsInst = new THREE.InstancedMesh(
      rainCoinGeo,
      rainCoinMat,
      this.RAIN_COUNT,
    );
    this.rainCoinsInst.frustumCulled = false;

    this.rainStreaksInst = new THREE.InstancedMesh(
      streakGeo,
      streakMat,
      this.RAIN_COUNT,
    );
    this.rainStreaksInst.frustumCulled = false;

    for (let i = 0; i < this.RAIN_COUNT; i++) {
      this.rainDrops.push({
        x: (Math.random() - 0.5) * 90,
        y: 4 + Math.random() * 38,
        z: (Math.random() - 0.5) * 90,
        vy: 11 + Math.random() * 14,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: 3 + Math.random() * 5,
        isCatchableCoin: i % 3 === 0,
        scale: 0.7 + Math.random() * 0.5,
      });
    }
    this.group.add(this.rainCoinsInst, this.rainStreaksInst);

    // 3. Pickup Particle Bursts
    const burstGeo = new THREE.OctahedronGeometry(0.24, 0);
    const burstMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
    });
    this.disposables.push(burstGeo, burstMat);
    this.burstInst = new THREE.InstancedMesh(
      burstGeo,
      burstMat,
      this.BURST_COUNT,
    );
    this.burstInst.frustumCulled = false;
    for (let i = 0; i < this.BURST_COUNT; i++) {
      this.bursts.push({
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
      });
    }
    this.group.add(this.burstInst);
  }

  private createDollarCoinTexture(maxAnisotropy: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(64, 64, 54, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#854d0e';
    ctx.font = 'bold 64px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 64, 67);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(4, maxAnisotropy);
    return tex;
  }

  public triggerGoldShower(duration = 14): void {
    this.rainShowerActive = true;
    this.rainShowerTimer = Math.max(this.rainShowerTimer, duration);
  }

  public spawnBurst(pos: THREE.Vector3, count = 10): void {
    for (let i = 0; i < count; i++) {
      const p = this.bursts[this.burstCursor % this.BURST_COUNT];
      this.burstCursor++;
      const angle = Math.random() * Math.PI * 2;
      const speed = 4 + Math.random() * 8;
      p.x = pos.x;
      p.y = pos.y + 0.6;
      p.z = pos.z;
      p.vx = Math.cos(angle) * speed;
      p.vy = 5 + Math.random() * 8;
      p.vz = Math.sin(angle) * speed;
      p.life = 0.48;
      p.maxLife = 0.48;
    }
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    isRacing: boolean,
    onCollectCoin: () => void,
    onCollectMoneyGold: () => void,
    onCatchGoldRain: () => void,
  ): void {
    // Update Gold Rain Shower Cycle
    this.rainShowerTimer -= dt;
    if (this.rainShowerTimer <= 0) {
      this.rainShowerActive = !this.rainShowerActive;
      this.rainShowerTimer = this.rainShowerActive ? 14 : 10;
    }

    // 1. Update Track Coins & Money Gold
    for (let i = 0; i < this.collectibles.length; i++) {
      const c = this.collectibles[i];
      if (!c.active) {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          c.active = true;
          c.mesh.visible = true;
        }
        continue;
      }

      c.mesh.rotation.y = elapsed * (c.kind === 'money_gold' ? 2.4 : 3.2) + i;
      c.mesh.position.y =
        c.basePos.y + Math.sin(elapsed * 3.4 + i) * 0.24;

      if (isRacing) {
        const dx = playerPos.x - c.basePos.x;
        const dz = playerPos.z - c.basePos.z;
        const dy = Math.abs(playerPos.y - c.basePos.y);
        if (dx * dx + dz * dz < 11.5 && dy < 3.6) {
          c.active = false;
          c.mesh.visible = false;
          c.respawnTimer = c.kind === 'money_gold' ? 14 : 9;
          this.spawnBurst(c.basePos, c.kind === 'money_gold' ? 14 : 8);
          if (c.kind === 'money_gold') {
            onCollectMoneyGold();
          } else {
            onCollectCoin();
          }
        }
      }
    }

    // 2. Update Falling Gold Rain around player/camera focus
    const activeDropLimit = this.rainShowerActive
      ? this.RAIN_COUNT
      : Math.floor(this.RAIN_COUNT * 0.38);

    for (let i = 0; i < this.RAIN_COUNT; i++) {
      const d = this.rainDrops[i];
      if (i >= activeDropLimit) {
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.set(0.001, 0.001, 0.001);
        this.dummy.updateMatrix();
        this.rainCoinsInst.setMatrixAt(i, this.dummy.matrix);
        this.rainStreaksInst.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      d.y -= d.vy * dt;
      d.rot += d.rotSpeed * dt;

      // Check player catching falling Gold Rain coins!
      if (isRacing && d.isCatchableCoin && d.y <= playerPos.y + 2.6 && d.y >= playerPos.y - 0.5) {
        const dx = d.x - playerPos.x;
        const dz = d.z - playerPos.z;
        if (dx * dx + dz * dz < 10.2) {
          this.spawnBurst(playerPos, 6);
          onCatchGoldRain();
          d.y = playerPos.y + 26 + Math.random() * 18;
          d.x = playerPos.x + (Math.random() - 0.5) * 84;
          d.z = playerPos.z + (Math.random() - 0.5) * 84;
        }
      }

      // Respawn above player area if fallen below ground or drifted too far
      const distSq =
        (d.x - playerPos.x) * (d.x - playerPos.x) +
        (d.z - playerPos.z) * (d.z - playerPos.z);
      if (d.y < playerPos.y - 4 || distSq > 4900) {
        d.y = playerPos.y + 24 + Math.random() * 24;
        d.x = playerPos.x + (Math.random() - 0.5) * 88;
        d.z = playerPos.z + (Math.random() - 0.5) * 88;
      }

      if (d.isCatchableCoin) {
        this.dummy.position.set(d.x, d.y, d.z);
        this.dummy.rotation.set(0.4, d.rot, 0.2);
        this.dummy.scale.setScalar(d.scale);
        this.dummy.updateMatrix();
        this.rainCoinsInst.setMatrixAt(i, this.dummy.matrix);

        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.rainStreaksInst.setMatrixAt(i, this.dummy.matrix);
      } else {
        this.dummy.position.set(d.x, d.y, d.z);
        this.dummy.rotation.set(0, 0, 0.08);
        this.dummy.scale.setScalar(d.scale);
        this.dummy.updateMatrix();
        this.rainStreaksInst.setMatrixAt(i, this.dummy.matrix);

        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.rainCoinsInst.setMatrixAt(i, this.dummy.matrix);
      }
    }
    this.rainCoinsInst.instanceMatrix.needsUpdate = true;
    this.rainStreaksInst.instanceMatrix.needsUpdate = true;

    // 3. Update Pickup Burst Particles
    for (let i = 0; i < this.BURST_COUNT; i++) {
      const p = this.bursts[i];
      if (p.life <= 0) {
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.burstInst.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.life -= dt;
      p.vy -= 18 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const s = Math.max(0.01, p.life / p.maxLife);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.life * 8, p.life * 6, 0);
      this.dummy.scale.setScalar(s * 1.25);
      this.dummy.updateMatrix();
      this.burstInst.setMatrixAt(i, this.dummy.matrix);
    }
    this.burstInst.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
