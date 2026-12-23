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
import { queryBuilder, queueTables } from "../helpers/supabase-mock";

const user = vi.hoisted(() => ({ from: vi.fn(), auth: { exchangeCodeForSession: vi.fn() } }));
const admin = vi.hoisted(() => ({ from: vi.fn() }));
const createWallet = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/server-client", () => ({ createSupabaseServerClient: async () => user }));
vi.mock("@/lib/supabase/admin-client", () => ({ createSupabaseAdminClient: () => admin }));
vi.mock("@/lib/circle/wallets", () => ({ STORED_BLOCKCHAIN: "ARC", createWalletSetWithWallet: createWallet }));

import { GET } from "@/app/auth/callback/route";

const call = (query: string) => GET(new Request(`http://localhost:3000/auth/callback?${query}`));
const location = (res: Response) => res.headers.get("location");

beforeEach(() => {
  user.from.mockReset();
  admin.from.mockReset();
  createWallet.mockReset();
  user.auth.exchangeCodeForSession.mockReset().mockResolvedValue({
    data: { user: { id: "auth-1", email: "a@example.com" } },
    error: null,
  });
  queueTables(admin, { profiles: [queryBuilder({ data: { id: "p-1" } })] });
});

describe("GET /auth/callback — redirects", () => {
  beforeEach(() => {
    queueTables(user, { wallets: [queryBuilder({ data: { id: "w-1" } })] });
  });

  it("sends the user to the requested path on this site", async () => {
    expect(location(await call("code=abc&redirect_to=/dashboard/reset-password"))).toBe(
      "/dashboard/reset-password"
    );
  });

  it("keeps the query and hash of the path", async () => {
    expect(location(await call("code=abc&next=/dashboard?tab=1%23top"))).toBe("/dashboard?tab=1#top");
  });

  it.each([
    ["a protocol-relative URL", "//evil.example"],
    ["an absolute URL", "https://evil.example"],
    ["a backslash trick", "/\\evil.example"],
    ["a tab the browser drops", "/\t/evil.example"],
    ["a dot segment", "/.//evil.example"],
    ["a script", "javascript:alert(1)"],
  ])("does not redirect off-site for %s", async (_name, target) => {
    const res = await call(`code=abc&redirect_to=${encodeURIComponent(target)}`);
    expect(location(res)).toBe("/");
  });

  it("asks for a click before using up the token of our own email", async () => {
    const res = await call("redirect_to=/dashboard/reset-password&token_hash=pkce_a%26b");
    expect(location(res)).toBe("/auth/confirm?token_hash=pkce_a%26b");
    expect(user.auth.exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("goes to the error page when the code is invalid", async () => {
    user.auth.exchangeCodeForSession.mockResolvedValue({ data: {}, error: { message: "bad" } });
    expect(location(await call("code=bad"))).toBe("/auth/auth-error");
    expect(location(await call(""))).toBe("/auth/auth-error");
  });
});

describe("GET /auth/callback — first sign-in", () => {
  it("syncs the profile email with the secret key, since users cannot write it", async () => {
    const profile = queryBuilder({ data: { id: "p-1" } });
    queueTables(admin, { profiles: [profile] });
    queueTables(user, { wallets: [queryBuilder({ data: { id: "w-1" } })] });
    await call("code=abc");
    expect(profile.update).toHaveBeenCalledWith({ email: "a@example.com" });
    expect(user.from).not.toHaveBeenCalledWith("profiles");
  });

  it("creates the wallet directly (no HTTP call to open routes) and saves it lower-cased", async () => {
    const insert = queryBuilder({});
    queueTables(user, { wallets: [queryBuilder({ data: null }), insert] });
    createWallet.mockResolvedValue({
      id: "cw-1", address: "0x" + "AB".repeat(20), custodyType: "DEVELOPER",
      accountType: "SCA", walletSetId: "ws-1",
    });
    vi.stubGlobal("fetch", vi.fn());

    const res = await call("code=abc");

    expect(createWallet).toHaveBeenCalledWith("a@example.com");
    expect(fetch).not.toHaveBeenCalled();
    expect(insert.insert.mock.calls[0][0]).toMatchObject({
      profile_id: "p-1",
      circle_wallet_id: "cw-1",
      wallet_address: "0x" + "ab".repeat(20),
      blockchain: "ARC",
    });
    expect(location(res)).toBe("/");
  });

  it("goes to the error page if the wallet cannot be created", async () => {
    queueTables(user, { wallets: [queryBuilder({ data: null })] });
    createWallet.mockRejectedValue(new Error("circle down"));
    expect(location(await call("code=abc"))).toBe("/auth/auth-error");
  });

  it("goes to the error page if the wallet cannot be saved", async () => {
    queueTables(user, {
      wallets: [queryBuilder({ data: null }), queryBuilder({ error: { message: "dup", code: "23505" } })],
    });
    createWallet.mockResolvedValue({ id: "cw", address: "0x" + "ab".repeat(20), walletSetId: "ws" });
    expect(location(await call("code=abc"))).toBe("/auth/auth-error");
  });
});
