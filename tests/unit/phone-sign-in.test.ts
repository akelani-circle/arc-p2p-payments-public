/**
 * Copyright 2026 Circle Internet Group, Inc.  All rights reserved.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 * SPDX-License-Identifier: Apache-2.0
 */

import { AuthError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { jsonRequest, queryBuilder, queueTables } from "../helpers/supabase-mock";

const supabase = vi.hoisted(() => ({
  from: vi.fn(),
  auth: { signInWithOtp: vi.fn(), verifyOtp: vi.fn(), getUser: vi.fn(), getSession: vi.fn() },
}));
vi.mock("@/lib/supabase/server-client", () => ({ createSupabaseServerClient: async () => supabase }));

import { POST as sendCode } from "@/app/api/auth/send-code/route";
import { GET as session } from "@/app/api/auth/session/route";
import { POST as verifyCode } from "@/app/api/auth/verify-code/route";

const PHONE = "+14152127777";
const USER = { id: "auth-1", user_metadata: { wallet_setup_complete: true } };
const SESSION = { access_token: "access", refresh_token: "refresh", expires_at: 2_000_000_000 };

const post = (body: unknown) => jsonRequest("http://localhost/api/auth/x", "POST", body);
const read = async (res: Response) => ({ status: res.status, body: await res.json() });
const check = () => session(new Request("http://localhost/api/auth/session"));

beforeEach(() => {
  supabase.from.mockReset();
  Object.values(supabase.auth).forEach((method) =>
    method.mockReset().mockResolvedValue({ data: {}, error: null })
  );
});

describe.each([
  ["send-code", sendCode, "POST"],
  ["verify-code", verifyCode, "POST"],
  ["session", session, "GET"],
])("/api/auth/%s", (_name, route, method) => {
  it.each(["cross-site", "same-site"])("refuses a %s request", async (site) => {
    const res = await route(
      new Request("http://localhost/api/auth/x", {
        method,
        headers: { "sec-fetch-site": site },
        body: method === "POST" ? JSON.stringify({ phone: PHONE, code: "123456" }) : undefined,
      })
    );
    expect(res.status).toBe(403);
    Object.values(supabase.auth).forEach((call) => expect(call).not.toHaveBeenCalled());
  });
});

describe("POST /api/auth/send-code", () => {
  it("texts a code", async () => {
    expect((await sendCode(post({ phone: PHONE }))).status).toBe(200);
    expect(supabase.auth.signInWithOtp).toHaveBeenCalledWith({ phone: PHONE });
  });

  it.each([undefined, {}, { phone: "4152127777" }, { phone: 1 }])("rejects %j", async (body) => {
    expect((await sendCode(post(body))).status).toBe(400);
    expect(supabase.auth.signInWithOtp).not.toHaveBeenCalled();
  });

  it("passes on why it failed", async () => {
    supabase.auth.signInWithOtp.mockResolvedValue({ error: new AuthError("Too many texts", 429) });
    expect(await read(await sendCode(post({ phone: PHONE })))).toEqual({
      status: 429,
      body: { error: "Too many texts" },
    });
    supabase.auth.signInWithOtp.mockResolvedValue({ error: new AuthRetryableFetchError("fetch failed", 0) });
    expect((await sendCode(post({ phone: PHONE }))).status).toBe(503);
  });
});

describe("POST /api/auth/verify-code", () => {
  it.each([
    ["/dashboard", { id: "p-1" }],
    ["/onboarding", null],
  ])("signs in and opens %s", async (redirectTo, profile) => {
    supabase.auth.verifyOtp.mockResolvedValue({ data: { user: USER, session: SESSION }, error: null });
    queueTables(supabase, { profiles: [queryBuilder({ data: profile })] });
    expect(await read(await verifyCode(post({ phone: PHONE, code: "123456" })))).toEqual({
      status: 200,
      body: { redirectTo },
    });
    expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({ phone: PHONE, token: "123456", type: "sms" });
  });

  it("passes on a wrong code", async () => {
    supabase.auth.verifyOtp.mockResolvedValue({ data: {}, error: new AuthError("Token has expired", 403) });
    expect(await read(await verifyCode(post({ phone: PHONE, code: "000000" })))).toEqual({
      status: 403,
      body: { error: "Token has expired" },
    });
  });

  it.each([{ phone: PHONE }, { phone: PHONE, code: "12345" }, { code: "123456" }])("rejects %j", async (body) => {
    expect((await verifyCode(post(body))).status).toBe(400);
    expect(supabase.auth.verifyOtp).not.toHaveBeenCalled();
  });
});

describe("GET /api/auth/session", () => {
  it("answers with a short-lived token and never the refresh token", async () => {
    supabase.auth.getUser.mockResolvedValue({ data: { user: USER }, error: null });
    supabase.auth.getSession.mockResolvedValue({ data: { session: SESSION } });
    const res = await check();
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({
      session: { userId: "auth-1", walletSetupComplete: true, accessToken: "access", expiresAt: 2_000_000_000 },
    });
  });

  it("answers null when nobody is signed in", async () => {
    supabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: new AuthError("missing", 400) });
    supabase.auth.getSession.mockResolvedValue({ data: { session: null } });
    expect(await read(await check())).toEqual({ status: 200, body: { session: null } });
  });

  it("does not report signed out when Supabase cannot be reached", async () => {
    supabase.auth.getUser.mockResolvedValue({
      data: { user: null },
      error: new AuthRetryableFetchError("fetch failed", 0),
    });
    expect((await check()).status).toBe(503);
  });
});
