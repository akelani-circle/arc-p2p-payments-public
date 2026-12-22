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
import { redirectTo } from "@/lib/auth/session";
import { STORED_BLOCKCHAIN, createWalletSetWithWallet } from "@/lib/circle/wallets";
import { createSupabaseAdminClient } from "@/lib/supabase/admin-client";
import { normalizeAddress } from "@/lib/wallets/address";

const ERROR_PAGE = "/auth/auth-error";

/**
 * Finishes a sign-in that came from an email link: syncs the profile's email, makes
 * sure the user has a wallet, and answers with a redirect to `path`.
 */
export async function completeSignIn(
  supabase: SupabaseClient,
  authUser: User,
  path: string
): Promise<NextResponse> {
  // `email` identifies a user to everyone else, so users cannot write it. Sync it
  // from the verified auth user with the secret key.
  const { data: user, error: userIdError } = await createSupabaseAdminClient()
    .from("profiles")
    .update({ email: authUser.email })
    .eq("auth_user_id", authUser.id)
    .select("id")
    .single();

  if (userIdError) {
    console.error("Could not find an user with such auth_user_id", userIdError);
    return NextResponse.json(
      { message: "Could not find an user with such auth_user_id" },
      { status: 500 }
    );
  }

  const { data: walletAlreadyExists } = await supabase
    .from("wallets")
    .select()
    .eq("profile_id", user.id)
    .single();

  if (walletAlreadyExists) {
    return redirectTo(path);
  }

  // Called directly rather than through /api/wallet-set and /api/wallet: those had
  // no authentication (anyone could mint wallets on our Circle account) and this
  // was their only caller.
  let createdWallet;
  try {
    createdWallet = await createWalletSetWithWallet(authUser.email ?? authUser.id);
  } catch (walletError) {
    console.error("Wallet creation failed", walletError);
    return redirectTo(ERROR_PAGE);
  }

  const { error: walletInsertError } = await supabase.from("wallets").insert({
    profile_id: user.id,
    circle_wallet_id: createdWallet.id,
    wallet_type: createdWallet.custodyType,
    wallet_set_id: createdWallet.walletSetId,
    wallet_address: normalizeAddress(createdWallet.address),
    account_type: createdWallet.accountType,
    blockchain: STORED_BLOCKCHAIN,
    currency: "USDC",
  });

  if (walletInsertError) {
    console.error("Could not save the new wallet:", walletInsertError);
    return redirectTo(ERROR_PAGE);
  }

  return redirectTo(path);
}
