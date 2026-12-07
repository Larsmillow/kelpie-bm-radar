import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Venture Radar — Мониторинг и скоринг бизнес-моделей",
  description:
    "Автоматизированная система поиска, проверки по 5 критериям собственника и ранжирования глобальных бизнес-моделей по вероятности запуска и получения первой оплаты за 90 дней.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
