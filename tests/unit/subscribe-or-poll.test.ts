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
import type { RealtimeChannel } from "@supabase/supabase-js";
import { POLL_INTERVAL_MS, subscribeOrPoll } from "@/lib/supabase/subscribe-or-poll";

let status: (status: string) => void;
let finish: ((done: boolean) => void)[];
let stop: () => void;
const reload = vi.fn(() => new Promise<boolean>((resolve) => finish.push(resolve)));

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const finishReload = async (done = true) => {
  finish.at(-1)!(done);
  await wait(0);
};

beforeEach(() => {
  vi.useFakeTimers();
  reload.mockClear();
  finish = [];
  const channel = { subscribe: (cb: typeof status) => (status = cb) };
  stop = subscribeOrPoll(channel as unknown as RealtimeChannel, reload);
});
afterEach(() => {
  stop();
  vi.useRealTimers();
});

describe("subscribeOrPoll", () => {
  it("polls while Realtime is not connected, never overlapping a slow reload", async () => {
    expect(reload).not.toHaveBeenCalled();
    await wait(POLL_INTERVAL_MS * 5);
    expect(reload).toHaveBeenCalledTimes(1);
    await finishReload();
    status("CHANNEL_ERROR");
    await wait(POLL_INTERVAL_MS);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("reloads once on connecting, then never polls", async () => {
    status("SUBSCRIBED");
    expect(reload).toHaveBeenCalledTimes(1);
    await finishReload();
    await wait(POLL_INTERVAL_MS * 10);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("reloads again when Realtime connects in the middle of a reload", async () => {
    await wait(POLL_INTERVAL_MS);
    status("SUBSCRIBED");
    expect(reload).toHaveBeenCalledTimes(1);
    await finishReload();
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it.each(["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"])(
    "polls after %s, and stops again on reconnecting",
    async (lost) => {
      status("SUBSCRIBED");
      await finishReload();

      status(lost);
      expect(reload).toHaveBeenCalledTimes(2);
      await finishReload();
      await wait(POLL_INTERVAL_MS);
      expect(reload).toHaveBeenCalledTimes(3);
      await finishReload();

      status("SUBSCRIBED");
      expect(reload).toHaveBeenCalledTimes(4);
      await finishReload();
      await wait(POLL_INTERVAL_MS * 10);
      expect(reload).toHaveBeenCalledTimes(4);
    }
  );

  it("retries a reload that did not work, even when connected", async () => {
    status("SUBSCRIBED");
    await finishReload(false);
    await wait(POLL_INTERVAL_MS);
    expect(reload).toHaveBeenCalledTimes(2);
    await finishReload();
    await wait(POLL_INTERVAL_MS * 10);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("does nothing more once stopped, even in the middle of a reload", async () => {
    status("SUBSCRIBED");
    stop();
    await finishReload(false);
    status("CLOSED");
    await wait(POLL_INTERVAL_MS * 3);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
