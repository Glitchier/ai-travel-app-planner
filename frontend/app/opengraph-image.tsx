import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// Default social card for every route that doesn't set its own image.
export const alt = "Travelingo: AI travel planner";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const ICON = `data:image/svg+xml;base64,${(await readFile(join(process.cwd(), "app/icon.svg"))).toString("base64")}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#3b82f6",
          color: "#fdfdfd",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse needs a plain img */}
          <img src={ICON} width={64} height={64} alt="" />
          Travelingo
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 88, lineHeight: 1, letterSpacing: "-0.04em" }}>Your whole trip,</div>
          <div style={{ fontSize: 88, lineHeight: 1.1, letterSpacing: "-0.04em" }}>planned in minutes.</div>
          <div style={{ marginTop: 32, fontSize: 32, opacity: 0.8 }}>
            Day-by-day itineraries with places, times, costs and a map.
          </div>
          <div
            style={{
              display: "flex",
              alignSelf: "flex-start",
              marginTop: 40,
              padding: "16px 32px",
              borderRadius: 999,
              background: "#fdfdfd",
              color: "#1d4ed8",
              fontSize: 30,
            }}
          >
            Start planning, free →
          </div>
        </div>
      </div>
    ),
    size,
  );
}
