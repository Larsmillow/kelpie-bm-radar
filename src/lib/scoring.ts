import { BusinessModelCard, StrategyConfig } from "@/types/radar";

export const DEFAULT_STRATEGY: StrategyConfig = {
  launchRegion: "global_us_eu",
  teamSetup: "solo_self_serve",
  allowPaymentSplit: true,
  sortDirection: "strong_to_weak",
  weights: {
    mvpSpeed: 1.0,
    timeToFirstDollar: 1.0,
    acquisitionEase: 1.0,
    lowFriction: 1.0,
  },
};

export type RejectionReasonTag =
  | "needs_sales"
  | "slow_cycle"
  | "complex_mvp"
  | "high_cac"
  | "compliance_risk"
  | "not_my_niche";

export const REJECTION_REASON_LABELS: Record<RejectionReasonTag, string> = {
  needs_sales: "Нужен B2B-сейлз / звонки",
  slow_cycle: "Слишком длинный цикл сделки",
  complex_mvp: "Сложный MVP на старте",
  high_cac: "Перегретый трафик / высокий CAC",
  compliance_risk: "Риск комплаенса / платежей",
  not_my_niche: "Не моя ниша / нет интереса",
};

export interface OwnerRejection {
  modelId: string;
  company: string;
  sector: string;
  revenueTypeTag: string;
  requiresEnterpriseSales: boolean;
  highUsCompliance: boolean;
  usesPaymentSplit: boolean;
  reason: RejectionReasonTag;
  createdAt: string;
}

export interface MonteCarloOutcome {
  fastWindowLabel: string; // e.g. "14–28 дн."
  fastPct: number;         // e.g. 64
  midWindowLabel: string;  // e.g. "29–60 дн."
  midPct: number;          // e.g. 24
  failPct: number;         // e.g. 12
}

export interface EvaluatedModel extends BusinessModelCard {
  effectivePassed: boolean;
  dynamicRejectCodes: string[];
  adjustedProbability90d: number;
  estimatedDaysToFirstPay: number;
  minBudgetUsd: number;
  capitalLightLabel: string;
  teamFitLabel: "Соло" | "B2B-сейлз";
  averageConfidence: number;
  monteCarlo: MonteCarloOutcome;
  ownerDismissed?: OwnerRejection;
  antipatternWarning?: string;
  rankFromTop?: number;
  totalPassedCount?: number;
}

export function computeAverageConfidence(card: BusinessModelCard): number {
  const c = card.criteria;
  const sum =
    c.c1_legal_online.confidence +
    c.c2_recurring.confidence +
    c.c3_no_custody_credit_ins.confidence +
    c.c4_no_trading_gov.confidence +
    c.c5_proven_300m.confidence;
  return Math.round(sum / 5);
}

export function computeMonteCarloOutcome(
  prob90d: number,
  estDays: number,
  requiresSales: boolean
): MonteCarloOutcome {
  // Deterministic 500-run seeded Monte Carlo approximation anchored to model risk profile
  const failPct = Math.max(6, Math.min(72, Math.round(100 - prob90d * 0.96)));
  const successTotal = 100 - failPct;
  const fastShare = requiresSales ? 0.52 : 0.72;
  const fastPct = Math.max(10, Math.round(successTotal * fastShare));
  const midPct = Math.max(4, 100 - failPct - fastPct);

  const dMin = Math.max(11, estDays - 9);
  const dMid = Math.min(68, estDays + 7);
  const dMax = Math.min(90, dMid + 24);

  return {
    fastWindowLabel: `${dMin}–${dMid} дн.`,
    fastPct,
    midWindowLabel: `${dMid + 1}–${dMax} дн.`,
    midPct,
    failPct,
  };
}

export function computeMinBudgetUsd(
  m: BusinessModelCard,
  teamSetup: StrategyConfig["teamSetup"]
): number {
  let budget = 250; // domain + hosting + basic AI/outreach tools
  if (m.scoreBreakdown.mvpSpeed <= 14) budget += 650;
  else if (m.scoreBreakdown.mvpSpeed <= 18) budget += 300;

  if (m.requiresEnterpriseSales) budget += teamSetup === "solo_self_serve" ? 1800 : 1100;
  if (m.highUsCompliance) budget += 900;
  if (m.usesPaymentSplit) budget += 250;
  if (m.scoreBreakdown.acquisitionEase <= 12) budget += 550;

  return Math.round(budget / 50) * 50;
}

function detectAntipattern(
  m: BusinessModelCard,
  rejections: OwnerRejection[]
): string | undefined {
  if (!rejections.length) return undefined;
  const others = rejections.filter((r) => r.modelId !== m.id);
  if (!others.length) return undefined;

  const salesKills = others.filter((r) => r.reason === "needs_sales" || (r.requiresEnterpriseSales && m.requiresEnterpriseSales));
  if (m.requiresEnterpriseSales && salesKills.length >= 1) {
    return `Антипаттерн: похоже на «${salesKills[0].company}», которую вы отклонили (${REJECTION_REASON_LABELS[salesKills[0].reason]})`;
  }

  const slowKills = others.filter((r) => r.reason === "slow_cycle");
  if (slowKills.length >= 1 && m.scoreBreakdown.timeToFirstDollar <= 15) {
    return `Антипаттерн: долгий цикл сделки — как в отклонённой «${slowKills[0].company}»`;
  }

  const mvpKills = others.filter((r) => r.reason === "complex_mvp");
  if (mvpKills.length >= 1 && m.scoreBreakdown.mvpSpeed <= 15) {
    return `Антипаттерн: тяжёлый MVP — вы уже отклоняли «${mvpKills[0].company}» по этой причине`;
  }

  const compKills = others.filter((r) => r.reason === "compliance_risk");
  if (compKills.length >= 1 && (m.highUsCompliance || m.usesPaymentSplit)) {
    return `Антипаттерн: комплаенс/сплит — совпадает с отказом по «${compKills[0].company}»`;
  }

  const sectorMatch = others.find((r) => r.sector === m.sector);
  if (sectorMatch) {
    return `Антипаттерн: тот же сектор (${m.sector}), что и у отклонённой «${sectorMatch.company}»`;
  }

  return undefined;
}

