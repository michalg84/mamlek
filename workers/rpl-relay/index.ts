// Relay for the scheduled registry import: the RPL answers GitHub runners with HTTP 500, but serves Cloudflare.
// Fixed upstream (not an open proxy), bearer token required, body streamed through (Workers Free: 10 ms CPU).

export const RPL_EXPORT_URL =
  "https://rejestry.ezdrowie.gov.pl/api/rpl/medicinal-products/public-pl-report/6.0.0/overall.xml";

export interface Env {
  RELAY_TOKEN?: string;
}

// Digests have a fixed length, so the loop below takes the same time for any input.
async function sameText(a: string, b: string): Promise<boolean> {
  const digest = async (text: string) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  const [left, right] = await Promise.all([digest(a), digest(b)]);
  return left.reduce((diff, byte, i) => diff | (byte ^ right[i]), 0) === 0;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // Without the secret the worker stays closed.
    if (!env.RELAY_TOKEN) return new Response("relay is not configured", { status: 503 });
    if (!(await sameText(request.headers.get("authorization") ?? "", `Bearer ${env.RELAY_TOKEN}`))) {
      return new Response("unauthorized", { status: 401 });
    }
    if (request.method !== "GET") return new Response("method not allowed", { status: 405 });

    const upstream = await fetch(RPL_EXPORT_URL);
    const headers = new Headers();
    for (const name of ["content-type", "content-length", "content-disposition"]) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    // The upstream status passes through, so `curl --fail` in the workflow still sees an RPL error.
    return new Response(upstream.body, { status: upstream.status, headers });
  },
};
