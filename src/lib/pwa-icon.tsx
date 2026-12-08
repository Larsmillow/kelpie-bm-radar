import { ImageResponse } from "next/og";

export function renderVentureBrandIcon(size: number): ImageResponse {
  const radius = Math.round(size * 0.22);
  const svgSize = Math.round(size * 0.68);

  return new ImageResponse(
    (
      <div
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: `${radius}px`,
          background: "linear-gradient(145deg, #0F172A 0%, #172554 100%)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
        }}
      >
        <svg
          width={svgSize}
          height={svgSize}
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M 27.5 29.5 A 15 15 0 0 1 44.5 25.5"
            stroke="#38BDF8"
            strokeWidth="2.6"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M 25.5 21.5 A 23 23 0 0 1 51.5 16.5"
            stroke="#2563EB"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.7"
          />
          <polygon points="10.5,35 20,35 31.2,56.5 21.8,56.5" fill="#F8FAFC" />
          <polygon points="14.2,17.5 23.8,17.5 35.8,41.2 31.2,50.2" fill="#F8FAFC" />
          <polygon points="33.2,52.8 50.8,15.5 57.6,15.5 36.6,57.2" fill="#F8FAFC" />
          <rect x="6" y="7.5" width="9" height="9" rx="2" fill="#38BDF8" />
        </svg>
      </div>
    ),
    {
      width: size,
      height: size,
    }
  );
}
