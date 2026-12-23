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

import { NextResponse } from "next/server";
import { z } from "zod";
import { rejectCrossSite } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server-client";

const Body = z.object({
  phone: z.string().regex(/^\+\d{8,15}$/),
  code: z.string().regex(/^\d{6}$/),
});

/**
 * Signs in with a texted code, and answers with the page to open next. This runs on the
 * server so that the server sets the login cookie: Arc Studio's preview does not pass on
 * cookies that were created in the browser.
 */
export async function POST(req: Request) {
  const denied = rejectCrossSite(req);
  if (denied) return denied;

  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: "The phone number or code is not valid" }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.verifyOtp({
    phone: body.data.phone,
    token: body.data.code,
    type: "sms",
  });
  if (error) return NextResponse.json({ error: error.message }, { status: error.status || 503 });
  if (!data.user || !data.session) {
    return NextResponse.json({ error: "Could not initialize session" }, { status: 500 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("auth_user_id", data.user.id)
    .maybeSingle();

  return NextResponse.json({ redirectTo: profile ? "/dashboard" : "/onboarding" });
}
