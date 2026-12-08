"use client";

import React, { useEffect, useMemo, useState } from "react";
import { BusinessModelCard, DiscoveryFunnelStats, StrategyConfig } from "@/types/radar";
import type { StorageStatus } from "@/lib/serverStore";
import {
  DEFAULT_STRATEGY,
  EvaluatedModel,
  OwnerRejection,
  REJECTION_REASON_LABELS,
  RejectionReasonTag,
  evaluatePortfolio,
} from "@/lib/scoring";
import {
  IconAlert,
  IconBookmark,
  IconCheck,
  IconDownload,
  IconMoon,
  IconPlus,
  IconRadar,
  IconSearch,
  IconSun,
  IconX,
  NavCompareIcon,
  NavLaunchIcon,
  NavRejectedIcon,
  NavScanIcon,
  NavSystemIcon,
} from "./Icons";
import InstallAppButton from "./InstallAppButton";
import ModelDossierDrawer from "./ModelDossierDrawer";
import LiveScannerModal from "./LiveScannerModal";
import MethodologyAuditTab from "./MethodologyAuditTab";
import OrbitalRadarView from "./OrbitalRadarView";
import SwipeDeckView from "./SwipeDeckView";
import CompanyLogo from "./CompanyLogo";
import VentureRadarLogo from "./VentureRadarLogo";
import KaiAssistantWidget from "./KaiAssistantWidget";
import RadarCapitalCanvas from "./RadarCapitalCanvas";
import CompareModelPicker from "./CompareModelPicker";
import StyledSelectSheet, { StyledSelectOption } from "./StyledSelectSheet";
import {
  AI_VERDICT_BADGE,
  HEURISTIC_DISCLAIMER,
  buildRankReasonLine,
  formatConfidenceTier,
  formatValuationShort,
  formatValuationWithYear,
  getConfidenceTierShort,
  getFalsificationTrigger,
  getModelTier,
  localizeSector,
} from "@/lib/formatters";
import {
  buildCompactBentoRoute,
  buildCompareDecisionMemo,
  extractTargetCheck,
  formatShortReject,
} from "@/lib/launch-playbook";

function getMinCriteriaConfidence(m: EvaluatedModel): number {
  const c = m.criteria;
  return Math.min(
    c.c1_legal_online.confidence,
    c.c2_recurring.confidence,
    c.c3_no_custody_credit_ins.confidence,
    c.c4_no_trading_gov.confidence,
    c.c5_proven_300m.confidence
  );
}

