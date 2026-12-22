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
import { redirectWithMessage, rejectCrossSite } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server-client";

export async function POST(req: NextRequest) {
  const denied = rejectCrossSite(req);
  if (denied) return denied;

  const formData = await req.formData().catch(() => new FormData());
  const email = formData.get("email")?.toString();

  if (!email) {
    return redirectWithMessage("error", "/forgot-password", "Email is required");
  }

  const supabase = await createSupabaseServerClient();
  const origin = req.headers.get("origin");
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?redirect_to=/dashboard/reset-password`,
  });

  if (error) {
    console.error(error.message);
    return redirectWithMessage("error", "/forgot-password", "Could not reset password");
  }

  return redirectWithMessage(
    "success",
    "/forgot-password",
    "Check your email for a link to reset your password."
  );
}
