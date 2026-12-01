// Link-preview card (WhatsApp, LinkedIn, X). English only: the OG renderer has no Devanagari font loaded.
import { ImageResponse } from "next/og";

export const alt = "Hazri: a voice wage passbook for daily-wage workers";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", gap: 72, padding: 96, background: "#EEF3EF", color: "#12263A" }}>
        <div style={{ width: 300, height: 300, borderRadius: 300, background: "#F5B800", boxShadow: "inset 0 -18px 0 #C99600", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="130" height="130" viewBox="0 0 24 24" fill="none" stroke="#12263A" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            <line x1="12" x2="12" y1="19" y2="22" />
          </svg>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ fontSize: 120, fontWeight: 800, lineHeight: 1 }}>Hazri</div>
          <div style={{ fontSize: 44, marginTop: 24, lineHeight: 1.2 }}>Speak your day. Know what you are owed.</div>
          <div style={{ fontSize: 30, marginTop: 28, color: "#4A5D6E" }}>Voice wage passbook · Hindi · Marathi · Bhojpuri</div>
        </div>
      </div>
    ),
    size
  );
}
