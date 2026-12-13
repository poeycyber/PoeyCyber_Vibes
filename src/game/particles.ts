import * as THREE from 'three';

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

const MAX_PARTICLES = 180;
const _dummy = new THREE.Object3D();

export class BlockParticles {
  private mesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private geometry: THREE.BoxGeometry;
  private material: THREE.MeshStandardMaterial;

  constructor(scene: THREE.Scene) {
    this.geometry = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    this.material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.05,
    });
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, MAX_PARTICLES);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  public emit(wx: number, wy: number, wz: number, hexColor: string, count = 14) {
    const baseColor = new THREE.Color(hexColor);
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) {
        this.particles.shift();
      }
      const c = baseColor.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.14);
      this.particles.push({
        x: wx + 0.15 + Math.random() * 0.7,
        y: wy + 0.15 + Math.random() * 0.7,
        z: wz + 0.15 + Math.random() * 0.7,
        vx: (Math.random() - 0.5) * 4.2,
        vy: 1.5 + Math.random() * 3.2,
        vz: (Math.random() - 0.5) * 4.2,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.35,
        scale: 0.65 + Math.random() * 0.65,
        color: c,
      });
    }
  }

  public update(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 18 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }

    this.mesh.count = this.particles.length;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const t = 1 - p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.life * 6, p.life * 4, 0);
      _dummy.scale.setScalar(p.scale * t);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
      this.mesh.setColorAt(i, p.color);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  public dispose(scene: THREE.Scene) {
    scene.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
  }
}
