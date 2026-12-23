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

import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const auth = vi.hoisted(() => ({
  signOut: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  verifyOtp: vi.fn(),
}));
const completeSignIn = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/complete-sign-in", () => ({ completeSignIn }));
vi.mock("@/lib/supabase/server-client", () => ({
  createSupabaseServerClient: async () => ({ auth }),
}));

import { POST as signOut } from "@/app/api/auth/sign-out/route";
import { POST as confirm } from "@/app/api/auth/confirm/route";
import { POST as forgotPassword } from "@/app/api/auth/forgot-password/route";
import { POST as resetPassword } from "@/app/api/auth/reset-password/route";

const request = (fields: Record<string, string> = {}, headers: Record<string, string> = {}) => {
  const body = new FormData();
  Object.entries(fields).forEach(([name, value]) => body.set(name, value));
  return new NextRequest("http://localhost:3000/api/auth", { method: "POST", body, headers });
};

/** The page and message the form is sent to. */
async function destination(response: Response) {
  expect(response.status).toBe(200);
  const { redirectTo } = await response.json();
  const url = new URL(redirectTo, "http://page");
  return [url.pathname, Object.fromEntries(url.searchParams)];
}

beforeEach(() => {
  auth.signOut.mockReset().mockResolvedValue({ error: null });
  auth.resetPasswordForEmail.mockReset().mockResolvedValue({ error: null });
  auth.updateUser.mockReset().mockResolvedValue({ error: null });
  auth.verifyOtp.mockReset();
  completeSignIn.mockReset();
});

describe("requests from another site", () => {
  it.each([
    ["sign-out", signOut],
    ["confirm", confirm],
    ["forgot-password", forgotPassword],
    ["reset-password", resetPassword],
  ])("are refused by %s", async (_name, handler) => {
    const fields = { email: "a@example.com", password: "secret1", confirmPassword: "secret1", token_hash: "t" };
    for (const site of ["cross-site", "same-site"]) {
      expect((await handler(request(fields, { "sec-fetch-site": site }))).status).toBe(403);
    }
    expect(auth.signOut).not.toHaveBeenCalled();
    expect(auth.resetPasswordForEmail).not.toHaveBeenCalled();
    expect(auth.updateUser).not.toHaveBeenCalled();
    expect(auth.verifyOtp).not.toHaveBeenCalled();
  });
});

describe("POST /api/auth/confirm", () => {
  it("signs the user in with the token and opens the reset page", async () => {
    const user = { id: "auth-1" };
    auth.verifyOtp.mockResolvedValue({ data: { user }, error: null });
    completeSignIn.mockResolvedValue("done");
    expect(await confirm(request({ token_hash: "pkce_abc" }))).toBe("done");
    expect(auth.verifyOtp).toHaveBeenCalledWith({ type: "recovery", token_hash: "pkce_abc" });
    expect(completeSignIn).toHaveBeenCalledWith(expect.anything(), user, "/dashboard/reset-password");
  });

  it("says the link is not valid when the token is missing or refused", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    auth.verifyOtp.mockResolvedValue({ data: { user: null }, error: { message: "expired" } });
    for (const fields of [{}, { token_hash: "used" }]) {
      const response = await confirm(request(fields as Record<string, string>));
      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe("/auth/confirm");
    }
    expect(auth.verifyOtp).toHaveBeenCalledTimes(1);
    expect(completeSignIn).not.toHaveBeenCalled();
  });
});

describe("POST /api/auth/sign-out", () => {
  it("signs out and redirects with a relative path", async () => {
    const response = await signOut(request({}, { "sec-fetch-site": "same-origin" }));
    expect(auth.signOut).toHaveBeenCalled();
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/sign-in");
  });
});

describe("POST /api/auth/forgot-password", () => {
  const PAGE = "/forgot-password";

  it("requires an email", async () => {
    expect(await destination(await forgotPassword(request()))).toEqual([
      PAGE,
      { error: "Email is required" },
    ]);
    expect(auth.resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it("links the email to the address the visitor uses, not the Host header", async () => {
    const origin = "https://abc.preview.studio.arc.io";
    const response = await forgotPassword(request({ email: "a@example.com" }, { origin }));
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("a@example.com", {
      redirectTo: `${origin}/auth/callback?redirect_to=/dashboard/reset-password`,
    });
    expect(await destination(response)).toEqual([
      PAGE,
      { success: "Check your email for a link to reset your password." },
    ]);
  });

  it("reports a failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    auth.resetPasswordForEmail.mockResolvedValue({ error: { message: "rate limited" } });
    expect(await destination(await forgotPassword(request({ email: "a@example.com" })))).toEqual([
      PAGE,
      { error: "Could not reset password" },
    ]);
  });
});

describe("POST /api/auth/reset-password", () => {
  const PAGE = "/dashboard/reset-password";
  const reset = async (password: string, confirmPassword: string) =>
    destination(await resetPassword(request({ password, confirmPassword })));

  it("does not touch the password when the fields are missing or differ", async () => {
    const required = "Password and confirm password are required";
    expect(await reset("", "")).toEqual([PAGE, { error: required }]);
    expect(await reset("secret1", "")).toEqual([PAGE, { error: required }]);
    expect(await reset("secret1", "secret2")).toEqual([PAGE, { error: "Passwords do not match" }]);
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("reports a failed update", async () => {
    auth.updateUser.mockResolvedValue({ error: { message: "weak password" } });
    expect(await reset("abc", "abc")).toEqual([PAGE, { error: "Password update failed" }]);
  });

  it("updates the password", async () => {
    expect(await reset("secret1", "secret1")).toEqual([PAGE, { success: "Password updated" }]);
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "secret1" });
  });
});
