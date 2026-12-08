import { EvaluatedModel } from "@/lib/scoring";
import { localizeSector } from "@/lib/formatters";
import {
  formatMoscowDateRu,
  getDigestPortfolioAsync,
  renderDigestCardBuffer,
  renderLeadCardBuffer,
} from "@/lib/og-cards";
import { getRecentDigestModelIds, recordDigestSentIds } from "@/lib/serverStore";

export const TELEGRAM_CAPTION_LIMIT = 1024;

export interface InlineButton {
  text: string;
  url: string;
}

export interface TelegramPostPayload {
  kind: "briefing" | "lead";
  filename: string;
  caption: string;
  captionRawLength: number;
  captionParsedLength: number;
  disableNotification: boolean;
  replyMarkup: { inline_keyboard: InlineButton[][] };
  pngBytes: number;
  modelId?: string;
}

export interface DigestRunResult {
  ok: boolean;
  dryRun: boolean;
  sentCount: number;
  appUrl: string;
  posts: Array<{
    kind: "briefing" | "lead";
    modelId?: string;
    messageId?: number;
    pngBytes: number;
    captionRawLength: number;
    captionParsedLength: number;
    caption: string;
    disableNotification: boolean;
  }>;
}

export function escapeTelegramHtml(input: string): string {
  return String(input)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function escapeHtmlAttr(url: string): string {
  return String(url)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function measureParsedCaptionLength(html: string): number {
  const withoutTags = html.replace(/<[^>]+>/g, "");
  const decoded = withoutTags
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
  return decoded.length;
}

function truncateSentence(text: string, maxLen: number): string {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;

  // Try stopping at a clean clause boundary first
  const candidate = clean.slice(0, maxLen - 1);
  for (const sep of [". ", "; ", " — "]) {
    const idx = candidate.lastIndexOf(sep);
    if (idx >= Math.floor(maxLen * 0.45)) {
      return `${candidate.slice(0, idx).replace(/[.,;:—–-]+$/, "")}.`;
    }
  }
  const lastSpace = candidate.lastIndexOf(" ");
  let base = lastSpace > maxLen * 0.5 ? candidate.slice(0, lastSpace) : candidate;
  base = base.replace(/\s+(?:и|а|но|или|в|во|с|со|к|по|на|от|до|для|за|из)$/i, "");
  return `${base.replace(/[.,;:—–-\s]+$/, "")}…`;
}

function simplifyForExecutive(text: string): string {
  return (text || "")
    .replace(/\([^)]*\)/g, "") // strip parenthetical technical asides
    .replace(/->|→/g, " — ")
    .replace(/\s+([,;:.!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function resolveAppUrl(requestOrigin?: string | null): string {
  const envUrl =
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "") ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "");

  const raw = (envUrl || requestOrigin || "https://kelpie-venture-radar.vercel.app").trim();
  const normalized = raw.replace(/\/+$/, "");
  if (/^https?:\/\/(localhost|127\.0\.0\.1)/i.test(normalized)) {
    return "https://kelpie-venture-radar.vercel.app";
  }
  return normalized;
}

export function getTelegramConfigStatus() {
  const hasBotToken = Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim());
  const hasChatId = Boolean(process.env.TELEGRAM_CHAT_ID?.trim());
  const hasCronSecret = Boolean(process.env.CRON_SECRET?.trim());
  return {
    configured: hasBotToken && hasChatId,
    hasBotToken,
    hasChatId,
    hasCronSecret,
    schedule: "09:00 МСК (06:00 UTC)",
  };
}

export function buildBriefingCaption(
  appUrl: string,
  totalModels: number,
  _passedCount: number,
  rejectedCount: number,
  top10: EvaluatedModel[]
): string {
  const dateShort = formatMoscowDateRu().toLowerCase();
  const header = `<b>VENTURE RADAR · Утренний отбор</b> · ${escapeTelegramHtml(dateShort)}`;
  const summary = `В фокусе ${top10.length} из ${totalModels} моделей · ${rejectedCount} отсеяно щитом`;

  const buildLines = (withBoldInsideLink: boolean, withLinks: boolean) =>
    top10.map((m, i) => {
      const rank = m.rankFromTop || i + 1;
      const safeName = escapeTelegramHtml(m.exampleCompany);
      const linkedName = withLinks
        ? withBoldInsideLink
          ? `<a href="${escapeHtmlAttr(`${appUrl}/?m=${rank}`)}"><b>${safeName}</b></a>`
          : `<a href="${escapeHtmlAttr(`${appUrl}/?m=${rank}`)}">${safeName}</a>`
        : `<b>${safeName}</b>`;
      return `№ ${rank}  ${linkedName} — ${m.adjustedProbability90d}/100 · ~$${m.minBudgetUsd} · ${m.estimatedDaysRange}`;
    });

  // Telegram enforces the 1024-char limit on parsed text (entity URLs don't count against it)
  for (const [boldLink, useLinks] of [
    [true, true],
    [false, true],
    [false, false],
  ] as const) {
    const caption = `${header}\n${summary}\n\n<blockquote>${buildLines(boldLink, useLinks).join("\n")}</blockquote>`;
    if (measureParsedCaptionLength(caption) <= TELEGRAM_CAPTION_LIMIT) {
      return caption;
    }
  }

  return `${header}\n${summary}\n\n<blockquote>${buildLines(false, false).join("\n")}</blockquote>`;
}

export function buildLeadCaption(model: EvaluatedModel, rankIndex: number): string {
  const rank = model.rankFromTop || rankIndex;
  const company = escapeTelegramHtml(model.exampleCompany);
  const sector = escapeTelegramHtml(localizeSector(model.sector).toLowerCase());

  // Plain-language summary of what clients pay for (<= 110 chars, zero jargon)
  const rawPayFor = simplifyForExecutive(model.howItMakesMoney);
  const payFor = escapeTelegramHtml(truncateSentence(rawPayFor, 110));

  // Concrete weekend MVP scope (<= 110 chars)
  const rawMvp = simplifyForExecutive(
    model.blueprint90d?.weeks1_3_mvp ||
      model.blueprint90d?.wedgeAgainstGiant ||
      model.name
  );
  const mvpLine = escapeTelegramHtml(truncateSentence(rawMvp, 110));

  // Concrete 14-day stop-cock kill metric (<= 90 chars)
  const rawStop =
    model.teamFitLabel === "Соло"
      ? "меньше 2 демо-звонков или 3 целевых ответов с 50 касаний — меняем нишу без потерь."
      : "меньше 2 демо-звонков с 50 писем ЛПР — закрываем гипотезу на 14-й день.";
  const stopLine = escapeTelegramHtml(truncateSentence(rawStop, 90));

  const layer1 = `<b>№ ${rank} · ${company}</b> — ${sector}`;
  const layer2 = payFor;
  const layer3 = `<blockquote><b>MVP за выходные:</b> ${mvpLine}\n<b>Стоп-кран (14 дн.):</b> ${stopLine}</blockquote>`;

  return `${layer1}\n\n${layer2}\n\n${layer3}`;
}

export async function buildDailyDigestPayloads(options: {
  appUrl: string;
  withTop3: boolean;
}): Promise<Array<TelegramPostPayload & { buffer: Buffer }>> {
  const { appUrl, withTop3 } = options;
  const recentIds = await getRecentDigestModelIds();
  const portfolio = await getDigestPortfolioAsync(recentIds);
  const leader = portfolio.leader;
  if (!leader) {
    throw new Error("В радаре нет прошедших отбор моделей для формирования брифинга.");
  }

  const payloads: Array<TelegramPostPayload & { buffer: Buffer }> = [];

  // Post #1: Morning Top-10 briefing (with notification sound)
  const briefingPng = await renderDigestCardBuffer();
  const briefingCaption = buildBriefingCaption(
    appUrl,
    portfolio.totalModels,
    portfolio.passedRanked.length,
    portfolio.rejectedList.length,
    portfolio.top10
  );

  payloads.push({
    kind: "briefing",
    filename: "venture-radar-top10.png",
    caption: briefingCaption,
    captionRawLength: briefingCaption.length,
    captionParsedLength: measureParsedCaptionLength(briefingCaption),
    disableNotification: false,
    replyMarkup: {
      inline_keyboard: [
        [
          { text: "Открыть Топ-10 в Радаре", url: appUrl },
          { text: "Орбита", url: `${appUrl}/?view=map` },
        ],
        [
          { text: "Разбор Фаворита № 1", url: `${appUrl}/?model=${encodeURIComponent(leader.id)}` },
        ],
      ],
    },
    pngBytes: briefingPng.length,
    modelId: leader.id,
    buffer: briefingPng,
  });

  // Follow-up: 3 silent lead cards for Top-3 models
  if (withTop3) {
    for (let i = 0; i < portfolio.top3.length; i++) {
      const m = portfolio.top3[i];
      const leadPng = await renderLeadCardBuffer(m.id);
      const leadCaption = buildLeadCaption(m, i + 1);
      const buttons: InlineButton[] = [
        { text: "План на 90 дней", url: `${appUrl}/?model=${encodeURIComponent(m.id)}` },
      ];
      if (/^https?:\/\//i.test(m.companyUrl)) {
        buttons.push({ text: "Сайт эталона", url: m.companyUrl });
      }

      payloads.push({
        kind: "lead",
        filename: `venture-radar-top${i + 1}.png`,
        caption: leadCaption,
        captionRawLength: leadCaption.length,
        captionParsedLength: measureParsedCaptionLength(leadCaption),
        disableNotification: true,
        replyMarkup: {
          inline_keyboard: [buttons],
        },
        pngBytes: leadPng.length,
        modelId: m.id,
        buffer: leadPng,
      });
    }
  }

  return payloads;
}

async function sendTelegramPhoto(
  botToken: string,
  chatId: string,
  post: TelegramPostPayload & { buffer: Buffer }
): Promise<{ message_id: number }> {
  const form = new FormData();
  form.append("chat_id", chatId);
  form.append(
    "photo",
    new Blob([new Uint8Array(post.buffer)], { type: "image/png" }),
    post.filename
  );
  form.append("caption", post.caption);
  form.append("parse_mode", "HTML");
  form.append("disable_notification", post.disableNotification ? "true" : "false");
  form.append("reply_markup", JSON.stringify(post.replyMarkup));

  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
    method: "POST",
    body: form,
  });

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    description?: string;
    result?: { message_id: number };
  };

  if (!res.ok || !data.ok || !data.result) {
    throw new Error(
      `Telegram API error (${res.status}): ${data.description || "Не удалось отправить карточку"}`
    );
  }

  return data.result;
}

