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

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

/**
 * Validates the session with Supabase Auth (not just the cookie) and returns the
 * signed-in user, or null.
 */
export async function getAuthenticatedUser(
  supabase: SupabaseClient
): Promise<User | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export const unauthorized = () =>
  NextResponse.json({ error: "Unauthorized" }, { status: 401 });

export const forbidden = (message = "You are not allowed to do this") =>
  NextResponse.json({ error: message }, { status: 403 });

/**
 * Stops other websites from posting to a route on a visitor's behalf. Browsers set
 * Sec-Fetch-Site themselves, so a page cannot forge it. Returns a 403 response to
 * return early with, or null when the request is allowed.
 */
export function rejectCrossSite(req: Request): NextResponse | null {
  const site = req.headers.get("sec-fetch-site");
  return site === "cross-site" || site === "same-site" ? forbidden() : null;
}

/** Redirects with a relative path, so it stays on the public host when a proxy rewrites the Host header. */
export const redirectTo = (path: string) =>
  new NextResponse(null, { status: 303, headers: { Location: path } });

/** Tells `ApiForm` to open `path`, whose `FormMessage` then shows `message`. */
export const redirectWithMessage = (
  type: "error" | "success",
  path: string,
  message: string
) => NextResponse.json({ redirectTo: `${path}?${type}=${encodeURIComponent(message)}` });

export interface OwnWallet {
  id: string;
  profile_id: string;
  wallet_address: string;
}

/**
 * The signed-in user's own Arc wallet. Routes compare addresses from the request
 * against this, never against anything the browser says about ownership.
 */
export async function getOwnWallet(
  supabase: SupabaseClient,
  authUserId: string
): Promise<OwnWallet | null> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("auth_user_id", authUserId)
    .maybeSingle();

  if (!profile) return null;

  const { data: wallet } = await supabase
    .from("wallets")
    .select("id, profile_id, wallet_address")
    .eq("profile_id", profile.id)
    .eq("blockchain", "ARC")
    .maybeSingle();

  return wallet?.wallet_address ? (wallet as OwnWallet) : null;
}
