/* ============================================================
   PZ51 — 3D-фон: северная ночь, дорога из Китая
   three.js (js/vendor/three.min.js)
   ------------------------------------------------------------
   · перспективная сетка-дорога, медленно «едет» под камерой
   · сумеречное небо с заревом города на горизонте
   · силуэты зданий и красные маячки антенн
   · снег и световая пыль в воздухе
   · «стрики» фар, бегущие к камере по полосам
   · слабое слежение камеры за курсором
   · при prefers-reduced-motion / без WebGL — тёмный CSS-фон
   ============================================================ */
(function () {
  "use strict";

  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (window.PZ51_CONFIG && window.PZ51_CONFIG.bg3d === false) return; // фон отключён в админке
  if (typeof THREE === "undefined") return;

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
  scene.fog = new THREE.Fog(BG, 22, 135);

  var camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 260);
  var BASE_Y = 3.2;
  camera.position.set(0, BASE_Y, 9);
  var LOOK = new THREE.Vector3(0, 0.8, -16);

  /* ---------- вспомогательные текстуры ---------- */
  function canvasTexture(w, h, draw) {
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    var t = new THREE.CanvasTexture(c);
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    return t;
  }

  /* ---------- небо: сумеречный градиент ---------- */
  var skyTex = canvasTexture(2, 512, function (ctx, w, h) {
    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#04060b");
    g.addColorStop(0.42, "#090d16");
    g.addColorStop(0.6, "#110f1a");
    g.addColorStop(0.76, "#1b1018");
    g.addColorStop(0.9, "#291419");
    g.addColorStop(1, "#331617");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  var sky = new THREE.Mesh(
    new THREE.PlaneGeometry(460, 210),
    new THREE.MeshBasicMaterial({ map: skyTex, fog: false, depthWrite: false })
  );
  sky.position.set(0, 40, -112);
  sky.renderOrder = -3;
  scene.add(sky);

  /* ---------- зарево города на горизонте ---------- */
  var glowTex = canvasTexture(128, 128, function (ctx) {
    var g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, "rgba(255, 96, 56, 0.55)");
    g.addColorStop(0.45, "rgba(214, 52, 40, 0.22)");
    g.addColorStop(1, "rgba(214, 52, 40, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  var horizonGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, fog: false, depthWrite: false, transparent: true, opacity: 0.6,
  }));
  horizonGlow.scale.set(120, 30, 1);
  horizonGlow.position.set(0, 6, -108);
  horizonGlow.renderOrder = -2;
  scene.add(horizonGlow);

  /* ---------- сетка-дорога ---------- */
  var GRID_SIZE = 240;
  var GRID_DIV = 96;
  var CELL = GRID_SIZE / GRID_DIV;

  var grid = new THREE.GridHelper(GRID_SIZE, GRID_DIV, 0x54608a, 0x222b40);
  grid.material.transparent = true;
  grid.material.opacity = 0.32;
  scene.add(grid);

  var gridAccent = new THREE.GridHelper(GRID_SIZE, GRID_DIV, 0xe8352e, 0xe8352e);
  gridAccent.material.transparent = true;
  gridAccent.material.opacity = 0.055;
  gridAccent.material.blending = THREE.AdditiveBlending;
  gridAccent.material.depthWrite = false;
  scene.add(gridAccent);

  /* ---------- панорама города: два силуэта-билборда у горизонта ---------- */
  function drawSkyline(ctx, w, h, o) {
    var warm = ["#ffb26b", "#ffd9a0", "#f0864f", "#cfe0ff"];
    var x = 10;
    while (x < w - 40) {
      var bw = 16 + Math.random() * 52;
      var bh = h * (0.07 + Math.random() * (o.maxH - 0.07));
      var shade = Math.round(9 + Math.random() * 9);
      ctx.fillStyle = "rgb(" + shade + "," + (shade + 4) + "," + (shade + 10) + ")";
      ctx.fillRect(x, h - bh, bw, bh);
      // светящиеся окна
      var cols = Math.max(2, Math.floor(bw / 7));
      var rows = Math.max(2, Math.floor(bh / 9));
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          if (Math.random() < o.lit) {
            ctx.fillStyle = warm[(Math.random() * warm.length) | 0];
            ctx.globalAlpha = o.litAlpha * (0.45 + Math.random() * 0.55);
            ctx.fillRect(x + 3 + c * 7, h - bh + 4 + r * 9, 4, 5);
            ctx.globalAlpha = 1;
          }
        }
      }
      // антенна — на её кончике позже «сядет» мигающий маячок
      if (bh > h * (o.maxH * 0.55) && Math.random() < 0.5) {
        var ax = x + bw / 2;
        var ay = h - bh - 12;
        ctx.strokeStyle = "rgb(12,16,26)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ax, h - bh);
        ctx.lineTo(ax, ay);
        ctx.stroke();
        if (o.antennas && o.antennas.length < 6) {
          o.antennas.push({ fx: (ax + 1) / w, fy: ay / h });
        }
      }
      x += bw + 6 + Math.random() * 26;
    }
  }

  function skylineLayer(z, planeW, planeH, opts) {
    opts.antennas = [];
    var tex = canvasTexture(2048, 256, function (ctx, w, h) {
      ctx.clearRect(0, 0, w, h);
      drawSkyline(ctx, w, h, opts);
      // дымка снизу — город «сидит» в тумане, а не висит
      var g = ctx.createLinearGradient(0, h * 0.6, 0, h);
      g.addColorStop(0, "rgba(11,14,21,0)");
      g.addColorStop(1, "rgba(11,14,21,0.95)");
      ctx.fillStyle = g;
      ctx.fillRect(0, h * 0.6, w, h * 0.4);
    });
    var mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(planeW, planeH),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false, depthWrite: false })
    );
    mesh.position.set(0, planeH / 2 - 1.2, z);
    mesh.renderOrder = opts.order;
    scene.add(mesh);
    return { mesh: mesh, antennas: opts.antennas, planeW: planeW, planeH: planeH, z: z, tex: tex };
  }

  // дальний ряд — бледнее и ниже, ближний — контрастнее
  var cityFar = skylineLayer(-104, 150, 18.75, { maxH: 0.22, lit: 0.16, litAlpha: 0.4, order: -1 });
  var cityNear = skylineLayer(-92, 140, 17.5, { maxH: 0.32, lit: 0.3, litAlpha: 0.95, order: 0 });

  /* ---------- отражения города на мокрой дороге ---------- */
  function cityReflection(src, opacity) {
    var m = new THREE.Mesh(
      new THREE.PlaneGeometry(src.planeW, src.planeH),
      new THREE.MeshBasicMaterial({
        map: src.tex, transparent: true, opacity: opacity,
        blending: THREE.AdditiveBlending, fog: false, depthWrite: false
      })
    );
    m.scale.y = -1;
    m.position.set(0, -(src.planeH / 2 - 1.2), src.z);
    scene.add(m);
    return m;
  }
  cityReflection(cityFar, 0.1);
  cityReflection(cityNear, 0.22);

  /* ---------- звёзды ---------- */
  var STAR_N = 150;
  var starPos = new Float32Array(STAR_N * 3);
  for (var i = 0; i < STAR_N; i++) {
    starPos[i * 3] = (Math.random() * 2 - 1) * 80;
    starPos[i * 3 + 1] = 8 + Math.random() * 30;
    starPos[i * 3 + 2] = -100 + Math.random() * 16;
  }
  var starGeoA = new THREE.BufferGeometry();
  starGeoA.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  var starMatA = new THREE.PointsMaterial({ color: 0xcfe0ff, size: 0.13, transparent: true, opacity: 0.6, sizeAttenuation: true, fog: false, depthWrite: false });
  scene.add(new THREE.Points(starGeoA, starMatA));
  var starGeoB = new THREE.BufferGeometry();
  starGeoB.setAttribute("position", new THREE.BufferAttribute(starPos.slice(), 3));
  var starMatB = new THREE.PointsMaterial({ color: 0xaac2ff, size: 0.09, transparent: true, opacity: 0.4, sizeAttenuation: true, fog: false, depthWrite: false });
  scene.add(new THREE.Points(starGeoB, starMatB));

  /* ---------- луна ---------- */
  var moon = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xdde8ff, fog: false, transparent: true, opacity: 0.5, depthWrite: false
  }));
  moon.scale.set(6, 6, 1);
  moon.position.set(-30, 24, -96);
  scene.add(moon);
  var moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0x9db8e8, fog: false, transparent: true, opacity: 0.16, depthWrite: false
  }));
  moonHalo.scale.set(18, 18, 1);
  moonHalo.position.copy(moon.position);
  scene.add(moonHalo);

  /* ---------- машина-дрифтер вдалеке ---------- */
  var driftTex = canvasTexture(256, 96, function (ctx, w, h) {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgb(18,22,32)";
    ctx.fillRect(30, 42, 196, 30);
    ctx.beginPath();
    ctx.moveTo(74, 42); ctx.lineTo(92, 24); ctx.lineTo(168, 24); ctx.lineTo(186, 42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(140,180,235,0.45)";
    ctx.fillRect(96, 28, 66, 12);
    ctx.fillStyle = "rgba(255,64,44,0.95)";
    ctx.fillRect(26, 48, 12, 9);
    ctx.fillStyle = "rgba(255,232,190,0.95)";
    ctx.fillRect(218, 48, 12, 9);
    ctx.fillStyle = "rgb(7,9,13)";
    ctx.fillRect(56, 70, 36, 20);
    ctx.fillRect(164, 70, 36, 20);
  });
  var driftCar = new THREE.Mesh(
    new THREE.PlaneGeometry(6.5, 2.4),
    new THREE.MeshBasicMaterial({ map: driftTex, transparent: true, fog: true, depthWrite: false })
  );
  driftCar.position.set(-30, 1.35, -44);
  scene.add(driftCar);
  var driftSmoke = [];
  for (var si = 0; si < 5; si++) {
    var dsp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0x8f9ab0, transparent: true, opacity: 0, fog: true, depthWrite: false
    }));
    dsp.scale.set(1.4, 1.4, 1);
    scene.add(dsp);
    driftSmoke.push(dsp);
  }

  /* ---------- красные маячки на антеннах ближнего ряда ---------- */
  var beaconMat = new THREE.SpriteMaterial({
    map: glowTex, fog: false, transparent: true, opacity: 0.6, depthWrite: false,
  });
  var beacons = cityNear.antennas.slice(0, 5).map(function (a, i) {
    var s = new THREE.Sprite(beaconMat.clone());
    s.scale.set(1.6, 1.6, 1);
    s.position.set(
      (a.fx - 0.5) * cityNear.planeW,
      cityNear.mesh.position.y + cityNear.planeH / 2 - a.fy * cityNear.planeH,
      cityNear.z + 0.5
    );
    s.userData.phase = i * 1.7;
    scene.add(s);
    return s;
  });

  /* ---------- световая волна по дороге ---------- */
  var wave = new THREE.Mesh(
    new THREE.PlaneGeometry(GRID_SIZE, 1.6),
    new THREE.MeshBasicMaterial({
      color: 0xe8352e, transparent: true, opacity: 0.05,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  wave.rotation.x = -Math.PI / 2;
  wave.position.y = 0.02;
  scene.add(wave);

  /* ---------- редкие красные точки на узлах ---------- */
  var DOTS = 30;
  var dotPos = [];
  for (var i = 0; i < DOTS; i++) {
    dotPos.push(
      (Math.floor(Math.random() * GRID_DIV) - GRID_DIV / 2) * CELL,
      0.05,
      -(Math.floor(Math.random() * GRID_DIV) - GRID_DIV / 2) * CELL
    );
  }
  var dotsGeo = new THREE.BufferGeometry();
  dotsGeo.setAttribute("position", new THREE.Float32BufferAttribute(dotPos, 3));
  var dotsMat = new THREE.PointsMaterial({
    color: 0xff6b4a, size: 0.32, transparent: true, opacity: 0.55,
    sizeAttenuation: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  scene.add(new THREE.Points(dotsGeo, dotsMat));

  /* ---------- снег (мы всё-таки в Мурманской области) ---------- */
  var SNOW_N = 260;
  var snow = { baseX: [], z: [], speed: [], sway: [], phase: [] };
  var snowPos = new Float32Array(SNOW_N * 3);
  for (var i = 0; i < SNOW_N; i++) {
    snow.baseX.push((Math.random() * 2 - 1) * 44);
    snow.z.push(-66 + Math.random() * 80);
    snow.speed.push(0.8 + Math.random() * 1.4);
    snow.sway.push(0.5 + Math.random() * 1.1);
    snow.phase.push(Math.random() * Math.PI * 2);
  }
  var snowGeo = new THREE.BufferGeometry();
  var snowAttr = new THREE.BufferAttribute(snowPos, 3);
  snowAttr.setUsage(THREE.DynamicDrawUsage);
  snowGeo.setAttribute("position", snowAttr);
  var snowMat = new THREE.PointsMaterial({
    color: 0xd6deee, size: 0.14, transparent: true, opacity: 0.8,
    sizeAttenuation: true, depthWrite: false,
  });
  scene.add(new THREE.Points(snowGeo, snowMat));

  /* ---------- световая пыль в воздухе ---------- */
  var DUST_N = 110;
  var dust = { baseX: [], baseY: [], z: [], phase: [] };
  var dustPos = new Float32Array(DUST_N * 3);
  for (var i = 0; i < DUST_N; i++) {
    dust.baseX.push((Math.random() * 2 - 1) * 40);
    dust.baseY.push(0.5 + Math.random() * 13);
    dust.z.push(-55 + Math.random() * 62);
    dust.phase.push(Math.random() * Math.PI * 2);
  }
  var dustGeo = new THREE.BufferGeometry();
  var dustAttr = new THREE.BufferAttribute(dustPos, 3);
  dustAttr.setUsage(THREE.DynamicDrawUsage);
  dustGeo.setAttribute("position", dustAttr);
  var dustMat = new THREE.PointsMaterial({
    color: 0x8fa3c8, size: 0.09, transparent: true, opacity: 0.35,
    sizeAttenuation: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  scene.add(new THREE.Points(dustGeo, dustMat));

  /* ---------- «стрики» фар, бегущие к камере ---------- */
  var streakTex = canvasTexture(16, 256, function (ctx, w, h) {
    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(255, 240, 214, 0)");
    g.addColorStop(0.75, "rgba(255, 236, 200, 0.5)");
    g.addColorStop(1, "rgba(255, 250, 235, 0.95)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  var LANES = [2.5, -2.5, 7.5, -7.5];
  var streaks = [
    { mesh: null, period: 9, offset: 0, lane: 0 },
    { mesh: null, period: 13, offset: 5.5, lane: 0 },
  ];
  streaks.forEach(function (s) {
    s.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.3, 9),
      new THREE.MeshBasicMaterial({
        map: streakTex, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    s.mesh.rotation.x = -Math.PI / 2;
    s.mesh.position.y = 0.06;
    scene.add(s.mesh);
  });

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
  var SMOOTH = 0.025;
  var TRAVEL = 3.2; // секунды полёта стрики от горизонта до камеры

  function tick() {
    if (!running) return;
    requestAnimationFrame(tick);

    var t = clock.getElapsedTime();

    mouse.x += (target.x - mouse.x) * SMOOTH;
    mouse.y += (target.y - mouse.y) * SMOOTH;
    var driftX = Math.sin(t * 0.18) * 0.35;
    var driftY = Math.cos(t * 0.13) * 0.18;

    camera.position.x = mouse.x * 1.1 + driftX;
    camera.position.y = BASE_Y - mouse.y * 0.55 + driftY;
    camera.lookAt(LOOK);

    // дорога медленно едет под камерой
    var drift = (t * 0.55) % CELL;
    grid.position.z = drift;
    gridAccent.position.z = drift;

    // волна бежит от горизонта
    var w = 1 - ((t * 0.09) % 1);
    wave.position.z = -70 + w * 80;
    wave.material.opacity = 0.055 * (1 - Math.abs(w - 0.5) * 0.6);

    // точки пульсируют
    dotsMat.opacity = 0.4 + 0.25 * Math.sin(t * 1.4);

    // маячки мигают вразнобой
    beacons.forEach(function (b) {
      b.material.opacity = Math.sin(t * 1.3 + b.userData.phase) > 0.2 ? 0.55 : 0.05;
    });

    // звёзды мерцают, лунное гало дышит
    starMatA.opacity = 0.5 + 0.2 * Math.sin(t * 0.7);
    starMatB.opacity = 0.35 + 0.15 * Math.sin(t * 0.9 + 2);
    moonHalo.material.opacity = 0.13 + 0.05 * Math.sin(t * 0.4);

    /* ---------- дрифтер: проезжает вдалеке, дымит и уходит ---------- */
    var dcycle = 11, ddrive = 7.5;
    var dt2 = t % dcycle;
    var dir = Math.floor(t / dcycle) % 2 === 0 ? 1 : -1;
    if (dt2 < ddrive) {
      var dp = dt2 / ddrive;
      driftCar.visible = true;
      driftCar.position.x = dir * (-30 + dp * 60);
      driftCar.scale.x = 6.5 * dir;
      driftCar.rotation.z = -0.16 * dir;
      driftSmoke.forEach(function (sp, si) {
        sp.position.x = driftCar.position.x - dir * (1.2 + si * 1.0);
        sp.position.y = 1.1 + si * 0.16;
        sp.position.z = driftCar.position.z;
        sp.material.opacity = (1 - dp * 0.4) * (0.28 - si * 0.05);
      });
    } else {
      driftCar.visible = false;
      driftSmoke.forEach(function (sp) { sp.material.opacity = 0; });
    }

    // снег падает и покачивается
    for (var j = 0; j < SNOW_N; j++) {
      var yy = ((0 - t * snow.speed[j] * 1.6 + snow.phase[j] * 37) % 24 + 24) % 24;
      snowPos[j * 3] = snow.baseX[j] + Math.sin(t * 0.55 + snow.phase[j]) * snow.sway[j];
      snowPos[j * 3 + 1] = yy;
      snowPos[j * 3 + 2] = snow.z[j];
    }
    snowAttr.needsUpdate = true;

    // пыль плывёт
    for (j = 0; j < DUST_N; j++) {
      dustPos[j * 3] = dust.baseX[j] + Math.cos(t * 0.22 + dust.phase[j]) * 1.6;
      dustPos[j * 3 + 1] = dust.baseY[j] + Math.sin(t * 0.3 + dust.phase[j]) * 1.2;
      dustPos[j * 3 + 2] = dust.z[j];
    }
    dustAttr.needsUpdate = true;

    // стрики фар
    streaks.forEach(function (s) {
      var p = ((t + s.offset) % s.period) / TRAVEL;
      if (p <= 1) {
        if (s.lane === 0) s.lane = LANES[Math.floor(Math.random() * LANES.length)];
        s.mesh.position.x = s.lane;
        s.mesh.position.z = -68 + p * 82;
        s.mesh.material.opacity = Math.sin(p * Math.PI) * 0.5;
      } else {
        s.mesh.material.opacity = 0;
        s.lane = 0;
      }
    });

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
      clock.getDelta();
      tick();
    }
  });

  // отладочный доступ к сцене (для быстрой проверки из консоли)
  window.__pz51bg = scene;
})();
