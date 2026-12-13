import * as THREE from 'three';

const _daySky = new THREE.Color('#7ec0ee');
const _sunsetSky = new THREE.Color('#e8875a');
const _nightSky = new THREE.Color('#0b1326');
const _waterFog = new THREE.Color('#1d568c');
const _skyColor = new THREE.Color();

const _sunDay = new THREE.Color('#fff5dc');
const _sunSunset = new THREE.Color('#ff9d5c');
const _sunMoon = new THREE.Color('#9ab8f5');
const _lightColor = new THREE.Color();

const _dummy = new THREE.Object3D();

export class WorldAtmosphere {
  public sunLight: THREE.DirectionalLight;
  public hemiLight: THREE.HemisphereLight;
  public fog: THREE.Fog;
  private sunMesh: THREE.Mesh;
  private moonMesh: THREE.Mesh;
  private sunTexture: THREE.CanvasTexture;
  private moonTexture: THREE.CanvasTexture;
  private stars: THREE.Points;
  private clouds: THREE.InstancedMesh;
  private cloudOffsets: { x: number; y: number; z: number; sx: number; sz: number; speed: number }[] = [];

  private celestialGroup = new THREE.Group();
  public timeOfDay = 0.25; // 0 = dawn, 0.25 = noon, 0.5 = dusk, 0.75 = midnight
  public cycleSpeed = 1 / 240; // full day every 4 minutes

