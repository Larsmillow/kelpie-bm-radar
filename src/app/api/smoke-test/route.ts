import { NextRequest, NextResponse } from "next/server";
import { Locale, normalizeLocale } from "@/lib/i18n-shared";

export const runtime = "nodejs";
export const maxDuration = 30;

export interface SmokeTestKit {
  landingSpec: {
    brandName: string;
    eyebrow: string;
    headline: string;
    subheadline: string;
    priceLabel: string;
    ctaPrimary: string;
    ctaSecondary: string;
    bullets: string[];
    giantName: string;
    giantPain: string;
    ourAdvantage: string;
    pilotGuarantee: string;
  };
  landingHtml: string;
  outreachPack: Array<{
    channel: string;
    timing: string;
    subject: string;
    body: string;
  }>;
  custdevScript: {
    duration: string;
    opening: string;
    killerMoneyQuestion: string;
    objectionHandler: string;
  };
  killOrScaleRule: {
    sampleSize: string;
    killThreshold: string;
    scaleThreshold: string;
  };
  devilsAdvocate: {
    verdictHeadline: string;
    failureScenarios: Array<{
      title: string;
      mechanism: string;
    }>;
    hiddenCosts90d: string;
    cheapExperiment7d: string;
  };
  engine: string;
}

function escapeHtml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildStandaloneLandingHtml(spec: SmokeTestKit["landingSpec"]): string {
  const bulletsHtml = spec.bullets
    .map(
      (b) => `
      <div class="feat-item">
        <div class="feat-dot"></div>
        <div>${escapeHtml(b)}</div>
      </div>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(spec.brandName)} — ${escapeHtml(spec.headline)}</title>
<style>
  :root { --bg:#fafaf8; --card:#ffffff; --ink:#111318; --muted:#565e6d; --border:#e4e6eb; --accent:#0b6b46; --accent-soft:#ecfdf5; }
  * { box-sizing:border-box; margin:0; padding:0; }
  body { font-family:-apple-system,BlinkMacSystemFont,'Inter','Segoe UI',sans-serif; background:var(--bg); color:var(--ink); line-height:1.5; -webkit-font-smoothing:antialiased; }
  .wrap { max-width:920px; margin:0 auto; padding:24px 20px 64px; }
  header { display:flex; justify-content:space-between; align-items:center; padding-bottom:28px; border-bottom:1px solid var(--border); }
  .logo { font-weight:800; font-size:17px; letter-spacing:-0.02em; display:flex; align-items:center; gap:8px; }
  .logo-sq { width:22px; height:22px; border-radius:6px; background:var(--ink); color:#fff; display:grid; place-items:center; font-size:12px; font-weight:800; }
  .nav-cta { font-size:13px; font-weight:600; color:var(--ink); text-decoration:none; padding:7px 14px; border:1px solid var(--border); border-radius:7px; background:#fff; }
  .hero { padding:44px 0 32px; text-align:left; max-width:740px; }
  .eyebrow { display:inline-block; font-size:12px; font-weight:700; color:var(--accent); background:var(--accent-soft); border:1px solid #a7f3d0; padding:4px 10px; border-radius:99px; margin-bottom:16px; }
  h1 { font-size:clamp(28px,5vw,42px); font-weight:800; letter-spacing:-0.03em; line-height:1.12; margin-bottom:16px; }
  .sub { font-size:16.5px; color:var(--muted); margin-bottom:26px; max-width:640px; }
  .capture-box { background:var(--card); border:1px solid var(--border); border-radius:12px; padding:18px; box-shadow:0 4px 20px rgba(17,19,24,0.04); max-width:600px; }
  .form-row { display:flex; gap:10px; flex-wrap:wrap; }
  input[type=email] { flex:1 1 220px; height:44px; padding:0 14px; border:1px solid #cfd4dc; border-radius:8px; font-size:14.5px; outline:none; }
  input[type=email]:focus { border-color:var(--ink); }
  button.primary { height:44px; padding:0 20px; background:var(--ink); color:#fff; border:none; border-radius:8px; font-size:14px; font-weight:700; cursor:pointer; white-space:nowrap; }
  button.primary:hover { background:#272c38; }
  .price-meta { margin-top:10px; font-size:12.5px; color:var(--muted); display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; }
  .grid-2 { display:grid; grid-template-columns:repeat(auto-fit,minmax(260px,1fr)); gap:16px; margin-top:32px; }
  .card { background:var(--card); border:1px solid var(--border); border-radius:12px; padding:20px; }
  .card h3 { font-size:14px; text-transform:uppercase; letter-spacing:0.05em; color:var(--muted); margin-bottom:12px; }
  .feat-item { display:flex; gap:10px; align-items:flex-start; margin-bottom:11px; font-size:14px; }
  .feat-dot { width:8px; height:8px; border-radius:50%; background:var(--accent); margin-top:7px; flex-shrink:0; }
  .vs-row { font-size:13.5px; padding:10px 12px; border-radius:8px; margin-bottom:10px; }
  .vs-bad { background:#fef2f2; border:1px solid #fecaca; color:#991b1b; }
  .vs-good { background:var(--accent-soft); border:1px solid #a7f3d0; color:#065f46; }
  .guarantee { margin-top:24px; padding:16px 20px; border-radius:10px; background:#f3f4f6; font-size:13.5px; color:var(--ink); border:1px solid var(--border); }
  #thanks { display:none; padding:12px 14px; border-radius:8px; background:var(--accent-soft); border:1px solid #a7f3d0; color:#065f46; font-weight:600; font-size:14px; }
</style>
</head>
<body>
  <div class="wrap">
    <header>
      <div class="logo"><span class="logo-sq">${escapeHtml(spec.brandName.slice(0, 1).toUpperCase())}</span>${escapeHtml(spec.brandName)}</div>
      <a class="nav-cta" href="#pilot">${escapeHtml(spec.ctaSecondary)}</a>
    </header>
    <section class="hero">
      <div class="eyebrow">${escapeHtml(spec.eyebrow)}</div>
      <h1>${escapeHtml(spec.headline)}</h1>
      <p class="sub">${escapeHtml(spec.subheadline)}</p>
      <div class="capture-box" id="pilot">
        <form id="leadForm" class="form-row">
          <input type="email" id="emailInput" required placeholder="Enter your work email..." />
          <button type="submit" class="primary">${escapeHtml(spec.ctaPrimary)}</button>
        </form>
        <div id="thanks">Spot reserved. We will send your 10-minute sandbox setup link within 2 hours.</div>
        <div class="price-meta">
          <span><strong>${escapeHtml(spec.priceLabel)}</strong> · Month-to-month</span>
          <span>No annual lock-in · Cancel in 1 click</span>
        </div>
      </div>
    </section>
    <section class="grid-2">
      <div class="card">
        <h3>What you get on Day 1</h3>
        ${bulletsHtml}
      </div>
      <div class="card">
        <h3>Why teams switch from ${escapeHtml(spec.giantName)}</h3>
        <div class="vs-row vs-bad"><strong>${escapeHtml(spec.giantName)}:</strong> ${escapeHtml(spec.giantPain)}</div>
        <div class="vs-row vs-good"><strong>${escapeHtml(spec.brandName)}:</strong> ${escapeHtml(spec.ourAdvantage)}</div>
      </div>
    </section>
    <div class="guarantee"><strong>Founding Pilot Guarantee:</strong> ${escapeHtml(spec.pilotGuarantee)}</div>
  </div>
  <script>
    document.getElementById('leadForm').addEventListener('submit', function(e) {
      e.preventDefault();
      document.getElementById('leadForm').style.display = 'none';
      document.getElementById('thanks').style.display = 'block';
    });
  </script>
</body>
</html>`;
}

function buildDeterministicKit(model: Record<string, unknown>, locale: Locale = "ru"): SmokeTestKit {
  const isEn = locale === "en";
  const company = String(model.exampleCompany || "Market Leader");
  const name = String(model.name || "B2B SaaS Model");
  const target = String(model.targetCustomer || "SMB Owners");
  const failurePoint = String(
    model.failurePoint ||
      (isEn
        ? "Long sales cycle and low trust in a new brand"
        : "Длинный цикл продаж и недоверие к новому бренду")
  );
  const bp = (model.blueprint90d || {}) as Record<string, unknown>;
  const arpu = Number(bp.defaultArpuUsd || 149);
  const wedge = String(
    bp.wedgeAgainstGiant ||
      (isEn
        ? `Focused self-serve tool with zero annual contracts that solves the core pain of ${company} users in 10 minutes.`
        : `Узкий self-serve инструмент без годовых контрактов, который решает главную боль клиентов ${company} за 10 минут настройки.`)
  );

  const BRAND_PRESETS: Record<string, string> = {
    Podium: "CallCatch",
    Gorgias: "ReplyDock",
    Squire: "TrimFlow",
    Calendly: "SlotSync",
    MaintainX: "FixPulse",
    Loom: "ClipBrief",
    Intercom: "DeskPilot",
    Klaviyo: "CartFlow",
    ElevenLabs: "VoiceForge",
  };
  const brandClean = company.split(/[\s/]/)[0].replace(/[^a-zA-Z]/g, "") || "Pulse";
  const brandName = BRAND_PRESETS[company] || `${brandClean}Flow`;

  const landingSpec: SmokeTestKit["landingSpec"] = {
    brandName,
    eyebrow: `Focused, no-contract alternative to ${company}`,
    headline: `Get 80% of ${company}'s revenue impact in 10 minutes — without enterprise contracts.`,
    subheadline: `Built specifically for lean teams who want fast self-serve setup, transparent flat pricing, and zero sales calls.`,
    priceLabel: `$${arpu}/mo flat`,
    ctaPrimary: "Start 7-Day Pilot",
    ctaSecondary: "See 3-Min Demo",
    bullets: [
      `Live in under 10 minutes with self-serve onboarding — no 3-week implementation.`,
      `Transparent $${arpu}/mo flat subscription with month-to-month flexibility.`,
      `Purpose-built workflow covering the exact daily job without bloated enterprise menus.`,
    ],
    giantName: company,
    giantPain: `Heavy annual contracts, opaque add-on fees, and enterprise complexity designed for 500-person teams.`,
    ourAdvantage: `One sharp workflow, flat $${arpu}/mo card billing, and direct founder support during your 7-day pilot.`,
    pilotGuarantee: `Launch your pilot in 48 hours. If it does not save your team time or capture real pipeline in 14 days, you pay $0.`,
  };

  return {
    landingSpec,
    landingHtml: buildStandaloneLandingHtml(landingSpec),
    outreachPack: [
      {
        channel: isEn ? "Cold Email #1 (Incumbent Pain)" : "Cold Email #1 (Боль гиганта)",
        timing: isEn ? "Day 1 · 50 target decision-makers" : "День 1 · Отправка 50 целевым ЛПР",
        subject: `Quick question about your ${company} setup`,
        body: `Hi [First Name],\n\nNoticed you're running operations in [City/Niche]. A lot of teams we speak with like what ${company} does, but hate being locked into bloated annual plans just to use the core workflow.\n\nWe built a lightweight alternative (${brandName}) that sets up in 10 minutes at a flat $${arpu}/mo — month-to-month, zero sales demos.\n\nWant me to send a 90-second Loom showing how it works for a team your size?\n\nBest,\n[Your Name]`,
      },
      {
        channel: isEn ? "LinkedIn / WhatsApp DM (Direct Wedge)" : "LinkedIn / WhatsApp DM (Прямой клин)",
        timing: isEn ? "Day 2 · Short, zero-spam touch" : "День 2 · Короткое касание без спама",
        subject: "Short DM",
        body: `Hey [First Name] — quick question: are you currently using ${company} or handling this manually? We're onboarding 5 founding teams onto a faster, no-contract version ($${arpu}/mo) with 7-day free pilot. Worth a 5-min look?`,
      },
      {
        channel: isEn ? "Follow-up #2 (Close the Loop)" : "Follow-up #2 (Триггер срочности)",
        timing: isEn ? "Day 5 · Unanswered opens" : "День 5 · Тем, кто открыл письмо, но не ответил",
        subject: `Re: Quick question about your ${company} setup`,
        body: `Hi [First Name],\n\nClosing the loop here — we have 2 founding pilot slots left this week where I personally migrate your setup for free in 15 minutes.\n\nIf you're happy with your current setup, no worries at all — just reply "all set" and I won't follow up again.`,
      },
    ],
    custdevScript: isEn
      ? {
          duration: "10 minutes (strict timebox, zero slide decks)",
          opening: `"Thanks for the 10 minutes. No slide deck today — I just want 3 minutes to understand how you currently handle (${name.slice(0, 60)}) and where time or revenue is slipping."`,
          killerMoneyQuestion: `"If I have a working sandbox live for your team by Friday with a 100% money-back guarantee, would you put a card down at $${arpu}/mo after a 7-day free pilot?"`,
          objectionHandler: `If they say "looks great, check back next month" — that's a polite no. Ask: "What is the exact one thing missing for you to switch this week?" Their answer exposes the real blocker.`,
        }
      : {
          duration: "10 минут (жёсткий тайминг без презентации слайдов)",
          opening: `«Спасибо за 10 минут. Я не буду показывать длинную презентацию — хочу за 3 минуты понять, как у вас сейчас устроен процесс (${name.slice(0, 60)}) и где вы теряете деньги или время.»`,
          killerMoneyQuestion: `«Если к пятнице я настрою вам рабочий пилот под ваш аккаунт с гарантией возврата, готовы привязать карту на $${arpu}/мес с 7-дневным бесплатным периодом прямо сейчас?»`,
          objectionHandler: `Если говорят «интересно, напишите через месяц» — это мягкий отказ. Спросите: «Чего ровно одного не хватает, чтобы включить это уже на этой неделе?» Ответ даст настоящую точку отказа.`,
        },
    killOrScaleRule: isEn
      ? {
          sampleSize: `50 targeted decision-makers (${target.slice(0, 55)}) + 100 clicks to the Smoke-Test landing page within 14 days`,
          killThreshold: "Fewer than 3 interested replies AND 0 card commitments → kill the hypothesis on Day 14 and pick the next model.",
          scaleThreshold: `5+ qualified discovery calls AND at least 2 paid commitments at $${arpu}/mo → lock demand and ship the production MVP.`,
        }
      : {
          sampleSize: "50 целевых контактов (${target.slice(0, 55)}) + 100 кликов на Smoke-Test лендинг за 14 дней".replace(
            "${target.slice(0, 55)}",
            target.slice(0, 55)
          ),
          killThreshold: "Меньше 3 ответов с интересом И 0 готовых оставить карту на пилот → закрываем гипотезу на 14-й день и берём следующую модель из радара.",
          scaleThreshold: "От 5 целевых созвонов И минимум 2 предоплаты / привязки карты по $${arpu}/мес → фиксируем спрос и допиливаем MVP до релиза.".replace(
            "${arpu}",
            String(arpu)
          ),
        },
    devilsAdvocate: isEn
      ? {
          verdictHeadline: `How a founding team could burn 90 days chasing a ${company} wedge`,
          failureScenarios: [
            {
              title: "1. Primary Failure Point Trap",
              mechanism: `${failurePoint}. Unless mitigated architecturally before writing heavy code, your first 20 leads will churn during onboarding.`,
            },
            {
              title: "2. False Positives from Polite Discovery Calls",
              mechanism: `Target buyers (${target.slice(0, 80)}) often praise a cheaper tool verbally while delaying migration due to workflow inertia.`,
            },
            {
              title: "3. Underestimating Paid Acquisition (CAC)",
              mechanism: `Competing head-to-head with ${company} on Google Ads ($15–$40 CPC) burns runway fast — survive early via direct outreach and a tight wedge: ${wedge.slice(0, 120)}`,
            },
          ],
          hiddenCosts90d: `Domain warmup & outbound inbox tools ($80/mo), telephony/API costs ($100–$250/mo), Apollo/Clay lead lists ($150/mo), and 2.9% Stripe fees.`,
          cheapExperiment7d: `Deploy the exported HTML landing page on a $12 domain, pull 100 matching accounts from Google Maps/Apollo, send the 3-step sequence, and verify if at least 2 buyers commit to $${arpu}/mo.`,
        }
      : {
          verdictHeadline: `Почему команда может сжечь 90 дней впустую на аналоге ${company}`,
          failureScenarios: [
            {
              title: "1. Ловушка главной точки отказа",
              mechanism: `${failurePoint}. Если не обойти это архитектурно до написания кода, первые 20 лидов сольются на этапе подключения.`,
            },
            {
              title: "2. Ложный позитив от вежливых интервью",
              mechanism: `Целевые клиенты (${target.slice(0, 80)}) часто хвалят дешёвую альтернативу на словах, но не готовы мигрировать рабочие процессы из-за инерции команды.`,
            },
            {
              title: "3. Недооценка стоимости привлечения (CAC)",
              mechanism: `В нише с гигантом ${company} клики в Google Ads перегреты ($15–$40 за клик). Ставка на платную рекламу с нуля убьёт экономику до первых 5 продаж — выжить можно только через прямой точечный аутрич и клин: ${wedge.slice(0, 120)}`,
            },
          ],
          hiddenCosts90d: `Прогрев доменов и почты для аутрича ($80/мес), API/телефония/интеграции ($100–$250/мес), парсинг базы ЛПР (Apollo/Clay $150/мес) и Stripe комиссия 2.9%.`,
          cheapExperiment7d: `Поднять скачанный HTML-лендинг на домене за $12, спарсить 100 целевых компаний из Google Maps/Apollo, отправить 3-шаговую серию писем и проверить, дадут ли хотя бы 2 клиента согласие на предоплату $${arpu}/мес.`,
        },
    engine: isEn ? "Validation Engine v2.4" : "Модуль валидации v2.4",
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const locale = normalizeLocale(body?.locale);
    const isEn = locale === "en";
    const model = body?.model;
    if (!model || !model.exampleCompany) {
      return NextResponse.json(
        { error: isEn ? "Model card payload is missing." : "Не переданы данные карточки модели." },
        { status: 400 }
      );
    }

    const fallback = buildDeterministicKit(model, locale);
    const groqKey = process.env.GROQ_API_KEY;
    const geminiKey = process.env.GEMINI_API_KEY;

    const bp = model.blueprint90d || {};
    const prompt = isEn
      ? `You are a tough B2B founder and venture partner. Generate a 48-hour Smoke-Test Kit and Devil's Advocate stress test for a fast wedge product challenging "${model.exampleCompany}" (${model.companyValuation}).

Model context:
- Niche: ${model.name}
- Revenue mechanics: ${model.howItMakesMoney}
- Pricing format: ${model.revenueFormat}
- Target buyer: ${model.targetCustomer}
- Market: ${model.market}
- Primary failure point: ${model.failurePoint}
- Entry wedge: ${bp.wedgeAgainstGiant || "Focused self-serve without annual contracts"}
- Target pilot check: $${bp.defaultArpuUsd || 149}/mo

Return STRICTLY valid JSON without markdown:
{
  "landingSpec": {
    "brandName": "Clean 1-2 word English brand name",
    "eyebrow": "Short tagline (Alternative to ${model.exampleCompany}...)",
    "headline": "Sharp English headline targeting core buyer pain (<= 12 words)",
    "subheadline": "1 concrete English sentence with measurable outcome",
    "priceLabel": "e.g. $149/mo flat",
    "ctaPrimary": "Start 7-Day Pilot",
    "ctaSecondary": "Watch 2-Min Demo",
    "bullets": ["Concrete benefit 1 (EN)", "Concrete benefit 2 (EN)", "Concrete benefit 3 (EN)"],
    "giantName": "${model.exampleCompany}",
    "giantPain": "Main incumbent pain in English (1 sentence)",
    "ourAdvantage": "Our wedge advantage in English (1 sentence)",
    "pilotGuarantee": "Zero-risk pilot guarantee in English (1 sentence)"
  },
  "outreachPack": [
    { "channel": "Cold Email #1 (Incumbent Pain)", "timing": "Day 1", "subject": "EN subject", "body": "Crisp English cold email (<= 85 words) with clear wedge" },
    { "channel": "LinkedIn / WhatsApp DM", "timing": "Day 2", "subject": "DM", "body": "Short English DM (<= 55 words)" },
    { "channel": "Follow-up #2 (Close Loop)", "timing": "Day 5", "subject": "Re: ...", "body": "Short English follow-up (<= 55 words)" }
  ],
  "custdevScript": {
    "duration": "10 minutes",
    "opening": "Exact call opener (English)",
    "killerMoneyQuestion": "Direct card/prepay ask (English)",
    "objectionHandler": "Soft-no objection handler (English)"
  },
  "killOrScaleRule": {
    "sampleSize": "Exact 14-day sample size target (English)",
    "killThreshold": "Exact threshold to kill hypothesis (English)",
    "scaleThreshold": "Exact threshold to ship MVP (English)"
  },
  "devilsAdvocate": {
    "verdictHeadline": "Blunt English risk headline",
    "failureScenarios": [
      { "title": "Failure scenario #1 (EN)", "mechanism": "Specific failure mechanism (EN, 1-2 sentences)" },
      { "title": "Failure scenario #2 (EN)", "mechanism": "Specific failure mechanism (EN, 1-2 sentences)" },
      { "title": "Failure scenario #3 (EN)", "mechanism": "Specific failure mechanism (EN, 1-2 sentences)" }
    ],
    "hiddenCosts90d": "Specific hidden USD costs over 90 days (EN)",
    "cheapExperiment7d": "Specific 7-day $200 experiment before writing code (EN)"
  }
}`
      : `Ты жёсткий B2B-фаундер и венчурный партнёр. Сгенерируй боевой 48-часовой комплект проверки спроса (Smoke-Test Kit) и стресс-тест «Адвокат дьявола» для запуска быстрого конкурента-клина против компании "${model.exampleCompany}" (${model.companyValuation}).

Вводные модели:
- Ниша: ${model.name}
- Как зарабатывает: ${model.howItMakesMoney}
- Формат выручки: ${model.revenueFormat}
- Целевой клиент: ${model.targetCustomer}
- Рынок: ${model.market}
- Главная точка отказа: ${model.failurePoint}
- Клин против гиганта: ${bp.wedgeAgainstGiant || "Узкий self-serve без годовых контрактов"}
- Рекомендуемый чек пилота: $${bp.defaultArpuUsd || 149}/мес

Верни СТРОГО валидный JSON без markdown:
{
  "landingSpec": {
    "brandName": "Короткое чистое английское имя бренда без штампов (1-2 слова)",
    "eyebrow": "Короткий английский теглайн (Alternative to ${model.exampleCompany}...)",
    "headline": "Мощный конкретный английский заголовок под боль клиента (до 12 слов)",
    "subheadline": "1 конкретное английское предложение с измеримой выгодой",
    "priceLabel": "Например: $149/mo flat",
    "ctaPrimary": "Start 7-Day Pilot",
    "ctaSecondary": "Watch 2-Min Demo",
    "bullets": ["Конкретная выгода 1 (EN)", "Конкретная выгода 2 (EN)", "Конкретная выгода 3 (EN)"],
    "giantName": "${model.exampleCompany}",
    "giantPain": "Главная боль гиганта на английском (1 предложение)",
    "ourAdvantage": "Наше преимущество на английском (1 предложение)",
    "pilotGuarantee": "Честная гарантия пилота без риска на английском (1 предложение)"
  },
  "outreachPack": [
    { "channel": "Cold Email #1 (на боль гиганта)", "timing": "День 1", "subject": "EN subject", "body": "Короткое живое английское письмо ЛПР (до 85 слов) с конкретным клином" },
    { "channel": "LinkedIn / WhatsApp DM", "timing": "День 2", "subject": "DM", "body": "Короткое сообщение на английском (до 55 слов)" },
    { "channel": "Follow-up #2 (закрытие петли)", "timing": "День 5", "subject": "Re: ...", "body": "Короткий дожим на английском (до 55 слов)" }
  ],
  "custdevScript": {
    "duration": "10 минут",
    "opening": "Точная фраза старта созвона (на русском для собственника)",
    "killerMoneyQuestion": "Прямой вопрос на предоплату/карту (на русском)",
    "objectionHandler": "Как отработать мягкий отказ (на русском)"
  },
  "killOrScaleRule": {
    "sampleSize": "Точный объём выборки за 14 дней (на русском)",
    "killThreshold": "При какой цифре беспощадно режем гипотезу (на русском)",
    "scaleThreshold": "При какой цифре начинаем писать MVP (на русском)"
  },
  "devilsAdvocate": {
    "verdictHeadline": "Жёсткий заголовок риска на русском",
    "failureScenarios": [
      { "title": "Сценарий провала #1 (RU)", "mechanism": "Конкретный механизм провала (RU, 1-2 предложения)" },
      { "title": "Сценарий провала #2 (RU)", "mechanism": "Конкретный механизм провала (RU, 1-2 предложения)" },
      { "title": "Сценарий провала #3 (RU)", "mechanism": "Конкретный механизм провала (RU, 1-2 предложения)" }
    ],
    "hiddenCosts90d": "Конкретные скрытые траты в долларах за 90 дней (RU)",
    "cheapExperiment7d": "Конкретный 7-дневный эксперимент за $200 до написания кода (RU)"
  }
}`;

    const tryParseAndReturn = (rawJson: string, engine: string) => {
      const parsed = JSON.parse(rawJson);
      if (!parsed?.landingSpec?.headline || !Array.isArray(parsed?.outreachPack)) {
        return null;
      }
      const spec: SmokeTestKit["landingSpec"] = {
        brandName: String(parsed.landingSpec.brandName || fallback.landingSpec.brandName),
        eyebrow: String(parsed.landingSpec.eyebrow || fallback.landingSpec.eyebrow),
        headline: String(parsed.landingSpec.headline || fallback.landingSpec.headline),
        subheadline: String(parsed.landingSpec.subheadline || fallback.landingSpec.subheadline),
        priceLabel: String(parsed.landingSpec.priceLabel || fallback.landingSpec.priceLabel),
        ctaPrimary: String(parsed.landingSpec.ctaPrimary || fallback.landingSpec.ctaPrimary),
        ctaSecondary: String(parsed.landingSpec.ctaSecondary || fallback.landingSpec.ctaSecondary),
        bullets: Array.isArray(parsed.landingSpec.bullets)
          ? parsed.landingSpec.bullets.slice(0, 3).map(String)
          : fallback.landingSpec.bullets,
        giantName: String(parsed.landingSpec.giantName || model.exampleCompany),
        giantPain: String(parsed.landingSpec.giantPain || fallback.landingSpec.giantPain),
        ourAdvantage: String(parsed.landingSpec.ourAdvantage || fallback.landingSpec.ourAdvantage),
        pilotGuarantee: String(parsed.landingSpec.pilotGuarantee || fallback.landingSpec.pilotGuarantee),
      };

      const kit: SmokeTestKit = {
        landingSpec: spec,
        landingHtml: buildStandaloneLandingHtml(spec),
        outreachPack: parsed.outreachPack.slice(0, 3),
        custdevScript: parsed.custdevScript || fallback.custdevScript,
        killOrScaleRule: parsed.killOrScaleRule || fallback.killOrScaleRule,
        devilsAdvocate: parsed.devilsAdvocate || fallback.devilsAdvocate,
        engine,
      };
      return kit;
    };

    if (groqKey) {
      try {
        const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${groqKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "openai/gpt-oss-120b",
            temperature: 0.35,
            response_format: { type: "json_object" },
            messages: [{ role: "user", content: prompt }],
          }),
          signal: AbortSignal.timeout(16000),
        });
        if (r.ok) {
          const data = await r.json();
          const kit = tryParseAndReturn(
            data.choices[0].message.content,
            isEn ? "Validation Engine v2.4" : "Модуль валидации v2.4"
          );
          if (kit) return NextResponse.json(kit);
        }
      } catch {
        // try Gemini
      }
    }

    if (geminiKey) {
      try {
        const r = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: "application/json", temperature: 0.35 },
            }),
            signal: AbortSignal.timeout(16000),
          }
        );
        if (r.ok) {
          const data = await r.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          const kit = tryParseAndReturn(
            text,
            isEn ? "Validation Engine v2.4" : "Модуль валидации v2.4"
          );
          if (kit) return NextResponse.json(kit);
        }
      } catch {
        // fallback
      }
    }

    return NextResponse.json(fallback);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Ошибка генерации комплекта проверки спроса" },
      { status: 500 }
    );
  }
}
