import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "AUVIRA: professional cleaning and property care in Nairobi";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The link preview used on WhatsApp, Facebook, LinkedIn and X for every page. */
export default async function Image() {
  const photo = await readFile(join(process.cwd(), "public/images/hero.jpg"));
  const src = `data:image/jpeg;base64,${photo.toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#101c2c", fontFamily: "sans-serif" }}>
        <div style={{ width: 640, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 56px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <svg width="64" height="64" viewBox="0 0 100 100">
              <rect width="100" height="100" rx="22" fill="#ffffff" />
              <g transform="translate(12 12) scale(.76)">
                <path fill="#101c2c" d="M3 97 39.6 10.4C42 4.6 45.6 2 50 2s8 2.6 10.4 8.4L97 97H72.5L55.6 54.5Q50 38 44.4 54.5L27.5 97Z" />
                <path fill="#aab81c" d="M35 70Q50 83 65 70Q50 95 35 70Z" />
              </g>
            </svg>
            <div style={{ color: "#ffffff", fontSize: 40, fontWeight: 700, letterSpacing: 8 }}>AUVIRA</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ color: "#ffffff", fontSize: 58, fontWeight: 700, lineHeight: 1.05, letterSpacing: -1 }}>Professional cleaning in Nairobi.</div>
            <div style={{ color: "#c3d12e", fontSize: 30, marginTop: 22, lineHeight: 1.3 }}>Homes, offices, Airbnbs and new builds. Price confirmed before you pay.</div>
          </div>
          <div style={{ color: "rgba(255,255,255,0.7)", fontSize: 24 }}>auvira.co.ke</div>
        </div>
        <div style={{ flex: 1, display: "flex", padding: 24, paddingLeft: 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" width={536} height={582} style={{ objectFit: "cover", borderRadius: 28, width: 536, height: 582 }} />
        </div>
      </div>
    ),
    size,
  );
}
