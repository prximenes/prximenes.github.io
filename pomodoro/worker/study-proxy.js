/**
 * Cloudflare Worker — Proxy transparente para https://study.pedrorafael.dev
 *
 * Serve os arquivos de https://pedrorafael.dev/pomodoro/ mantendo
 * https://study.pedrorafael.dev na barra de endereço do navegador.
 *
 * Configuração no Cloudflare:
 *   1. Crie um Worker (ex.: study-proxy) com este código.
 *   2. Em Settings → Domains & Routes → Add → Custom Domain:
 *      study.pedrorafael.dev
 *      (O Cloudflare cria o DNS e o SSL automaticamente!)
 */

const ORIGIN = "https://pedrorafael.dev";
const BASE_PATH = "/pomodoro";

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;

    // Assets compartilhados da raiz do site (favicon, imagens)
    const isRootAsset = path === "/favicon.ico" || path.startsWith("/assets/");
    const targetPath = isRootAsset
      ? path
      : path === "/"
        ? `${BASE_PATH}/`
        : `${BASE_PATH}${path}`;

    const targetUrl = `${ORIGIN}${targetPath}${url.search}`;

    const upstream = await fetch(targetUrl, {
      method: request.method,
      headers: {
        "User-Agent": request.headers.get("User-Agent") || "study-proxy",
        Accept: request.headers.get("Accept") || "*/*",
      },
      redirect: "follow",
    });

    const headers = new Headers(upstream.headers);
    headers.delete("set-cookie");

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers,
    });
  },
};
