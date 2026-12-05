# Security report

- Цель: https://pz51-bot.dimokayt.workers.dev/
- Дата: 2026-12-05T18:59:44.482Z
- Проверено автоматически: GET /, security headers, cookies, CORS, http->https, external scripts, forms, html, exposed files, error pages, robots.txt
- Сводка: critical=4 high=4 medium=9 low=4

| ID | Severity | Проблема | Где | Доказательство | Как чинить | Статус |
|---|---|---|---|---|---|---|
| SEC-EXPOSED--env | critical | Открыт .env | https://pz51-bot.dimokayt.workers.dev/.env | 200, 17 байт | Закрой файл на уровне сервера/роутинга. | open |
| SEC-EXPOSED--env-local | critical | Открыт .env.local | https://pz51-bot.dimokayt.workers.dev/.env.local | 200, 17 байт | Закрой файл на уровне сервера/роутинга. | open |
| SEC-EXPOSED--git-config | critical | Открыт .git/config | https://pz51-bot.dimokayt.workers.dev/.git/config | 200, 17 байт | Закрой файл на уровне сервера/роутинга. | open |
| SEC-EXPOSED--git-HEAD | critical | Открыт .git | https://pz51-bot.dimokayt.workers.dev/.git/HEAD | 200, 17 байт | Закрой файл на уровне сервера/роутинга. | open |
| SEC-EXPOSED-backup-zip | high | Открыт backup.zip | https://pz51-bot.dimokayt.workers.dev/backup.zip | 200, 17 байт | Закрой файл на уровне сервера/роутинга. | open |
| SEC-EXPOSED-db-sql | high | Открыт дамп БД | https://pz51-bot.dimokayt.workers.dev/db.sql | 200, 17 байт | Закрой файл на уровне сервера/роутинга. | open |
| SEC-EXPOSED-phpinfo-php | high | Открыт phpinfo | https://pz51-bot.dimokayt.workers.dev/phpinfo.php | 200, 17 байт | Закрой файл на уровне сервера/роутинга. | open |
| SEC-H-content-security-policy | high | Нет CSP | https://pz51-bot.dimokayt.workers.dev/ | header "content-security-policy" отсутствует | Добавь Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-…' | open |
| SEC-CLICKJACK | medium | Нет защиты от clickjacking | https://pz51-bot.dimokayt.workers.dev/ | нет X-Frame-Options и frame-ancestors | X-Frame-Options: DENY или frame-ancestors 'none' | open |
| SEC-EXPOSED--vscode-settings-json | medium | Открыт .vscode/settings.json | https://pz51-bot.dimokayt.workers.dev/.vscode/settings.json | 200, 17 байт | Закрой файл на уровне сервера/роутинга. | open |
| SEC-EXPOSED-config-json | medium | Открыт config.json | https://pz51-bot.dimokayt.workers.dev/config.json | 200, 17 байт | Закрой файл на уровне сервера/роутинга. | open |
| SEC-EXPOSED-package-json | medium | Открыт package.json | https://pz51-bot.dimokayt.workers.dev/package.json | 200, 17 байт | Закрой файл на уровне сервера/роутинга. | open |
| SEC-EXPOSED-package-lock-json | medium | Открыт package-lock.json | https://pz51-bot.dimokayt.workers.dev/package-lock.json | 200, 17 байт | Закрой файл на уровне сервера/роутинга. | open |
| SEC-EXPOSED-server-status | medium | Открыт server-status | https://pz51-bot.dimokayt.workers.dev/server-status | 200, 17 байт | Закрой файл на уровне сервера/роутинга. | open |
| SEC-EXPOSED-swagger-json | medium | Открыт swagger.json | https://pz51-bot.dimokayt.workers.dev/swagger.json | 200, 17 байт | Закрой файл на уровне сервера/роутинга. | open |
| SEC-H-strict-transport-security | medium | Нет HSTS | https://pz51-bot.dimokayt.workers.dev/ | header "strict-transport-security" отсутствует | Strict-Transport-Security: max-age=31536000; includeSubDomains | open |
| SEC-HTTPS | medium | HTTP не редиректит на HTTPS | http://pz51-bot.dimokayt.workers.dev | status 200, location "" | 301 на https + HSTS. | open |
| SEC-EXPOSED--DS_Store | low | Открыт .DS_Store | https://pz51-bot.dimokayt.workers.dev/.DS_Store | 200, 17 байт | Закрой файл на уровне сервера/роутинга. | open |
| SEC-H-permissions-policy | low | Нет Permissions-Policy | https://pz51-bot.dimokayt.workers.dev/ | header "permissions-policy" отсутствует | Permissions-Policy: camera=(), microphone=(), geolocation=() | open |
| SEC-H-referrer-policy | low | Нет Referrer-Policy | https://pz51-bot.dimokayt.workers.dev/ | header "referrer-policy" отсутствует | Referrer-Policy: strict-origin-when-cross-origin | open |
| SEC-H-x-content-type-options | low | Нет nosniff | https://pz51-bot.dimokayt.workers.dev/ | header "x-content-type-options" отсутствует | X-Content-Type-Options: nosniff | open |
