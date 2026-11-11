import { Capacitor, CapacitorHttp } from "@capacitor/core";

/** fetch for provider calls. Tries the browser fetch first (live streaming). If the WebView blocks
 *  the request (CORS/network), retries once through native HTTP, which cannot stream: the reply then
 *  arrives all at once. `patch` edits the JSON body before sending (used for provider-specific fields). */
export function providerFetch(patch?: (body: Record<string, unknown>) => Record<string, unknown>): typeof fetch {
  return async (input, init) => {
    let opts = init;
    if (patch && typeof init?.body === "string") {
      try { opts = { ...init, body: JSON.stringify(patch(JSON.parse(init.body))) }; } catch { /* not JSON */ }
    }
    try { return await fetch(input, opts); }
    catch (err) {
      if (!Capacitor.isNativePlatform() || opts?.signal?.aborted) throw err;
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const headers: Record<string, string> = {};
      new Headers(opts?.headers).forEach((v, key) => { headers[key] = v; });
      const r = await CapacitorHttp.request({
        url, method: opts?.method ?? "GET", headers, responseType: "text",
        data: typeof opts?.body === "string" ? JSON.parse(opts.body) : undefined,
      });
      return new Response(typeof r.data === "string" ? r.data : JSON.stringify(r.data), { status: r.status, headers: r.headers });
    }
  };
}