export async function dispatchDailyDigest(options: {
  withTop3: boolean;
  dryRun?: boolean;
  requestOrigin?: string | null;
}): Promise<DigestRunResult> {
  const appUrl = resolveAppUrl(options.requestOrigin);
  const payloads = await buildDailyDigestPayloads({
    appUrl,
    withTop3: options.withTop3,
  });

  if (options.dryRun) {
    return {
      ok: true,
      dryRun: true,
      sentCount: 0,
      appUrl,
      posts: payloads.map((p) => ({
        kind: p.kind,
        modelId: p.modelId,
        pngBytes: p.pngBytes,
        captionRawLength: p.captionRawLength,
        captionParsedLength: p.captionParsedLength,
        caption: p.caption,
        disableNotification: p.disableNotification,
      })),
    };
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!botToken || !chatId) {
    throw new Error(
      "Не заданы переменные окружения TELEGRAM_BOT_TOKEN и/или TELEGRAM_CHAT_ID."
    );
  }

  const results: DigestRunResult["posts"] = [];
  for (const post of payloads) {
    const sent = await sendTelegramPhoto(botToken, chatId, post);
    results.push({
      kind: post.kind,
      modelId: post.modelId,
      messageId: sent.message_id,
      pngBytes: post.pngBytes,
      captionRawLength: post.captionRawLength,
      captionParsedLength: post.captionParsedLength,
      caption: post.caption,
      disableNotification: post.disableNotification,
    });
  }

  // Record sent model IDs so tomorrow's digest doesn't spotlight the same company twice in a row
  const sentModelIds = results.map((r) => r.modelId || "").filter(Boolean);
  if (sentModelIds.length > 0) {
    await recordDigestSentIds(sentModelIds);
  }

  return {
    ok: true,
    dryRun: false,
    sentCount: results.length,
    appUrl,
    posts: results,
  };
}
