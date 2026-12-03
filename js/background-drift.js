/* ============================================================
   PZ51 — 3D-модель машины проезжает по фону (в начале и потом
   повторяется каждые ~30 сек). Сзади — огонь из выхлопа.
   Модель: models/car.glb. Ключи не нужны.
   ============================================================ */
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.149.0/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "https://cdn.jsdelivr.net/npm/three@0.149.0/examples/jsm/libs/meshopt_decoder.module.js";

const MODEL_URL = "models/car.glb";
const PASS_DURATION = 4.5;   // секунд на проезд (4–5 секунд, как просили)
const REPEAT_EVERY = 30;     // секунд между проездами
const ROAD_Z = -26;          // насколько глубоко в сцене
const CAR_LENGTH = 7;        // длина машины в сценах сцены

const scene = window.__pz51bg;

function makeFireTexture() {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 64;
  const ctx = c.getContext("2d");
  /* выхлопной язык: яркая база у трубы (справа) → оранжевый хвост влево */
  function flameLayer(len, h, stops) {
    ctx.save();
    ctx.translate(118, 32);
    ctx.scale(len / 64, h / 64);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 32);
    for (const st of stops) g.addColorStop(st[0], st[1]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  flameLayer(100, 40, [[0, "rgba(255,140,40,0.85)"], [0.55, "rgba(255,90,25,0.5)"], [1, "rgba(255,60,20,0)"]]);
  flameLayer(70, 26, [[0, "rgba(255,220,120,0.95)"], [0.6, "rgba(255,150,50,0.6)"], [1, "rgba(255,100,30,0)"]]);
  flameLayer(38, 15, [[0, "rgba(210,235,255,0.98)"], [0.55, "rgba(140,190,255,0.7)"], [1, "rgba(120,170,255,0)"]]);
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

  /* синее свечение у самой трубы — пульсирует между вспышками */
  const pipeGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fireTex, color: 0x88bbff, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false
  }));
  pipeGlow.scale.set(0.9, 0.5, 1);
  scene.add(pipeGlow);

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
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
    car.userData.baseYaw = car.rotation.y;
    const box2 = new THREE.Box3().setFromObject(car);
    const size2 = new THREE.Vector3(); box2.getSize(size2);
    const center2 = new THREE.Vector3(); box2.getCenter(center2);
    car.position.x -= center2.x;
    car.position.z -= center2.z - ROAD_Z;
    car.position.y -= box2.min.y - 0.05; // колёса на дорогу
    scene.add(car);

    /* колёса: находим, определяем ось вращения (узкая сторона колеса) и задние */
    const wheels = [];
    car.traverse(function (o) {
      if (o.isMesh && /wheel|tyre|tire|rim|колес/i.test(o.name || "")) wheels.push(o);
    });
    if (wheels.length === 0) {
      /* колёса без имён — ищем по форме: низкие «диски» в нижней части по бокам */
      const carBoxAll = new THREE.Box3().setFromObject(car);
      const carSizeAll = new THREE.Vector3(); carBoxAll.getSize(carSizeAll);
      const carCenterAll = new THREE.Vector3(); carBoxAll.getCenter(carCenterAll);
      const candidates = [];
      car.traverse(function (o) {
        if (!o.isMesh) return;
        const b = new THREE.Box3().setFromObject(o);
        const s = new THREE.Vector3(); b.getSize(s);
        const c = new THREE.Vector3(); b.getCenter(c);
        const smallest = Math.min(s.x, s.y, s.z);
        const biggest = Math.max(s.x, s.y, s.z);
        const isLow = c.y < carCenterAll.y + carSizeAll.y * 0.18;
        const isSide = Math.abs(c.x - carCenterAll.x) > carSizeAll.x * 0.28;
        const isDisc = smallest < carSizeAll.x * 0.12 && biggest > smallest * 2.5;
        if (isLow && isSide && isDisc) candidates.push({ o: o, score: biggest / (smallest + 0.001) });
      });
      candidates.sort(function (a, b) { return b.score - a.score; });
      const taken = [];
      candidates.forEach(function (cd) {
        const wp = new THREE.Vector3(); cd.o.getWorldPosition(wp);
        const tooClose = taken.some(function (t) { return t.distanceTo(wp) < carSizeAll.x * 0.18; });
        if (!tooClose && taken.length < 4) { taken.push(wp); wheels.push(cd.o); }
      });
    }
    wheels.forEach(function (w) {
      const b = new THREE.Box3().setFromObject(w);
      const s = new THREE.Vector3(); b.getSize(s);
      const c = new THREE.Vector3(); b.getCenter(c);
      const dims = [{ a: "x", v: s.x }, { a: "y", v: s.y }, { a: "z", v: s.z }].sort(function (p, q) { return p.v - q.v; });
      const worldAxle = new THREE.Vector3(dims[0].a === "x" ? 1 : 0, dims[0].a === "y" ? 1 : 0, dims[0].a === "z" ? 1 : 0);
      const q = new THREE.Quaternion();
      w.parent.getWorldQuaternion(q).invert();
      w.userData.axleLocal = worldAxle.clone().applyQuaternion(q).normalize();
      w.userData.rear = c.x < center2.x;
      w.userData.spin = wheels.length > 0;
    });

    /* дым от заноса: отдельный пул серых клубов */
    function makeSmokeTexture() {
      const c = document.createElement("canvas");
      c.width = 64; c.height = 64;
      const ctx = c.getContext("2d");
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
      g.addColorStop(0, "rgba(255, 255, 255, 0.9)");
      g.addColorStop(0.5, "rgba(255, 255, 255, 0.45)");
      g.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(c);
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      return t;
    }
    const smokeTex = makeSmokeTexture();
    const smokePool = [];
    for (let i = 0; i < 12; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: smokeTex, color: 0xb9c2d4, transparent: true, opacity: 0,
        depthWrite: false, fog: true
      }));
      s.visible = false;
      s.userData = { alive: false };
      scene.add(s);
      smokePool.push(s);
    }
    let lastTireSmoke = 0;

    function spawnTireSmoke(pos) {
      const s = smokePool.find(function (s) { return !s.userData.alive; }) || smokePool[0];
      s.userData.alive = true;
      s.userData.born = performance.now();
      s.userData.life = 0.8 + Math.random() * 0.5;
      s.position.set(pos.x + (Math.random() - 0.5) * 0.5, pos.y + 0.1, pos.z + (Math.random() - 0.5) * 0.6);
      s.userData.vx = -(1 + Math.random() * 1.5);
      s.userData.vy = 0.6 + Math.random() * 0.8;
      s.userData.s0 = 0.7 + Math.random() * 0.5;
      s.visible = true;
    }

    /* запоминаем: всё загрузилось — при следующем визите лоадер не показываем */
    try { localStorage.setItem("pz51_all_loaded", String(Date.now())); } catch (e) {}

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

    const halfLen = size2.x / 2;
    let passStart = null;
    let nextPassAt = performance.now() + 300; // первый проезд — сразу, как только модель готова
    let lastFire = 0;
    window.__pz51drift = {
      loaded: true,
      repeat: REPEAT_EVERY,
      wheels: wheels.length,
      timing: {
        prepareMs: +(performance.now() - t0).toFixed(0),
        prewarmMs: prewarmMs,
        prewarmError: prewarmError
      }
    };

    function spawnFire(x, z) {
      const f = firePool.find(function (f) { return !f.userData.alive; }) || firePool[0];
      f.userData.alive = true;
      f.userData.born = performance.now();
      f.userData.life = 0.12 + Math.random() * 0.16;   // короткий выстрел
      f.userData.vx = -(4 + Math.random() * 3);        // резко назад
      f.userData.vy = (Math.random() - 0.35) * 1.2;
      f.userData.sx = 1.2 + Math.random() * 1.4;       // длина языка
      f.userData.sy = 0.32 + Math.random() * 0.25;
      f.position.set(x - Math.random() * 0.3, 0.95 + Math.random() * 0.22, (z || ROAD_Z) + (Math.random() - 0.5) * 0.5);
      f.material.rotation = (Math.random() - 0.5) * 0.35; // дрожание языка
      f.material.color.setHex(0xffffff);                  // цвет несёт текстура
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
          /* занос: дуга по глубине + угол скольжения */
          car.position.z = ROAD_Z + Math.sin(p * Math.PI) * -5;
          car.rotation.y = car.userData.baseYaw + Math.sin(p * Math.PI) * -0.42;

          /* колёса крутятся */
          wheels.forEach(function (w) {
            if (w.userData.axleLocal) w.rotateOnAxis(w.userData.axleLocal, 0.38);
          });

          /* дым от задних колёс в заносе (если колёса найдены), иначе — от задней части кузова */
          if (p > 0.18 && p < 0.88 && performance.now() - lastTireSmoke > 80) {
            const rearWheels = wheels.filter(function (w) { return w.userData.rear; });
            if (rearWheels.length >= 1 && wheels.length >= 2) {
              rearWheels.forEach(function (w) {
                const wp = new THREE.Vector3(); w.getWorldPosition(wp);
                spawnTireSmoke(wp);
              });
            } else {
              spawnTireSmoke(new THREE.Vector3(car.position.x - halfLen * 0.7, 0.3, car.position.z - 1.2));
              spawnTireSmoke(new THREE.Vector3(car.position.x - halfLen * 0.7, 0.3, car.position.z + 1.2));
            }
            lastTireSmoke = performance.now();
          }

          if (performance.now() - lastFire > 40) {
            spawnFire(car.position.x - halfLen, car.position.z);
            if (Math.random() < 0.6) spawnFire(car.position.x - halfLen - 0.4, car.position.z);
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
        f.scale.set(f.userData.sx * (1 + k * 0.9), f.userData.sy * (1 + k * 0.35), 1);
        f.material.opacity = (1 - k) * 0.95;
      });

      /* синяя база у трубы: пульс, пока машина в кадре */
      if (car.visible) {
        pipeGlow.position.set(car.position.x - halfLen * 0.92, 0.95, car.position.z + 0.35);
        pipeGlow.material.opacity = 0.35 + Math.abs(Math.sin(performance.now() * 0.02)) * 0.35;
        pipeGlow.visible = true;
      } else {
        pipeGlow.visible = false;
      }

      smokePool.forEach(function (s) {
        if (!s.userData.alive) return;
        const age = (performance.now() - s.userData.born) / 1000;
        if (age > s.userData.life) { s.visible = false; s.userData.alive = false; return; }
        const k = age / s.userData.life;
        s.position.x += s.userData.vx * 0.016;
        s.position.y += s.userData.vy * 0.016;
        const sz = s.userData.s0 * (1 + k * 1.3);
        s.scale.set(sz, sz, 1);
        s.material.opacity = (1 - k) * 0.55;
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
