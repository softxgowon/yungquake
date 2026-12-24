# YungQuake

веб-приложение отслеживания сейсмической активности. 

стек: Angular (RxJS, NgRx, Signal Store, Material), Leaflet, Scala 3 (http4s, doobie, cats-effect), PostgreSQL + PostGIS, Tailwind, Docker, nginx. Тесты: munit (сервер) и vitest (клиент).

## структура

```
apps/
  client/           angular: страницы, сторы, карта на Leaflet, vitest
  server/           scala: Api, DoobieRepo, очередь и воркер, миграции, munit
docker-compose.yml  postgis, api (scala), nginx
```

## разделы приложения

- **карта** (главная): настоящая карта мира с масштабированием (колесо мыши, кнопки +/−), дорогами, границами, названиями городов и контурами зданий при сильном приближении. поверх неё живые данные USGS за неделю (обновляются раз в минуту, новые толчки расходятся волнами), сейсмограф, Pet Sentinel, Resilience Score и Echo.
- **архив за 80 лет**: каталог USGS с 1946 года. поиск места с подсказками при вводе (геокодер OpenStreetMap Nominatim), готовые регионы, период, порог магнитуды, область, выделенная мышью с удержанием Shift. для города показываются события в радиусе 100–1000 км.
- **проигрыватель**: добавьте любое землетрясение каталога USGS с 1946 года (по месту, годам и магнитуде или кнопкой «воспроизвести в проигрывателе» в архиве) и запустите воспроизведение: волны P и S расходятся от эпицентра в ускоренном времени. пока воспроизведение не запущено, волн на карте нет.
- **земная кора 3D**: схема разлома с анимацией накопления напряжения, разрыва, волн и последствий.
- **факты и последствия**: справочник по причинам, волнам, шкалам, последствиям и поведению при землетрясении. 

карта, архив и поиск берут данные из интернета: плитки OpenStreetMap (на странице затемнены фильтром), каталог USGS и геокодер Nominatim. ключи не нужны, но у этих сервисов есть условия использования: для учебного и демонстрационного проекта этого достаточно, а для публичного нагруженного сайта нужны собственные или платные тайлы (адрес плиток задаётся константой `TILES` в `apps/client/src/app/map/map.component.ts`). подписи на плитках даны на языке каждой страны.

## что понадобится

- Docker (для PostGIS)
- JDK 21 и sbt 1.10+
- Node.js 22+ и npm

## запуск через bash (Linux, macOS, WSL, Git Bash)

```bash
docker compose up -d db

cd apps/server
sbt run                     # http://localhost:8090

cd apps/client
npm install
npm start                   # http://localhost:4200
```

сервер и клиент запускаются в разных терминалах. Миграции и демо-данные применяются при старте сервера.

тесты:

```bash
cd apps/server && sbt test
cd apps/client && npm test
```

## запуск через PowerShell (Windows)

```powershell
docker compose up -d db

cd apps/server
sbt run                     # http://localhost:8090

cd apps/client
npm install
npm start                   # http://localhost:4200
```

тесты:

```powershell
cd apps/server; sbt test
cd apps/client; npm test
```

## настройки сервера (переменные окружения)

| переменная | по умолчанию |
|---|---|
| `JDBC_URL` | `jdbc:postgresql://localhost:5432/yungquake` |
| `DB_USER`, `DB_PASSWORD` | `postgres`, `yungquake` |
| `PORT` | `8080` |
| `MEDIA_DIR` | `media` |
| `SEED` | `true` (добавляет два демо-землетрясения) |
| `ADMIN_TOKEN` | не задан: создание событий выключено |

## как посмотреть, что работает

- **живой толчок:** запустите сервер с `ADMIN_TOKEN` и отправьте событие, воркер разошлёт его по WebSocket.
  ```bash
  curl -X POST http://localhost:8080/api/v1/seismic_events -H 'X-Admin-Token: dev-token' -H 'Content-Type: application/json' -d '{"magnitude":6.5,"lat":59.43,"lng":24.75}'
  ```
  ```powershell
  Invoke-RestMethod -Method Post http://localhost:8080/api/v1/seismic_events -Headers @{ 'X-Admin-Token' = 'dev-token' } -ContentType 'application/json' -Body '{"magnitude":6.5,"lat":59.43,"lng":24.75}'
  ```
- **сейсмограф:** на телефоне (по HTTPS) показывает реальные вибрации. На компьютере акселерометра нет, поэтому включается демо-сигнал с кнопкой «имитировать толчок».
- **pet Sentinel, Echo:** нужна разрешённая геолокация в браузере.

## полный стек в Docker (не проверялся)

```bash
docker compose up --build
```

приложение откроется на http://localhost:8090. в compose задан `ADMIN_TOKEN=dev-token`. 
