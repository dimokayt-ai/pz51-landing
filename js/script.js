/* ============================================================
   PZ51 — Авто из Китая под ключ
   Функциональная часть: меню, форма, уведомления в Telegram
   ============================================================ */

/* ------------------------------------------------------------
   Заявки уходят через защищённый прокси (Cloudflare Worker).
   Ключи бота хранятся в секретах воркера — в коде сайта их нет.
   ------------------------------------------------------------ */
const LEAD_ENDPOINT = "https://pz51-bot.dimokayt.workers.dev/";

/* ---------- Год в футере ---------- */
document.getElementById("year").textContent = new Date().getFullYear();

/* ---------- Оформление и тексты из js/site-config.js ---------- */
function lightenHex(hex, amt) {
  var n = parseInt(hex.slice(1), 16);
  if (isNaN(n)) return hex;
  var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  r = Math.round(r + (255 - r) * amt);
  g = Math.round(g + (255 - g) * amt);
  b = Math.round(b + (255 - b) * amt);
  return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
function renderHeroTitle(t) {
  var i = t.toLowerCase().indexOf("под ключ");
  if (i >= 0) {
    return escapeHtml(t.slice(0, i)) + '<span class="text-accent">' + escapeHtml(t.slice(i, i + 8)) + "</span>" + escapeHtml(t.slice(i + 8));
  }
  return escapeHtml(t);
}
function applyConfig() {
  var cfg = window.PZ51_CONFIG || {};
  if (cfg.accent && /^#[0-9a-fA-F]{6}$/.test(cfg.accent)) {
    document.documentElement.style.setProperty("--accent", cfg.accent);
    document.documentElement.style.setProperty("--accent-2", lightenHex(cfg.accent, 0.3));
  }
  if (cfg.heroBg) {
    var hero = document.querySelector(".hero");
    if (hero) {
      hero.style.background = 'linear-gradient(180deg, rgba(11,14,21,.66), rgba(11,14,21,.94)), url("' + cfg.heroBg + '") center / cover no-repeat';
    }
  }
  if (cfg.heroTitle) {
    var title = document.querySelector(".hero__title");
    if (title) title.innerHTML = renderHeroTitle(cfg.heroTitle);
  }
  if (cfg.heroSubtitle) {
    var sub = document.querySelector(".hero__subtitle");
    if (sub) sub.textContent = cfg.heroSubtitle;
  }
  if (cfg.phone) {
    document.querySelectorAll("[data-phone]").forEach(function (el) { el.textContent = cfg.phone; });
    document.querySelectorAll("[data-tel]").forEach(function (a) {
      a.setAttribute("href", "tel:" + cfg.phone.replace(/\D/g, ""));
    });
  }
  if (cfg.vk) {
    document.querySelectorAll("[data-vk]").forEach(function (a) { a.setAttribute("href", cfg.vk); });
    var m = cfg.vk.match(/club(\d+)/);
    if (m) {
      document.querySelectorAll("[data-vk-me]").forEach(function (a) {
        a.setAttribute("href", "https://vk.me/club" + m[1]);
      });
    }
  }
  if (cfg.formHint) {
    var q = document.getElementById("f-query");
    if (q) q.placeholder = cfg.formHint;
  }
}
applyConfig();

/* ---------- Данные машин и оформление: всегда свежие (no-store) ---------- */
async function loadData() {
  try {
    const [carsRes, cfgRes] = await Promise.all([
      fetch("js/cars-data.js", { cache: "no-store" }),
      fetch("js/site-config.js", { cache: "no-store" })
    ]);
    const carsText = await carsRes.text();
    const cfgText = await cfgRes.text();
    window.PZ51_CARS = JSON.parse(carsText.slice(carsText.indexOf("["), carsText.lastIndexOf("]") + 1));
    window.PZ51_CONFIG = JSON.parse(cfgText.slice(cfgText.indexOf("{"), cfgText.lastIndexOf("}") + 1));
  } catch (e) {
    console.warn("Данные не подгрузились");
  }
}

/* ---------- Карточки авто рендерятся из js/cars-data.js ---------- */
function renderCars() {
  var list = document.getElementById("cars-list");
  if (!list || !window.PZ51_CARS) return;

  var badgeClass = {
    "В наличии в Китае": " car-card__badge--green",
    "В пути": " car-card__badge--blue"
  };

  var html = "";
  window.PZ51_CARS.forEach(function (car) {
    if (car.hidden) return;
    var vk = car.vkUrl
      ? '<a class="btn btn--outline btn--sm car-card__vk" href="' + escapeHtml(car.vkUrl) + '" target="_blank" rel="noopener">' +
        escapeHtml(car.vkLabel || "Посмотреть в ВК") + '</a>'
      : "";
    html += '<article class="car-card reveal">'
      + '<div class="car-card__media">'
      + '<img src="' + escapeHtml(car.image) + '" alt="' + escapeHtml(car.alt || car.title) + '" width="640" height="480">'
      + '<span class="car-card__badge' + (badgeClass[car.badge] || "") + '">' + escapeHtml(car.badge) + '</span>'
      + '</div>'
      + '<div class="car-card__body">'
      + '<div class="car-card__head"><h3>' + escapeHtml(car.title) + '</h3>'
      + '<span class="car-card__price">' + escapeHtml(car.price) + ' <small>' + escapeHtml(car.priceNote || "") + '</small></span></div>'
      + '<ul class="car-card__specs" role="list">'
      + car.specs.map(function (s) { return "<li>" + escapeHtml(s) + "</li>"; }).join("")
      + '</ul>'
      + (car.note ? '<p class="car-card__note">' + escapeHtml(car.note) + '</p>' : "")
      + vk
      + '<a href="#lead" class="btn btn--outline car-card__cta" data-car="' + escapeHtml(car.title) + '">Оставить заявку на этот авто</a>'
      + '</div></article>';
  });

  list.innerHTML = html;
}
loadData().then(function () {
  renderCars();
  applyConfig();
});

/* ---------- Мобильное меню ---------- */
const burger = document.getElementById("burger");
burger.addEventListener("click", () => {
  const open = document.body.classList.toggle("nav-open");
  burger.setAttribute("aria-expanded", String(open));
});

// закрываем меню при клике по любой ссылке в нём
document.querySelectorAll(".nav a").forEach((link) => {
  link.addEventListener("click", () => {
    document.body.classList.remove("nav-open");
    burger.setAttribute("aria-expanded", "false");
  });
});

/* ---------- Появление блоков при скролле ----------
   Проверяем позиции вручную (scroll/load/resize) — работает
   гарантированно, даже если IntersectionObserver недоступен. */
function updateReveals() {
  const vh = window.innerHeight;
  document.querySelectorAll(".reveal").forEach((el) => {
    if (el.classList.contains("is-visible")) return;
    const rect = el.getBoundingClientRect();
    if (rect.top < vh * 0.92 && rect.bottom > -40) el.classList.add("is-visible");
  });
}

["scroll", "resize", "load", "DOMContentLoaded"].forEach((ev) =>
  window.addEventListener(ev, updateReveals, { passive: true })
);
updateReveals();
// страховка: если события где-то не дошли (фоновая вкладка, превью) —
// всё равно постепенно открываем блоки
setInterval(updateReveals, 700);

/* ---------- Маска телефона +7 (999) 123-45-67 ---------- */
const phoneInput = document.getElementById("f-phone");

phoneInput.addEventListener("input", () => {
  let digits = phoneInput.value.replace(/\D/g, "");

  // если начали с 8 или 7 без плюса — приводим к +7
  if (digits.startsWith("8") && digits.length > 1) digits = "7" + digits.slice(1);
  if (!digits.startsWith("7")) digits = "7" + digits;
  digits = digits.slice(0, 11);

  let result = "+7";
  if (digits.length > 1) result += " (" + digits.slice(1, 4);
  if (digits.length >= 4) result += ") " + digits.slice(4, 7);
  if (digits.length >= 7) result += "-" + digits.slice(7, 9);
  if (digits.length >= 9) result += "-" + digits.slice(9, 11);

  phoneInput.value = result;
});

// разрешаем удалить всё и остаться с пустым полем
phoneInput.addEventListener("keydown", (e) => {
  if (e.key === "Backspace" && phoneInput.value.replace(/\D/g, "").length <= 1) {
    phoneInput.value = "";
    e.preventDefault();
  }
});

/* ---------- Кнопки «Узнать подробности» подставляют авто в форму (делегирование) ---------- */
document.getElementById("cars-list").addEventListener("click", function (e) {
  const btn = e.target.closest(".car-card__cta[data-car]");
  if (!btn) return;
  const queryField = document.getElementById("f-query");
  const car = btn.dataset.car;
  if (!queryField.value.includes(car)) {
    queryField.value = `Интересует: ${car}${queryField.value ? ". " + queryField.value : ""}`;
  }
});

/* ---------- Из мини-приложения/ссылки: ?car=... — предзаполняем форму ---------- */
const carParam = new URLSearchParams(location.search).get("car");
if (carParam) {
  const queryField = document.getElementById("f-query");
  if (queryField && !queryField.value) {
    queryField.value = "Интересует: " + carParam;
    setTimeout(() => {
      document.getElementById("lead").scrollIntoView({ behavior: "smooth", block: "start" });
      nameInput && nameInput.focus();
    }, 600);
  }
}

/* ---------- Валидация формы ---------- */
const form = document.getElementById("lead-form");
const nameInput = document.getElementById("f-name");
const queryInput = document.getElementById("f-query");
const honeypot = document.getElementById("f-company");
const successBox = document.getElementById("form-success");
const errorBox = document.getElementById("form-error");
const submitBtn = document.getElementById("form-submit");

function setError(input, message) {
  const errEl = document.querySelector(`.field__error[data-for="${input.id}"]`);
  if (errEl) errEl.textContent = message || "";
  input.classList.toggle("is-invalid", Boolean(message));
}

function validate() {
  let ok = true;

  const name = nameInput.value.trim();
  if (name.length < 2) {
    setError(nameInput, "Пожалуйста, укажите имя");
    ok = false;
  } else {
    setError(nameInput, "");
  }

  const digits = phoneInput.value.replace(/\D/g, "");
  if (digits.length < 11) {
    setError(phoneInput, "Введите телефон полностью, например +7 (911) 803-08-12");
    ok = false;
  } else {
    setError(phoneInput, "");
  }

  return ok;
}

[nameInput, phoneInput].forEach((input) => {
  input.addEventListener("input", () => {
    if (input.classList.contains("is-invalid")) validate();
  });
});

/* ---------- Отправка ---------- */
form.addEventListener("submit", async (e) => {
  e.preventDefault();

  successBox.hidden = true;
  errorBox.hidden = true;

  if (!validate()) {
    (nameInput.classList.contains("is-invalid") ? nameInput : phoneInput).focus();
    return;
  }

  // honeypot: заполнено — это бот; тихо игнорируем, но НЕ показываем «успех»
  if (honeypot.value) {
    form.reset();
    return;
  }

  const data = {
    name: nameInput.value.trim(),
    phone: phoneInput.value.trim(),
    query: queryInput.value.trim() || "—",
    page: location.origin + location.pathname, // без query-параметров (там могут быть PII)
    date: new Date().toLocaleString("ru-RU", { timeZone: "Europe/Moscow" }),
    hp: (document.getElementById("f-company") || {}).value || "" // honeypot: сервер проверит сам
  };

  setLoading(true);

  try {
    const res = await fetch(LEAD_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "lead", ...data }),
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) {
      console.error("Lead error", res.status, json && json.error);
      throw new Error("send");
    }

    // сервер подавил заявку (honeypot/лимит) — не врём посетителю об отправке
    if (json.discarded || json.sent === 0) {
      form.reset();
      return;
    }

    successBox.hidden = false;
    form.reset();
  } catch (err) {
    const titleEl = errorBox.querySelector("strong");
    const textEl = errorBox.querySelector("p");
    titleEl.textContent = "Не получилось отправить заявку";
    textEl.textContent = "Проверьте интернет и попробуйте ещё раз, или напишите нам напрямую:";
    errorBox.hidden = false;
  } finally {
    setLoading(false);
  }
});

