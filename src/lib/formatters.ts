const EXACT_SECTOR_MAP: Record<string, string> = {
  "Vertical SMB SaaS / AI Communications": "Локальный сервис",
  "E-commerce AI Helpdesk": "Поддержка e-commerce",
  "Vertical SMB SaaS (Barbershops)": "Онлайн-запись и бьюти",
  "PLG Productivity SaaS": "Календари и запись",
  "Industrial Mobile SaaS (CMMS)": "Обслуживание и ремонт",
  "Async Video SaaS": "Рабочее видео",
  "B2B Customer Messaging & AI Support": "Чат-поддержка B2B",
  "E-commerce Retention / Email & SMS SaaS": "Маркетинг e-commerce",
  "Generative AI Voice & Audio SaaS": "AI-голос и озвучка",
  "B2B Sales Tech / Revenue Intelligence": "Аналитика продаж",
  "Enterprise AI Video SaaS": "AI-видео и обучение",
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
  "Retail Brokerage / Trading": "Брокер и трейдинг",
  "Prediction Market / Crypto": "Ставки и крипто",
  "Trading Analytics SaaS": "Аналитика для трейдеров",
  "Consumer Lending / BNPL": "Рассрочка и кредиты",
  "Insurtech / Digital Carrier": "Онлайн-страхование",
  "Cross-Border Payments / Remittance": "Денежные переводы",
  "Global EOR & Payroll": "Зарплаты и EOR",
  "Telehealth & Prescription Pharmacy": "Телемедицина (рецепты)",
  "Industrial IoT Hardware + SaaS": "IoT-датчики и железо",
  "GovTech / B2G SaaS": "Госсектор (B2G)",
  "Digital Goods One-Off Marketplace": "Разовые шаблоны",
  "M&A Business Marketplace": "Продажа бизнесов",
  "Micro-SaaS Site Builder": "Микро-конструктор",
  "CIS SuperApp / Fintech": "Суперапп (СНГ)",
};

export function localizeSector(raw: string): string {
  if (!raw) return "B2B-сервис";
  const trimmed = raw.trim();
  if (EXACT_SECTOR_MAP[trimmed]) return EXACT_SECTOR_MAP[trimmed];
  // If already Russian (contains Cyrillic), keep concise
  if (/[а-яА-ЯёЁ]/.test(trimmed)) return trimmed;

  const low = trimmed.toLowerCase();
  if (low.includes("human resources") || low.includes("hr") || low.includes("payroll")) return "HR и кадры";
  if (low.includes("fintech") || low.includes("payment") || low.includes("banking")) return "Финтех и платежи";
  if (low.includes("health") || low.includes("med")) return "Медицина";
  if (low.includes("developer") || low.includes("devops") || low.includes("infra")) return "Инструменты разработчиков";
  if (low.includes("security") || low.includes("compliance")) return "Безопасность";
  if (low.includes("sales") || low.includes("crm")) return "Продажи и CRM";
  if (low.includes("marketing") || low.includes("martech")) return "Маркетинг";
  if (low.includes("commerce") || low.includes("retail")) return "E-commerce";
  if (low.includes("analytics") || low.includes("data")) return "Аналитика данных";
  if (low.includes("ai") || low.includes("machine learning")) return "AI-сервис";
  if (low.includes("b2b") || low.includes("saas")) return "Облачный B2B-сервис";
  return "Зарубежный онлайн-сервис";
}

export function formatValuationShort(raw: string): string {
  return (raw || "").split("(")[0].trim();
}
