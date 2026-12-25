// Contador próprio de visitas e cliques do site (nada aparece para o visitante).
// Os números ficam num Durable Object (banco SQLite da Cloudflare, plano grátis).
// Leitura: GET /api/stats?k=CHAVE&dias=30  (a chave não fica no repositório, só o hash dela)

import { DurableObject } from "cloudflare:workers";

const HASH_CHAVE = "83632067a6c035906de33044aae8d5907560aef699df3151b336eae6f410338c";
const TIPOS = new Set(["visita", "pessoa", "whatsapp", "portfolio", "instagram", "mapa", "avaliacao"]);
const ROBO = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless|lighthouse|curl|wget|python|monitor/i;

const POR_MINUTO = 40, POR_DIA = 400, LINHAS_DIA = 1000;

const corta = (s, n = 60) => String(s || "").replace(/[\u0000-\u001f]/g, "").slice(0, n);
const dia = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); // horário de Brasília

function origem(ref, utm, host) {
  if (utm) return corta(utm.toLowerCase(), 30);
  if (!ref) return "direto";
  let h;
  try { h = new URL(ref).hostname.replace(/^www\./, ""); } catch { return "direto"; }
  if (h === host || h === "www." + host) return "proprio site";
  for (const k of ["instagram", "facebook", "google", "whatsapp", "bing", "youtube", "tiktok"]) if (h.includes(k)) return k;
  return corta(h, 40);
}

async function sha256(t) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export class Contador extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS c(
      dia TEXT, tipo TEXT, pagina TEXT, detalhe TEXT, origem TEXT, n INTEGER,
      PRIMARY KEY(dia, tipo, pagina, detalhe, origem))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS x(dia TEXT, dim TEXT, valor TEXT, n INTEGER, PRIMARY KEY(dia, dim, valor))`);
  }
  // Freio contra visitas falsas: limite por endereço de internet (só na memória, nunca gravado)
  // e por dia no total de linhas diferentes.
  registra(ip, evs, pares) {
    const agora = Date.now(), d = evs[0].dia;
    if (this.freioDia !== d) { this.freioDia = d; this.freio = new Map(); }
    const f = this.freio.get(ip) || { dia: 0, min: 0, ate: 0 };
    if (agora > f.ate) { f.min = 0; f.ate = agora + 60e3; }
    f.dia++; f.min++;
    if (this.freio.size < 20000 || this.freio.has(ip)) this.freio.set(ip, f);
    if (f.min > POR_MINUTO || f.dia > POR_DIA) return false;
    if (this.sql.exec(`SELECT COUNT(*) n FROM c WHERE dia=?`, d).one().n >= LINHAS_DIA) return false;
    for (const e of evs) this.soma(e);
    this.extra(d, pares);
    return true;
  }
  extra(d, pares) {
    for (const [dim, valor] of pares) if (valor)
      this.sql.exec(`INSERT INTO x VALUES(?,?,?,1) ON CONFLICT(dia,dim,valor) DO UPDATE SET n=n+1`, d, dim, valor);
  }
  soma(e) {
    this.sql.exec(
      `INSERT INTO c VALUES(?,?,?,?,?,1) ON CONFLICT(dia,tipo,pagina,detalhe,origem) DO UPDATE SET n=n+1`,
      e.dia, e.tipo, e.pagina, e.detalhe, e.origem);
  }
  relatorio(dias) {
    const desde = new Date(Date.now() - 3 * 3600e3 - (dias - 1) * 864e5).toISOString().slice(0, 10);
    const q = (s) => this.sql.exec(s, desde).toArray();
    return {
      periodo: { desde, ate: dia(), dias },
      totais: q(`SELECT tipo, SUM(n) n FROM c WHERE dia>=? GROUP BY tipo ORDER BY n DESC`),
      por_dia: q(`SELECT dia, tipo, SUM(n) n FROM c WHERE dia>=? GROUP BY dia, tipo ORDER BY dia`),
      por_pagina: q(`SELECT tipo, pagina, SUM(n) n FROM c WHERE dia>=? GROUP BY tipo, pagina ORDER BY n DESC`),
      por_origem: q(`SELECT tipo, origem, SUM(n) n FROM c WHERE dia>=? GROUP BY tipo, origem ORDER BY n DESC`),
      extra: q(`SELECT dim, valor, SUM(n) n FROM x WHERE dia>=? GROUP BY dim, valor ORDER BY n DESC`),
      por_botao: q(`SELECT tipo, pagina, detalhe, SUM(n) n FROM c WHERE dia>=? AND detalhe<>'' GROUP BY tipo, pagina, detalhe ORDER BY n DESC`),
    };
  }
}

const contador = (env) => env.CONTADOR.get(env.CONTADOR.idFromName("site"));

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const ua = req.headers.get("user-agent") || "";
    const robo = !ua || ROBO.test(ua);

    // Evento vindo da página (visita ou clique)
    if (url.pathname === "/api/ev" && req.method === "POST") {
      // Só aceita aviso que veio de uma página do próprio site
      if (!robo && req.headers.get("origin") === url.origin && Number(req.headers.get("content-length") || 0) <= 4000) {
        try {
          const d = JSON.parse(await req.text());
          if (TIPOS.has(d.t) && d.t !== "portfolio") {
            const ev = { dia: dia(), tipo: d.t, pagina: corta(d.p || "/", 40), detalhe: corta(d.b, 40),
                         origem: origem(d.r, d.u, url.hostname) };
            const evs = [ev], pares = [];
            if (d.t === "visita") {
              const hora = String(new Date(Date.now() - 3 * 3600e3).getUTCHours()).padStart(2, "0");
              pares.push(["hora", hora]);
              if (d.n) {
                evs.push({ ...ev, tipo: "pessoa", detalhe: "" });
                const cf = req.cf || {};
                const ap = /ipad|tablet/i.test(ua) ? "tablet" : /mobi|android|iphone/i.test(ua) ? "celular" : "computador";
                pares.push(["aparelho", ap], ["cidade", corta([cf.city, cf.regionCode].filter(Boolean).join(" - ") || "desconhecida", 40)]);
              }
            }
            ctx.waitUntil(contador(env).registra(req.headers.get("cf-connecting-ip") || "", evs, pares));
          }
        } catch {}
      }
      return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
    }

    // Relatório (só com a chave)
    if (url.pathname === "/api/stats") {
      const k = url.searchParams.get("k") || "";
      if (!k || (await sha256(k)) !== HASH_CHAVE) return new Response("Not found", { status: 404 });
      const dias = Math.min(Math.max(parseInt(url.searchParams.get("dias")) || 30, 1), 400);
      return Response.json(await contador(env).relatorio(dias), { headers: { "cache-control": "no-store" } });
    }

    // Abertura do portfólio em PDF (conta também quem chega pelo atalho /portfolio)
    if (url.pathname === "/portfolio.pdf" && req.method === "GET" && !robo) {
      const r = req.headers.get("range");
      if (!r || /^bytes=0-/.test(r)) {
        let pagina = "fora do site";
        try { const ref = new URL(req.headers.get("referer")); if (ref.hostname.endsWith(url.hostname.replace(/^www\./, ""))) pagina = ref.pathname; } catch {}
        ctx.waitUntil(contador(env).soma({ dia: dia(), tipo: "portfolio", pagina: corta(pagina, 40), detalhe: "",
          origem: origem(req.headers.get("referer"), null, url.hostname) }));
      }
    }

    return env.ASSETS.fetch(req);
  },
};
