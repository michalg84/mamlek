import { afterEach, describe, expect, it, vi } from "vitest";
import relay, { RPL_EXPORT_URL } from "../../workers/rpl-relay/index";

const env = { RELAY_TOKEN: "test-token" };

function call(headers: Record<string, string> = {}, method = "GET") {
  return relay.fetch(new Request("https://relay.example/anything?url=https://evil.example", { method, headers }), env);
}

describe("RPL relay worker", () => {
  const upstream = vi.fn();

  afterEach(() => {
    vi.unstubAllGlobals();
    upstream.mockReset();
  });

  it("rejects a missing or wrong token without calling the RPL", async () => {
    vi.stubGlobal("fetch", upstream);

    expect((await call()).status).toBe(401);
    expect((await call({ authorization: "Bearer wrong" })).status).toBe(401);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("stays closed when the secret is not set", async () => {
    vi.stubGlobal("fetch", upstream);

    const response = await relay.fetch(new Request("https://relay.example/"), {});

    expect(response.status).toBe(503);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("allows only GET", async () => {
    vi.stubGlobal("fetch", upstream);

    expect((await call({ authorization: "Bearer test-token" }, "POST")).status).toBe(405);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("fetches the fixed export URL and passes body and status through without cookies", async () => {
    upstream.mockResolvedValue(
      new Response("<xml/>", { status: 200, headers: { "content-type": "application/xml", "set-cookie": "a=b" } }),
    );
    vi.stubGlobal("fetch", upstream);

    const response = await call({ authorization: "Bearer test-token" });

    expect(upstream).toHaveBeenCalledExactlyOnceWith(RPL_EXPORT_URL);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/xml");
    expect(response.headers.has("set-cookie")).toBe(false);
    expect(await response.text()).toBe("<xml/>");
  });

  it("passes an RPL error status through", async () => {
    upstream.mockResolvedValue(new Response("boom", { status: 500 }));
    vi.stubGlobal("fetch", upstream);

    expect((await call({ authorization: "Bearer test-token" })).status).toBe(500);
  });
});
