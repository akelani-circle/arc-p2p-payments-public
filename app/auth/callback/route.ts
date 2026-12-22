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

import { completeSignIn } from "@/lib/auth/complete-sign-in";
import { redirectTo } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server-client";

// Only paths inside the app are honoured: the redirect target is user-controlled.
function safeRedirectPath(searchParams: URLSearchParams): string {
  const requested = searchParams.get("redirect_to") ?? searchParams.get("next");
  if (!requested?.startsWith("/")) return "/";

  // Parsed the way a browser does, which drops tabs and treats a backslash as a slash.
  const app = "http://app.invalid";
  if (!URL.canParse(requested, app)) return "/";
  const { origin, pathname, search, hash } = new URL(requested, app);
  return origin === app && !pathname.startsWith("//") ? `${pathname}${search}${hash}` : "/";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  // From our own reset email (supabase/templates/recovery.html). Opening the link must not
  // use it up, because email scanners do that too: the page asks for a click first.
  const tokenHash = searchParams.get("token_hash");
  if (tokenHash) {
    return redirectTo(`/auth/confirm?token_hash=${encodeURIComponent(tokenHash)}`);
  }

  // From Supabase's default emails.
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return completeSignIn(supabase, data.user, safeRedirectPath(searchParams));
  }

  return redirectTo("/auth/auth-error");
}
