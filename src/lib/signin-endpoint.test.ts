import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createClient } from "@/lib/supabase";
import { POST } from "@/pages/api/auth/signin";

// The two branches of the password change marker that no other test reaches. The API suite runs against a real Auth
// server, where a marker write cannot be made to fail, so the client is replaced here.
vi.mock("@/lib/supabase", () => ({ createClient: vi.fn() }));

const EMAIL = "signin-marker@example.com";
const GOOD_PASSWORD = "quiet-otter-harbour-417";
const WEAK_PASSWORD = "abc123";

interface Scenario {
  marked?: boolean;
  markerError?: Error;
  signOutError?: Error;
}

async function signIn(password: string, { marked, markerError, signOutError }: Scenario) {
  const auth = {
    signInWithPassword: vi.fn().mockResolvedValue({
      data: { user: { email: EMAIL, user_metadata: marked ? { password_change_required: true } : {} } },
      error: null,
    }),
    updateUser: vi.fn().mockResolvedValue({ error: markerError ?? null }),
    signOut: vi.fn().mockResolvedValue({ error: signOutError ?? null }),
  };
  vi.mocked(createClient).mockReturnValue({ auth } as unknown as ReturnType<typeof createClient>);

  const request = new Request("http://localhost/api/auth/signin", {
    method: "POST",
    body: new URLSearchParams({ email: EMAIL, password }),
  });
  const redirect = (location: string) => new Response(null, { status: 302, headers: { Location: location } });
  const response = await POST({ request, cookies: {}, redirect } as unknown as Parameters<typeof POST>[0]);

  return { auth, location: response.headers.get("Location") };
}

describe("sign-in: password change marker", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("clears the marker when the password now meets the rule", async () => {
    const { auth, location } = await signIn(GOOD_PASSWORD, { marked: true });

    expect(auth.updateUser).toHaveBeenCalledWith({ data: { password_change_required: false } });
    expect(location).toBe("/szukaj");
  });

  it("lets the user in when clearing the marker fails", async () => {
    const { auth, location } = await signIn(GOOD_PASSWORD, { marked: true, markerError: new Error("no write") });

    expect(auth.signOut).not.toHaveBeenCalled();
    expect(location).toBe("/szukaj");
  });

  it("ends the session when a weak password cannot be marked", async () => {
    const { auth, location } = await signIn(WEAK_PASSWORD, { markerError: new Error("no write") });

    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(location).toBe("/auth/signin?error=password_check_failed");
  });

  it("still refuses the sign-in when ending the session fails too", async () => {
    const { location } = await signIn(WEAK_PASSWORD, {
      markerError: new Error("no write"),
      signOutError: new Error("no sign-out"),
    });

    expect(location).toBe("/auth/signin?error=password_check_failed");
  });
});
