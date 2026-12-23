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

const Body = z.object({ phone: z.string().regex(/^\+\d{8,15}$/) });

/** Texts a sign-in code to a phone number. */
export async function POST(req: Request) {
  const denied = rejectCrossSite(req);
  if (denied) return denied;

  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: "The phone number is not valid" }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithOtp({ phone: body.data.phone });
  // An unreachable Supabase is reported as status 0, which is not a valid response status.
  if (error) return NextResponse.json({ error: error.message }, { status: error.status || 503 });
  return NextResponse.json({ ok: true });
}
