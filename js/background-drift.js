/* ============================================================
   PZ51 — 3D-модель машины проезжает по фону (в начале и потом
   повторяется каждые ~30 сек). Сзади — огонь из выхлопа.
   Модель: models/car.glb. Ключи не нужны.
   ============================================================ */
import * as THREE from "three";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.149.0/examples/jsm/loaders/GLTFLoader.js";

const MODEL_URL = "models/car.glb";
const PASS_DURATION = 3.8;   // секунд на проезд (ещё чуть медленнее)
const REPEAT_EVERY = 12;     // секунд между проездами
const ROAD_Z = -26;          // насколько глубоко в сцене
const CAR_LENGTH = 7;        // длина машины в сценах сцены

const scene = window.__pz51bg;

function makeFireTexture() {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, "rgba(255, 240, 200, 1)");
  g.addColorStop(0.35, "rgba(255, 160, 60, 0.9)");
  g.addColorStop(0.7, "rgba(255, 90, 30, 0.45)");
  g.addColorStop(1, "rgba(255, 60, 20, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  return t;
}

if (scene) {
  /* свет нужен только для модели (остальной фон — базовые материалы) */
  scene.add(new THREE.AmbientLight(0x99a8cc, 1.1));
  const dir = new THREE.DirectionalLight(0xffffff, 1.4);
  dir.position.set(6, 12, 6);
  scene.add(dir);

  const fireTex = makeFireTexture();
  const firePool = [];
  for (let i = 0; i < 26; i++) {
    const f = new THREE.Sprite(new THREE.SpriteMaterial({
      map: fireTex, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    f.visible = false;
    f.userData = { alive: false };
    scene.add(f);
    firePool.push(f);
  }

  const loader = new GLTFLoader();
  loader.load(MODEL_URL, function (gltf) {
    window.__pz51_loadProgress = 100;
    const car = gltf.scene;

    /* нормализация: длиннейшая ось -> X (направление движения), размер 7 */
    const box = new THREE.Box3().setFromObject(car);
    const size = new THREE.Vector3(); box.getSize(size);
    const longest = Math.max(size.x, size.y, size.z);
    car.scale.setScalar(CAR_LENGTH / longest);
    if (size.z >= size.x && size.z >= size.y) car.rotation.y = Math.PI / 2;
    car.rotation.y += Math.PI; // модель смотрела носом назад — разворачиваем по ходу движения
    car.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(car);
    const size2 = new THREE.Vector3(); box2.getSize(size2);
    const center2 = new THREE.Vector3(); box2.getCenter(center2);
    car.position.x -= center2.x;
    car.position.z -= center2.z - ROAD_Z;
    car.position.y -= box2.min.y - 0.05; // колёса на дорогу
    scene.add(car);

    /* запоминаем: всё загрузилось — при следующем визите лоадер не показываем */
    try { localStorage.setItem("pz51_all_loaded", String(Date.now())); } catch (e) {}

    const halfLen = size2.x / 2;
    const baseYaw = car.rotation.y;
    const baseY = car.position.y;

    /* колёса: ищем мелкие меши у земли (ДО прогрева — иначе размеры кэшируются нулями) */
    const wheels = [];
    let spinAxis = "x";
    car.traverse(function (o) {
      if (!o.isMesh) return;
      var b = new THREE.Box3().setFromObject(o);
      var s = new THREE.Vector3(); b.getSize(s);
      var nm = (o.name || "").toLowerCase();
      if (/wheel|tyre|tire|колёс|колес/.test(nm) ||
          (b.min.y < 1.2 && b.max.y < 1.9 && s.y < 2 && s.x < 2.4 && s.z < 2.4)) {
        wheels.push(o);
      }
    });
    if (Math.abs(baseYaw) % (Math.PI * 2) < 1) spinAxis = "z";

    /* запасные колёса-диски, если в модели отдельные колёса не нашлись */
    if (wheels.length < 4) {
      wheels.length = 0;
      const groundLocal = 0.05 - car.position.y; // где земля в локальных координатах модели
      for (var wi = 0; wi < 4; wi++) {
        var pivot = new THREE.Object3D();
        pivot.position.set(wi % 2 === 0 ? -0.92 : 0.92, groundLocal + 0.55, wi < 2 ? 2.1 : -2.1);
        pivot.rotation.y = Math.PI / 2;
        var disc = new THREE.Mesh(
          new THREE.CircleGeometry(0.58, 24),
          new THREE.MeshBasicMaterial({ color: 0x0a0d14, side: THREE.DoubleSide })
        );
        var rim = new THREE.Mesh(
          new THREE.RingGeometry(0.38, 0.54, 24),
          new THREE.MeshBasicMaterial({ color: 0x7d8ba6, side: THREE.DoubleSide })
        );
        rim.position.z = 0.01;
        pivot.add(disc); pivot.add(rim);
        car.add(pivot);
        wheels.push(rim);
      }
      spinAxis = "z";
    }

    /* прогрев GPU: компилируем материалы и заливаем геометрию ДО показа — без пролага */
    const t0 = performance.now();
    let prewarmMs = 0, prewarmError = null;
    if (window.__pz51renderer && window.__pz51camera) {
      try {
        const savedScale = car.scale.clone();
        const savedPos = car.position.clone();
        car.visible = true;
        car.scale.setScalar(0.001);            // крошечная — глазу не видна, но рендерится
        car.position.set(2, 2.2, -24);
        window.__pz51renderer.compile(scene, window.__pz51camera);
        window.__pz51renderer.render(scene, window.__pz51camera);
        window.__pz51renderer.render(scene, window.__pz51camera);
        car.scale.copy(savedScale);
        car.position.copy(savedPos);
        car.visible = false;
        prewarmMs = +(performance.now() - t0).toFixed(0);
      } catch (e) {
        prewarmError = String(e && e.message || e);
      }
    }

    /* припаркованная копия — модель видна постоянно, а не только во время проезда */
    const parked = car.clone(true);
    parked.position.set(13, baseY, -38);
    parked.rotation.y = baseYaw + 0.45;
    parked.visible = true;
    scene.add(parked);

    let passStart = null;
    let nextPassAt = performance.now() + 1800; // первый проезд — когда сайт уже открылся и устаканился
    let lastFire = 0;
    window.__pz51drift = {
      loaded: true,
      repeat: REPEAT_EVERY,
      timing: {
        prepareMs: +(performance.now() - t0).toFixed(0),
        prewarmMs: prewarmMs,
        prewarmError: prewarmError
      },
      wheels: wheels.length
    };

    function spawnFire(x) {
      const f = firePool.find(function (f) { return !f.userData.alive; }) || firePool[0];
      f.userData.alive = true;
      f.userData.born = performance.now();
      f.userData.life = 0.35 + Math.random() * 0.3;
      f.userData.vx = -(2.5 + Math.random() * 2);
      f.userData.vy = 0.8 + Math.random() * 1.4;
      f.userData.s0 = 0.5 + Math.random() * 0.7;
      f.position.set(x - Math.random() * 0.6, 0.9 + Math.random() * 0.5, ROAD_Z + (Math.random() - 0.5) * 1.2);
      f.material.color.setHex(Math.random() < 0.5 ? 0xff7a30 : 0xffc46a);
      f.visible = true;
    }

    function tick() {
      requestAnimationFrame(tick);
      if (!passStart && performance.now() >= nextPassAt) passStart = performance.now();

      if (passStart) {
        const t = (performance.now() - passStart) / 1000;
        if (t >= PASS_DURATION) {
          car.visible = false;
          passStart = null;
          nextPassAt = performance.now() + REPEAT_EVERY * 1000;
          firePool.forEach(function (f) { f.visible = false; f.userData.alive = false; });
        } else {
          car.visible = true;
          const p = t / PASS_DURATION;
          car.position.x = -70 + p * 140; // заезжает из-за кадра — появления нет

          /* анимация заноса: рыскание носом, крен, лёгкий подскок и боковое скольжение */
          const ph = t * 5;
          car.rotation.y = baseYaw + 0.11 * Math.sin(ph);
          car.rotation.z = -0.16 * dir + 0.04 * Math.sin(ph * 0.8);
          car.position.z = ROAD_Z + 0.22 * Math.sin(ph * 0.5);
          car.position.y = baseY + 0.035 * Math.abs(Math.sin(ph));

          /* крутим колёса */
          wheels.forEach(function (w) { w.rotation[spinAxis] -= 0.32; });
          if (performance.now() - lastFire > 40) {
            spawnFire(car.position.x - halfLen);
            if (Math.random() < 0.6) spawnFire(car.position.x - halfLen - 0.4);
            lastFire = performance.now();
          }
        }
      }

      firePool.forEach(function (f) {
        if (!f.userData.alive) return;
        const age = (performance.now() - f.userData.born) / 1000;
        if (age > f.userData.life) { f.visible = false; f.userData.alive = false; return; }
        const k = age / f.userData.life;
        f.position.x += f.userData.vx * 0.016;
        f.position.y += f.userData.vy * 0.016;
        const s = f.userData.s0 * (1 + k * 1.6);
        f.scale.set(s, s, 1);
        f.material.opacity = (1 - k) * 0.9;
      });
    }
    requestAnimationFrame(tick);
  }, function (xhr) {
    if (xhr.lengthComputable) {
      window.__pz51_loadProgress = Math.min(99, Math.round(xhr.loaded / xhr.total * 100));
    }
  }, function (err) {
    console.error("drift car load error", err);
    window.__pz51drift = { loaded: false, error: String(err) };
  });
}
