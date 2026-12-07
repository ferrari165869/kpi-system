# Ажилтны ажлын гүйцэтгэлийг үнэлэх аналитик систем

Дипломын ажлын систем. Борлуулалтын салбарын ажилтны KPI, нийт оноо, түвшин, чиг хандлагыг тооцоолж харуулна.

- **Frontend:** React, TypeScript, Vite, Recharts
- **Backend:** Node.js, Express, Prisma ORM, JWT, bcrypt
- **Мэдээллийн сан:** MySQL (13 хүснэгт)
- **Тест:** Jest (тооцооллын 42 тест) ба `npm run smoke` (80 шалгалтын бүтэн сценари)

## Бүтэц

```
KPI/
├─ docker-compose.yml        MySQL + backend + frontend (Nginx)
├─ backend/
│  ├─ prisma/                schema.prisma (13 хүснэгт), seed.ts
│  ├─ src/
│  │  ├─ services/           scoring.ts (оноо тооцоолол), импорт, analytics
│  │  ├─ routes/             REST API
│  │  └─ middleware/         JWT, эрх (RBAC), алдааны боловсруулалт
│  └─ scripts/smoke.mjs      бүтэн сценарийн шалгалт
└─ frontend/src/             pages/ (9 хуудас), ui.tsx, styles.css
```

## Ажиллуулах (өөрийн компьютер дээр)

Урьдчилсан нөхцөл: Node.js 20+, MySQL сервер (MySQL Workbench-ийн сервер), `kpi_db` өгөгдлийн сан.

