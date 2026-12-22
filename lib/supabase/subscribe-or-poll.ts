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

import type { RealtimeChannel } from "@supabase/supabase-js";

export const POLL_INTERVAL_MS = 3_000;

/** Channel config: report SUBSCRIBED only once changes are really being delivered. */
export const CHANNEL_CONFIG = { config: { postgres_changes_options: { wait: true } } };

/**
 * Subscribes `channel`, and calls `reload` whenever changes may have been missed:
 * each time Realtime connects, and every few seconds while it is not connected (some
 * hosts block websockets). `reload` is never called while it is still running, and
 * answers whether it worked. If not, it is called again a few seconds later.
 *
 * The first load is up to the caller. Returns a function that stops the reloads.
 */
export function subscribeOrPoll(
  channel: RealtimeChannel,
  reload: () => Promise<boolean>
): () => void {
  let live = false;
  let stopped = false;
  let running = false;
  let runAgain = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function run() {
    if (running) {
      runAgain = true;
      return;
    }
    clearTimeout(timer);
    running = true;

    let done: boolean;
    do {
      runAgain = false;
      done = await reload();
      if (stopped) return;
    } while (runAgain);

    running = false;
    if (!live || !done) schedule();
  }

  function schedule() {
    timer = setTimeout(run, POLL_INTERVAL_MS);
  }

  channel.subscribe((status) => {
    if (stopped) return;
    const wasLive = live;
    live = status === "SUBSCRIBED";
    if (live || wasLive) void run();
  });
  schedule();

  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
