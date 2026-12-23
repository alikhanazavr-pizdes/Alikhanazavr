

type Text = { kk: string; ru: string } | null;

export type TechniqueCard = {
  id: string;
  name_kk: string;
  name_ru: string;
  credited_to: Text;
  role: Text;
  source_url: string | null;
  visual_signs: Text;
  setup: Text;
  kelvin_note: Text;
  contrast_note: Text;
  equipment: Text;
  budget_version: Text;
  safety_note: Text;
  status: "draft" | "verified";
  verified_by: string | null;
};

const DP = { kk: "оператор", ru: "оператор" };
const GAFFER = { kk: "гафер", ru: "гафер" };
const same = (name: string) => ({ kk: name, ru: name });

/** null means "TODO: гафер": the fact is not in SPEC section 10 and must not be invented. */
const card = (c: Pick<TechniqueCard, "id" | "name_kk" | "name_ru"> & Partial<TechniqueCard>): TechniqueCard => ({
  credited_to: null,
  role: null,
  source_url: null,
  visual_signs: null,
  setup: null,
  kelvin_note: null,
  contrast_note: null,
  equipment: null,
  budget_version: null,
  safety_note: null,
  status: "draft",
  verified_by: null,
  ...c,
});

/** Seed data. After seeding the database is the source of truth, so `status` is edited there. */
export const TECHNIQUE_CARDS: readonly TechniqueCard[] = [
  card({
    id: "cove-light", name_kk: "Доғалы муслин жарығы", name_ru: "Свет дугой через муслин (cove light)",
    credited_to: { kk: "Роджер Дикинс", ru: "Роджер Дикинс" }, role: DP,
    source_url: "https://www.premiumbeat.com/blog/recreating-roger-deakins-cove-light",
    setup: {
      kk: "Ағартылмаған муслин актерді жартылай шеңбермен орайды, ал бірнеше шағын шам сол матаға бағытталады.",
      ru: "Неотбелённый муслин огибает актёра полукругом, а несколько небольших приборов светят в эту ткань.",
    },
  }),
  card({
    id: "hot-top-bounce", name_kk: "Жоғарыдан қатты жарық, төменнен шағылу", name_ru: "Жёсткий верхний свет с отскоком",
    credited_to: { kk: "Роберт Ричардсон", ru: "Роберт Ричардсон" }, role: DP,
    source_url: "https://wolfcrow.com/understanding-the-cinematography-of-robert-richardson/",
    setup: {
      kk: "Қатты шам төбеден тік түседі, ал бетті сол жарықтың шағылысқаны толтырады.",
      ru: "Жёсткий прибор светит отвесно сверху, а лицо заполняет отражённый от поверхности свет.",
    },
  }),
  card({
    id: "top-light", name_kk: "Төбе жарығы", name_ru: "Верхний свет",
    credited_to: { kk: "Гордон Уиллис", ru: "Гордон Уиллис" }, role: DP,
    source_url: "https://www.sbs.com.au/whats-on/article/a-tribute-to-gordon-willis-master-of-light-and-dark/lcmd8udmb",
    visual_signs: { kk: "Жарық төбеден түседі, интерьердің көп бөлігі қараңғы қалады.", ru: "Свет падает сверху, большая часть интерьера остаётся тёмной." },
  }),
  card({
    id: "natural-negative-fill", name_kk: "Күн артта, бір жағы қара мата", name_ru: "Солнце сзади и чёрная ткань сбоку",
    credited_to: { kk: "Эммануэль Любецки", ru: "Эммануэль Любецки" }, role: DP,
    source_url: "https://www.premiumbeat.com/blog/cinematography-insights-emmanuel-lubezki",
    setup: {
      kk: "Күн актердің артында тұрады, ал бір жақ қара матамен көлеңкеленеді.",
      ru: "Солнце стоит за актёром, а одну сторону притеняют чёрной тканью.",
    },
  }),
  card({
    id: "unified-warm-dim", name_kk: "Біркелкі жылы, бәсең жарық", name_ru: "Единый тёплый приглушённый свет",
    credited_to: { kk: "Дэвид Смит", ru: "Дэвид Смит" }, role: GAFFER,
    source_url: "https://theasc.com/post/the-film-book/lighting-spectre/",
    setup: {
      kk: "Барлық шам диммермен не гельмен бір жылы түске келтіріледі.",
      ru: "Все приборы диммером или гелем приводят к одному тёплому цвету.",
    },
    kelvin_note: same("≈2600K"),
  }),
  card({
    id: "reflector-system", name_kk: "Рефлекторлар жүйесі", name_ru: "Система отражателей",
    credited_to: { kk: "Каролина Шмидтхольштейн", ru: "Каролина Шмидтхольштейн" }, role: GAFFER,
    source_url: "https://britishcinematographer.co.uk/supplement_posts/reflective-lighting/",
    setup: {
      kk: "Жарықты әртүрлі рефлекторлар бағыттайды, күші де солар арқылы реттеледі.",
      ru: "Свет направляют разными отражателями, ими же регулируют его силу.",
    },
  }),
  card({
    id: "rembrandt", name_kk: "Рембрандт жарығы", name_ru: "Рембрандтовский свет",
    visual_signs: { kk: "Көлеңкелі бетте үшбұрыш жарық дақ бар.", ru: "На теневой щеке виден треугольник света." },
  }),
  card({
    id: "butterfly", name_kk: "Көбелек жарығы", name_ru: "Свет «бабочка»",
    visual_signs: { kk: "Мұрынның астында симметриялы көлеңке бар.", ru: "Под носом симметричная тень." },
  }),
  card({
    id: "split", name_kk: "Жартылай жарық", name_ru: "Разделённый свет (split)",
    visual_signs: { kk: "Беттің жартысы жарық, жартысы көлеңкеде.", ru: "Половина лица освещена, половина в тени." },
  }),
  card({
    id: "loop", name_kk: "Ілмек жарығы", name_ru: "Петлевой свет (loop)",
    visual_signs: { kk: "Мұрын көлеңкесі бетке қысқа түседі.", ru: "Тень от носа коротко ложится на щёку." },
  }),
  card({
    id: "book-light", name_kk: "Кітап жарығы", name_ru: "Свет «книжкой» (book light)",
    setup: { kk: "Жарық алдымен шағылады, содан кейін диффузиядан өтеді.", ru: "Свет сначала отражается, затем проходит через диффузию." },
  }),
  card({
    id: "silhouette", name_kk: "Силуэт", name_ru: "Силуэт",
    visual_signs: { kk: "Фон жарық, актер қараңғы.", ru: "Фон светлый, актёр тёмный." },
  }),
];


