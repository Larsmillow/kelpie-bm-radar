const EXACT_SECTOR_MAP: Record<string, string> = {
  "Vertical SMB SaaS / AI Communications": "Локальный сервис",
  "Vertical SMB SaaS": "Салоны и барбершопы",
  "E-commerce AI Helpdesk": "Поддержка e-commerce",
  "E-Commerce SaaS / Customer Support": "Поддержка e-commerce",
  "Vertical SMB SaaS (Barbershops)": "Онлайн-запись и бьюти",
  "B2B Sales & Productivity SaaS": "Продажи и запись",
  "PLG Productivity SaaS": "Календари и запись",
  "Industrial & Facility B2B SaaS": "Обслуживание и ремонт",
  "Industrial Mobile SaaS (CMMS)": "Обслуживание и ремонт",
  "B2B Productivity & Sales Enablement": "Рабочее видео",
  "Async Video SaaS": "Рабочее видео",
  "AI Customer Service SaaS": "Чат-поддержка B2B",
  "B2B Customer Messaging & AI Support": "Чат-поддержка B2B",
  "Martech & E-Commerce SaaS": "Маркетинг e-commerce",
  "E-commerce Retention / Email & SMS SaaS": "Маркетинг e-commerce",
  "Generative AI / Media & Voice SaaS": "AI-аудио и голос",
  "Generative AI Voice & Audio SaaS": "AI-аудио и голос",
  "B2B Sales Tech / Revenue Intelligence": "Аналитика продаж",
  "Generative AI / Corporate L&D SaaS": "AI-видео и обучение",
  "Enterprise AI Video SaaS": "AI-видео и обучение",
  "AI Marketing SaaS": "AI-контент и маркетинг",
  "AI Marketing Content SaaS": "AI-контент и маркетинг",
  "Retail Martech SaaS": "SMS-маркетинг",
  "B2B FinOps / Procurement SaaS": "Контроль закупок",
  "B2B CFO Stack / Accounting SaaS": "Финансы и счета",
  "HR Tech B2B SaaS": "Найм персонала",
  "SaaS Infrastructure / Retention": "Биллинг и удержание",
  "Construction Tech SaaS": "Стройка и объекты",
  "Developer & Ops Tools SaaS": "Внутренние админки",
  "Security & Compliance SaaS": "Аудит безопасности",
  "Field Service Vertical SaaS": "Выездные бригады",
  "Creator & B2B Media Infrastructure": "Платные рассылки",
  "Fintech / Retail Brokerage": "Брокер и трейдинг",
  "Retail Brokerage / Trading": "Брокер и трейдинг",
  "Crypto / Event Derivatives": "Ставки и крипто",
  "Prediction Market / Crypto": "Ставки и крипто",
  "Financial Data & Charting SaaS": "Аналитика для трейдеров",
  "Trading Analytics SaaS": "Аналитика для трейдеров",
  "Fintech / Consumer Lending": "Рассрочка и кредиты",
  "Consumer Lending / BNPL": "Рассрочка и кредиты",
  "Insurtech": "Онлайн-страхование",
  "Insurtech / Digital Carrier": "Онлайн-страхование",
  "Fintech / Payments & Remittance": "Денежные переводы",
  "Cross-Border Payments / Remittance": "Денежные переводы",
  "HR Tech / Global Payroll & EOR": "Зарплаты и EOR",
  "Global EOR & Payroll": "Зарплаты и EOR",
  "Digital Health / Telemedicine": "Телемедицина (рецепты)",
  "Telehealth & Prescription Pharmacy": "Телемедицина (рецепты)",
  "IoT & Fleet Operations": "IoT-датчики и автопарки",
  "Industrial IoT Hardware + SaaS": "IoT-датчики и железо",
  "GovTech / Public Sector SaaS": "Госсектор (B2G)",
  "GovTech / B2G SaaS": "Госсектор (B2G)",
  "Digital Goods Ecommerce": "Разовые шаблоны",
  "Digital Goods One-Off Marketplace": "Разовые шаблоны",
  "Micro-M&A Marketplace": "Продажа бизнесов",
  "M&A Business Marketplace": "Продажа бизнесов",
  "Indie Micro-SaaS": "Микро-утилиты",
  "Micro-SaaS Site Builder": "Микро-конструктор",
  "CIS SuperApp / Fintech": "Финтех-экосистема (рынок СНГ)",
  "Финтех-экосистема (рынок СНГ)": "Финтех-экосистема (рынок СНГ)",
};

export function localizeSector(raw: string): string {
  if (!raw) return "B2B-сервис";
  const trimmed = raw.trim();
  if (EXACT_SECTOR_MAP[trimmed]) return EXACT_SECTOR_MAP[trimmed];
  if (/[а-яА-ЯёЁ]/.test(trimmed)) return trimmed;

  const low = trimmed.toLowerCase();
  if (/\b(human resources|hr|payroll|recruiting)\b/.test(low)) return "HR и кадры";
  if (/\b(fintech|payment|payments|banking|lending|insurtech)\b/.test(low)) return "Финтех и платежи";
  if (/\b(health|healthcare|telehealth|medical|medicine|telemedicine|pharma)\b/.test(low)) return "Медицина";
  if (/\b(voice|audio|speech)\b/.test(low)) return "AI-аудио и голос";
  if (/\b(video)\b/.test(low)) return "AI-видео и медиа";
  if (/\b(developer|devops|infra|api)\b/.test(low)) return "Инструменты разработчиков";
  if (/\b(security|compliance)\b/.test(low)) return "Безопасность";
  if (/\b(sales|crm)\b/.test(low)) return "Продажи и CRM";
  if (/\b(marketing|martech)\b/.test(low)) return "Маркетинг";
  if (/\b(commerce|ecommerce|retail)\b/.test(low)) return "E-commerce";
  if (/\b(analytics|data)\b/.test(low)) return "Аналитика данных";
  if (/\b(ai|machine learning|generative)\b/.test(low)) return "AI-сервис";
  if (/\b(b2b|saas)\b/.test(low)) return "Облачный B2B-сервис";
  return "Онлайн-сервис";
}

