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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const NOW = 1_800_000_000;
const fetchMock = vi.fn();
const page = { visibilityState: "visible", addEventListener: vi.fn(), removeEventListener: vi.fn() };

const answer = (session: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify({ session }), { status }));
const sessionFor = (userId: string, secondsLeft = 3600) => ({
  userId,
  walletSetupComplete: false,
  accessToken: `token-${userId}`,
  expiresAt: NOW + secondsLeft,
});

let api: typeof import("@/lib/auth/browser-session");

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW * 1000 });
  vi.stubGlobal("fetch", fetchMock.mockReset());
  vi.stubGlobal("document", page);
  page.addEventListener.mockReset();
  vi.resetModules();
  api = await import("@/lib/auth/browser-session");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("getSession", () => {
  it("asks the server once, also for calls made at the same time", async () => {
    fetchMock.mockReturnValueOnce(answer(sessionFor("a")));
    const [first, second] = await Promise.all([api.getSession(), api.getSession()]);
    expect(first).toEqual(second);
    expect((await api.getSession())?.accessToken).toBe("token-a");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("gets a new token shortly before the old one expires", async () => {
    fetchMock.mockReturnValueOnce(answer(sessionFor("a", 61))).mockReturnValueOnce(answer(sessionFor("b")));
    await api.getSession();
    vi.setSystemTime((NOW + 2) * 1000);
    expect((await api.getSession())?.userId).toBe("b");
  });

  it("asks again after being signed out or after a failure", async () => {
    fetchMock.mockReturnValueOnce(answer(null)).mockReturnValueOnce(answer(null, 503));
    expect(await api.getSession()).toBeNull();
    await expect(api.getSession()).rejects.toThrow("503");
    fetchMock.mockReturnValueOnce(answer(sessionFor("a")));
    expect((await api.getSession())?.userId).toBe("a");
  });
});

describe("watchSession", () => {
  it("reports the session now, after a sign-in, and when the tab is shown again", async () => {
    const seen: (string | undefined)[] = [];
    fetchMock.mockReturnValueOnce(answer(null));
    const stop = api.watchSession((session) => seen.push(session?.userId));
    await vi.waitFor(() => expect(seen).toEqual([undefined]));

    fetchMock.mockReturnValueOnce(answer(sessionFor("a")));
    await api.loadSession();
    expect(seen).toEqual([undefined, "a"]);

    fetchMock.mockReturnValueOnce(answer(null));
    page.addEventListener.mock.calls[0][1]();
    await vi.waitFor(() => expect(seen).toEqual([undefined, "a", undefined]));

    stop();
    fetchMock.mockReturnValueOnce(answer(sessionFor("b")));
    await api.loadSession();
    expect(seen).toHaveLength(3);
  });
});