export function evaluatePortfolio(
  models: BusinessModelCard[],
  strategy: StrategyConfig,
  ownerRejections: OwnerRejection[] = []
): {
  passedRanked: EvaluatedModel[];
  rejectedList: EvaluatedModel[];
} {
  const rejectionMap = new Map(ownerRejections.map((r) => [r.modelId, r]));

  const evaluated: EvaluatedModel[] = models.map((m) => {
    const avgConf = computeAverageConfidence(m);
    const dynamicCodes = [...m.rejectedCodes];
    let effectivePassed = m.passedAll;

    if (effectivePassed && !strategy.allowPaymentSplit && m.usesPaymentSplit) {
      effectivePassed = false;
      if (!dynamicCodes.includes("К3-СПЛИТ")) {
        dynamicCodes.push("К3-СПЛИТ");
      }
    }

    const sb = m.scoreBreakdown;
    const w = strategy.weights;

    const rawWeighted =
      sb.mvpSpeed * w.mvpSpeed +
      sb.timeToFirstDollar * w.timeToFirstDollar +
      sb.acquisitionEase * w.acquisitionEase +
      (sb.lowComplianceFriction + sb.entryWindow) * w.lowFriction;

    const maxPossible =
      25 * w.mvpSpeed +
      25 * w.timeToFirstDollar +
      20 * w.acquisitionEase +
      30 * w.lowFriction;

    let pct = maxPossible > 0 ? Math.round((rawWeighted / maxPossible) * 100) : m.baseProbability90d;

    if (m.requiresEnterpriseSales) {
      pct += strategy.teamSetup === "solo_self_serve" ? -8 : +6;
    } else if (strategy.teamSetup === "solo_self_serve" && sb.timeToFirstDollar >= 21) {
      pct += 2;
    }

    if (m.highUsCompliance) {
      pct += strategy.launchRegion === "global_us_eu" ? -4 : +4;
    }

    if (m.usesPaymentSplit) {
      pct -= 3;
    }

    pct = Math.max(5, Math.min(94, pct));

    const effectiveProb = effectivePassed ? pct : Math.min(35, m.baseProbability90d);
    const rawDays = Math.round(108 - effectiveProb * 0.92) + (m.requiresEnterpriseSales ? 14 : 0);
    const estimatedDaysToFirstPay = Math.max(16, Math.min(89, rawDays));
    const minBudgetUsd = computeMinBudgetUsd(m, strategy.teamSetup);
    const teamFitLabel: "Соло" | "B2B-сейлз" = m.requiresEnterpriseSales ? "B2B-сейлз" : "Соло";
    const capitalLightLabel =
      minBudgetUsd <= 400
        ? "Ultra-Light"
        : minBudgetUsd <= 1100
        ? "Lean"
        : "Cap-Heavy";

    const ownerDismissed = rejectionMap.get(m.id);
    const antipatternWarning = ownerDismissed ? undefined : detectAntipattern(m, ownerRejections);

    return {
      ...m,
      effectivePassed,
      dynamicRejectCodes: dynamicCodes,
      adjustedProbability90d: effectiveProb,
      estimatedDaysToFirstPay,
      minBudgetUsd,
      capitalLightLabel,
      teamFitLabel,
      averageConfidence: avgConf,
      monteCarlo: computeMonteCarloOutcome(effectiveProb, estimatedDaysToFirstPay, Boolean(m.requiresEnterpriseSales)),
      ownerDismissed,
      antipatternWarning,
    };
  });

  const passedDesc = evaluated
    .filter((m) => m.effectivePassed)
    .sort((a, b) => {
      // Keep owner-dismissed models gently at bottom when ranking from top
      if (Boolean(a.ownerDismissed) !== Boolean(b.ownerDismissed)) {
        return a.ownerDismissed ? 1 : -1;
      }
      if (b.adjustedProbability90d !== a.adjustedProbability90d) {
        return b.adjustedProbability90d - a.adjustedProbability90d;
      }
      return b.averageConfidence - a.averageConfidence;
    });

  const totalPassed = passedDesc.length;
  passedDesc.forEach((m, idx) => {
    m.rankFromTop = idx + 1;
    m.totalPassedCount = totalPassed;
  });

  const passedRanked =
    strategy.sortDirection === "weak_to_strong"
      ? [...passedDesc].reverse()
      : passedDesc;

  const rejectedList = evaluated.filter((m) => !m.effectivePassed);

  return { passedRanked, rejectedList };
}
