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

import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import type { BrowserSession } from "@/lib/auth/browser-session";
import { rejectCrossSite } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server-client";

const answer = (session: BrowserSession | null) =>
  NextResponse.json({ session }, { headers: { "Cache-Control": "no-store" } });

/**
 * Who is signed in, with a short-lived access token for reading data and Realtime. The
 * refresh token stays on the server.
 */
export async function GET(req: Request) {
  const denied = rejectCrossSite(req);
  if (denied) return denied;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  // Supabase being unreachable does not mean the user is signed out.
  if (isAuthRetryableFetchError(error)) {
    return NextResponse.json({ error: error.message }, { status: 503 });
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!user || !session) return answer(null);

  return answer({
    userId: user.id,
    walletSetupComplete: !!user.user_metadata?.wallet_setup_complete,
    accessToken: session.access_token,
    expiresAt: session.expires_at ?? 0,
  });
}
