/* ============================================================
   PZ51 — 3D-фон: перспективная сетка, следящая за мышкой
   three.js (js/vendor/three.min.js)
   ------------------------------------------------------------
   · сетка уходит в перспективу и медленно «едет» под камерой
   · слабый параллакс за курсором (плавный, с инерцией)
   · красные точки и световая волна слегка «выделяют» сетку
   · при prefers-reduced-motion / без WebGL фон остаётся тёмным
   ============================================================ */
(function () {
  "use strict";

  // уважаем настройку «меньше анимаций»
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (typeof THREE === "undefined") return; // библиотека не загрузилась — остаётся CSS-фон

  var canvas = document.createElement("canvas");
  canvas.className = "bg3d";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: "low-power",
    });
  } catch (e) {
    canvas.parentNode && canvas.parentNode.removeChild(canvas);
    return;
  }

  var BG = 0x0b0e15;
  renderer.setClearColor(BG, 1);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  var scene = new THREE.Scene();
  scene.fog = new THREE.Fog(BG, 14, 58);

  var camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 120);
  var BASE_Y = 3.4;
  camera.position.set(0, BASE_Y, 9);
  var LOOK = new THREE.Vector3(0, 0.4, -14);

  /* ---------- сетка ---------- */
  var GRID_SIZE = 240;
  var GRID_DIV = 96;              // клетка ~2.5
  var CELL = GRID_SIZE / GRID_DIV;

  var grid = new THREE.GridHelper(GRID_SIZE, GRID_DIV, 0x54608a, 0x222b40);
  grid.material.transparent = true;
  grid.material.opacity = 0.34;
  scene.add(grid);

  // тонкая красная сетка поверх — «чуть выделяющаяся»
  var gridAccent = new THREE.GridHelper(GRID_SIZE, GRID_DIV, 0xe8352e, 0xe8352e);
  gridAccent.material.transparent = true;
  gridAccent.material.opacity = 0.06;
  gridAccent.material.blending = THREE.AdditiveBlending;
  gridAccent.material.depthWrite = false;
  scene.add(gridAccent);

  /* ---------- световая волна, скользящая по сетке ---------- */
  var wave = new THREE.Mesh(
    new THREE.PlaneGeometry(GRID_SIZE, 1.6),
    new THREE.MeshBasicMaterial({
      color: 0xe8352e,
      transparent: true,
      opacity: 0.05,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  wave.rotation.x = -Math.PI / 2;
  wave.position.y = 0.02;
  scene.add(wave);

  /* ---------- редкие светящиеся точки на узлах сетки ---------- */
  var DOTS = 42;
  var dotPos = [];
  for (var i = 0; i < DOTS; i++) {
    var gx = (Math.floor(Math.random() * GRID_DIV) - GRID_DIV / 2) * CELL;
    var gz = -(Math.floor(Math.random() * GRID_DIV) - GRID_DIV / 2) * CELL;
    dotPos.push(gx, 0.05, gz);
  }
  var dotsGeo = new THREE.BufferGeometry();
  dotsGeo.setAttribute("position", new THREE.Float32BufferAttribute(dotPos, 3));
  var dotsMat = new THREE.PointsMaterial({
    color: 0xff6b4a,
    size: 0.32,
    transparent: true,
    opacity: 0.55,
    sizeAttenuation: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  scene.add(new THREE.Points(dotsGeo, dotsMat));

  /* ---------- мышь: слабое слежение с инерцией ---------- */
  var mouse = { x: 0, y: 0 };
  var target = { x: 0, y: 0 };

  window.addEventListener("pointermove", function (e) {
    target.x = (e.clientX / window.innerWidth) * 2 - 1;
    target.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  window.addEventListener("pointerleave", function () {
    target.x = 0;
    target.y = 0;
  });

  /* ---------- рендер ---------- */
  var clock = new THREE.Clock();
  var running = true;
  var SMOOTH = 0.025; // чем меньше — тем слабее/плавнее реакция

  function tick() {
    if (!running) return;
    requestAnimationFrame(tick);

    var t = clock.getElapsedTime();

    // плавное притяжение к курсору + лёгкое «дыхание» без мыши
    mouse.x += (target.x - mouse.x) * SMOOTH;
    mouse.y += (target.y - mouse.y) * SMOOTH;
    var driftX = Math.sin(t * 0.18) * 0.35;
    var driftY = Math.cos(t * 0.13) * 0.18;

    camera.position.x = mouse.x * 1.1 + driftX;
    camera.position.y = BASE_Y - mouse.y * 0.55 + driftY;
    camera.lookAt(LOOK);

    // сетка медленно едет под камерой (бесшовный цикл по клетке)
    var drift = (t * 0.55) % CELL;
    grid.position.z = drift;
    gridAccent.position.z = drift;

    // волна бежит от горизонта к камере
    var w = 1 - ((t * 0.09) % 1);           // 1 → 0
    wave.position.z = -70 + w * 80;
    wave.material.opacity = 0.06 * (1 - Math.abs(w - 0.5) * 0.6);

    // точки мягко пульсируют
    dotsMat.opacity = 0.4 + 0.25 * Math.sin(t * 1.4);

    renderer.render(scene, camera);
  }

  tick();

  /* ---------- resize / экономия в скрытой вкладке ---------- */
  window.addEventListener("resize", function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      running = false;
    } else if (!running) {
      running = true;
      clock.getDelta(); // сброс накопившегося времени
      tick();
    }
  });
})();
