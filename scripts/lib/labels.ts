import type { Language } from "../../src/lib/ai/prompts";
import type { AiResult, AiSource } from "../../src/lib/lighting/schema";

type Labels = {
  role: Record<AiSource["role"], string>;
  grip: Record<AiResult["grip"][number]["type"], string>;
  confidence: Record<AiSource["confidence"], string>;
  side: { camera: string; behind: string; left: string; right: string };
  columns: [string, string, string, string, string, string, string, string];
  subject: string;
  camera: string;
  stop: string;
  noGel: string;
  metres: string;
  height: string;
  disclaimer: string;
  meter: string;
  modifierNote: string;
  sections: {
    scene: string; steps: string; check: string; evidence: string; unsure: string;
    safety: string; grading: string; prompt: string; warnings: string; grip: string; budget: string;
  };
  mock: string;
  unreadable: string;
  usage: string;
  seconds: string;
  tokens: string;
  priceUnknown: string;
  warning: Record<string, string>;
};

export const LABELS: Record<Language, Labels> = {
  kk: {
    role: { key: "Негізгі", fill: "Толтырушы", rim: "Контур", background: "Фон", practical: "Кадрдағы шам", ambient: "Жалпы жарық" },
    grip: { flag: "Флаг", reflector: "Рефлектор", diffusion: "Диффузия", bounce: "Шағылдырғыш", curtain: "Перде" },
    confidence: { high: "жоғары", medium: "орташа", low: "төмен" },
    side: { camera: "камера жақта", behind: "артта", left: "сол жақ", right: "оң жақ" },
    columns: ["№", "Рөлі", "Шам", "Орны", "Кельвин", "Гель", "Қуаты", "Сенімділік"],
    subject: "Актер",
    camera: "Камера",
    stop: "стоп",
    noGel: "керек емес",
    metres: "м",
    height: "биіктігі",
    disclaimer: "Бұл — кадр бойынша болжамды қойылым. Фильмнің нақты схемасы басқа болуы мүмкін.",
    meter: "Экспонометрмен не false color арқылы тексеріңіз.",
    modifierNote: "Модификатор жұтатын жарық шамамен алынған.",
    sections: {
      scene: "Көрініс", steps: "Қою реті", check: "Тексеру", evidence: "Дәлелдер", unsure: "Белгісіз жерлер",
      safety: "Қауіпсіздік", grading: "Түс өңдеу", prompt: "AI промпт", warnings: "Ескертулер", grip: "Қосымша құрал", budget: "Арзан балама",
    },
    mock: "СЫНАҚ РЕЖИМІ: бұл дайын мысал жауап, сіздің кадрыңыз талданған жоқ.",
    unreadable: "Бұл кадрдан жарықты анықтау мүмкін болмады.",
    usage: "Уақыты мен құны",
    seconds: "с",
    tokens: "токен (кіріс/шығыс)",
    priceUnknown: "құны белгісіз",
    warning: {
      cct_clamped: "түс температурасы шектен шықты, ең жақын мән алынды",
      fixture_cct_unknown: "шамның өз түсі белгісіз, гель есептелмеді",
      assumed_bicolor: "шам 2700–6500K аралығында реттеледі деп алынды",
      gel_residual: "бір гель толық жетпейді, қалған айырма (mired):",
      gel_loss: "гель жарықтың бір бөлігін жұтады, диммерді соған қарай көтеріңіз",
      modifier_unknown: "модификатор танылмады, жарықтың жартысы өтеді деп алынды",
      underpowered: "бұл шамның қуаты жетпейді",
      dimmed_shift: "бәсеңдегенде түсі мақсаттан ауытқиды, шамамен (K):",
    },
  },
  ru: {
    role: { key: "Рисующий", fill: "Заполняющий", rim: "Контровой", background: "Фоновый", practical: "Лампа в кадре", ambient: "Общий свет" },
    grip: { flag: "Флаг", reflector: "Отражатель", diffusion: "Диффузия", bounce: "Отскок", curtain: "Штора" },
    confidence: { high: "высокая", medium: "средняя", low: "низкая" },
    side: { camera: "со стороны камеры", behind: "сзади", left: "слева", right: "справа" },
    columns: ["№", "Роль", "Прибор", "Место", "Кельвины", "Гель", "Мощность", "Уверенность"],
    subject: "Актёр",
    camera: "Камера",
    stop: "стоп",
    noGel: "не нужен",
    metres: "м",
    height: "высота",
    disclaimer: "Это предполагаемая постановка по кадру. Реальная схема фильма может быть другой.",
    meter: "Проверьте экспонометром или через false color.",
    modifierNote: "Потери света на модификаторе приблизительные.",
    sections: {
      scene: "Сцена", steps: "Порядок установки", check: "Проверка", evidence: "Наблюдения", unsure: "Неясные места",
      safety: "Безопасность", grading: "Цветокоррекция", prompt: "AI-промпт", warnings: "Предупреждения", grip: "Дополнительно", budget: "Дешёвая замена",
    },
    mock: "ТЕСТОВЫЙ РЕЖИМ: это готовый пример, ваш кадр не анализировался.",
    unreadable: "По этому кадру не удалось определить свет.",
    usage: "Время и стоимость",
    seconds: "с",
    tokens: "токены (вход/выход)",
    priceUnknown: "стоимость неизвестна",
    warning: {
      cct_clamped: "цветовая температура вышла за предел, взято ближайшее значение",
      fixture_cct_unknown: "собственный цвет прибора неизвестен, гель не рассчитан",
      assumed_bicolor: "принято, что прибор регулируется в пределах 2700–6500K",
      gel_residual: "одного геля не хватает, остаток (mired):",
      gel_loss: "гель поглощает часть света, поднимите диммер",
      modifier_unknown: "модификатор не распознан, принята потеря половины света",
      underpowered: "мощности этого прибора не хватает",
      dimmed_shift: "при диммировании цвет уходит от цели, примерно (K):",
    },
  },
};

export function warningText(warning: string, labels: Labels): string {
  const [code = "", value] = warning.split(":");
  const text = labels.warning[code] ?? code;
  return value ? `${text} ${value}` : text;
}
