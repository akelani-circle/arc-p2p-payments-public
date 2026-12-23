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

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSession, onSession } from "@/lib/auth/browser-session";
import { browserSupabaseUrl } from "@/lib/supabase/browser-url";

let browserClient: SupabaseClient | undefined;

/**
 * Reads data and listens to Realtime as the signed-in user. It has no `auth`: signing in and
 * out happens on the server, under /api/auth.
 */
export function createSupabaseBrowserClient(): SupabaseClient {
  if (browserClient) return browserClient;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  // Client components also create a client while rendering on the server, where there is no page.
  const onServer = typeof window === "undefined";
  const client = createClient(
    onServer ? supabaseUrl : browserSupabaseUrl(supabaseUrl, window.location),
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { accessToken: async () => (onServer ? null : ((await getSession())?.accessToken ?? null)) }
  );
  if (!onServer) {
    browserClient = client;
    // Realtime keeps the token it started with, so have it fetch the new one after a sign-in.
    onSession(() => void client.realtime.setAuth());
  }
  return client;
}
