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

/** One transfer as returned by POST /api/wallet/transactions. */
export interface WalletTransfer {
  hash: string;
  from: string;
  to: string;
  amount: string;
  timestamp: string;
  state: string;
  /** Direction relative to the wallet that was asked about, decided by the API route. */
  transactionType: "sent" | "received";
}

export interface TransactionRecordContext {
  walletId: string;
  profileId: string;
  networkId: number;
  networkName: string;
}

/**
 * Rows for the `transactions` table, one per on-chain transaction. The direction
 * comes from the API's `transactionType`; the counterparty is the other side.
 */
export function toTransactionRecords(
  transfers: WalletTransfer[],
  { walletId, profileId, networkId, networkName }: TransactionRecordContext
) {
  // Circle may return more than one transfer record for the same on-chain transaction.
  const seenHashes = new Set<string>();

  return transfers
    .filter((tx) => {
      if (seenHashes.has(tx.hash)) return false;
      seenHashes.add(tx.hash);
      return true;
    })
    .map((tx) => {
      const isReceived = tx.transactionType === "received";

      return {
        wallet_id: walletId,
        profile_id: profileId,
        circle_transaction_id: tx.hash,
        transaction_type: isReceived ? "USDC_TRANSFER_IN" : "USDC_TRANSFER_OUT",
        amount: parseFloat(tx.amount) || 0,
        currency: "USDC",
        status: tx.state || "COMPLETE",
        created_at: tx.timestamp,
        network_id: networkId,
        network_name: networkName,
        circle_contract_address: isReceived ? tx.from : tx.to,
      };
    });
}