  constructor(scene: THREE.Scene, isSoftwareGl: boolean) {
    scene.background = _daySky.clone();
    this.fog = new THREE.Fog(_daySky.getHex(), 32, 76);
    scene.fog = this.fog;

    // Warm key sun light
    this.sunLight = new THREE.DirectionalLight(0xfff5dc, 1.55);
    this.sunLight.castShadow = !isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 140;
    const d = 34;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Cool sky/ground hemisphere fill
    this.hemiLight = new THREE.HemisphereLight(0x9fd6ff, 0x5c4734, 0.7);
    scene.add(this.hemiLight);

    // Iconic flat square Minecraft Sun & Moon with crisp pixel glow
    const sunCanvas = document.createElement('canvas');
    sunCanvas.width = 16;
    sunCanvas.height = 16;
    const sctx = sunCanvas.getContext('2d')!;
    sctx.fillStyle = '#ffc74d';
    sctx.fillRect(0, 0, 16, 16);
    sctx.fillStyle = '#ffe585';
    sctx.fillRect(2, 2, 12, 12);
    sctx.fillStyle = '#fff9d6';
    sctx.fillRect(4, 4, 8, 8);
    this.sunTexture = new THREE.CanvasTexture(sunCanvas);
    this.sunTexture.colorSpace = THREE.SRGBColorSpace;
    this.sunTexture.magFilter = THREE.NearestFilter;

    const sunGeo = new THREE.BoxGeometry(12, 12, 0.4);
    const sunMat = new THREE.MeshBasicMaterial({ map: this.sunTexture, fog: false });
    this.sunMesh = new THREE.Mesh(sunGeo, sunMat);
    this.celestialGroup.add(this.sunMesh);

    const moonCanvas = document.createElement('canvas');
    moonCanvas.width = 16;
    moonCanvas.height = 16;
    const mctx = moonCanvas.getContext('2d')!;
    mctx.fillStyle = '#9bb6e8';
    mctx.fillRect(0, 0, 16, 16);
    mctx.fillStyle = '#dce8ff';
    mctx.fillRect(2, 2, 12, 12);
    mctx.fillStyle = '#b4c9f0';
    mctx.fillRect(4, 5, 3, 3);
    mctx.fillRect(9, 8, 3, 2);
    mctx.fillRect(6, 10, 2, 2);
    this.moonTexture = new THREE.CanvasTexture(moonCanvas);
    this.moonTexture.colorSpace = THREE.SRGBColorSpace;
    this.moonTexture.magFilter = THREE.NearestFilter;

    const moonGeo = new THREE.BoxGeometry(8.5, 8.5, 0.4);
    const moonMat = new THREE.MeshBasicMaterial({ map: this.moonTexture, fog: false });
    this.moonMesh = new THREE.Mesh(moonGeo, moonMat);
    this.celestialGroup.add(this.moonMesh);

    // Night stars
    const starCount = 260;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.9 + 0.1);
      const r = 135;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xeef5ff,
      size: 1.4,
      transparent: true,
      opacity: 0,
      fog: false,
    });
    this.stars = new THREE.Points(starGeo, starMat);
    this.celestialGroup.add(this.stars);
    scene.add(this.celestialGroup);

    // Blocky drifting Minecraft clouds
    const cloudCount = 34;
    const cloudGeo = new THREE.BoxGeometry(1, 1.4, 1);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0,
      transparent: true,
      opacity: 0.88,
    });
    this.clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
    this.clouds.frustumCulled = false;

    for (let i = 0; i < cloudCount; i++) {
      this.cloudOffsets.push({
        x: (Math.random() - 0.5) * 180,
        y: 44 + (i % 3) * 1.6,
        z: (Math.random() - 0.5) * 180,
        sx: 6 + Math.random() * 11,
        sz: 4 + Math.random() * 8,
        speed: 0.7 + Math.random() * 0.5,
      });
    }
    scene.add(this.clouds);
  }

  public getPhaseLabel(): string {
    const t = ((this.timeOfDay % 1) + 1) % 1;
    if (t < 0.08 || t > 0.92) return 'Fajar';
    if (t < 0.42) return 'Siang';
    if (t < 0.55) return 'Senja';
    return 'Malam';
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    scene: THREE.Scene,
    isUnderwater: boolean,
    renderDistance: number,
  ) {
    this.timeOfDay = (this.timeOfDay + dt * this.cycleSpeed) % 1;

    // Angle: 0 = sunrise (+X), 0.25 = zenith (+Y), 0.5 = sunset (-X), 0.75 = nadir (-Y)
    const angle = this.timeOfDay * Math.PI * 2;
    const sunDirX = Math.cos(angle);
    const sunDirY = Math.sin(angle);
    const sunDirZ = 0.28;

    this.celestialGroup.position.copy(playerPos);
    this.sunMesh.position.set(sunDirX * 115, sunDirY * 115, sunDirZ * 40);
    this.sunMesh.lookAt(playerPos);
    this.moonMesh.position.set(-sunDirX * 115, -sunDirY * 115, -sunDirZ * 40);
    this.moonMesh.lookAt(playerPos);

    // Lighting intensity & sky colors based on sun elevation
    const elev = sunDirY; // -1 to +1
    const dayFactor = THREE.MathUtils.clamp((elev + 0.15) / 0.45, 0, 1);
    const sunsetFactor = Math.exp(-Math.pow((elev - 0.02) / 0.16, 2));

    _skyColor.copy(_nightSky).lerp(_daySky, dayFactor);
    _skyColor.lerp(_sunsetSky, sunsetFactor * 0.7);

    if (isUnderwater) {
      _skyColor.lerp(_waterFog, 0.85);
    }

    (scene.background as THREE.Color).copy(_skyColor);
    this.fog.color.copy(_skyColor);
    const maxFog = Math.max(28, renderDistance * 16 - 4);
    this.fog.near = isUnderwater ? 2 : maxFog * 0.45;
    this.fog.far = isUnderwater ? 18 : maxFog;

    // Directional light follows sun by day, moon by night
    if (elev >= -0.05) {
      this.sunLight.position.set(
        playerPos.x + sunDirX * 50,
        playerPos.y + Math.max(sunDirY, 0.15) * 55,
        playerPos.z + sunDirZ * 30,
      );
      _lightColor.copy(_sunDay).lerp(_sunSunset, sunsetFactor * 0.8);
      this.sunLight.color.copy(_lightColor);
      this.sunLight.intensity = 0.45 + dayFactor * 1.25;
    } else {
      this.sunLight.position.set(
        playerPos.x - sunDirX * 50,
        playerPos.y + Math.max(-sunDirY, 0.2) * 55,
        playerPos.z - sunDirZ * 30,
      );
      this.sunLight.color.copy(_sunMoon);
      this.sunLight.intensity = 0.35;
    }
    this.sunLight.target.position.copy(playerPos);

    this.hemiLight.intensity = 0.26 + dayFactor * 0.52;
    this.hemiLight.color.setHex(dayFactor > 0.3 ? 0x9fd6ff : 0x2c4068);
    this.hemiLight.groundColor.setHex(dayFactor > 0.3 ? 0x624e3a : 0x1c1d24);

    // Stars visibility at night
    const starMat = this.stars.material as THREE.PointsMaterial;
    starMat.opacity = THREE.MathUtils.clamp((-elev - 0.05) * 2.2, 0, 0.9);
    this.stars.visible = starMat.opacity > 0.02;

    // Cloud drift wrapped relative to player
    const cloudSpan = 180;
    for (let i = 0; i < this.cloudOffsets.length; i++) {
      const c = this.cloudOffsets[i];
      c.x += c.speed * dt;
      const relX = ((((c.x - playerPos.x + cloudSpan / 2) % cloudSpan) + cloudSpan) % cloudSpan) - cloudSpan / 2;
      const relZ = ((((c.z - playerPos.z + cloudSpan / 2) % cloudSpan) + cloudSpan) % cloudSpan) - cloudSpan / 2;
      _dummy.position.set(playerPos.x + relX, c.y, playerPos.z + relZ);
      _dummy.scale.set(c.sx, 1, c.sz);
      _dummy.updateMatrix();
      this.clouds.setMatrixAt(i, _dummy.matrix);
    }
    this.clouds.instanceMatrix.needsUpdate = true;
    const cloudMat = this.clouds.material as THREE.MeshStandardMaterial;
    cloudMat.color.setRGB(
      0.25 + dayFactor * 0.75,
      0.28 + dayFactor * 0.72,
      0.35 + dayFactor * 0.65,
    );
  }

  public dispose(scene: THREE.Scene) {
    scene.remove(this.sunLight);
    scene.remove(this.sunLight.target);
    scene.remove(this.hemiLight);
    scene.remove(this.celestialGroup);
    scene.remove(this.clouds);
    this.sunMesh.geometry.dispose();
    (this.sunMesh.material as THREE.Material).dispose();
    this.sunTexture.dispose();
    this.moonMesh.geometry.dispose();
    (this.moonMesh.material as THREE.Material).dispose();
    this.moonTexture.dispose();
    this.stars.geometry.dispose();
    (this.stars.material as THREE.Material).dispose();
    this.clouds.geometry.dispose();
    (this.clouds.material as THREE.Material).dispose();
  }
}