```sql
CREATE DATABASE kpi_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

**Backend** (`KPI\backend` дотор):

```powershell
copy .env.example .env     # дараа нь .env-д DATABASE_URL, JWT_SECRET-ээ бөглө
npm install
npx prisma migrate dev --name init   # анх удаа. Хүснэгт үүсгэнэ
npm run db:seed                      # туршилтын өгөгдөл ба 3 сарын оноо
npm run dev                          # http://localhost:3000/api/health
```

`.env` дотор дараах мөрүүд байх ёстой:

```
DATABASE_URL="mysql://root:НУУЦ_ҮГ@localhost:3306/kpi_db"
JWT_SECRET="урт санамсаргүй тэмдэгт"
INTEGRATION_API_KEY="dev-integration-key-change-me"
```

**Frontend** (`KPI\frontend` дотор, өөр терминал):

```powershell
npm install
npm run dev                          # http://localhost:5173
```

Хөтөч дээр http://localhost:5173 нээж нэвтэрнэ. `/api` хүсэлтүүд backend (3000) руу автоматаар дамжина.

## Туршилтын хэрэглэгчид

| Нэвтрэх нэр | Нууц үг | Эрх |
|---|---|---|
| admin | Admin123! | ADMIN: бүх тохиргоо, бүртгэл |
| manager | Manager123! | MANAGER: өөрийн баг |
| bold, saraa, tulga, nomin, ganaa | Employee123! | EMPLOYEE: зөвхөн өөрийн оноо |

Болдын 2026 оны 10-р сарын оноо тайлангийн 3.4 хэсгийн жишээ (**87.9**, «Сайн»). Ганаа шинэ ажилтан тул 8-р сард оноогүй.

## Хэрэглэгчийн урсгал

1. **Менежер** «Өгөгдөл оруулах» хэсэгт сар, ажилтнаа сонгоод зорилт, бодит утга, ирц/сахилгын үнэлгээг оруулж «Хадгалаад оноо тооцоолох» дарна. Олон мөрийг «Импорт» хэсгээр CSV/XLSX файлаар оруулна.
2. **Тойм** хуудас баг, ажилтан бүрийн оноог «оноон туузаар» харуулна: туузны хэсэг бүр нь Balanced Scorecard-ын өнцгөөс авсан жигнэсэн оноо, тасархай шугамууд нь түвшний босго.
3. Ажилтны хуудас нь KPI бүрийн зорилт, бодит, биелэлт, жин, оноог задлан харуулж, чиг хандлагыг зурна.
4. **Админ** «Тохиргоо» хэсэгт KPI, албан тушаалын жин (нийлбэр 100% биш бол хадгалахгүй), үнэлгээний түвшинг өөрчилнө. Өөрчлөлт бүр «Үйлдлийн бүртгэл»-д хадгалагдана.
5. «Тайлан» хуудсаас Excel татах эсвэл «PDF болгох» (хэвлэх цонхонд «PDF болгон хадгалах») сонгоно.

## Оноо тооцоолох дүрэм

- Биелэлт = бодит ÷ зорилт × 100. Урвуу KPI (жишээ нь борлуулалтын мөчлөгийн урт) = зорилт ÷ бодит × 100.
- Биелэлт 0 болон дээд хязгаарын (анхдагч 120%) хооронд хязгаарлагдана.
- Нийт оноо = Σ (биелэлт × жин). Албан тушаал бүрийн жингийн нийлбэр 100%.
- Түвшин: 90+ Маш сайн, 75+ Сайн, 60+ Хангалттай, түүнээс доош Сайжруулах шаардлагатай (тохиргоонд өөрчилнө).
- Зорилт эсвэл бодит утга дутуу ажилтны оноо тооцогдохгүй, юу дутууг харуулна.

## API (товч)

Бүх хаяг `/api` дор, `Authorization: Bearer <token>` шаардлагатай (нэвтрэх болон integrations-оос бусад).

| Хаяг | Эрх | Зорилго |
|---|---|---|
| POST /auth/login, GET /auth/me, POST /auth/change-password | бүгд | нэвтрэлт |
| /departments, /positions, /kpis, /employees | унших: бүгд, засах: ADMIN | байгууллагын бүтэц, KPI |
| PUT /positions/:id/kpis | ADMIN | KPI-ийн жин (нийлбэр 100%) |
| /targets, /actuals | ADMIN, MANAGER (өөрийн баг) | зорилт, бодит утга |
| PUT /quality-ratings | ADMIN, MANAGER | чанарын (менежерийн) үнэлгээ, 0–100 |
| POST /imports, GET /imports/template | ADMIN, MANAGER | CSV/XLSX импорт |
| POST /integrations/actuals | `x-api-key` | гадаад системээс бодит утга хүлээн авах |
| POST /scores/calculate, GET /scores, /scores/:employeeId/:period, /scores/report | тооцоолох: ADMIN, MANAGER | оноо |
| /rating-levels | унших: бүгд, засах: ADMIN | үнэлгээний түвшин |
| GET /analytics/dashboard, /analytics/alerts | бүгд (эрхийн хүрээнд) | тойм, анхааруулга |
| GET /export/scores.xlsx | бүгд (эрхийн хүрээнд) | Excel тайлан |
| GET /audit-logs | ADMIN | үйлдлийн бүртгэл |

## Шалгалт

```powershell
cd backend
npm test            # 42 нэгж тест (оноо тооцоолол, импортын шалгалт, dashboard)
npm run smoke       # сервер асаалттай үед: 80 шалгалттай бүтэн сценари
npm run db:seed     # smoke өгөгдлийг өөрчилдөг тул дараа нь анхны төлөвт буцаана
```

## Docker Compose (байршуулалт)

Docker Desktop ажиллаж байхад `KPI` хавтас дотор:

```powershell
docker compose up -d --build
docker compose exec backend npm run db:seed    # анхны өгөгдөл (зөвхөн эхний удаа)
```

Хөтөч дээр http://localhost:8080 нээнэ. `JWT_SECRET`, `DB_ROOT_PASSWORD`, `INTEGRATION_API_KEY`-г `KPI` хавтас дахь `.env` файлаар өөрчилж болно. Docker-ыг ашиглахаасаа өмнө өөрийн компьютер дээрх MySQL-тэй port зөрчихгүй (compose нь MySQL-ийг гадагш нээдэггүй).

## Анхаарах зүйл

- Энэ хавтас OneDrive дотор байвал `node_modules` синк хийж удаашруулна. `C:\dev\KPI` руу зөөх нь зөв.
- `backend/.env` нь нууц мэдээлэлтэй тул Git-д орохгүй.
- Тайланд 3.4 хэсгийн жишээ нийт оноо 88.0 гэж бичсэн боловч 32.2 + 12 + 13.2 + 7.5 + 13.5 + 9.5 = **87.9**. Систем 87.9 гаргана.
