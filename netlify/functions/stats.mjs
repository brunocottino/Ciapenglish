// Ciap English: statistiche d'uso per il cruscotto admin (solo con la chiave ADMIN_KEY).
import { getStore } from "@netlify/blobs";

const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const keysOf = async (st, prefix) => { const out = []; for await (const page of st.list({ prefix, paginate: true })) out.push(...page.blobs.map((b) => b.key)); return out; };

export default async (req) => {
  const KEY = Netlify.env.get("ADMIN_KEY");
  if (!KEY) return json({ error: "Manca la variabile ADMIN_KEY su Netlify." }, 503);
  if ((req.headers.get("x-key") || "").trim().toLowerCase() !== KEY.trim().toLowerCase()) return json({ error: "Chiave sbagliata." }, 401);
  const st = getStore("usage");
  const N = Math.max(7, Math.min(90, +new URL(req.url).searchParams.get("days") || 30));
  const today = new Date(); const days = [];
  for (let i = N - 1; i >= 0; i--) days.push(new Date(today.getTime() - i * 864e5).toISOString().slice(0, 10));
  // conteggi per giorno: solo elenco delle chiavi (veloce)
  const per = await Promise.all(days.map(async (day) => {
    const [u, n] = await Promise.all([keysOf(st, `u/${day}/`), keysOf(st, `new/${day}/`)]);
    return { day, ids: u.map((k) => k.split("/")[2]), nu: n.length };
  }));
  const uniq = (list) => new Set(list.flatMap((p) => p.ids)).size;
  const total = (await keysOf(st, "dev/")).length;
  // dettagli (minuti, livello, mondo, piattaforma) sugli ultimi 7 giorni
  const last7 = per.slice(-7);
  const recs = (await Promise.all(last7.flatMap((p) => p.ids.map((id) => st.get(`u/${p.day}/${id}`, { type: "json" }).then((r) => r && { ...r, id, day: p.day }).catch(() => null))))).filter(Boolean);
  const count = (f) => { const o = {}; recs.forEach((r) => { const k = f(r) || "?"; o[k] = (o[k] || 0) + 1; }); return o; };
  const byDev = {}; recs.forEach((r) => { byDev[r.id] = (byDev[r.id] || 0) + r.m; });
  const mins = recs.reduce((s, r) => s + r.m, 0);
  return json({
    days: per.map((p) => ({ day: p.day, dau: p.ids.length, nu: p.nu })),
    dau: per[per.length - 1].ids.length, wau: uniq(per.slice(-7)), mau: uniq(per.slice(-30)), total,
    last7: {
      sessions: recs.length, minutes: mins, avgPerDevice: Object.keys(byDev).length ? Math.round(mins / Object.keys(byDev).length) : 0,
      level: count((r) => r.lv), world: count((r) => r.w), platform: count((r) => r.pl), version: count((r) => r.v),
      installed: recs.filter((r) => r.inst).length, profiles: recs.reduce((s, r) => Math.max(s, r.np), 0),
      minByDay: last7.map((p) => ({ day: p.day, min: recs.filter((r) => r.day === p.day).reduce((s, r) => s + r.m, 0) })),
      heavy: Object.values(byDev).filter((m) => m >= 60).length,
    },
  });
};

export const config = { path: "/api/stats" };
