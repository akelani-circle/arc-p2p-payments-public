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

import { describe, expect, it } from "vitest";
import { toTransactionRecords, type WalletTransfer } from "@/lib/wallets/transaction-records";

const ME = "0x" + "a1".repeat(20);
const THEM = "0x" + "b2".repeat(20);
const CONTEXT = { walletId: "w-me", profileId: "p-me", networkId: 5042002, networkName: "Arc Testnet" };

const transfer = (over: Partial<WalletTransfer>): WalletTransfer => ({
  hash: "0x" + "11".repeat(32),
  from: ME,
  to: THEM,
  amount: "1",
  timestamp: "2026-12-22T18:53:18Z",
  state: "COMPLETE",
  transactionType: "sent",
  ...over,
});

describe("toTransactionRecords", () => {
  it("stores a payment the wallet received as incoming, with the sender as counterparty", () => {
    const [row] = toTransactionRecords(
      [transfer({ from: THEM, to: ME, transactionType: "received" })],
      CONTEXT
    );
    expect(row).toMatchObject({
      transaction_type: "USDC_TRANSFER_IN",
      circle_contract_address: THEM,
      amount: 1,
    });
  });

  it("stores a payment the wallet sent as outgoing, with the recipient as counterparty", () => {
    const [row] = toTransactionRecords([transfer({ transactionType: "sent" })], CONTEXT);
    expect(row).toMatchObject({
      transaction_type: "USDC_TRANSFER_OUT",
      circle_contract_address: THEM,
    });
  });

  it("writes one row per on-chain transaction", () => {
    const rows = toTransactionRecords(
      [transfer({}), transfer({}), transfer({ hash: "0x" + "22".repeat(32) })],
      CONTEXT
    );
    expect(rows.map((r) => r.circle_transaction_id)).toEqual(["0x" + "11".repeat(32), "0x" + "22".repeat(32)]);
  });

  it("ties every row to the caller's wallet, profile and network", () => {
    const [row] = toTransactionRecords([transfer({})], CONTEXT);
    expect(row).toMatchObject({
      wallet_id: "w-me",
      profile_id: "p-me",
      network_id: 5042002,
      network_name: "Arc Testnet",
      currency: "USDC",
      status: "COMPLETE",
      created_at: "2026-12-22T18:53:18Z",
    });
  });
});
