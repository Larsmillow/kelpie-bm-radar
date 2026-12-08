export interface CriterionAudit {
  passed: boolean;
  confidence: number; // 50..99
  note: string;
}

export interface CriteriaSet {
  c1_legal_online: CriterionAudit;       // 1. Законно и полностью онлайн, без своей лицензии до первого клиента
  c2_recurring: CriterionAudit;          // 2. Деньги повторяются: подписка или комиссия с регулярных операций
  c3_no_custody_credit_ins: CriterionAudit; // 3. Не берём на себя кредит, страховку или хранение чужих денег
  c4_no_trading_gov: CriterionAudit;     // 4. Не трейдинг и не государственный сервис
  c5_proven_300m: CriterionAudit;        // 5. На рынке уже есть компания с такой моделью $300M+
}

export interface ScoreBreakdown {
  mvpSpeed: number;              // 0..25: реально собрать рабочий MVP за 2-4 недели
  timeToFirstDollar: number;     // 0..25: короткий цикл сделки / self-serve оплата картой
  acquisitionEase: number;       // 0..20: понятный канал первых 10 клиентов без эффекта курицы и яйца
  lowComplianceFriction: number; // 0..15: нет скрытых блокеров SOC2/HIPAA/эскроу до первой оплаты
  entryWindow: number;           // 0..15: есть узкий клин (wedge), за счёт которого новый игрок забирает клиентов у гиганта
}

export interface LaunchBlueprint90d {
  wedgeAgainstGiant: string;
  weeks1_3_mvp: string;
  weeks4_6_traction: string;
  weeks7_12_monetization: string;
  defaultArpuUsd: number;
  defaultLeadsPerMonth: number;
  defaultTrialRatePct: number;
  defaultPaidConvPct: number;
}

export type RevenueTypeTag =
  | "b2b_saas"
  | "usage_based"
  | "non_custodial_split"
  | "d2c_sub"
  | "one_off"
  | "financial_risk";

export interface BusinessModelCard {
  id: string;
  name: string;
  sector: string;
  exampleCompany: string;
  companyUrl: string;
  companyDomain: string;
  companyValuation: string;
  valuationOrderUsdM: number; // e.g. 3000 for $3B
  howItMakesMoney: string;
  revenueFormat: string;
  revenueTypeTag: RevenueTypeTag;
  requiresEnterpriseSales?: boolean;
  usesPaymentSplit?: boolean;
  highUsCompliance?: boolean;
  targetCustomer: string;
  market: string;
  regionTag: "US / Global" | "EU / UK" | "Global SMB" | "APAC / AU" | "CIS (Excluded)";
  failurePoint: string;
  sourceTitle: string;
  sourceUrl: string;
  sourceDate: string;
  sourceVerifiedHttp?: boolean;
  discoverySource: string; // e.g. "YC Registry + TechCrunch" / "Live Web Scan"
  criteria: CriteriaSet;
  geoExcluded?: boolean;
  passedAll: boolean;
  rejectedCodes: string[]; // e.g. ["К3", "К1"] or ["ГЕО"]
  primaryRejectReason?: string;
  edgeCaseNote?: string;
  scoreBreakdown: ScoreBreakdown;
  baseProbability90d: number; // 5..95
  whyThisRank: string;
  falsificationTrigger?: string;
  blueprint90d?: LaunchBlueprint90d;
  isLiveScanned?: boolean;
  isHeuristicFallback?: boolean;
}

export interface DiscoveryFunnelStats {
  rawScanned: number;
  screened: number;
  passed: number;
  rejected: number;
  updatedAt: string;
  sourcesLabel?: string;
}

export interface StrategyConfig {
  launchRegion: "global_us_eu" | "emerging_latam_mena_apac";
  teamSetup: "solo_self_serve" | "b2b_outbound_team";
  allowPaymentSplit: boolean;
  sortDirection: "weak_to_strong" | "strong_to_weak";
  weights: {
    mvpSpeed: number;          // default 1.0
    timeToFirstDollar: number; // default 1.0
    acquisitionEase: number;   // default 1.0
    lowFriction: number;       // default 1.0
  };
}
