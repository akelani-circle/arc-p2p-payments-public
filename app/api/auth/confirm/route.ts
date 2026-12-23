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

import type { NextRequest } from "next/server";
import { completeSignIn } from "@/lib/auth/complete-sign-in";
import { redirectTo, rejectCrossSite } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server-client";

/** Uses up the token of a password reset email, signing the user in to choose a new password. */
export async function POST(req: NextRequest) {
  const denied = rejectCrossSite(req);
  if (denied) return denied;

  const formData = await req.formData().catch(() => new FormData());
  const tokenHash = formData.get("token_hash")?.toString();
  // Without a token, the page says that the link is not valid.
  if (!tokenHash) return redirectTo("/auth/confirm");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });

  if (error || !data.user) {
    console.error("Could not verify the reset link:", error?.message);
    return redirectTo("/auth/confirm");
  }

  return completeSignIn(supabase, data.user, "/dashboard/reset-password");
}
