/**
 * Cloudflare Worker — Ranking Global do Pixel Pomodoro (Cat Runner)
 *
 * Binding KV necessário:
 *   RANKING_KV (Cloudflare KV Namespace)
 *
 * Endpoints:
 *   GET  /ranking  -> retorna Top 10 [{ name, score, date }]
 *   POST /ranking  -> envia { name, score } e retorna Top 10 atualizado
 */

const ALLOWED_ORIGINS = [
  "https://pedrorafael.dev",
  "https://www.pedrorafael.dev",
  "https://study.pedrorafael.dev",
  "https://prximenes.github.io",
];

const KV_KEY = "cat_runner_top10";
const MAX_ENTRIES = 10;
const MAX_SCORE = 99999;

function getCorsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const isLocal = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  const allowOrigin =
    ALLOWED_ORIGINS.includes(origin) || isLocal ? origin : ALLOWED_ORIGINS[0];

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  };
}

function sanitizeName(raw) {
  return String(raw || "")
    .replace(/[<>]/g, "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .slice(0, 14);
}

async function readRanking(env) {
  const data = await env.RANKING_KV.get(KV_KEY, { type: "json" });
  return Array.isArray(data) ? data : [];
}

export default {
  async fetch(request, env) {
    const cors = getCorsHeaders(request);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    if (url.pathname !== "/ranking" && url.pathname !== "/") {
      return new Response(JSON.stringify({ ok: false, error: "Not found" }), {
        status: 404,
        headers: cors,
      });
    }

    if (request.method === "GET") {
      const entries = await readRanking(env);
      return new Response(JSON.stringify({ ok: true, entries }), {
        status: 200,
        headers: cors,
      });
    }

    if (request.method === "POST") {
      // Rate limit real de 3 segundos por IP (KV exige expirationTtl >= 60s, então comparamos o timestamp)
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const rlKey = `rl:${ip}`;
      const lastTs = Number(await env.RANKING_KV.get(rlKey)) || 0;
      if (Date.now() - lastTs < 3000) {
        return new Response(
          JSON.stringify({ ok: false, error: "Aguarde alguns segundos antes de enviar novamente." }),
          { status: 429, headers: cors }
        );
      }

      let body;
      try {
        body = await request.json();
      } catch (_) {
        return new Response(
          JSON.stringify({ ok: false, error: "JSON inválido" }),
          { status: 400, headers: cors }
        );
      }

      const name = sanitizeName(body && body.name);
      const score = Math.floor(Number(body && body.score));

      if (!name || name.length < 1) {
        return new Response(
          JSON.stringify({ ok: false, error: "Nome inválido" }),
          { status: 400, headers: cors }
        );
      }

      if (!Number.isFinite(score) || score < 1 || score > MAX_SCORE) {
        return new Response(
          JSON.stringify({ ok: false, error: "Pontuação inválida" }),
          { status: 400, headers: cors }
        );
      }

      await env.RANKING_KV.put(rlKey, String(Date.now()), { expirationTtl: 60 });

      const entries = await readRanking(env);
      const now = new Date().toISOString().slice(0, 10);

      entries.push({ name, score, date: now });
      entries.sort((a, b) => b.score - a.score || (a.date < b.date ? -1 : 1));
      const top = entries.slice(0, MAX_ENTRIES);

      await env.RANKING_KV.put(KV_KEY, JSON.stringify(top));

      return new Response(JSON.stringify({ ok: true, entries: top }), {
        status: 200,
        headers: cors,
      });
    }

    return new Response(JSON.stringify({ ok: false, error: "Method not allowed" }), {
      status: 405,
      headers: cors,
    });
  },
};
