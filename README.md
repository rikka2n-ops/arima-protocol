# ARIMA PROTOCOL

Полный комплект проекта: адаптивный PWA-сайт, Windows Electron-приложение, аккаунты и синхронизация через Supabase.

## Развертывание

Откройте [DEPLOYMENT.md](DEPLOYMENT.md) — там описаны Cloudflare Pages, адреса Supabase Auth и выпуск Windows-обновлений.

## Папки

- `mobile/` — сайт для компьютера и телефона;
- `electron-build/` — Windows-сборка и автообновления;
- `.github/workflows/` — автоматическая сборка релизов;
- `SUPABASE_SETUP.md` и `UPDATES_SETUP.md` — подробные инструкции.

В код не включены Supabase Secret key, пароль базы или SMTP-токены.
