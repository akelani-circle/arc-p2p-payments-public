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

export const SUPABASE_PROXY_PATH = "/supabase-proxy";

/** Whether a hostname means "this same machine". */
export function isLoopback(hostname: string): boolean {
  return ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
}

/**
 * How the browser should reach Supabase.
 *
 * A local Supabase (127.0.0.1) is only reachable by a browser on the same machine.
 * When the page is served from anywhere else, such as a hosted preview, calls go
 * through this app instead (see `rewrites` in next.config.ts).
 */
export function browserSupabase(supabaseUrl: string, page: URL | Location) {
  if (isLoopback(page.hostname)) return { url: supabaseUrl };

  const { hostname } = new URL(supabaseUrl);
  if (!isLoopback(hostname)) return { url: supabaseUrl };

  return {
    url: `${page.origin}${SUPABASE_PROXY_PATH}`,
    // supabase-js names the session cookie after its URL. The server still uses the
    // original URL, so keep the name it looks for.
    cookieOptions: { name: `sb-${hostname.split(".")[0]}-auth-token` },
  };
}
