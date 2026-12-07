"use client";

import React, { useState } from "react";
import { EvaluatedModel } from "@/lib/scoring";

interface Props {
  passedModels: EvaluatedModel[];
}

export default function MethodologyAuditTab({ passedModels }: Props) {
  const [alertThreshold, setAlertThreshold] = useState(75);

  const matchingAlertModels = passedModels
    .filter((m) => m.adjustedProbability90d >= alertThreshold)
    .sort((a, b) => b.adjustedProbability90d - a.adjustedProbability90d);

  return (
    <div style={{ display: "grid", gap: 14 }}>
      {/* Block 0: System Architecture Vision (4-layer pipeline) */}
      <section className="memo-card">
        <div className="kpi-lbl" style={{ color: "var(--accent)", marginBottom: 4 }}>
          Видение сборки системы · Архитектура конвейера
        </div>
        <h3>Как устроен конвейер радара: от открытого интернета до решения собственника</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12, marginTop: 8 }}>
          <div className="info-panel">
            <div className="mono" style={{ fontSize: 11, fontWeight: 700, color: "var(--accent)", marginBottom: 4 }}>
              СЛОЙ 01 · СБОР СЫРЬЯ
            </div>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Открытые реестры и пресса</div>
            <div style={{ fontSize: 12.2, color: "var(--ink-secondary)" }}>
              Подключение к открытому реестру Y Combinator (5 000+ компаний), новостному индексу раундов TechCrunch / HN Algolia и прямому чтению сайта и `/pricing` компании. Рынки СНГ отсекаются на входе.
            </div>
          </div>
          <div className="info-panel">
            <div className="mono" style={{ fontSize: 11, fontWeight: 700, color: "var(--accent)", marginBottom: 4 }}>
              СЛОЙ 02 · ВЕРИФИКАЦИЯ
            </div>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Фактчек и анти-галлюцинации</div>
            <div style={{ fontSize: 12.2, color: "var(--ink-secondary)" }}>
              Каждая карточка обязана иметь кликабельный первоисточник (`HTTP 200`) с датой, оценку масштаба эталона ($300M+) и честный процент уверенности по каждому из 5 критериев. При закрытой цене уверенность снижается автоматически.
            </div>
          </div>
          <div className="info-panel">
            <div className="mono" style={{ fontSize: 11, fontWeight: 700, color: "var(--accent)", marginBottom: 4 }}>
              СЛОЙ 03 · ДВУХКОНТУРНЫЙ ОТБОР
            </div>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Риск-фильтр отдельно от скоринга</div>
            <div style={{ fontSize: 12.2, color: "var(--ink-secondary)" }}>
              Сначала бинарный стоп-фильтр К1–К5 режет лицензии, кастодиалку, кредиты, страховку и трейдинг. Затем прошедшие модели проходят 5-факторную формулу шанса 1-й оплаты за 90 дней и расчёт срока старта.
            </div>
          </div>
          <div className="info-panel">
            <div className="mono" style={{ fontSize: 11, fontWeight: 700, color: "var(--accent)", marginBottom: 4 }}>
              СЛОЙ 04 · РЕШЕНИЕ СОБСТВЕННИКА
            </div>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Калибровка и 90-дневный спринт</div>
            <div style={{ fontSize: 12.2, color: "var(--ink-secondary)" }}>
              Собственник переключает вводные команды (соло-вайбкодер vs B2B-сейлз, регион теста, сплит), сравнивает 2–4 финалиста бок о бок и забирает готовый план запуска с «клином» против гиганта и калькулятором MRR.
            </div>
          </div>
        </div>
      </section>

      <div className="memo-grid">
        {/* Block 1: Critique of original task & criteria */}
        <section className="memo-card">
          <div className="kpi-lbl" style={{ color: "var(--accent)", marginBottom: 4 }}>
            Пункты 4 и 5 задания · Взгляд на постановку задачи
          </div>
          <h3>Что в задаче и критериях стоило бы изменить (и как это уже учтено)</h3>

          <div className="memo-item">
            <div style={{ fontWeight: 700, marginBottom: 3 }}>
              1. Парадокс «компания на $300 млн+» против «первая оплата за 3 месяца»
            </div>
            <p style={{ color: "var(--ink-secondary)", fontSize: 12.8 }}>
              Многие компании стоимостью $300M+ выросли на двустороннем сетевом эффекте (маркетплейсы) или на длинных корпоративных сделках с циклом 6–9 месяцев. Формально они проходят все 5 критериев, но за 90 дней с нуля первую оплату там не получить.
              <br />
              <strong>Решение:</strong> мы разделили <em>бинарный фильтр допуска (К1–К5)</em> и <em>индекс запуска за 90 дней</em> (скорость сборки узкого MVP, self-serve оплата картой, отсутствие проблемы «курицы и яйца»).
            </p>
          </div>

          <div className="memo-item">
            <div style={{ fontWeight: 700, marginBottom: 3 }}>
              2. Скрытая юридическая коллизия критериев №2 (комиссия) и №3 (не храним чужие деньги)
            </div>
            <p style={{ color: "var(--ink-secondary)", fontSize: 12.8 }}>
              В К2 разрешена «комиссия с регулярных операций», но если пропускать расчёты сторон через свой баланс для удержания комиссии, мгновенно нарушается К3 («хранение чужих денег») и К1 (нужна лицензия платёжного агрегатора / escrow / MTL).
              <br />
              <strong>Решение:</strong> комиссионная модель должна пропускаться только там, где технически работает некастодиальное расщепление платежа на стороне провайдера (Stripe Connect Direct Charges) либо usage-based тариф без касания денег клиента. В панель стратегии вынесен отдельный переключатель этого правила.
            </p>
          </div>

          <div className="memo-item">
            <div style={{ fontWeight: 700, marginBottom: 3 }}>
              3. Жёсткий порог $300M+ и «ошибка выжившего 2021 года» в критерии №5
            </div>
            <p style={{ color: "var(--ink-secondary)", fontSize: 12.8 }}>
              Оценка $300M+ по старому раунду доказывает исторический размер рынка, но не гарантирует открытого окна входа сегодня — и одновременно отсекает свежие быстрорастущие AI-first ниши на $10M–$50M ARR, где спрос уже доказан, а запуск проще с минимальным кодом.
              <br />
              <strong>Предложение:</strong> добавить 6-й критерий — наличие в той же нише молодых растущих компаний возрастом 1–3 года ($1M–$10M+ ARR) и признак «возможность AI-first / min-code запуска».
            </p>
          </div>

          <div className="memo-item">
            <div style={{ fontWeight: 700, marginBottom: 3 }}>
              4. Не зафиксирована юрисдикция и ресурс самого 90-дневного теста
            </div>
            <p style={{ color: "var(--ink-secondary)", fontSize: 12.8 }}>
              В условии сказано искать модели «на любых рынках мира, кроме СНГ», но не указано, <em>где именно команда принимает оплату</em> (США/ЕС со Stripe или развивающиеся рынки MENA/LATAM/Азии) и кто продаёт (соло-вайбкодер self-serve или связка с B2B-сейлзом). В системе оба параметра вынесены в панель калибровки.
            </p>
          </div>

          <div className="memo-item">
            <div style={{ fontWeight: 700, marginBottom: 3 }}>
              5. Две оси вместо одной: шанс 90-дневного теста + потенциал масштаба после теста
            </div>
            <p style={{ color: "var(--ink-secondary)", fontSize: 12.8 }}>
              Один лишь шанс получить первую оплату за 90 дней склоняет рейтинг к простым SMB-утилитам с низким потолком. В боевой версии стоит ранжировать по матрице 2×2: «скорость 1-го доллара (90 дн.)» × «потенциал масштабирования после валидации».
            </p>
          </div>
        </section>

        {/* Block 2: Honest list of what doesn't work / works roughly */}
        <section className="memo-card">
          <div className="kpi-lbl" style={{ color: "var(--warn)", marginBottom: 4 }}>
            Пункт 5 задания · Инженерная честность
          </div>
          <h3>Честный список того, что в текущей версии не работает или работает криво</h3>

          <div className="memo-item">
            <div style={{ fontWeight: 700, marginBottom: 3 }}>
              1. Закрытые платные базы раундов (Crunchbase Pro / PitchBook) недоступны напрямую
            </div>
            <p style={{ color: "var(--ink-secondary)", fontSize: 12.8 }}>
              Коммерческие терминалы оценок блокируют бесплатный автоматический парсинг (Cloudflare / paywall). Сейчас живой сканер опирается на открытый реестр Y Combinator (5 000+ компаний), новостной индекс HN/TechCrunch Algolia и прямой парсинг сайта компании. По непубличным стартапам вне YC оценка последнего раунда в прессе может отставать на 12–24 месяца — в таких карточках уверенность по К5 честно снижается до 70–85%.
            </p>
          </div>

          <div className="memo-item">
            <div style={{ fontWeight: 700, marginBottom: 3 }}>
              2. Защита от ботов на части корпоративных сайтов при живом сканировании URL
            </div>
            <p style={{ color: "var(--ink-secondary)", fontSize: 12.8 }}>
              При проверке произвольного домена через кнопку «Живой сканер» около 15–20% крупных сайтов за жёстким Cloudflare WAF отдают серверному запросу код 403 вместо страницы `/pricing`. В этом случае сканер не падает, а переключается на анализ пресс-индекса и описания компании, но может не увидеть свежую смену тарифной сетки на самом сайте.
            </p>
          </div>

          <div className="memo-item">
            <div style={{ fontWeight: 700, marginBottom: 3 }}>
              3. Тонкие локальные лицензии на уровне отдельных штатов и муниципалитетов
            </div>
            <p style={{ color: "var(--ink-secondary)", fontSize: 12.8 }}>
              Автоматический аудит К1 уверенно отсекает явную регуляторику (финансы, страхование, брокеры, рецептурная медицина, аппаратный IoT), но может пропустить специфические локальные нормы (например, лицензии debt-collection агентств в отдельных штатах США при агрессивных формулировках писем). Перед стартом разработки выбранного фаворита всё равно нужна 1-часовая проверка юриста под конкретную страну запуска.
            </p>
          </div>

          <div className="memo-item">
            <div style={{ fontWeight: 700, marginBottom: 3 }}>
              4. Хранение пользовательских сканов в браузере (LocalStorage) без общей облачной БД команды
            </div>
            <p style={{ color: "var(--ink-secondary)", fontSize: 12.8 }}>
              Базовые 36 верифицированных моделей вшиты в серверную поставку и видны всем по ссылке, а новые модели, которые вы прогоняете вручную через живой сканер, плюс ваши заметки и шорт-лист сохраняются локально в вашем браузере (чтобы не требовать регистрации/логина при проверке тестового). Для совместной работы нескольких партнёров следующим шагом подключается общая таблица Supabase/PostgreSQL.
            </p>
          </div>

          <div className="memo-item">
            <div style={{ fontWeight: 700, marginBottom: 3 }}>
              5. Нет истории изменений рейтинга (Audit Log динамики) и субъективность оценки 90 дней
            </div>
            <p style={{ color: "var(--ink-secondary)", fontSize: 12.8 }}>
              Даже формализованная 5-факторная формула «шанса 1-й оплаты за 90 дней» остаётся экспертной моделью до накопления реальной статистики ваших тестов. Кроме того, в v1 нет хронологии пересчётов (почему ниша выросла или упала за последние 30 дней) — это закладывается в таблицу снимков версии 2.0.
            </p>
          </div>
        </section>
      </div>

      {/* Block 3: Roadmap v2 + Live Alert Threshold Preview */}
      <section className="memo-card">
        <div className="kpi-lbl" style={{ color: "var(--pass)", marginBottom: 4 }}>
          План развития · Версия 2.0 для боевой работы owner-команды
        </div>
        <h3>Как развивать систему дальше, чтобы она приносила готовые ниши каждую неделю</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 14, marginTop: 6 }}>
          <div className="info-panel">
            <div style={{ fontWeight: 700, marginBottom: 4 }}>1. Парсинг боли из 1–2-звёздочных отзывов (G2 / Trustpilot / Reddit)</div>
            <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
              Автоматически собирать негативные отзывы клиентов каждого найденного гиганта $300M+: за что его ненавидят (кабальные годовые контракты, сложный интерфейс, скрытые поборы). Это даёт готовый оффер и точную первую фичу для MVP.
            </div>
          </div>
          <div className="info-panel">
            <div style={{ fontWeight: 700, marginBottom: 4 }}>2. Сигналы живой динамики (трафик, найм, реклама)</div>
            <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
              Обогащать карточки данными SimilarWeb API, количеством активных объявлений конкурента в Meta/Google Ads Library и ростом вакансий — чтобы отличать растущие прямо сейчас модели от застывших «зомби-единорогов».
            </div>
          </div>
          <div className="info-panel">
            <div style={{ fontWeight: 700, marginBottom: 4 }}>3. Автономный еженедельный крон + алерт в Telegram</div>
            <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
              Фоновый воркер раз в неделю мониторит новые раунды (TechCrunch, EU-Startups, SEC Form D), отсеивает мусор по 5 критериям и присылает собственнику в Telegram только те ниши, чей шанс запуска выше заданного порога.
            </div>
          </div>
        </div>

        {/* Interactive Weekly Alert Rule Preview */}
        <div
          className="info-panel"
          style={{
            marginTop: 14,
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
            background: "var(--surface)",
          }}
        >
          <div style={{ flex: "1 1 320px" }}>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--ink-muted)", marginBottom: 4 }}>
              Моделирование правила авто-уведомления v2 (еженедельный крон)
            </div>
            <div style={{ fontSize: 13, color: "var(--ink-secondary)" }}>
              Присылать сигнал в Telegram только при прохождении всех 5 критериев и шансе 1-й оплаты за 90 дней от{" "}
              <strong className="mono" style={{ color: "var(--pass)" }}>
                {alertThreshold}%+
              </strong>
              . По текущей базе сработало бы по{" "}
              <strong className="mono">{matchingAlertModels.length} из {passedModels.length}</strong> прошедших моделей:{" "}
              <span style={{ color: "var(--ink-muted)" }}>
                {matchingAlertModels.slice(0, 6).map((m) => `${m.exampleCompany} (${m.adjustedProbability90d}%)`).join(", ")}
                {matchingAlertModels.length > 6 ? ` и ещё ${matchingAlertModels.length - 6}` : ""}
              </span>
            </div>
          </div>
          <div style={{ width: 220 }}>
            <label style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, fontWeight: 600, marginBottom: 4 }}>
              <span>Порог сигнала</span>
              <span className="mono">{alertThreshold}%</span>
            </label>
            <input
              type="range"
              min={60}
              max={90}
              step={5}
              value={alertThreshold}
              onChange={(e) => setAlertThreshold(Number(e.target.value))}
              style={{ width: "100%", accentColor: "var(--ink)" }}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
