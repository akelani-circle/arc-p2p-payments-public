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

const PAGE = "/dashboard/reset-password";

export async function POST(req: NextRequest) {
  const denied = rejectCrossSite(req);
  if (denied) return denied;

  const formData = await req.formData().catch(() => new FormData());
  const password = formData.get("password")?.toString();
  const confirmPassword = formData.get("confirmPassword")?.toString();

  if (!password || !confirmPassword) {
    return redirectWithMessage("error", PAGE, "Password and confirm password are required");
  }

  if (password !== confirmPassword) {
    return redirectWithMessage("error", PAGE, "Passwords do not match");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    return redirectWithMessage("error", PAGE, "Password update failed");
  }

  return redirectWithMessage("success", PAGE, "Password updated");
}
