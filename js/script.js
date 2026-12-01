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