function trimClean(raw: string, maxLen: number): string {
  const clean = (raw || "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const sub = clean.slice(0, maxLen - 1);
  const sep = Math.max(sub.lastIndexOf(","), sub.lastIndexOf(";"), sub.lastIndexOf("("), sub.lastIndexOf(" "));
  const base = sep > maxLen * 0.45 ? sub.slice(0, sep) : sub;
  return `${base.replace(/[.,;:—–-\s(]+$/, "")}…`;
}

function formatRevenueChip(m: EvaluatedModel): string {
  const check = extractTargetCheck(m.revenueFormat, m.blueprint90d?.defaultArpuUsd);
  const tagLabel =
    m.revenueTypeTag === "usage_based"
      ? "За объём"
      : m.revenueTypeTag === "non_custodial_split"
      ? "Комиссия"
      : m.revenueTypeTag === "d2c_sub" || m.revenueTypeTag === "b2b_saas"
      ? "Подписка"
      : "";
  return tagLabel ? `${tagLabel} · ${check}` : check;
}

interface Props {
  initialModels: BusinessModelCard[];
  initialStoredModels?: BusinessModelCard[];
  initialFunnelStats?: DiscoveryFunnelStats;
  initialStorageStatus?: StorageStatus | null;
}

type WalletTeam = "all" | "solo" | "sales";
type PassedViewMode = "top3" | "orbit" | "deck" | "registry";
type FilterPopoverKey = "budget" | "days" | "team" | null;

function formatUsdCountLabel(val: number): string {
  return `$${val.toLocaleString("ru-RU").replace(/\u00a0/g, " ")}`;
}

const STORAGE_CUSTOM = "kelpie_radar_custom_v1";
const STORAGE_SHORTLIST = "kelpie_radar_shortlist_v1";
const STORAGE_NOTES = "kelpie_radar_notes_v1";
const STORAGE_REJECTIONS = "kelpie_radar_owner_rejections_v2";

export default function VentureRadarWorkspace({
  initialModels,
  initialStoredModels,
  initialFunnelStats,
  initialStorageStatus,
}: Props) {
  const [customModels, setCustomModels] = useState<BusinessModelCard[]>(
    () => initialStoredModels || []
  );

  // Unified Wallet Control Bar Constraints
  const [budgetMaxUsd, setBudgetMaxUsd] = useState<number | null>(null);
  const [teamFilter, setTeamFilter] = useState<WalletTeam>("all");
  const [maxDays, setMaxDays] = useState<number>(90);
  const [passedView, setPassedView] = useState<PassedViewMode>("top3");

  // Universal Filter Popovers & Custom Numeric Inputs
  const [openFilter, setOpenFilter] = useState<FilterPopoverKey>(null);
  const [customBudgetInput, setCustomBudgetInput] = useState<string>("");
  const [customDaysInput, setCustomDaysInput] = useState<string>("");
  const filterBarRef = React.useRef<HTMLDivElement | null>(null);

  // Registry Sorting & Search (only used in Registry mode)
  const [sortMode, setSortMode] = useState<
    "top_desc" | "tz_asc" | "capital_light" | "fast_first_dollar"
  >("top_desc");
  const [search, setSearch] = useState("");

  const [activeTab, setActiveTab] = useState<"passed" | "rejected" | "compare" | "audit">("passed");
  const [rejFilter, setRejFilter] = useState("ALL");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusedTopId, setFocusedTopId] = useState<string>("bm-01-missed-call-sms-local");
  const [calcPopoverOpen, setCalcPopoverOpen] = useState(false);
  const calcPopoverRef = React.useRef<HTMLDivElement | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerMode, setScannerMode] = useState<"single" | "batch">("single");
  const [funnelStats, setFunnelStats] = useState<DiscoveryFunnelStats>(
    () =>
      initialFunnelStats || {
        rawScanned: 148,
        screened: initialModels.length,
        passed: initialModels.filter((m) => m.passedAll).length,
        rejected: initialModels.filter((m) => !m.passedAll).length,
        updatedAt: "",
        sourcesLabel: "YC Top Companies + HN Show HN",
      }
  );
  const [storageStatus, setStorageStatus] = useState<StorageStatus | null>(
    () => initialStorageStatus ?? null
  );
  const [shortlist, setShortlist] = useState<string[]>([
    "bm-01-missed-call-sms-local",
    "bm-02-ecom-ai-helpdesk",
  ]);
  const [compareIds, setCompareIds] = useState<string[]>([
    "bm-01-missed-call-sms-local",
    "bm-02-ecom-ai-helpdesk",
  ]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [ownerRejections, setOwnerRejections] = useState<OwnerRejection[]>([]);
  const [dark, setDark] = useState(false);
  const [scrolledHeader, setScrolledHeader] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string>("");

  useEffect(() => {
    let localCustom: BusinessModelCard[] = [];
    try {
      const savedCustom = localStorage.getItem(STORAGE_CUSTOM);
      if (savedCustom) {
        localCustom = JSON.parse(savedCustom);
        setCustomModels((prev) => {
          const combined = [...prev, ...localCustom];
          const seen = new Set<string>();
          const deduped: BusinessModelCard[] = [];
          for (const c of combined) {
            if (!c?.id || seen.has(c.id)) continue;
            seen.add(c.id);
            deduped.push(c);
          }
          return deduped;
        });
      }
      const savedShort = localStorage.getItem(STORAGE_SHORTLIST);
      if (savedShort) setShortlist(JSON.parse(savedShort));
      const savedNotes = localStorage.getItem(STORAGE_NOTES);
      if (savedNotes) setNotes(JSON.parse(savedNotes));
      const savedRej = localStorage.getItem(STORAGE_REJECTIONS);
      if (savedRej) setOwnerRejections(JSON.parse(savedRej));
    } catch {
      // ignore storage errors
    }

    let mounted = true;
    fetch("/api/models")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!mounted || !data) return;
        const serverCustom = Array.isArray(data.customModels)
          ? (data.customModels as BusinessModelCard[])
          : [];
        if (serverCustom.length > 0) {
          setCustomModels((prev) => {
            const combined = [...serverCustom, ...prev, ...localCustom];
            const seen = new Set<string>();
            const deduped: BusinessModelCard[] = [];
            for (const c of combined) {
              if (!c?.id || seen.has(c.id)) continue;
              seen.add(c.id);
              deduped.push(c);
            }
            try {
              localStorage.setItem(STORAGE_CUSTOM, JSON.stringify(deduped));
            } catch {}
            return deduped;
          });
        }
        if (data.funnelStats) setFunnelStats(data.funnelStats);
        if (data.storage) setStorageStatus(data.storage);
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    const onScroll = () => {
      setScrolledHeader(window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setCalcPopoverOpen(false);
  }, [focusedTopId]);

  useEffect(() => {
    if (!calcPopoverOpen) return;
    const onDown = (e: MouseEvent) => {
      if (calcPopoverRef.current && !calcPopoverRef.current.contains(e.target as Node)) {
        setCalcPopoverOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCalcPopoverOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [calcPopoverOpen]);

  useEffect(() => {
    if (!openFilter) return;
    const onDown = (e: MouseEvent) => {
      if (filterBarRef.current && !filterBarRef.current.contains(e.target as Node)) {
        setOpenFilter(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenFilter(null);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openFilter]);

  // Deep links from Telegram digest buttons: ?model=<id>, ?m=<rank>, ?view=map, ?tab=audit
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get("view");
    const tabParam = params.get("tab");
    const modelParam = params.get("model");
    const rankParam = params.get("m");

    if (viewParam === "map" || viewParam === "orbit") {
      setActiveTab("passed");
      setPassedView("orbit");
    } else if (viewParam === "deck") {
      setActiveTab("passed");
      setPassedView("deck");
    } else if (viewParam === "registry") {
      setActiveTab("passed");
      setPassedView("registry");
    }

    if (tabParam === "rejected" || tabParam === "compare" || tabParam === "audit") {
      setActiveTab(tabParam);
    }

    if (modelParam) {
      setSelectedId(modelParam);
    } else if (rankParam) {
      const rankNum = Number(rankParam);
      if (Number.isFinite(rankNum) && rankNum >= 1) {
        const { passedRanked: baseRanked } = evaluatePortfolio(initialModels, {
          ...DEFAULT_STRATEGY,
          sortDirection: "strong_to_weak",
        });
        const match = baseRanked.find((item) => item.rankFromTop === rankNum) || baseRanked[rankNum - 1];
        if (match) setSelectedId(match.id);
      }
    }
  }, [initialModels]);

  const allModels = useMemo(() => {
    const map = new Map<string, BusinessModelCard>();
    for (const m of initialModels) map.set(m.id, m);
    for (const m of customModels) map.set(m.id, m);
    return Array.from(map.values());
  }, [initialModels, customModels]);

  const effectiveStrategy = useMemo<StrategyConfig>(
    () => ({
      ...DEFAULT_STRATEGY,
      teamSetup: teamFilter === "sales" ? "b2b_outbound_team" : "solo_self_serve",
      sortDirection: "strong_to_weak",
    }),
    [teamFilter]
  );

  const { passedRanked, rejectedList } = useMemo(
    () => evaluatePortfolio(allModels, effectiveStrategy, ownerRejections),
    [allModels, effectiveStrategy, ownerRejections]
  );

  const salesStrategyEvaluated = useMemo(
    () =>
      evaluatePortfolio(
        allModels,
        {
          ...DEFAULT_STRATEGY,
          teamSetup: "b2b_outbound_team",
          sortDirection: "strong_to_weak",
        },
        ownerRejections
      ).passedRanked,
    [allModels, ownerRejections]
  );

  const soloStrategyEvaluated = useMemo(
    () =>
      evaluatePortfolio(
        allModels,
        {
          ...DEFAULT_STRATEGY,
          teamSetup: "solo_self_serve",
          sortDirection: "strong_to_weak",
        },
        ownerRejections
      ).passedRanked,
    [allModels, ownerRejections]
  );

  // Filter strictly according to the 3 Wallet Constraints (Budget, Team, First Pay Days)
  const walletFiltered = useMemo(() => {
    const maxUsd = budgetMaxUsd ?? Infinity;

    return passedRanked.filter((m) => {
      if (m.minBudgetUsd > maxUsd) return false;
      if (teamFilter === "solo" && m.teamFitLabel !== "Соло") return false;
      if (teamFilter === "sales" && m.teamFitLabel !== "B2B-сейлз") return false;
      if (m.estimatedDaysToFirstPay > maxDays) return false;
      return true;
    });
  }, [passedRanked, budgetMaxUsd, teamFilter, maxDays]);

  const filterOptionCounts = useMemo(() => {
    const matchesTeam = (m: EvaluatedModel) => {
      if (teamFilter === "solo") return m.teamFitLabel === "Соло";
      if (teamFilter === "sales") return m.teamFitLabel === "B2B-сейлз";
      return true;
    };
    const matchesBudget = (m: EvaluatedModel) =>
      budgetMaxUsd === null ? true : m.minBudgetUsd <= budgetMaxUsd;
    const matchesDays = (m: EvaluatedModel) => m.estimatedDaysToFirstPay <= maxDays;

    const countBudget = (cap: number | null) =>
      passedRanked.filter(
        (m) => (cap === null || m.minBudgetUsd <= cap) && matchesTeam(m) && matchesDays(m)
      ).length;

    const countDays = (daysCap: number) =>
      passedRanked.filter(
        (m) => m.estimatedDaysToFirstPay <= daysCap && matchesTeam(m) && matchesBudget(m)
      ).length;

    return {
      budget: {
        any: countBudget(null),
        1000: countBudget(1000),
        2000: countBudget(2000),
        3000: countBudget(3000),
      },
      days: {
        90: countDays(90),
        40: countDays(40),
        60: countDays(60),
      },
      team: {
        all: soloStrategyEvaluated.filter((m) => matchesBudget(m) && matchesDays(m)).length,
        solo: soloStrategyEvaluated.filter(
          (m) => m.teamFitLabel === "Соло" && matchesBudget(m) && matchesDays(m)
        ).length,
        sales: salesStrategyEvaluated.filter(
          (m) => m.teamFitLabel === "B2B-сейлз" && matchesBudget(m) && matchesDays(m)
        ).length,
      },
    };
  }, [passedRanked, soloStrategyEvaluated, salesStrategyEvaluated, budgetMaxUsd, teamFilter, maxDays]);

  const matchingIdSet = useMemo(() => new Set(walletFiltered.map((m) => m.id)), [walletFiltered]);

  const top3Models = useMemo(() => {
    const active = walletFiltered.filter((m) => !m.ownerDismissed);
    const pool = active.length ? active : walletFiltered;
    return pool.slice(0, 3);
  }, [walletFiltered]);

  const focusedTopModel = useMemo(
    () => top3Models.find((m) => m.id === focusedTopId) || top3Models[0] || null,
    [top3Models, focusedTopId]
  );

  const neighborTopModel = useMemo(() => {
    if (!focusedTopModel || top3Models.length < 2) return null;
    const idx = top3Models.findIndex((m) => m.id === focusedTopModel.id);
    return top3Models[(idx + 1) % top3Models.length] || null;
  }, [top3Models, focusedTopModel]);

  const secondWaveModels = useMemo(() => {
    const active = walletFiltered.filter((m) => !m.ownerDismissed);
    const pool = active.length ? active : walletFiltered;
    return pool.slice(3, 6);
  }, [walletFiltered]);

  const showcaseRejected = useMemo(() => {
    if (!rejectedList.length) return [];
    const preferredOrder = [
      (m: EvaluatedModel) =>
        m.exampleCompany.toLowerCase().includes("polymarket") ||
        m.exampleCompany.toLowerCase().includes("coinbase") ||
        m.exampleCompany.toLowerCase().includes("robinhood"),
      (m: EvaluatedModel) =>
        m.dynamicRejectCodes.includes("К3") && m.exampleCompany.toLowerCase().includes("deel"),
      (m: EvaluatedModel) => m.dynamicRejectCodes.includes("ГЕО"),
    ];
    const picked: EvaluatedModel[] = [];
    for (const pred of preferredOrder) {
      const match = rejectedList.find((m) => !picked.includes(m) && pred(m));
      if (match) picked.push(match);
    }
    for (const m of rejectedList) {
      if (picked.length >= 3) break;
      if (!picked.includes(m)) picked.push(m);
    }
    return picked.slice(0, 3);
  }, [rejectedList]);

  const registryRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = walletFiltered.filter((m) => {
      if (!q) return true;
      const hay = `${m.name} ${m.exampleCompany} ${m.sector} ${localizeSector(m.sector)} ${m.targetCustomer} ${m.market}`.toLowerCase();
      return hay.includes(q);
    });
    if (sortMode === "tz_asc") {
      return [...base].reverse();
    }
    if (sortMode === "capital_light") {
      return [...base].sort((a, b) => {
        if (a.minBudgetUsd !== b.minBudgetUsd) return a.minBudgetUsd - b.minBudgetUsd;
        return b.adjustedProbability90d - a.adjustedProbability90d;
      });
    }
    if (sortMode === "fast_first_dollar") {
      return [...base].sort((a, b) => {
        if (a.estimatedDaysMin !== b.estimatedDaysMin) return a.estimatedDaysMin - b.estimatedDaysMin;
        if (a.estimatedDaysMax !== b.estimatedDaysMax) return a.estimatedDaysMax - b.estimatedDaysMax;
        return b.adjustedProbability90d - a.adjustedProbability90d;
      });
    }
    return base;
  }, [walletFiltered, search, sortMode]);

  const allEvaluatedMap = useMemo(() => {
    const map = new Map<string, EvaluatedModel>();
    for (const m of passedRanked) map.set(m.id, m);
    for (const m of rejectedList) map.set(m.id, m);
    return map;
  }, [passedRanked, rejectedList]);

  const selectedModel = selectedId ? allEvaluatedMap.get(selectedId) || null : null;

  const rejectCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: rejectedList.length, К1: 0, К2: 0, К3: 0, К4: 0, К5: 0, ГЕО: 0 };
    rejectedList.forEach((m) => {
      m.dynamicRejectCodes.forEach((code) => {
        const key = code.startsWith("К3") ? "К3" : code;
        if (counts[key] !== undefined) counts[key] += 1;
      });
    });
    return counts;
  }, [rejectedList]);

  const filteredRejected = useMemo(() => {
    if (rejFilter === "ALL") return rejectedList;
    return rejectedList.filter((m) =>
      m.dynamicRejectCodes.some((c) => (rejFilter === "К3" ? c.startsWith("К3") : c === rejFilter))
    );
  }, [rejectedList, rejFilter]);

  function toggleShortlist(id: string) {
    setShortlist((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(STORAGE_SHORTLIST, JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  function addFinalist(id: string) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev;
      if (prev.length >= 4) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }

  function toggleCompare(id: string) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }

  function saveNote(id: string, note: string) {
    setNotes((prev) => {
      const next = { ...prev, [id]: note };
      try {
        localStorage.setItem(STORAGE_NOTES, JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  function dismissModelWithReason(model: EvaluatedModel, reason: RejectionReasonTag) {
    const entry: OwnerRejection = {
      modelId: model.id,
      company: model.exampleCompany,
      sector: model.sector,
      revenueTypeTag: model.revenueTypeTag,
      requiresEnterpriseSales: Boolean(model.requiresEnterpriseSales),
      highUsCompliance: Boolean(model.highUsCompliance),
      usesPaymentSplit: Boolean(model.usesPaymentSplit),
      reason,
      createdAt: new Date().toISOString(),
    };
    setOwnerRejections((prev) => {
      const next = [...prev.filter((r) => r.modelId !== model.id), entry];
      try {
        localStorage.setItem(STORAGE_REJECTIONS, JSON.stringify(next));
      } catch {}
      return next;
    });
    setBannerMsg(
      `Запомнил отказ по «${model.exampleCompany}» (${REJECTION_REASON_LABELS[reason]}).`
    );
  }

  function restoreDismissedModel(modelId: string) {
    setOwnerRejections((prev) => {
      const next = prev.filter((r) => r.modelId !== modelId);
      try {
        localStorage.setItem(STORAGE_REJECTIONS, JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  function clearOwnerRejections() {
    setOwnerRejections([]);
    try {
      localStorage.removeItem(STORAGE_REJECTIONS);
    } catch {}
  }

  function resetWalletFilters() {
    setBudgetMaxUsd(null);
    setTeamFilter("all");
    setMaxDays(90);
    setCustomBudgetInput("");
    setCustomDaysInput("");
    setOpenFilter(null);
  }

  function toggleFilterMenu(key: Exclude<FilterPopoverKey, null>) {
    setOpenFilter((prev) => {
      const next = prev === key ? null : key;
      if (next === "budget") {
        setCustomBudgetInput(budgetMaxUsd !== null ? String(budgetMaxUsd) : "");
      } else if (next === "days") {
        setCustomDaysInput(maxDays !== 90 ? String(maxDays) : "");
      }
      return next;
    });
  }

  function applyCustomBudget(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const parsed = Math.round(Number(customBudgetInput.replace(/[^\d]/g, "")));
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    setBudgetMaxUsd(parsed);
    setOpenFilter(null);
  }

  function applyCustomDays(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const parsed = Math.round(Number(customDaysInput.replace(/[^\d]/g, "")));
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    setMaxDays(parsed);
    setOpenFilter(null);
  }

  function openScanner(mode: "single" | "batch") {
    setScannerMode(mode);
    setScannerOpen(true);
  }

  function handleAddScannedCards(
    cards: BusinessModelCard[],
    openFirst = true,
    nextFunnel?: DiscoveryFunnelStats | null
  ) {
    if (nextFunnel) {
      setFunnelStats(nextFunnel);
    }
    if (cards.length > 0) {
      setCustomModels((prev) => {
        const incomingIds = new Set(cards.map((c) => c.id));
        const next = [...cards, ...prev.filter((c) => !incomingIds.has(c.id))];
        try {
          localStorage.setItem(STORAGE_CUSTOM, JSON.stringify(next));
        } catch {}
        return next;
      });
      const first = cards[0];
      const passedNew = cards.filter((c) => c.passedAll).length;
      const rejectedNew = cards.length - passedNew;
      setActiveTab(first.passedAll ? "passed" : "rejected");
      if (openFirst) setSelectedId(first.id);
      setBannerMsg(
        cards.length === 1
          ? `Добавлена карточка «${first.exampleCompany}»: ${
              first.passedAll ? "прошла 5/5 критериев" : `отсеяна (${first.rejectedCodes.join(", ")})`
            }.`
          : `Авто-поиск YC + Show HN завершён: разобрано ${cards.length} (допущено ${passedNew}, отсеяно ${rejectedNew}).`
      );
    }
  }

  function exportCsv() {
    const rows = [
      [
        "Статус",
        "Ранг (1=Топ)",
        "Индекс 90 дн. (0–100)",
        "Расчётный срок 1-й оплаты",
        "Бюджет теста ($)",
        "Команда",
        "Название модели",
        "Компания-эталон",
        "Оценка компании",
        "Формат выручки",
        "Кто клиент",
        "Рынок",
        "Точка отказа",
        "Отсев по критериям",
        "URL источника",
      ],
    ];
    const allSorted = [...passedRanked, ...rejectedList];
    allSorted.forEach((m) => {
      rows.push([
        m.effectivePassed ? "ПРОШЛА" : "ОТСЕЯНА",
        m.effectivePassed ? String(m.rankFromTop || "") : "-",
        `${m.adjustedProbability90d}`,
        m.effectivePassed ? m.estimatedDaysRange : "-",
        `$${m.minBudgetUsd}`,
        m.teamFitLabel,
        m.name,
        m.exampleCompany,
        m.companyValuation,
        m.revenueFormat,
        m.targetCustomer,
        m.market,
        m.failurePoint,
        m.effectivePassed ? "-" : m.dynamicRejectCodes.join(", "),
        m.sourceUrl,
      ]);
    });

    const csvContent =
      "\uFEFF" +
      rows
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(";"))
        .join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `venture_radar_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const compareModels = compareIds
    .map((id) => allEvaluatedMap.get(id))
    .filter((x): x is EvaluatedModel => Boolean(x));

  const decisionMemo = useMemo(
    () => buildCompareDecisionMemo(compareModels),
    [compareModels]
  );

  const shortlistedModels = shortlist
    .map((id) => allEvaluatedMap.get(id))
    .filter((x): x is EvaluatedModel => Boolean(x));

  const availableToCompare = useMemo(
    () => passedRanked.filter((m) => !compareIds.includes(m.id)),
    [passedRanked, compareIds]
  );

  const hasActiveFilters = budgetMaxUsd !== null || teamFilter !== "all" || maxDays !== 90;

  const budgetText =
    budgetMaxUsd === null ? "Любой бюджет" : `до ${formatUsdCountLabel(budgetMaxUsd)}`;
  const teamText =
    teamFilter === "all" ? "Любая команда" : teamFilter === "solo" ? "Соло" : "+ B2B-сейлз";
  const daysText = maxDays === 90 ? "до 90 дн." : `до ${maxDays} дн.`;

  return (
    <>
      {/* CLEAN ENTERPRISE TERMINAL BACKDROP */}
      <RadarCapitalCanvas dark={dark} />

      {/* CENTERED ANIMATED BRAND HEADER (True MacOS/Linear Glass on Scroll) */}
      <header className={`app-header no-print ${scrolledHeader ? "scrolled" : ""}`}>
        <div className="app-header-inner">
          <div className="header-left-slot">
            <nav className="header-nav" aria-label="Разделы">
              <button
                type="button"
                className={`nav-pill ${activeTab === "passed" ? "active" : ""}`}
                onClick={() => setActiveTab("passed")}
              >
                Запуск <span className="nav-count">{passedRanked.length}</span>
              </button>
              <button
                type="button"
                className={`nav-pill ${activeTab === "rejected" ? "active" : ""}`}
                onClick={() => setActiveTab("rejected")}
              >
                Отсев <span className="nav-count">{rejectedList.length}</span>
              </button>
              <button
                type="button"
                className={`nav-pill ${activeTab === "compare" ? "active" : ""}`}
                onClick={() => setActiveTab("compare")}
              >
                Сравнение <span className="nav-count">{compareModels.length}</span>
              </button>
              <button
                type="button"
                className={`nav-pill ${activeTab === "audit" ? "active" : ""}`}
                onClick={() => setActiveTab("audit")}
              >
                Система
              </button>
            </nav>

            <button
              type="button"
              className="btn btn-icon show-mobile-flex"
              onClick={exportCsv}
              title="Экспорт CSV (Excel)"
              aria-label="Экспорт CSV (Excel)"
            >
              <IconDownload size={15} />
            </button>
          </div>

          <button
            type="button"
            className="brand-group"
            onClick={() => {
              setActiveTab("passed");
              setPassedView("top3");
            }}
            title="Venture Radar — Global · кроме СНГ"
          >
            <span className="brand-logo-wrap">
              <VentureRadarLogo size={39} />
            </span>
            <span className="brand-title-stack">
              <span className="brand-name">Venture Radar</span>
              <span className="brand-region">GLOBAL · КРОМЕ СНГ</span>
            </span>
          </button>

          <div className="header-actions">
            <button type="button" className="btn btn-primary hide-mobile" onClick={() => openScanner("single")}>
              <IconPlus size={14} /> <span>Сканировать</span>
            </button>
            <InstallAppButton variant="desktop-header" />
            <InstallAppButton variant="mobile-header" />
            <button
              type="button"
              className="btn btn-icon hide-mobile"
              onClick={exportCsv}
              title="Экспорт CSV (Excel)"
              aria-label="Экспорт CSV (Excel)"
            >
              <IconDownload size={14} />
            </button>
            <button
              type="button"
              className="btn btn-icon"
              onClick={() => setDark((d) => !d)}
              title="Переключить тему"
              aria-label="Переключить тему"
            >
              {dark ? <IconSun size={14} /> : <IconMoon size={14} />}
            </button>
          </div>
        </div>
      </header>

      <main className="app-shell">
        {bannerMsg && (
          <div className="top-banner no-print">
            <span>{bannerMsg}</span>
            <button
              type="button"
              onClick={() => setBannerMsg("")}
              style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ink-muted)" }}
            >
              ✕
            </button>
          </div>
        )}

        {/* ============================================================
            TAB 1: LAUNCH WORKSPACE — WALLET BAR -> KAI PILL -> 4 VIEWS
           ============================================================ */}
        {activeTab === "passed" && (
          <>
            {/* 1. UNIFIED TOOLBAR: VIEW MODES (LEFT/TOP) + FILTER DROPDOWNS WITH CUSTOM INPUT (RIGHT/BOTTOM) */}
            <section className="wallet-bar no-print" ref={filterBarRef} aria-label="Режимы просмотра и фильтры запуска">
              <div className="wallet-views-slot">
                <div className="apple-view-pill" role="tablist" aria-label="Вид рабочей области">
                  {(
                    [
                      ["top3", "Топ-3"],
                      ["orbit", "Орбита"],
                      ["deck", "Колода"],
                      ["registry", "Реестр"],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      role="tab"
                      aria-selected={passedView === mode}
                      className={`apple-pill-btn ${passedView === mode ? "active" : ""}`}
                      onClick={() => setPassedView(mode)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {openFilter && (
                <div
                  className="filter-mob-backdrop"
                  onClick={() => setOpenFilter(null)}
                  aria-hidden="true"
                />
              )}

              <div className="wallet-filters-slot">
                {/* FILTER 1: BUDGET */}
                <div className="filter-pill-anchor">
                  <div className={`filter-pill-shell ${budgetMaxUsd !== null ? "active" : ""} ${openFilter === "budget" ? "open" : ""}`}>
                    <button
                      type="button"
                      className="filter-pill-trigger"
                      aria-expanded={openFilter === "budget"}
                      onClick={() => toggleFilterMenu("budget")}
                    >
                      <span className="filter-pill-lbl">
                        Бюджет<span className="filter-pill-sep" aria-hidden="true">:</span>
                      </span>
                      <span className="filter-pill-val">
                        {budgetMaxUsd !== null ? `до ${formatUsdCountLabel(budgetMaxUsd)}` : "Любой"}
                      </span>
                      {budgetMaxUsd === null && <span className="filter-pill-caret" aria-hidden="true">▾</span>}
                    </button>
                    {budgetMaxUsd !== null && (
                      <button
                        type="button"
                        className="filter-pill-clear"
                        aria-label="Сбросить фильтр бюджета"
                        title="Сбросить бюджет"
                        onClick={() => setBudgetMaxUsd(null)}
                      >
                        ×
                      </button>
                    )}
                  </div>

                  {openFilter === "budget" && (
                    <div className="filter-popover" role="dialog" aria-label="Фильтр бюджета">
                      <div className="filter-popover-head">
                        <span>Бюджет запуска</span>
                        <button
                          type="button"
                          className="filter-popover-close"
                          aria-label="Закрыть меню бюджета"
                          onClick={() => setOpenFilter(null)}
                        >
                          ×
                        </button>
                      </div>
                      <div className="filter-options-list">
                        {(
                          [
                            [null, "Любой", filterOptionCounts.budget.any],
                            [1000, "до $1 000", filterOptionCounts.budget[1000]],
                            [2000, "до $2 000", filterOptionCounts.budget[2000]],
                            [3000, "до $3 000", filterOptionCounts.budget[3000]],
                          ] as const
                        ).map(([cap, label, count]) => (
                          <button
                            key={String(cap)}
                            type="button"
                            className={`filter-option-btn ${budgetMaxUsd === cap ? "active" : ""}`}
                            onClick={() => {
                              setBudgetMaxUsd(cap);
                              setOpenFilter(null);
                            }}
                          >
                            <span>{label}</span>
                            <span className="filter-option-count mono">{count}</span>
                          </button>
                        ))}
                      </div>
                      <form className="filter-custom-form" onSubmit={applyCustomBudget}>
                        <label htmlFor="custom-budget-input" className="filter-custom-lbl">
                          Свой бюджет: до $
                        </label>
                        <div className="filter-custom-row">
                          <div className="filter-custom-input-wrap">
                            <span className="filter-custom-prefix mono">$</span>
                            <input
                              id="custom-budget-input"
                              type="number"
                              inputMode="numeric"
                              min={100}
                              max={50000}
                              step={50}
                              className="filter-custom-input mono"
                              placeholder="1500"
                              value={customBudgetInput}
                              onChange={(e) => setCustomBudgetInput(e.target.value)}
                              autoFocus
                            />
                          </div>
                          <button
                            type="submit"
                            className="btn btn-cobalt btn-sm filter-custom-apply"
                            disabled={!customBudgetInput.trim()}
                          >
                            Применить
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
                </div>

                {/* FILTER 2: FIRST PAYMENT DAYS */}
                <div className="filter-pill-anchor">
                  <div className={`filter-pill-shell ${maxDays !== 90 ? "active" : ""} ${openFilter === "days" ? "open" : ""}`}>
                    <button
                      type="button"
                      className="filter-pill-trigger"
                      aria-expanded={openFilter === "days"}
                      onClick={() => toggleFilterMenu("days")}
                    >
                      <span className="filter-pill-lbl">
                        {maxDays !== 90 ? "Срок" : "1-я оплата"}
                        <span className="filter-pill-sep" aria-hidden="true">:</span>
                      </span>
                      <span className="filter-pill-val">до {maxDays} дн.</span>
                      {maxDays === 90 && <span className="filter-pill-caret" aria-hidden="true">▾</span>}
                    </button>
                    {maxDays !== 90 && (
                      <button
                        type="button"
                        className="filter-pill-clear"
                        aria-label="Сбросить фильтр срока первой оплаты"
                        title="Сбросить срок"
                        onClick={() => setMaxDays(90)}
                      >
                        ×
                      </button>
                    )}
                  </div>

                  {openFilter === "days" && (
                    <div className="filter-popover" role="dialog" aria-label="Фильтр срока первой оплаты">
                      <div className="filter-popover-head">
                        <span>Окно 1-й оплаты</span>
                        <button
                          type="button"
                          className="filter-popover-close"
                          aria-label="Закрыть меню срока"
                          onClick={() => setOpenFilter(null)}
                        >
                          ×
                        </button>
                      </div>
                      <div className="filter-options-list">
                        {(
                          [
                            [90, "Все (до 90 дн.)", filterOptionCounts.days[90]],
                            [40, "до 40 дн.", filterOptionCounts.days[40]],
                            [60, "до 60 дн.", filterOptionCounts.days[60]],
                          ] as const
                        ).map(([daysCap, label, count]) => (
                          <button
                            key={daysCap}
                            type="button"
                            className={`filter-option-btn ${maxDays === daysCap ? "active" : ""}`}
                            onClick={() => {
                              setMaxDays(daysCap);
                              setOpenFilter(null);
                            }}
                          >
                            <span>{label}</span>
                            <span className="filter-option-count mono">{count}</span>
                          </button>
                        ))}
                      </div>
                      <form className="filter-custom-form" onSubmit={applyCustomDays}>
                        <label htmlFor="custom-days-input" className="filter-custom-lbl">
                          Свой срок: до дн.
                        </label>
                        <div className="filter-custom-row">
                          <div className="filter-custom-input-wrap">
                            <input
                              id="custom-days-input"
                              type="number"
                              inputMode="numeric"
                              min={7}
                              max={180}
                              step={1}
                              className="filter-custom-input mono"
                              placeholder="35"
                              value={customDaysInput}
                              onChange={(e) => setCustomDaysInput(e.target.value)}
                              autoFocus
                            />
                            <span className="filter-custom-suffix">дн.</span>
                          </div>
                          <button
                            type="submit"
                            className="btn btn-cobalt btn-sm filter-custom-apply"
                            disabled={!customDaysInput.trim()}
                          >
                            Применить
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
                </div>

                {/* FILTER 3: TEAM */}
                <div className="filter-pill-anchor">
                  <div className={`filter-pill-shell ${teamFilter !== "all" ? "active" : ""} ${openFilter === "team" ? "open" : ""}`}>
                    <button
                      type="button"
                      className="filter-pill-trigger"
                      aria-expanded={openFilter === "team"}
                      onClick={() => toggleFilterMenu("team")}
                    >
                      <span className="filter-pill-lbl">
                        Команда<span className="filter-pill-sep" aria-hidden="true">:</span>
                      </span>
                      <span className="filter-pill-val">
                        {teamFilter === "all" ? "Все" : teamFilter === "solo" ? "Соло" : "+ B2B-сейлз"}
                      </span>
                      {teamFilter === "all" && <span className="filter-pill-caret" aria-hidden="true">▾</span>}
                    </button>
                    {teamFilter !== "all" && (
                      <button
                        type="button"
                        className="filter-pill-clear"
                        aria-label="Сбросить фильтр команды"
                        title="Сбросить команду"
                        onClick={() => setTeamFilter("all")}
                      >
                        ×
                      </button>
                    )}
                  </div>

                  {openFilter === "team" && (
                    <div className="filter-popover" role="dialog" aria-label="Фильтр команды">
                      <div className="filter-popover-head">
                        <span>Формат команды</span>
                        <button
                          type="button"
                          className="filter-popover-close"
                          aria-label="Закрыть меню команды"
                          onClick={() => setOpenFilter(null)}
                        >
                          ×
                        </button>
                      </div>
                      <div className="filter-options-list">
                        {(
                          [
                            ["all", "Все", filterOptionCounts.team.all],
                            ["solo", "Соло (1 чел.)", filterOptionCounts.team.solo],
                            ["sales", "+ B2B-сейлз", filterOptionCounts.team.sales],
                          ] as const
                        ).map(([val, label, count]) => (
                          <button
                            key={val}
                            type="button"
                            className={`filter-option-btn ${teamFilter === val ? "active" : ""}`}
                            onClick={() => {
                              setTeamFilter(val);
                              setOpenFilter(null);
                            }}
                          >
                            <span>{label}</span>
                            <span className="filter-option-count mono">{count}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    className="filter-reset-all-btn hide-mobile"
                    onClick={resetWalletFilters}
                  >
                    Сбросить всё
                  </button>
                )}
              </div>
            </section>

            <div className="wallet-status-line no-print">
              <span>
                Подходит <strong className="mono">{walletFiltered.length}</strong> из{" "}
                <strong className="mono">{passedRanked.length}</strong> ·{" "}
                <button
                  type="button"
                  className="inline-link-btn"
                  onClick={() => setActiveTab("rejected")}
                >
                  {rejectedList.length} отсеяно щитом
                </button>
              </span>
              {hasActiveFilters && (
                <button type="button" className="inline-link-btn" onClick={resetWalletFilters}>
                  Сбросить всё
                </button>
              )}
            </div>

            {ownerRejections.length > 0 && (
              <div className="top-banner no-print" style={{ marginBottom: 14 }}>
                <span>
                  Память отказов активна ({ownerRejections.length}): похожие ниши отмечены предупреждением.
                </span>
                <button type="button" className="btn btn-sm" onClick={clearOwnerRejections}>
                  Сбросить память
                </button>
              </div>
            )}

            {/* 3A. DEFAULT VIEW: 3-COLUMN SWISS PROPORTIONAL ARCHITECTURE */}
            {passedView === "top3" && (
              <>
                {top3Models.length === 0 || !focusedTopModel ? (
                  <div className="empty-filter-card">
                    <h3>Под текущие ограничения ничего не подошло</h3>
                    <p style={{ fontSize: 13.5, color: "var(--ink-muted)", marginTop: 6, marginBottom: 16 }}>
                      Попробуйте увеличить бюджет до $1 000 или расширить окно первой оплаты до 60–90 дней.
                    </p>
                    <button type="button" className="btn btn-primary" onClick={resetWalletFilters}>
                      Сбросить ограничения
                    </button>
                  </div>
                ) : (
                  <div className="tri-grid">
                    {/* COLUMN 1 (~22%): TOP-3 STACK + REGISTRY LINK */}
                    <div className="tri-col-left">
                      <div className="tri-stack-list">
                        {top3Models.map((m) => {
                          const isActive = m.id === focusedTopModel.id;
                          const isShort = shortlist.includes(m.id);

                          return (
                            <div
                              key={m.id}
                              role="button"
                              tabIndex={0}
                              className={`tri-select-card ${isActive ? "active" : ""}`}
                              onClick={() => setFocusedTopId(m.id)}
                              onKeyDown={(e) => e.key === "Enter" && setFocusedTopId(m.id)}
                            >
                              <div className="tri-sel-top">
                                <div className="tri-sel-id">
                                  <CompanyLogo
                                    domain={m.companyDomain}
                                    company={m.exampleCompany}
                                    size={32}
                                  />
                                  <div style={{ minWidth: 0 }}>
                                    <div className="tri-sel-title-row">
                                      <span className={`rank-pill ${isActive ? "top1" : ""}`}>
                                        № {m.rankFromTop}
                                      </span>
                                      <span className="tri-sel-name">{m.exampleCompany}</span>
                                    </div>
                                    <div className="tri-sel-meta">
                                      {localizeSector(m.sector)} ·{" "}
                                      <span className="mono">{formatValuationShort(m.companyValuation)}</span>
                                    </div>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  className={`row-action-btn ${isShort ? "active" : ""}`}
                                  style={{ width: 26, height: 26, opacity: isShort ? 1 : 0.45 }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleShortlist(m.id);
                                  }}
                                  title={isShort ? "Убрать из шорт-листа" : "В шорт-лист"}
                                  aria-label="Шорт-лист"
                                >
                                  <IconBookmark size={13} filled={isShort} />
                                </button>
                              </div>

                              <div className="tri-sel-mid">
                                <p className="tri-sel-essence">{m.name}</p>
                                <span className="tri-sel-rev-chip mono">
                                  {extractTargetCheck(m.revenueFormat, m.blueprint90d?.defaultArpuUsd)}
                                </span>
                              </div>

                              <div className="tri-sel-bottom">
                                <span className="tri-sel-prob mono">{m.adjustedProbability90d}</span>
                                <span className="tri-sel-specs mono">
                                  {m.estimatedDaysRange} · ~${m.minBudgetUsd}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        className="btn tri-registry-btn"
                        onClick={() => setPassedView("registry")}
                      >
                        Все {walletFiltered.length} в Реестре →
                      </button>
                    </div>

                    {/* COLUMN 2 (~50%): FLAGSHIP DEAL WORKSPACE */}
                    <div className="tri-col-center">
                      {(() => {
                        const m = focusedTopModel;
                        const isShort = shortlist.includes(m.id);
                        const isComp = compareIds.includes(m.id);
                        const isSolo = m.teamFitLabel === "Соло";
                        const miniRoute = buildCompactBentoRoute(m);

                        return (
                          <article className="bento-flagship-card">
                            <div className="bento-flag-head">
                              <div style={{ display: "flex", alignItems: "center", gap: 13, minWidth: 0 }}>
                                <CompanyLogo
                                  domain={m.companyDomain}
                                  company={m.exampleCompany}
                                  size={46}
                                />
                                <div style={{ minWidth: 0 }}>
                                  <div className="bento-flag-title-row">
                                    <span className="rank-pill dark-tag">№ {m.rankFromTop}</span>
                                    <h2 className="bento-flag-company">{m.exampleCompany}</h2>
                                    {m.isHeuristicFallback && (
                                      <span className="badge badge-warn">Оценка эвристикой (без LLM)</span>
                                    )}
                                  </div>
                                  <div className="bento-flag-sub">
                                    {localizeSector(m.sector)} · К5:{" "}
                                    <span className="mono">
                                      {formatValuationWithYear(m.companyValuation) ||
                                        formatValuationShort(m.companyValuation)}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                className={`row-action-btn ${isShort ? "active" : ""}`}
                                style={{ opacity: isShort ? 1 : 0.6 }}
                                onClick={() => toggleShortlist(m.id)}
                                title={isShort ? "Убрать из шорт-листа" : "В шорт-лист"}
                                aria-label="В шорт-лист"
                              >
                                <IconBookmark size={16} filled={isShort} />
                              </button>
                            </div>

                            <div className="bento-rank-reason">
                              {buildRankReasonLine(m)}
                            </div>

                            <p className="bento-flag-desc">{m.name}</p>

                            {/* 3 Context Chips from Spec: Выручка · Клиент · Рынок (unclipped) */}
                            <div className="bento-context-chips">
                              <span className="bento-ctx-chip">
                                <strong>Выручка:</strong> {formatRevenueChip(m)}
                              </span>
                              <span className="bento-ctx-chip">
                                <strong>Клиент:</strong> {m.targetCustomer}
                              </span>
                              <span className="bento-ctx-chip">
                                <strong>Рынок:</strong> {m.market}
                              </span>
                            </div>

                            {/* 4-Column Crisp Metric Strip + Transparency Popover */}
                            <div className="bento-metrics-wrap" ref={calcPopoverRef}>
                              <div className="bento-metrics-topbar">
                                <span className="bento-sec-lbl">
                                  К5: <strong className="mono">{formatValuationWithYear(m.companyValuation) || "—"}</strong>
                                </span>
                                <div className="bento-trust-links">
                                  <span className="bento-k-badge mono">
                                    К1–К5: 5/5 · мин. {getMinCriteriaConfidence(m)}% ·{" "}
                                    {getConfidenceTierShort(getMinCriteriaConfidence(m))}
                                  </span>
                                  {m.companyUrl && (
                                    <a
                                      href={m.companyUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="bento-source-pill"
                                      title={`Открыть сайт и тарифы ${m.exampleCompany}`}
                                    >
                                      Сайт и тарифы ↗
                                    </a>
                                  )}
                                  {m.sourceUrl && (
                                    <a
                                      href={m.sourceUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="bento-source-pill"
                                      title={m.sourceTitle}
                                    >
                                      Источник К5 ({m.sourceDate.slice(0, 4)}) ↗
                                    </a>
                                  )}
                                  <button
                                    type="button"
                                    className={`calc-trust-trigger ${calcPopoverOpen ? "active" : ""}`}
                                    aria-expanded={calcPopoverOpen}
                                    onClick={() => setCalcPopoverOpen((v) => !v)}
                                  >
                                    <span className="calc-info-dot" aria-hidden="true">i</span>
                                    Как посчитано?
                                  </button>
                                </div>
                              </div>

                              <div className="bento-metrics-strip">
                                <div className="bento-m-cell" title={HEURISTIC_DISCLAIMER}>
                                  <div className="bento-m-val-row">
                                    <span className="bento-m-val prob mono">{m.adjustedProbability90d}</span>
                                    <span
                                      className={`bento-tier-pill ${
                                        m.adjustedProbability90d >= 78
                                          ? "tier-a"
                                          : m.adjustedProbability90d >= 68
                                          ? "tier-b"
                                          : "tier-c"
                                      }`}
                                    >
                                      {getModelTier(m.adjustedProbability90d)}
                                    </span>
                                  </div>
                                  <span className="bento-m-lbl">Индекс 90 дн.</span>
                                </div>
                                <div className="bento-m-cell">
                                  <span className="bento-m-val mono">~${m.minBudgetUsd}</span>
                                  <span className="bento-m-lbl">Бюджет теста</span>
                                </div>
                                <div className="bento-m-cell">
                                  <span className="bento-m-val mono">{m.estimatedDaysRange}</span>
                                  <span className="bento-m-lbl">До 1-й оплаты</span>
                                </div>
                                <div className="bento-m-cell">
                                  <span className="bento-m-val">
                                    {isSolo && <span className="solo-dot inline" />}
                                    {isSolo ? "Соло" : "B2B-сейлз"}
                                  </span>
                                  <span className="bento-m-lbl">Формат старта</span>
                                </div>
                              </div>

                              {calcPopoverOpen && (
                                <div
                                  className="calc-trust-popover"
                                  role="dialog"
                                  aria-label={`Прозрачность расчёта для ${m.exampleCompany}`}
                                >
                                  <div className="calc-pop-head">
                                    <span>Как посчитаны цифры · {m.exampleCompany}</span>
                                    <button
                                      type="button"
                                      className="calc-pop-close"
                                      onClick={() => setCalcPopoverOpen(false)}
                                      aria-label="Закрыть обоснование"
                                    >
                                      ✕
                                    </button>
                                  </div>

                                  <div className="calc-pop-section">
                                    <div className="calc-pop-lbl">
                                      Индекс {m.adjustedProbability90d}/100 · критерии К1–К5 (ср. уверенность{" "}
                                      <strong className="mono">{m.averageConfidence}%</strong> —{" "}
                                      {formatConfidenceTier(m.averageConfidence)})
                                    </div>
                                    <div className="calc-pop-chips mono">
                                      <span>К1 Легально: {m.criteria.c1_legal_online.confidence}% ({getConfidenceTierShort(m.criteria.c1_legal_online.confidence)})</span>
                                      <span>К2 Рекуррент: {m.criteria.c2_recurring.confidence}% ({getConfidenceTierShort(m.criteria.c2_recurring.confidence)})</span>
                                      <span>К3 Без чужих денег: {m.criteria.c3_no_custody_credit_ins.confidence}% ({getConfidenceTierShort(m.criteria.c3_no_custody_credit_ins.confidence)})</span>
                                      <span>К4 Без трейдинга/гос: {m.criteria.c4_no_trading_gov.confidence}% ({getConfidenceTierShort(m.criteria.c4_no_trading_gov.confidence)})</span>
                                      <span>К5 Эталон $300M+: {m.criteria.c5_proven_300m.confidence}% · {formatConfidenceTier(m.criteria.c5_proven_300m.confidence)}</span>
                                    </div>
                                    <div className="calc-pop-note mono">
                                      Факторы индекса: MVP {m.scoreBreakdown.mvpSpeed}/25 · Оплата {m.scoreBreakdown.timeToFirstDollar}/25 · Канал {m.scoreBreakdown.acquisitionEase}/20 · Барьер {m.scoreBreakdown.lowComplianceFriction}/15 · Окно {m.scoreBreakdown.entryWindow}/15
                                    </div>
                                  </div>

                                  <div className="calc-pop-section">
                                    <div className="calc-pop-lbl">Что изменит оценку</div>
                                    <div className="calc-pop-note" style={{ color: "var(--ink)" }}>
                                      {getFalsificationTrigger(m)}
                                    </div>
                                  </div>

                                  <div className="calc-pop-section">
                                    <div className="calc-pop-lbl">
                                      Бюджет теста <strong className="mono">~${m.minBudgetUsd}</strong> и срок{" "}
                                      <strong className="mono">{m.estimatedDaysRange}</strong>
                                    </div>
                                    <ul className="calc-pop-list">
                                      <li>Базовый стек (домен, хостинг, аутрич/биллинг): ${m.budgetBreakdown.baseStack}</li>
                                      <li>Сложность прототипа и API: +${m.budgetBreakdown.prototypeApi}</li>
                                      <li>Привлечение первых 50–100 лидов: +${m.budgetBreakdown.acquisition}</li>
                                      <li>
                                        Комплаенс, платежи и сейлз: +${m.budgetBreakdown.complianceSales}
                                      </li>
                                      <li>
                                        Расчётный диапазон по факторам MVP + цикл сделки: {m.estimatedDaysRange} (MVP{" "}
                                        {m.daysFactors.mvpBuildDays} дн. + сделка {m.daysFactors.salesCycleDays} дн.
                                        {m.daysFactors.frictionDays > 0 ? ` + барьеры ${m.daysFactors.frictionDays} дн.` : ""})
                                      </li>
                                    </ul>
                                  </div>

                                  <div className="calc-pop-section">
                                    <div className="calc-pop-lbl">
                                      Источник масштаба · {m.companyValuation}
                                    </div>
                                    <div className="calc-pop-source">
                                      <span>
                                        {m.sourceTitle} · {m.sourceDate} · {m.discoverySource}
                                      </span>
                                      {m.sourceUrl && (
                                        <a href={m.sourceUrl} target="_blank" rel="noreferrer">
                                          Источник ↗
                                        </a>
                                      )}
                                    </div>
                                    <div className="calc-pop-disclaimer">
                                      {HEURISTIC_DISCLAIMER}
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* 4-Step Horizontal Launch Route */}
                            <div>
                              <div className="bento-sec-lbl" style={{ marginBottom: 8 }}>
                                Мини-маршрут запуска · День 1 → День 90
                              </div>
                              <div className="bento-mini-route">
                                {miniRoute.map((step, idx) => (
                                  <div key={idx} className={`bento-route-step ${step.tone || "default"}`}>
                                    <span className="bento-step-lbl mono">{step.label}</span>
                                    <span className="bento-step-txt">{step.detail}</span>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Full Unclipped Bronze-on-Parchment Risk + Falsification Trigger */}
                            <div className="bento-full-risk">
                              <IconAlert size={15} />
                              <div>
                                <span className="bento-risk-title">Главный риск:</span>{" "}
                                <span>{m.failurePoint}</span>
                              </div>
                            </div>

                            <div className="bento-falsification-box">
                              <span className="bento-fals-title">Что изменит оценку:</span>{" "}
                              <span>{getFalsificationTrigger(m)}</span>
                            </div>

                            <div className="bento-flag-actions">
                              <button
                                type="button"
                                className="btn btn-cobalt bento-launch-btn"
                                onClick={() => setSelectedId(m.id)}
                              >
                                Открыть Launch Kit и промпт MVP →
                              </button>
                              <button
                                type="button"
                                className={`btn ${isComp ? "btn-accent" : ""}`}
                                onClick={() => toggleCompare(m.id)}
                              >
                                {isComp ? "В сравнении ✓" : "В сравнение"}
                              </button>
                            </div>
                          </article>
                        );
                      })()}
                    </div>

                    {/* COLUMN 3 (~28%): COMPACT OBSIDIAN KAI (~52%) + PORCELAIN SHIELD (~48%) */}
                    <div className="tri-col-right">
                      <KaiAssistantWidget
                        inlineMode={true}
                        totalModels={allModels.length}
                        passedModels={passedRanked}
                        filteredModels={walletFiltered}
                        rejectedModels={rejectedList}
                        focusedModel={focusedTopModel}
                        neighborModel={neighborTopModel}
                        activeDrawerModel={selectedModel}
                        strategyLabel={teamFilter === "sales" ? "Команда + B2B-сейлз" : "1 специалист · Self-Serve"}
                        budgetLabel={budgetText}
                        teamLabel={teamText}
                        daysLabel={daysText}
                        onOpenModel={(id) => setSelectedId(id)}
                      />

                      <section className="tri-shield-card">
                        <div className="tri-shield-head">
                          <span className="tri-shield-title">
                            Щит отсева · <span className="mono">{rejectedList.length}</span>
                          </span>
                          <button
                            type="button"
                            className="inline-link-btn"
                            onClick={() => setActiveTab("rejected")}
                          >
                            Все →
                          </button>
                        </div>

                        <div className="tri-shield-list">
                          {showcaseRejected.map((m) => {
                            const short = formatShortReject(m);
                            return (
                              <button
                                key={m.id}
                                type="button"
                                className="tri-shield-row"
                                onClick={() => setSelectedId(m.id)}
                              >
                                <span className="tri-shield-left">
                                  <span className="tri-shield-dot" aria-hidden="true" />
                                  <span className="tri-shield-name">{short.company}</span>
                                </span>
                                <span className="tri-shield-reason">{short.reason}</span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="tri-shield-footer">
                          <span className="bento-tg-status">
                            <span className="bento-tg-dot" aria-hidden="true" />
                            <span>TG-брифинг · 09:00 МСК</span>
                          </span>
                          <button
                            type="button"
                            className="inline-link-btn"
                            onClick={() => {
                              setActiveTab("audit");
                              if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                          >
                            Тест →
                          </button>
                        </div>
                      </section>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* 3B. VIEW: ОРБИТА (Interactive Swiss Orbital Radar + Shield Perimeter) */}
            {passedView === "orbit" && (
              <OrbitalRadarView
                allPassed={passedRanked}
                matchingIds={matchingIdSet}
                rejectedModels={rejectedList}
                onOpenPlan={(id) => setSelectedId(id)}
              />
            )}

            {/* 3C. VIEW: КОЛОДА (Tactile Swipe Deck + Finalists Dock) */}
            {passedView === "deck" && (
              <SwipeDeckView
                models={walletFiltered}
                finalistIds={compareIds}
                allMap={allEvaluatedMap}
                onAddFinalist={addFinalist}
                onRemoveFinalist={toggleCompare}
                onGoToCompare={() => setActiveTab("compare")}
                onOpenPlan={(id) => setSelectedId(id)}
              />
            )}

            {/* 3D. VIEW: РЕЕСТР (Detoxed 4-Column Formal Table) */}
            {passedView === "registry" && (
              <>
                <div className="funnel-strip-bar no-print" style={{ marginBottom: 12 }}>
                  <span className="funnel-strip-metrics mono">
                    Поток источников: <strong>{funnelStats.rawScanned}</strong> → Глубокий разбор:{" "}
                    <strong>{Math.max(funnelStats.screened, allModels.length)}</strong> → Допущено (К1–К5):{" "}
                    <strong className="funnel-pass">{passedRanked.length}</strong> · Отсеяно:{" "}
                    <strong className="funnel-fail">{rejectedList.length}</strong>
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm btn-accent"
                    onClick={() => openScanner("batch")}
                  >
                    Авто-поиск (YC + Show HN)
                  </button>
                </div>

                <div className="registry-toolbar no-print">
                  <div className="search-box">
                    <IconSearch size={15} />
                    <input
                      type="text"
                      className="search-input"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Поиск компании или категории..."
                    />
                  </div>

                  <StyledSelectSheet
                    value={sortMode}
                    onChange={(val) => setSortMode(val)}
                    sheetTitle="Сортировка реестра"
                    ariaLabel="Порядок рейтинга"
                    showSortIcon={true}
                    options={
                      [
                        {
                          value: "top_desc",
                          title: "От сильных к слабым",
                          subtitle: `Сначала лидеры по индексу запуска за 90 дней (№ 1 → № ${passedRanked.length})`,
                        },
                        {
                          value: "tz_asc",
                          title: "От слабых к сильным (по ТЗ)",
                          subtitle: `Возрастающий порядок рейтинга согласно ТЗ (№ ${passedRanked.length} → № 1)`,
                        },
                        {
                          value: "capital_light",
                          title: "Мин. бюджет старта",
                          subtitle: "Сначала модели с самыми низкими затратами на тест",
                        },
                        {
                          value: "fast_first_dollar",
                          title: "Быстрая 1-я оплата",
                          subtitle: "Сначала модели с минимальным сроком до первых денег",
                        },
                      ] as StyledSelectOption<typeof sortMode>[]
                    }
                  />
                </div>

                <div className="deal-list-card">
                  <div className="deal-list-head">
                    <span>Модель и компания</span>
                    <span>Выручка и рынок</span>
                    <span>К1–К5 (мин. увер.)</span>
                    <span>Старт и бюджет</span>
                    <span>Индекс и срок</span>
                    <span style={{ textAlign: "right" }}>Действия</span>
                  </div>

                  {registryRows.map((m) => {
                    const isShort = shortlist.includes(m.id);
                    const isTop3 = (m.rankFromTop || 99) <= 3 && !m.ownerDismissed;
                    const isSolo = m.teamFitLabel === "Соло";
                    const ruSector = localizeSector(m.sector);
                    const shortVal = formatValuationShort(m.companyValuation);
                    const minConf = getMinCriteriaConfidence(m);

                    return (
                      <div
                        key={m.id}
                        className={`deal-row ${m.ownerDismissed ? "dismissed" : ""}`}
                        onClick={() => setSelectedId(m.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => e.key === "Enter" && setSelectedId(m.id)}
                      >
                        <div className="deal-col-model hide-mobile">
                          <span className={`rank-num ${isTop3 ? "top" : ""}`}>№ {m.rankFromTop}</span>
                          <CompanyLogo domain={m.companyDomain} company={m.exampleCompany} size={36} />
                          <div className="deal-text">
                            <div className="deal-title-line">
                              <span className="deal-company">{m.exampleCompany}</span>
                              {m.isHeuristicFallback && (
                                <span className="badge badge-warn">Оценка эвристикой (без LLM)</span>
                              )}
                              {m.isLiveScanned && !m.isHeuristicFallback && (
                                <span className="badge badge-live">LIVE</span>
                              )}
                              {m.ownerDismissed && <span className="badge badge-fail">Отклонено</span>}
                              {m.antipatternWarning && (
                                <span className="badge badge-warn" title={m.antipatternWarning}>
                                  <IconAlert size={10} /> Антипаттерн
                                </span>
                              )}
                            </div>
                            <div className="deal-meta-line">
                              {ruSector} · <span className="mono">{shortVal}</span>
                            </div>
                          </div>
                        </div>

                        <div className="deal-col-rev hide-mobile">
                          <div className="deal-rev-check mono">
                            {extractTargetCheck(m.revenueFormat, m.blueprint90d?.defaultArpuUsd)}
                          </div>
                          <div className="deal-meta-line">{trimClean(m.market, 28)}</div>
                        </div>

                        <div className="deal-col-crit hide-mobile">
                          <span className="badge badge-pass mono">5/5</span>
                          <span className="mono" style={{ fontSize: 11.5, color: "var(--ink-secondary)" }}>
                            {minConf}% · {getConfidenceTierShort(minConf)}
                          </span>
                        </div>

                        <div className="deal-col-start hide-mobile">
                          {isSolo && <span className="solo-dot" aria-hidden="true" />}
                          <span>{isSolo ? "Соло" : "B2B-сейлз"}</span>
                          <span className="start-sep">·</span>
                          <span className="mono start-budget">~${m.minBudgetUsd}</span>
                        </div>

                        <div className="deal-col-prob hide-mobile">
                          <div className="prob-top-row">
                            <span className="prob-pct">{m.adjustedProbability90d}</span>
                            <span className="prob-days">{m.estimatedDaysRange}</span>
                          </div>
                          <div className="prob-bar-track">
                            <div className="prob-bar-fill" style={{ width: `${m.adjustedProbability90d}%` }} />
                          </div>
                        </div>

                        <div className="row-actions hide-mobile" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className={`row-action-btn ${isShort ? "active" : ""}`}
                            onClick={() => toggleShortlist(m.id)}
                            title={isShort ? "Убрать из шорт-листа" : "В шорт-лист"}
                            aria-label="Шорт-лист"
                          >
                            <IconBookmark size={14} filled={isShort} />
                          </button>
                          <button
                            type="button"
                            className="row-action-btn row-action-arrow"
                            onClick={() => setSelectedId(m.id)}
                            title="План на 90 дней"
                            aria-label="Открыть"
                          >
                            →
                          </button>
                        </div>

                        {/* Mobile Card */}
                        <div className="mobile-only-card-body">
                          <div className="mobile-card-top">
                            <div className="mobile-card-brand">
                              <CompanyLogo domain={m.companyDomain} company={m.exampleCompany} size={36} />
                              <div className="deal-text">
                                <div className="deal-title-line">
                                  <span className="deal-company">{m.exampleCompany}</span>
                                </div>
                                <div className="deal-meta-line">
                                  {ruSector} · <span className="mono">{shortVal}</span>
                                </div>
                              </div>
                            </div>
                            <span className={`rank-num ${isTop3 ? "top" : ""}`} style={{ width: "auto" }}>
                              № {m.rankFromTop}
                            </span>
                          </div>

                          <div className="mobile-card-mid">
                            <div className="deal-col-start" style={{ fontSize: 13 }}>
                              {isSolo && <span className="solo-dot" aria-hidden="true" />}
                              <span>{isSolo ? "Соло" : "B2B-сейлз"}</span>
                              <span className="start-sep">·</span>
                              <span className="mono start-budget">~${m.minBudgetUsd}</span>
                            </div>
                            <div style={{ display: "flex", alignItems: "baseline", gap: 7 }}>
                              <span className="prob-pct">{m.adjustedProbability90d}</span>
                              <span className="prob-days">{m.estimatedDaysRange}</span>
                            </div>
                          </div>

                          <div className="prob-bar-track">
                            <div className="prob-bar-fill" style={{ width: `${m.adjustedProbability90d}%` }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}

        {/* ============================================================
            TAB 2: REJECTED FUNNEL
           ============================================================ */}
        {activeTab === "rejected" && (
          <>
            <div className="control-bar no-print" style={{ marginBottom: 14 }}>
              {[
                ["ALL", `Все (${rejectCounts.ALL})`],
                ["К1", `К1 · Лицензия / Офлайн (${rejectCounts.К1})`],
                ["К2", `К2 · Разовые (${rejectCounts.К2})`],
                ["К3", `К3 · Чужие деньги (${rejectCounts.К3})`],
                ["К4", `К4 · Трейдинг / Гос (${rejectCounts.К4})`],
                ["К5", `К5 · <$300M (${rejectCounts.К5})`],
                ["ГЕО", `СНГ (${rejectCounts.ГЕО})`],
              ].map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  className={`btn btn-sm ${rejFilter === code ? "btn-primary" : ""}`}
                  onClick={() => setRejFilter(code)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="deal-list-card">
              <div className="deal-head-rejected">
                <span>Фильтр</span>
                <span>Компания</span>
                <span>Причина отсева</span>
                <span style={{ textAlign: "right" }}>Источник</span>
              </div>

              {filteredRejected.map((m) => (
                <div
                  key={m.id}
                  className="deal-row-rejected"
                  onClick={() => setSelectedId(m.id)}
                  role="button"
                  tabIndex={0}
                >
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                    {m.dynamicRejectCodes.map((code) => (
                      <span key={code} className="badge badge-fail">
                        <IconX size={10} /> {code}
                      </span>
                    ))}
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                    <CompanyLogo domain={m.companyDomain} company={m.exampleCompany} size={34} />
                    <div style={{ minWidth: 0 }}>
                      <div className="deal-company">{m.exampleCompany}</div>
                      <div className="deal-meta-line">
                        {localizeSector(m.sector)} · <span className="mono">{formatValuationShort(m.companyValuation)}</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ fontSize: 13, color: "var(--ink-secondary)", lineHeight: 1.45 }}>
                    {m.primaryRejectReason || "Отключена запретом платёжного сплита в стратегии."}
                  </div>

                  <div className="rejected-source-cell" onClick={(e) => e.stopPropagation()}>
                    <a
                      href={m.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rejected-source-link"
                      title={m.sourceTitle}
                    >
                      {m.companyDomain} ↗
                    </a>
                    <div className="mono" style={{ fontSize: 11, color: "var(--ink-muted)" }}>
                      {m.sourceDate}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* ============================================================
            TAB 3: COMPARE, KAI DECISION MEMO & SHORTLIST
           ============================================================ */}
        {activeTab === "compare" && (
          <div className="compare-grid">
            {/* KAI DECISION MEMO (Shown when 2+ finalists are selected) */}
            {decisionMemo && (
              <section className="decision-memo-card">
                <div className="decision-memo-head">
                  <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/images/kai-avatar.jpg?v=3" alt="Кай" className="kai-head-avatar" />
                    <div>
                      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                        <div className="kpi-lbl" style={{ color: "#93C5FD" }}>
                          Вердикт Кая · Выбор 1 финалиста
                        </div>
                        <span className="ai-disclaimer-badge dark">{AI_VERDICT_BADGE}</span>
                      </div>
                      <h3 style={{ color: "#FFFFFF", fontSize: 19, marginTop: 2 }}>
                        {decisionMemo.headline}
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ background: "#FFFFFF", color: "#111827", borderColor: "#FFFFFF" }}
                    onClick={() => setSelectedId(decisionMemo.winner.id)}
                  >
                    Открыть план {decisionMemo.winner.exampleCompany} →
                  </button>
                </div>

                <div className="decision-memo-body">
                  <ul className="decision-reasons">
                    {decisionMemo.reasons.map((r, idx) => (
                      <li key={idx}>{r}</li>
                    ))}
                  </ul>

                  <div className="decision-postponed">
                    {decisionMemo.postponed.map((p) => (
                      <div key={p.model.id} className="decision-postponed-item">
                        <strong>№ {p.model.rankFromTop} {p.model.exampleCompany}:</strong>{" "}
                        <span>{p.reason}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            <div className="memo-card">
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 16,
                }}
              >
                <div>
                  <h3 style={{ marginBottom: 3 }}>Сравнение финалистов (до 4 моделей)</h3>
                  <div style={{ fontSize: 12.8, color: "var(--ink-muted)" }}>
                    Отбирайте модели через «Колоду» или добавляйте вручную ниже.
                  </div>
                </div>
                <CompareModelPicker
                  availableModels={availableToCompare}
                  selectedCount={compareModels.length}
                  maxCount={4}
                  onSelectModel={(id) => toggleCompare(id)}
                />
              </div>

              {compareModels.length === 0 ? (
                <div style={{ color: "var(--ink-muted)", padding: "16px 0" }}>
                  Отберите 2–4 финалиста в режиме «Колода» или выберите модели из списка выше.
                </div>
              ) : (
                <>
                  <div className="table-wrap desktop-table-only">
                    <table className="radar-table">
                      <thead>
                        <tr>
                          <th style={{ width: 170 }}>Параметр</th>
                          {compareModels.map((m) => (
                            <th key={m.id}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                                <span style={{ color: "var(--ink)" }}>
                                  № {m.rankFromTop || "-"} {m.exampleCompany}
                                </span>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-ghost"
                                  onClick={() => toggleCompare(m.id)}
                                >
                                  ✕
                                </button>
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td style={{ fontWeight: 500 }}>Индекс 90 дн. и срок</td>
                          {compareModels.map((m) => (
                            <td key={m.id}>
                              <span className="mono" style={{ fontWeight: 600 }}>{m.adjustedProbability90d}/100</span>{" "}
                              <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                                {m.estimatedDaysRange}
                              </span>
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td style={{ fontWeight: 500 }}>Старт · Бюджет</td>
                          {compareModels.map((m) => (
                            <td key={m.id}>
                              <span>{m.teamFitLabel}</span> · <span className="mono">~${m.minBudgetUsd}</span>
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td style={{ fontWeight: 500 }}>Формат выручки</td>
                          {compareModels.map((m) => (
                            <td key={m.id} style={{ fontSize: 13 }}>{m.revenueFormat}</td>
                          ))}
                        </tr>
                        <tr>
                          <td style={{ fontWeight: 500 }}>Клин против гиганта</td>
                          {compareModels.map((m) => (
                            <td key={m.id} style={{ fontSize: 13, color: "var(--ink-secondary)" }}>
                              {m.blueprint90d?.wedgeAgainstGiant || "—"}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td style={{ fontWeight: 500 }}>Точка отказа</td>
                          {compareModels.map((m) => (
                            <td key={m.id} style={{ fontSize: 13, color: "var(--warn)" }}>
                              {m.failurePoint}
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="mobile-compare-list">
                    {compareModels.map((m) => (
                      <div key={m.id} className="info-panel" style={{ display: "grid", gap: 6 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span className="rank-pill top1">№ {m.rankFromTop} {m.exampleCompany}</span>
                          <span className="mono" style={{ fontSize: 12.5, fontWeight: 600 }}>
                            {m.adjustedProbability90d}/100 · {m.estimatedDaysRange} · ~${m.minBudgetUsd}
                          </span>
                        </div>
                        <button type="button" className="model-title-btn" onClick={() => setSelectedId(m.id)}>
                          {m.name}
                        </button>
                        <div style={{ fontSize: 12.5, color: "var(--warn)" }}>{m.failurePoint}</div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* SHORTLIST */}
            <div className="memo-card">
              <h3>Шорт-лист ({shortlistedModels.length})</h3>
              {shortlistedModels.length === 0 ? (
                <div style={{ color: "var(--ink-muted)" }}>
                  Нажмите на значок закладки у любой модели, чтобы отложить её в шорт-лист запуска.
                </div>
              ) : (
                <div style={{ display: "grid", gap: 8 }}>
                  {shortlistedModels.map((m) => (
                    <div
                      key={m.id}
                      className="info-panel"
                      style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10, cursor: "pointer" }}
                      onClick={() => setSelectedId(m.id)}
                    >
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <span className="rank-pill top1">№ {m.rankFromTop || "-"}</span>
                          <strong>{m.exampleCompany}</strong>
                          <span style={{ color: "var(--ink-muted)" }}>{localizeSector(m.sector)}</span>
                          <span className="mono" style={{ fontWeight: 600 }}>{m.adjustedProbability90d}/100</span>
                          <span className="mono" style={{ color: "var(--ink-muted)" }}>~${m.minBudgetUsd}</span>
                        </div>
                        {notes[m.id] && (
                          <div style={{ fontSize: 12.5, color: "var(--ink-muted)", marginTop: 4 }}>
                            Заметка: {notes[m.id]}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleShortlist(m.id);
                        }}
                      >
                        Убрать
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 4: SYSTEM, TELEGRAM BRIEFING & METHODOLOGY
           ============================================================ */}
        {activeTab === "audit" && (
          <MethodologyAuditTab
            passedModels={passedRanked}
            funnelStats={{
              ...funnelStats,
              screened: Math.max(funnelStats.screened, allModels.length),
              passed: passedRanked.length,
              rejected: rejectedList.length,
            }}
            storageStatus={storageStatus}
            onOpenAutoDiscovery={() => openScanner("batch")}
          />
        )}

        {/* Background listener so Dossier "Спросить Кая" works when not in Top-3 view */}
        {!(activeTab === "passed" && passedView === "top3" && focusedTopModel) && (
          <KaiAssistantWidget
            inlineMode={false}
            totalModels={allModels.length}
            passedModels={passedRanked}
            filteredModels={walletFiltered}
            rejectedModels={rejectedList}
            focusedModel={focusedTopModel}
            neighborModel={neighborTopModel}
            activeDrawerModel={selectedModel}
            strategyLabel={teamFilter === "sales" ? "Команда + B2B-сейлз" : "1 специалист · Self-Serve"}
            budgetLabel={budgetText}
            teamLabel={teamText}
            daysLabel={daysText}
            onOpenModel={(id) => setSelectedId(id)}
          />
        )}
      </main>

      {/* UNIFIED 90-DAY PLAN DRAWER */}
      <ModelDossierDrawer
        model={selectedModel}
        onClose={() => setSelectedId(null)}
        isShortlisted={selectedModel ? shortlist.includes(selectedModel.id) : false}
        onToggleShortlist={toggleShortlist}
        isCompared={selectedModel ? compareIds.includes(selectedModel.id) : false}
        onToggleCompare={toggleCompare}
        ownerNote={selectedModel ? notes[selectedModel.id] || "" : ""}
        onSaveNote={saveNote}
        onDismissWithReason={dismissModelWithReason}
        onRestoreDismissed={restoreDismissedModel}
      />

      {/* LIVE SCANNER MODAL */}
      <LiveScannerModal
        open={scannerOpen}
        initialMode={scannerMode}
        onClose={() => setScannerOpen(false)}
        existingCompanyNames={allModels.map((m) => m.exampleCompany)}
        funnelStats={{
          ...funnelStats,
          screened: Math.max(funnelStats.screened, allModels.length),
          passed: passedRanked.length,
          rejected: rejectedList.length,
        }}
        onAddCards={handleAddScannedCards}
      />

      {/* FLAGSHIP GLASSMORPHIC MOBILE DOCK */}
      <nav className="mobile-bottom-nav no-print" aria-label="Мобильная навигация">
        <button
          type="button"
          className={`mob-nav-btn ${activeTab === "passed" ? "active" : ""}`}
          onClick={() => setActiveTab("passed")}
        >
          <span className="mob-nav-icon-wrap">
            <NavLaunchIcon active={activeTab === "passed"} size={20} />
            <span className="mob-nav-badge">{walletFiltered.length}</span>
          </span>
          <span className="mob-nav-label">Запуск</span>
        </button>
        <button
          type="button"
          className={`mob-nav-btn ${activeTab === "rejected" ? "active" : ""}`}
          onClick={() => setActiveTab("rejected")}
        >
          <span className="mob-nav-icon-wrap">
            <NavRejectedIcon active={activeTab === "rejected"} size={20} />
            <span className="mob-nav-badge">{rejectedList.length}</span>
          </span>
          <span className="mob-nav-label">Отсев</span>
        </button>
        <button
          type="button"
          className="mob-nav-btn scan-cta"
          onClick={() => openScanner("single")}
          aria-label="Сканировать бизнес-модель"
        >
          <span className="mob-nav-icon-wrap">
            <NavScanIcon size={20} />
          </span>
          <span className="mob-nav-label">Скан</span>
        </button>
        <button
          type="button"
          className={`mob-nav-btn ${activeTab === "compare" ? "active" : ""}`}
          onClick={() => setActiveTab("compare")}
        >
          <span className="mob-nav-icon-wrap">
            <NavCompareIcon active={activeTab === "compare"} size={20} />
            <span className="mob-nav-badge">{compareModels.length}</span>
          </span>
          <span className="mob-nav-label">Сравн.</span>
        </button>
        <button
          type="button"
          className={`mob-nav-btn ${activeTab === "audit" ? "active" : ""}`}
          onClick={() => setActiveTab("audit")}
        >
          <span className="mob-nav-icon-wrap">
            <NavSystemIcon active={activeTab === "audit"} size={20} />
          </span>
          <span className="mob-nav-label">Система</span>
        </button>
      </nav>
    </>
  );
}