function setLoading(state) {
  submitBtn.disabled = state;
  submitBtn.querySelector(".form__submit-label").textContent = state
    ? "Отправляем..."
    : "Отправить заявку";
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* ---------- Экран загрузки: обводится по прогрессу; при повторном визите скрыт ---------- */
(function () {
  const overlay = document.getElementById("site-loader");
  if (!overlay) return;
  const ring = document.getElementById("site-loader-ring");
  const txt = document.getElementById("site-loader-text");
  const C = 2 * Math.PI * 21; // длина окружности

  const skipped = overlay.dataset.skip === "1"; // всё уже в кэше — без лоадера
  if (skipped) overlay.style.display = "none";

  function setRing(k) {
    if (ring) ring.setAttribute("stroke-dasharray", (C * k).toFixed(1) + " " + C.toFixed(1));
  }
  function isAllDone() {
    return window.__pz51drift && (window.__pz51drift.loaded || window.__pz51drift.error) && window.__pz51bg3dReady === true;
  }
  function hideLoader() {
    setRing(1);
    overlay.style.pointerEvents = "none"; // не ловит клики во время затухания
    overlay.style.opacity = "0";
    setTimeout(function () { if (overlay.parentNode) overlay.remove(); }, 500);
  }

  window.addEventListener("load", function () {
    const started = Date.now();
    let restored = false; // если кэша не оказалось — лоадер показываем через 1.5 сек

    const timer = setInterval(function () {
      const modelDone = window.__pz51drift && (window.__pz51drift.loaded || window.__pz51drift.error);
      const sceneReady = window.__pz51bg3dReady === true;
      const p = window.__pz51_loadProgress || 0;

      if (skipped) {
        if (isAllDone()) { clearInterval(timer); return; }             // кэш сработал — так и остаёмся скрытыми
        if (Date.now() - started > 1500) { restored = true; overlay.style.display = "flex"; } // кэша нет — показываем
      }

      if (restored || !skipped) {
        let k = 0.22 + (p / 100) * 0.7;
        let status = "Загрузка библиотек…";
        if (window.__pz51_loadProgress !== undefined) status = "Загружаем 3D-модель… " + p + "%";
        if (modelDone && sceneReady) { k = 1; status = "Почти готово…"; }

        setRing(Math.min(k, 1));
        if (txt) txt.textContent = status;

        if (k >= 1) {
          clearInterval(timer);
          setTimeout(hideLoader, 450);
        }
      }
    }, 180);

    // страховка: экран не держим дольше 30 секунд
    setTimeout(function () {
      clearInterval(timer);
      hideLoader();
    }, 30000);
  });
})();

/* ---------- 3D-эффекты: курсор для заголовка и наклон кнопок ---------- */
var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (!reduceMotion) {
  // глобальные --mx/--my: заголовок слегка наклоняется за мышью
  var rootStyle = document.documentElement.style;
  var mx = 0, my = 0, tmx = 0, tmy = 0, tiltRaf = null;

  function tiltStep() {
    mx += (tmx - mx) * 0.07;
    my += (tmy - my) * 0.07;
    rootStyle.setProperty("--mx", mx.toFixed(3));
    rootStyle.setProperty("--my", my.toFixed(3));
    if (Math.abs(tmx - mx) > 0.002 || Math.abs(tmy - my) > 0.002) {
      tiltRaf = requestAnimationFrame(tiltStep);
    } else {
      tiltRaf = null;
    }
  }

  window.addEventListener("pointermove", function (e) {
    tmx = (e.clientX / window.innerWidth) * 2 - 1;
    tmy = (e.clientY / window.innerHeight) * 2 - 1;
    if (!tiltRaf) tiltRaf = requestAnimationFrame(tiltStep);
  }, { passive: true });

  // кнопки: каждая слегка наклоняется под курсором, «нажимается» при клике
  document.querySelectorAll(".btn").forEach(function (btn) {
    btn.addEventListener("pointermove", function (e) {
      var r = btn.getBoundingClientRect();
      if (!r.width || !r.height) return;
      btn.style.setProperty("--btx", ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3));
      btn.style.setProperty("--bty", ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3));
    });
    btn.addEventListener("pointerleave", function () {
      btn.style.setProperty("--btx", "0");
      btn.style.setProperty("--bty", "0");
    });
  });

  // карточки: 3D-наклон за курсором + блик (--gx/--gy) в точке курсора
  document.querySelectorAll(".card, .car-card, .contact-card, .plans").forEach(function (card) {
    card.addEventListener("pointermove", function (e) {
      var r = card.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var x = (e.clientX - r.left) / r.width;
      var y = (e.clientY - r.top) / r.height;
      card.style.setProperty("--cx", (x * 2 - 1).toFixed(3));
      card.style.setProperty("--cy", (y * 2 - 1).toFixed(3));
      card.style.setProperty("--gx", (x * 100).toFixed(1) + "%");
      card.style.setProperty("--gy", (y * 100).toFixed(1) + "%");
    });
    card.addEventListener("pointerleave", function () {
      card.style.setProperty("--cx", "0");
      card.style.setProperty("--cy", "0");
    });
  });

  /* 3D-появление символа при вводе: символ кувыркается и улетает вверх */
  [
    { input: nameInput, mode: "end" },    // у однострочных — прямо у курсора ввода
    { input: phoneInput, mode: "end" },
    { input: queryInput, mode: "corner" } // у textarea — из верхнего угла поля
  ].forEach(function (t) {
    var input = t.input;
    var field = input.closest(".field");
    if (!field) return;
    var lastLen = input.value.length;

    // невидимое зеркало: замеряем ширину набранного текста
    var mirror = document.createElement("span");
    mirror.style.cssText = "position:absolute;visibility:hidden;white-space:pre;left:-9999px;pointer-events:none;";
    document.body.appendChild(mirror);

    input.addEventListener("input", function () {
      var v = input.value;
      if (v.length <= lastLen) { lastLen = v.length; return; } // удаление — без эффекта
      var ch = v.slice(-1);
      lastLen = v.length;
      if (!ch.trim()) return; // пробелы не анимируем

      var cs = getComputedStyle(input);
      mirror.style.fontFamily = cs.fontFamily;
      mirror.style.fontSize = cs.fontSize;
      mirror.style.fontWeight = cs.fontWeight;
      mirror.style.letterSpacing = cs.letterSpacing;

      var x, y;
      if (t.mode === "corner") {
        x = input.offsetLeft + input.offsetWidth - 26;
        y = input.offsetTop + 10;
      } else {
        mirror.textContent = v.slice(0, -1);
        x = input.offsetLeft + parseFloat(cs.paddingLeft) + mirror.getBoundingClientRect().width;
        y = input.offsetTop + input.offsetHeight / 2;
      }

      var s = document.createElement("span");
      s.className = "char3d";
      s.textContent = ch;
      s.style.left = Math.round(x + (Math.random() * 4 - 2)) + "px";
      s.style.top = Math.round(y) + "px";
      field.appendChild(s);
      s.addEventListener("animationend", function () { s.remove(); });
      setTimeout(function () { s.remove(); }, 900); // страховка
    });
  });
}
