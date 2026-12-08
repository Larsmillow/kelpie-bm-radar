import fs from "fs";
import path from "path";
import React from "react";
import { ImageResponse } from "next/og";
import modelsData from "@/data/models.json";
import { BusinessModelCard } from "@/types/radar";
import { DEFAULT_STRATEGY, EvaluatedModel, evaluatePortfolio } from "@/lib/scoring";
import { formatValuationShort, localizeSector } from "@/lib/formatters";
import { getMergedModelsSnapshot, getRecentDigestModelIds } from "@/lib/serverStore";

export interface OgFontEntry {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 600 | 700;
  style: "normal";
}

let cachedFonts: OgFontEntry[] | null = null;

function readFontBuffer(filename: string): ArrayBuffer {
  const fontPath = path.join(process.cwd(), "src", "assets", "fonts", filename);
  const buf = fs.readFileSync(fontPath);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

export function getOgFonts(): OgFontEntry[] {
  if (cachedFonts) return cachedFonts;
  cachedFonts = [
    {
      name: "Golos Text",
      data: readFontBuffer("GolosText-Regular.ttf"),
      weight: 400,
      style: "normal",
    },
    {
      name: "Golos Text",
      data: readFontBuffer("GolosText-SemiBold.ttf"),
      weight: 600,
      style: "normal",
    },
    {
      name: "Golos Text",
      data: readFontBuffer("GolosText-Bold.ttf"),
      weight: 700,
      style: "normal",
    },
    {
      name: "IBM Plex Mono",
      data: readFontBuffer("IBMPlexMono-SemiBold.ttf"),
      weight: 600,
      style: "normal",
    },
  ];
  return cachedFonts;
}

function computeDigestPortfolioFromList(
  rawModels: BusinessModelCard[],
  recentSentIds: string[] = []
) {
  const { passedRanked, rejectedList } = evaluatePortfolio(rawModels, {
    ...DEFAULT_STRATEGY,
    sortDirection: "strong_to_weak",
  });

  const strikeZoneModels = passedRanked.filter(
    (m) => m.adjustedProbability90d >= 65 && m.valuationOrderUsdM >= 700
  );

  const recentSet = new Set(recentSentIds);
  const unrepeated = passedRanked.filter((m) => !recentSet.has(m.id));
  const repeated = passedRanked.filter((m) => recentSet.has(m.id));
  const rotatedPool = [...unrepeated, ...repeated];

  const leader = rotatedPool[0] || passedRanked[0] || null;
  const top3 = rotatedPool.slice(0, 3);

  return {
    totalModels: rawModels.length,
    passedRanked,
    rejectedList,
    top10: passedRanked.slice(0, 10),
    top3,
    leader,
    strikeZoneCount: strikeZoneModels.length,
  };
}

export function getDigestPortfolio(recentSentIds: string[] = []) {
  const rawModels = modelsData as unknown as BusinessModelCard[];
  return computeDigestPortfolioFromList(rawModels, recentSentIds);
}

export async function getDigestPortfolioAsync(recentSentIds?: string[]) {
  const [{ allModels }, historyIds] = await Promise.all([
    getMergedModelsSnapshot(),
    recentSentIds ? Promise.resolve(recentSentIds) : getRecentDigestModelIds(),
  ]);
  return computeDigestPortfolioFromList(allModels, historyIds);
}

export function formatMoscowDateRu(date = new Date()): string {
  try {
    const formatted = new Intl.DateTimeFormat("ru-RU", {
      timeZone: "Europe/Moscow",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
    return formatted.replace(/\s*г\.?$/i, "").toUpperCase();
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function truncateClean(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > maxLen * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[.,;:—–-]+$/, "")}…`;
}

function isStrikeZone(model: EvaluatedModel): boolean {
  return model.adjustedProbability90d >= 65 && model.valuationOrderUsdM >= 700;
}

interface CardVisualProps {
  mode: "digest" | "lead";
  model: EvaluatedModel;
  dateLabel: string;
  totalModels?: number;
  passedCount?: number;
  strikeZoneCount?: number;
}

function renderSplitCardElement({
  mode,
  model,
  dateLabel,
  totalModels,
  passedCount,
  strikeZoneCount,
}: CardVisualProps) {
  const ruSector = localizeSector(model.sector);
  const shortVal = formatValuationShort(model.companyValuation);
  const isSolo = model.teamFitLabel === "Соло";
  const teamLabel = isSolo ? "1 чел. · Соло" : "Команда · B2B-сейлз";
  const inZone = isStrikeZone(model);
  const statusBadge =
    mode === "digest"
      ? "ТОП-10 ДНЯ"
      : `ЛИДЕР № ${model.rankFromTop || 1}`;
  const eyebrow =
    mode === "digest"
      ? `ФАВОРИТ № 1 УТРЕННЕГО БРИФИНГА · ${ruSector.toUpperCase()}`
      : `МОДЕЛЬ № ${model.rankFromTop || 1} В РЕЙТИНГЕ · ${ruSector.toUpperCase()}`;
  const subtitle = truncateClean(model.name, 96);
  const titleFontSize = model.exampleCompany.length > 14 ? 52 : 62;

  return (
    <div
      style={{
        width: "1200px",
        height: "630px",
        display: "flex",
        flexDirection: "row",
        fontFamily: "Golos Text",
        backgroundColor: "#FFFFFF",
      }}
    >
      {/* LEFT WHITE COLUMN (~65% = 780px) */}
      <div
        style={{
          width: "780px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "46px 52px 48px 54px",
          backgroundColor: "#FFFFFF",
        }}
      >
        {/* Top badges row */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                gap: "8px",
                backgroundColor: "#111827",
                color: "#FFFFFF",
                padding: "8px 15px",
                borderRadius: "9px",
                fontSize: "13px",
                fontWeight: 700,
                letterSpacing: "0.08em",
              }}
            >
              <svg width="15" height="15" viewBox="0 0 64 64" fill="none">
                <polygon points="10.5,35 20,35 31.2,56.5 21.8,56.5" fill="#FFFFFF" />
                <polygon points="14.2,17.5 23.8,17.5 35.8,41.2 31.2,50.2" fill="#FFFFFF" />
                <polygon points="33.2,52.8 50.8,15.5 57.6,15.5 36.6,57.2" fill="#FFFFFF" />
                <rect x="6.5" y="7.5" width="8.5" height="8.5" rx="1" fill="#34D399" />
              </svg>
              <span>VENTURE RADAR</span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                backgroundColor: "#EBF1FB",
                color: "#0B3B8C",
                border: "1px solid #C6D6F0",
                padding: "8px 14px",
                borderRadius: "9px",
                fontSize: "13px",
                fontWeight: 700,
                letterSpacing: "0.06em",
              }}
            >
              {statusBadge}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              color: "#6B7280",
              fontSize: "13px",
              fontWeight: 600,
              letterSpacing: "0.06em",
            }}
          >
            {dateLabel}
          </div>
        </div>

        {/* Center Headline & Niche Subtitle */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "16px",
            marginTop: "4px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              fontSize: "13.5px",
              fontWeight: 700,
              letterSpacing: "0.07em",
              color: "#1346A8",
            }}
          >
            {eyebrow}
          </div>

          <div
            style={{
              display: "flex",
              fontSize: `${titleFontSize}px`,
              fontWeight: 700,
              letterSpacing: "-0.025em",
              lineHeight: 1.04,
              color: "#111827",
            }}
          >
            {model.exampleCompany}
          </div>

          <div
            style={{
              display: "flex",
              fontSize: "27px",
              fontWeight: 400,
              lineHeight: 1.38,
              color: "#374151",
              maxWidth: "670px",
            }}
          >
            {subtitle}
          </div>
        </div>

        {/* Bottom 2 compact metric tiles */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            gap: "16px",
          }}
        >
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: "6px",
              backgroundColor: "#F8F9FA",
              border: "1px solid #EAECEF",
              borderRadius: "14px",
              padding: "18px 22px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "12px",
                fontWeight: 600,
                letterSpacing: "0.06em",
                color: "#6B7280",
              }}
            >
              КОМАНДА / СТАРТ
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                gap: "8px",
                fontSize: "21px",
                fontWeight: 600,
                color: "#111827",
              }}
            >
              {isSolo && (
                <div
                  style={{
                    width: "9px",
                    height: "9px",
                    borderRadius: "99px",
                    backgroundColor: "#10B981",
                  }}
                />
              )}
              <span>{teamLabel}</span>
            </div>
          </div>

          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: "6px",
              backgroundColor: "#F8F9FA",
              border: "1px solid #EAECEF",
              borderRadius: "14px",
              padding: "18px 22px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "12px",
                fontWeight: 600,
                letterSpacing: "0.06em",
                color: "#6B7280",
              }}
            >
              МАСШТАБ ЭТАЛОНА
            </div>
            <div
              style={{
                display: "flex",
                fontFamily: "IBM Plex Mono",
                fontSize: "21px",
                fontWeight: 600,
                color: "#111827",
                letterSpacing: "-0.02em",
              }}
            >
              {shortVal}
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT NORD COBALT COLUMN (~35% = 420px) */}
      <div
        style={{
          width: "420px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "46px 40px 48px 42px",
          background: "linear-gradient(160deg, #1346A8 0%, #0B3B8C 58%, #072863 100%)",
          color: "#FFFFFF",
        }}
      >
        {/* Top label */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "8px",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: "13px",
              fontWeight: 700,
              letterSpacing: "0.09em",
              color: "rgba(255, 255, 255, 0.78)",
            }}
          >
            ИНДЕКС 90 ДН. (0–100)
          </div>
          <div
            style={{
              width: "46px",
              height: "3px",
              borderRadius: "99px",
              backgroundColor: "#34D399",
            }}
          />
        </div>

        {/* Huge Center Probability + Start Budget & Timeline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "24px",
          }}
        >
          <div
            style={{
              display: "flex",
              fontFamily: "IBM Plex Mono",
              fontSize: "106px",
              fontWeight: 600,
              letterSpacing: "-0.04em",
              lineHeight: 0.96,
              color: "#FFFFFF",
            }}
          >
            {model.adjustedProbability90d}
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "row",
              gap: "14px",
            }}
          >
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: "4px",
                backgroundColor: "rgba(255, 255, 255, 0.1)",
                border: "1px solid rgba(255, 255, 255, 0.16)",
                borderRadius: "12px",
                padding: "13px 15px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: "11px",
                  fontWeight: 600,
                  letterSpacing: "0.05em",
                  color: "rgba(255, 255, 255, 0.72)",
                }}
              >
                БЮДЖЕТ
              </div>
              <div
                style={{
                  display: "flex",
                  fontFamily: "IBM Plex Mono",
                  fontSize: "23px",
                  fontWeight: 600,
                  color: "#FFFFFF",
                }}
              >
                ~${model.minBudgetUsd}
              </div>
            </div>

            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: "4px",
                backgroundColor: "rgba(255, 255, 255, 0.1)",
                border: "1px solid rgba(255, 255, 255, 0.16)",
                borderRadius: "12px",
                padding: "13px 15px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: "11px",
                  fontWeight: 600,
                  letterSpacing: "0.05em",
                  color: "rgba(255, 255, 255, 0.72)",
                }}
              >
                1-Я ОПЛАТА
              </div>
              <div
                style={{
                  display: "flex",
                  fontFamily: "IBM Plex Mono",
                  fontSize: "23px",
                  fontWeight: 600,
                  color: "#FFFFFF",
                }}
              >
                {model.estimatedDaysRange}
              </div>
            </div>
          </div>

          {mode === "digest" && totalModels && passedCount !== undefined && (
            <div
              style={{
                display: "flex",
                fontSize: "13px",
                fontWeight: 400,
                color: "rgba(255, 255, 255, 0.76)",
              }}
            >
              Проверено {totalModels} · Прошли {passedCount} · В зоне удара {strikeZoneCount ?? 0}
            </div>
          )}
        </div>

        {/* Bottom Contrasting Pill */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: "10px",
            backgroundColor: "#FFFFFF",
            color: "#0B3B8C",
            borderRadius: "12px",
            padding: "16px 20px",
            fontSize: "15px",
            fontWeight: 700,
            letterSpacing: "0.06em",
          }}
        >
          <div
            style={{
              width: "10px",
              height: "10px",
              borderRadius: "99px",
              backgroundColor: inZone ? "#10B981" : "#1346A8",
            }}
          />
          <span>{inZone ? "В ЗОНЕ УДАРА · 5/5" : "ПРОШЛА ОТБОР · 5/5"}</span>
        </div>
      </div>
    </div>
  );
}

export async function createDigestCardResponse(): Promise<ImageResponse> {
  const portfolio = await getDigestPortfolioAsync();
  const leader = portfolio.leader;
  if (!leader) {
    throw new Error("No passed models available to render digest card");
  }

  return new ImageResponse(
    renderSplitCardElement({
      mode: "digest",
      model: leader,
      dateLabel: formatMoscowDateRu(),
      totalModels: portfolio.totalModels,
      passedCount: portfolio.passedRanked.length,
      strikeZoneCount: portfolio.strikeZoneCount,
    }),
    {
      width: 1200,
      height: 630,
      fonts: getOgFonts(),
    }
  );
}

export async function createLeadCardResponse(modelIdOrRank?: string | null): Promise<ImageResponse> {
  const portfolio = await getDigestPortfolioAsync();
  let model: EvaluatedModel | undefined;

  if (modelIdOrRank) {
    const clean = modelIdOrRank.trim();
    model =
      portfolio.passedRanked.find((m) => m.id === clean) ||
      portfolio.passedRanked.find((m) => String(m.rankFromTop) === clean) ||
      portfolio.rejectedList.find((m) => m.id === clean);
  }

  const target = model || portfolio.leader;
  if (!target) {
    throw new Error("No models available to render lead card");
  }

  return new ImageResponse(
    renderSplitCardElement({
      mode: "lead",
      model: target,
      dateLabel: formatMoscowDateRu(),
    }),
    {
      width: 1200,
      height: 630,
      fonts: getOgFonts(),
    }
  );
}

export async function renderDigestCardBuffer(): Promise<Buffer> {
  const res = await createDigestCardResponse();
  const ab = await res.arrayBuffer();
  return Buffer.from(ab);
}

export async function renderLeadCardBuffer(modelId: string): Promise<Buffer> {
  const res = await createLeadCardResponse(modelId);
  const ab = await res.arrayBuffer();
  return Buffer.from(ab);
}
