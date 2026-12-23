# Alikhanazavr

Кино кадрынан жарықтың ең ықтимал қойылымын шығаратын құрал. Қазір 0-кезең: терминалда жұмыс істейді.

## Іске қосу

[Node.js](https://nodejs.org) 22 не одан жаңа нұсқасы керек.

```bash
npm install
```

`.env.example` файлын `.env.local` деп көшіріп, `AI_PROVIDER=gemini` және `GEMINI_API_KEY` мәнін толтырыңыз.
`.env.local` GitHub-қа жіберілмейді. Кілт жоқ болса, құрал дайын мысал жауап береді.

```bash
npm run try -- kadr.jpg
```

Нәтиже `out/<кадр аты>/` папкасына түседі: `plan.txt`, `diagram.svg`, `result.json`.
Қосымша баптаулар: `npm run try -- --help`.
