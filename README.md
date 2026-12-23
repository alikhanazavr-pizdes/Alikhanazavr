# Kino Light

Кино кадрынан жарықтың ең ықтимал қойылымын шығаратын сайт: шамдардың орны, түсі, гелі, қуаты, қою реті және AI құралына арналған промпт.
Тілдері: қазақша, орысша.

## Компьютерде іске қосу

[Node.js](https://nodejs.org) 22 не одан жаңа нұсқасы керек.

```bash
npm install
```

```bash
npm run dev
```

Сосын браузерде http://localhost:3000 ашыңыз. Ешқандай кілт керек емес: бұл күйде сайт дайын мысал жауап береді,
ал деректер бағдарлама жабылғанша ғана сақталады.

Нақты талдау үшін `.env.example` файлын `.env.local` деп көшіріп, `AI_PROVIDER=gemini` және `GEMINI_API_KEY` мәнін толтырыңыз.
`.env.local` GitHub-қа жіберілмейді.

## Терминалдағы құрал

```bash
npm run try -- kadr.jpg
```

Нәтиже `out/<кадр аты>/` папкасына түседі. Баптаулары: `npm run try -- --help`.

## Тексеру

```bash
npm test
```

```bash
npm run e2e
```

```bash
npm run test:db
```

AI сапасын өлшеу: папкаға кадрлар мен `manifest.json` салыңыз (үлгісі `scripts/eval.ts` басында). Әр кадр бір ақылы талдау болып есептеледі.

```bash
npm run eval -- papka
```

## Сайтты орналастыру

- **Supabase.** `supabase/migrations/` файлдарын ретімен, сосын `supabase/schedule.sql` орындалады; `supabase/functions/` ішіндегі екі функция «JWT тексерусіз» орнатылады. `private.settings` кестесіне `job_secret_sha256` кілтімен `JOB_SECRET` мәнінің SHA-256 хеші жазылады.
- **Netlify.** Керек айнымалылар `.env.example` ішінде сипатталған.
- `DAILY_ANALYSIS_LIMIT`: бір адамның күндік лимиті. `MONTHLY_TOTAL_LIMIT`: бүкіл сайттың айлық лимиті, AI шығынын шектейді.

Тәсіл карточкасы сайтта `techniques` кестесінде `status` мәні `verified` болғанда ғана көрінеді.
