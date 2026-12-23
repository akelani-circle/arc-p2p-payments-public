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

import { afterEach, beforeEach, expect, it, vi } from "vitest";

const fetchMock = vi.fn();
const answer = (session: unknown) => Promise.resolve(new Response(JSON.stringify({ session })));

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("window", { location: new URL("http://localhost:3000") });
  vi.stubGlobal("fetch", fetchMock.mockReset());
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "publishable");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("moves Realtime to the user's token when someone signs in after the page loaded", async () => {
  const { createSupabaseBrowserClient } = await import("@/lib/supabase/browser-client");
  const { loadSession } = await import("@/lib/auth/browser-session");

  fetchMock.mockImplementation(() => answer(null));
  const { realtime } = createSupabaseBrowserClient();
  await vi.waitFor(() => expect(realtime.accessTokenValue).toBe("publishable"));

  const session = { userId: "a", walletSetupComplete: true, accessToken: "user-token", expiresAt: 4e9 };
  fetchMock.mockImplementation(() => answer(session));
  await loadSession();
  await vi.waitFor(() => expect(realtime.accessTokenValue).toBe("user-token"));
  expect(createSupabaseBrowserClient().realtime).toBe(realtime);
});
