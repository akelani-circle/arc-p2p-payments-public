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

import { getUserOperationGasPrice } from "@circle-fin/modular-wallets-core";
import type { Client, Transport } from "viem";

/**
 * Fee fields for a user operation, from the Circle bundler's own gas price
 * (`circle_getUserOperationGasPrice`). Uses the "high" level so the bundler
 * picks the operation up promptly; gas is sponsored by the paymaster.
 */
export async function estimateUserOperationFees(client: Client<Transport>) {
  const { high } = await getUserOperationGasPrice(client);
  return {
    maxFeePerGas: BigInt(high.maxFeePerGas),
    maxPriorityFeePerGas: BigInt(high.maxPriorityFeePerGas),
  };
}
