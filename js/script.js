/* ============================================================
   PZ51 — Авто из Китая под ключ
   Функциональная часть: меню, форма, уведомления в Telegram
   ============================================================ */

/* ------------------------------------------------------------
   НАСТРОЙКА УВЕДОМЛЕНИЙ (заполнить перед публикацией!)
   1. Создайте бота у @BotFather в Telegram → получите ТОКЕН
   2. Напишите созданному боту любое сообщение (кнопка Start)
   3. Откройте в браузере: https://api.telegram.org/bot<ТОКЕН>/getUpdates
      и найдите в ответе "chat":{"id":123456789} — это CHAT_ID
   4. Впишите оба значения ниже и сохраните файл
   ------------------------------------------------------------ */
const TELEGRAM = {
  botToken: "", // пример: "123456789:AAHbEjZ..."
  chatId: ""    // пример: "123456789"
};

/* ---------- Год в футере ---------- */
document.getElementById("year").textContent = new Date().getFullYear();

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
      ? '<a class="btn btn--outline btn--sm car-card__vk" href="' + car.vkUrl + '" target="_blank" rel="noopener">' +
        (car.vkLabel || "Посмотреть в ВК") + '</a>'
      : "";
    html += '<article class="car-card reveal">'
      + '<div class="car-card__media">'
      + '<img src="' + car.image + '" alt="' + car.alt + '" width="640" height="480">'
      + '<span class="car-card__badge' + (badgeClass[car.badge] || "") + '">' + car.badge + '</span>'
      + '</div>'
      + '<div class="car-card__body">'
      + '<div class="car-card__head"><h3>' + car.title + '</h3>'
      + '<span class="car-card__price">' + car.price + ' <small>' + (car.priceNote || "") + '</small></span></div>'
      + '<ul class="car-card__specs" role="list">'
      + car.specs.map(function (s) { return "<li>" + s + "</li>"; }).join("")
      + '</ul>'
      + (car.note ? '<p class="car-card__note">' + car.note + '</p>' : "")
      + vk
      + '<a href="#lead" class="btn btn--outline car-card__cta" data-car="' + car.title + '">Узнать подробности</a>'
      + '</div></article>';
  });

  list.innerHTML = html;
}
renderCars();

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
const revealEls = document.querySelectorAll(".reveal");

function updateReveals() {
  const vh = window.innerHeight;
  revealEls.forEach((el) => {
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

/* ---------- Кнопки «Узнать подробности» подставляют авто в форму ---------- */
document.querySelectorAll(".car-card__cta[data-car]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const queryField = document.getElementById("f-query");
    const car = btn.dataset.car;
    if (!queryField.value.includes(car)) {
      queryField.value = `Интересует: ${car}${queryField.value ? ". " + queryField.value : ""}`;
    }
  });
});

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

  // honeypot: если заполнено — это бот, тихо игнорируем
  if (honeypot.value) {
    successBox.hidden = false;
    form.reset();
    return;
  }

  const data = {
    name: nameInput.value.trim(),
    phone: phoneInput.value.trim(),
    query: queryInput.value.trim() || "—",
    page: location.href,
    date: new Date().toLocaleString("ru-RU", { timeZone: "Europe/Moscow" }),
  };

  setLoading(true);

  try {
    if (!TELEGRAM.botToken || !TELEGRAM.chatId) {
      throw { notConfigured: true };
    }

    const text =
      "🚗 <b>Новая заявка с сайта PZ51</b>\n\n" +
      `👤 Имя: <b>${escapeHtml(data.name)}</b>\n` +
      `📱 Телефон: <b>${escapeHtml(data.phone)}</b>\n` +
      `🔎 Запрос: ${escapeHtml(data.query)}\n` +
      `🕓 ${escapeHtml(data.date)}\n` +
      `🔗 ${escapeHtml(data.page)}`;

    const res = await fetch(`https://api.telegram.org/bot${TELEGRAM.botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: TELEGRAM.chatId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });

    const json = await res.json();
    if (!res.ok || !json.ok) {
      console.error("Telegram API error:", json);
      throw new Error("telegram");
    }

    successBox.hidden = false;
    form.reset();
  } catch (err) {
    const titleEl = errorBox.querySelector("strong");
    const textEl = errorBox.querySelector("p");
    if (err && err.notConfigured) {
      titleEl.textContent = "Уведомления ещё не настроены";
      textEl.textContent =
        "Заявка не отправлена: в файле js/script.js нужно вписать токен бота и chat_id (инструкция в README.md). А пока свяжитесь с нами напрямую:";
      console.warn("TELEGRAM.botToken и TELEGRAM.chatId не заполнены в js/script.js");
    } else {
      titleEl.textContent = "Не получилось отправить заявку";
      textEl.textContent = "Проверьте интернет и попробуйте ещё раз, или напишите нам напрямую:";
    }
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
