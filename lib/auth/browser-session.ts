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

/** What the browser knows about the login. The login itself is a cookie that only the server uses. */
export interface BrowserSession {
  userId: string;
  walletSetupComplete: boolean;
  accessToken: string;
  /** When `accessToken` expires, in seconds since 1970. */
  expiresAt: number;
}

type Listener = (session: BrowserSession | null) => void;

/** Ask for a new token this long before the current one expires. */
const EXPIRY_MARGIN_SECONDS = 60;

const listeners = new Set<Listener>();
let current: BrowserSession | null = null;
let loading: Promise<BrowserSession | null> | undefined;

async function fetchSession(): Promise<BrowserSession | null> {
  const response = await fetch("/api/auth/session");
  if (!response.ok) throw new Error(`Could not check the session (${response.status})`);
  return (await response.json()).session;
}

/** Asks the server who is signed in. Calls made while one is running share its answer. */
export function loadSession(): Promise<BrowserSession | null> {
  loading ??= fetchSession()
    .then((session) => {
      current = session;
      listeners.forEach((listener) => listener(session));
      return session;
    })
    .finally(() => {
      loading = undefined;
    });
  return loading;
}

/** The current session, asking the server only when there is none or its token is about to expire. */
export async function getSession(): Promise<BrowserSession | null> {
  const usable = current && current.expiresAt - EXPIRY_MARGIN_SECONDS > Date.now() / 1000;
  return usable ? current : loadSession();
}

/** Reports every answer from the server. Returns a function that stops the reports. */
export function onSession(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Reports the session now, after each sign-in, and when the tab is shown again, which picks
 * up a sign-out in another tab. Returns a function that stops the reports.
 */
export function watchSession(listener: Listener): () => void {
  const check = () => {
    if (document.visibilityState !== "visible") return;
    loadSession().catch((error) => console.error("Error checking the session:", error));
  };

  const stop = onSession(listener);
  document.addEventListener("visibilitychange", check);
  loadSession().catch((error) => console.error("Error checking the session:", error));

  return () => {
    stop();
    document.removeEventListener("visibilitychange", check);
  };
}
