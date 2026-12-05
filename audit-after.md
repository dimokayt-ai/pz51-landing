# Security report

- Цель: https://dimokayt-ai.github.io/pz51-landing/
- Дата: 2026-12-05T21:36:08.021Z
- Проверено автоматически: GET /pz51-landing/, security headers, cookies, CORS, http->https, external scripts, forms, html, exposed files, error pages, robots.txt
- Сводка: high=1 medium=1 low=4 info=1

| ID | Severity | Проблема | Где | Доказательство | Как чинить | Статус |
|---|---|---|---|---|---|---|
| SEC-H-content-security-policy | high | Нет CSP | https://dimokayt-ai.github.io/pz51-landing/ | header "content-security-policy" отсутствует | Добавь Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-…' | open |
| SEC-CLICKJACK | medium | Нет защиты от clickjacking | https://dimokayt-ai.github.io/pz51-landing/ | нет X-Frame-Options и frame-ancestors | X-Frame-Options: DENY или frame-ancestors 'none' | open |
| SEC-CORS-STAR | low | CORS открыт для всех | https://dimokayt-ai.github.io/pz51-landing/ | ACAO: * | Если API с данными — ограничь origin. | open |
| SEC-H-permissions-policy | low | Нет Permissions-Policy | https://dimokayt-ai.github.io/pz51-landing/ | header "permissions-policy" отсутствует | Permissions-Policy: camera=(), microphone=(), geolocation=() | open |
| SEC-H-referrer-policy | low | Нет Referrer-Policy | https://dimokayt-ai.github.io/pz51-landing/ | header "referrer-policy" отсутствует | Referrer-Policy: strict-origin-when-cross-origin | open |
| SEC-H-x-content-type-options | low | Нет nosniff | https://dimokayt-ai.github.io/pz51-landing/ | header "x-content-type-options" отсутствует | X-Content-Type-Options: nosniff | open |
| SEC-INLINE | info | Инлайновые скрипты | https://dimokayt-ai.github.io/pz51-landing/ | 2 шт. | Для строгого CSP понадобятся nonce/hash. | open |
