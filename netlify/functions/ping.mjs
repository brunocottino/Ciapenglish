// Ciap English: segnale d'uso anonimo (nessun nome, nessun dato personale).
// Riceve {id, day, m, lv, w, np, v, pl, inst} da un dispositivo e salva un record per giorno e dispositivo.
import { getStore } from "@netlify/blobs";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const clip = (s, n) => String(s == null ? "" : s).replace(/[^\w .:-]/g, "").slice(0, n);

export default async (req) => {
  if (req.method !== "POST") return new Response(null, { status: 405 });
  let d;
  try { d = JSON.parse(await req.text()); } catch { return new Response(null, { status: 400 }); }
  const id = String(d.id || "");
  if (!/^[a-z0-9]{12,24}$/.test(id)) return new Response(null, { status: 400 });
  // giorno del dispositivo (fuso locale), accettato solo se vicino a quello del server
  const now = Date.now();
  let day = new Date(now).toISOString().slice(0, 10);
  if (DAY.test(d.day || "") && Math.abs(Date.parse(d.day) - Date.parse(day)) <= 864e5) day = d.day;
  const rec = {
    m: Math.max(0, Math.min(720, Math.round(+d.m || 0))),
    lv: clip(d.lv, 8), w: clip(d.w, 24), np: Math.max(1, Math.min(30, Math.round(+d.np || 1))),
    v: clip(d.v, 16), pl: clip(d.pl, 10), inst: d.inst ? 1 : 0, t: now,
  };
  const st = getStore("usage");
  const k = `u/${day}/${id}`;
  const prev = await st.get(k, { type: "json" }).catch(() => null);
  if (prev && prev.m > rec.m) rec.m = prev.m;
  await st.setJSON(k, rec);
  if (!prev) {
    const seen = await st.get(`dev/${id}`, { type: "json" }).catch(() => null);
    if (!seen) { await st.setJSON(`dev/${id}`, { first: day }); await st.set(`new/${day}/${id}`, "1"); }
  }
  return new Response(null, { status: 204 });
};

export const config = { path: "/api/ping" };