import { BusinessModelCard } from "@/types/radar";

export const HEURISTIC_DISCLAIMER =
  "Индекс запуска и диапазон дней — сравнительная эвристика на основе сложности MVP и цикла сделки, а не статистический прогноз. Итоговый срок зависит от канала продаж и платежной инфраструктуры (Stripe / приём оплат).";

export const AI_VERDICT_BADGE = "AI-анализ (требует проверки)";

export const K5_UNVERIFIED_NOTE =
  "Публичная оценка/ARR не подтверждены автоматически — требуется ручная проверка К5";

export type ModelTier = "Тир A" | "Тир B" | "Тир C";

export function getModelTier(score: number): ModelTier {
  if (score >= 78) return "Тир A";
  if (score >= 68) return "Тир B";
  return "Тир C";
}

export function formatValuationShort(raw: string): string {
  return (raw || "").split("(")[0].trim();
}

export function formatValuationWithYear(raw: string): string {
  const s = (raw || "").trim();
  if (!s) return "";
  if (/требуется ручная проверка/i.test(s)) return "Требуется ручная проверка К5";
  if (/аналог\s+к5:/i.test(s)) return s;
  const shortVal = s.split("(")[0].trim();
  const parenMatch = s.match(/\(([^)]+)\)/);
  if (!parenMatch) return shortVal;
  const inside = parenMatch[1];
  const roundMatch = inside.match(/раунд[^,;)]*?(20\d{2})/i);
  if (roundMatch) return `${shortVal} (раунд ${roundMatch[1]})`;
  const years = inside.match(/20\d{2}/g);
  const yearTag = years ? years[years.length - 1] : "";
  if (/M&A|сделк/i.test(inside) && yearTag) return `${shortVal} (M&A ${yearTag})`;
  if (/NYSE|NASDAQ/i.test(inside)) {
    return `${shortVal} (${inside.replace(/^публичная компания на\s+/i, "").trim()})`;
  }
  if (yearTag) return `${shortVal} (${yearTag})`;
  return shortVal;
}

export function buildRankReasonLine(model: {
  rankFromTop?: number | null;
  adjustedProbability90d: number;
  scoreBreakdown: BusinessModelCard["scoreBreakdown"];
  estimatedDaysRange: string;
  minBudgetUsd: number;
  requiresEnterpriseSales?: boolean;
}): string {
  const rank = model.rankFromTop ?? 1;
  const tier = getModelTier(model.adjustedProbability90d);
  const sb = model.scoreBreakdown;

  const candidates = [
    {
      ratio: (sb?.mvpSpeed ?? 0) / 25,
      phrase: "узкий MVP собирается без лишней архитектуры",
    },
    {
      ratio: (sb?.timeToFirstDollar ?? 0) / 25,
      phrase: `быстрый выход на 1-ю оплату (${model.estimatedDaysRange})`,
    },
    {
      ratio: (sb?.acquisitionEase ?? 0) / 20,
      phrase: "прямой доступ к ЛПР без долгих согласований",
    },
    {
      ratio: (sb?.lowComplianceFriction ?? 0) / 15,
      phrase: "не требуются финтех- или медлицензии на старте",
    },
    {
      ratio: (sb?.entryWindow ?? 0) / 15,
      phrase: "широкое ценовое окно клина против дорогих гигантов",
    },
  ].sort((a, b) => b.ratio - a.ratio);

  const topTwo = candidates.slice(0, 2).map((c) => c.phrase);
  return `№${rank} в рейтинге (${tier}), потому что ${topTwo[0]} и ${topTwo[1]}.`;
}

export function getConfidenceTierShort(confidence: number): "Высокая" | "Средняя" | "Низкая" {
  if (confidence >= 85) return "Высокая";
  if (confidence >= 70) return "Средняя";
  return "Низкая";
}

export function formatConfidenceTier(confidence: number): string {
  if (confidence >= 85) return "Высокая (≥85%)";
  if (confidence >= 70) return "Средняя (70–84%)";
  return "Низкая (<70%)";
}

export function getConfidenceTone(confidence: number): "pass" | "warn" | "fail" {
  if (confidence >= 85) return "pass";
  if (confidence >= 70) return "warn";
  return "fail";
}

export function getFalsificationTrigger(
  model: Pick<
    BusinessModelCard,
    | "falsificationTrigger"
    | "passedAll"
    | "rejectedCodes"
    | "requiresEnterpriseSales"
    | "usesPaymentSplit"
  >
): string {
  if (model.falsificationTrigger && model.falsificationTrigger.trim()) {
    return model.falsificationTrigger.trim();
  }
  if (!model.passedAll) {
    return `Вердикт пересматривается, если модель полностью устранит барьеры по критериям (${model.rejectedCodes.join(", ") || "К1–К5"}) без лицензий, хранения денег и гео-привязки к СНГ.`;
  }
  if (model.usesPaymentSplit) {
    return "Если платёжный провайдер (Stripe Connect) потребует прямую лицензию/KYC эскроу или заморозит выплаты при первых транзакциях.";
  }
  if (model.requiresEnterpriseSales) {
    return "Если B2B-клиенты откажутся от короткого платного пилота и потребуют годовой договор с аудитом безопасности SOC 2 на старте.";
  }
  return "Если для первых продаж потребуются прямые договоры с регулятором/банками или стоимость привлечения превысит 3 месяца подписки.";
}
