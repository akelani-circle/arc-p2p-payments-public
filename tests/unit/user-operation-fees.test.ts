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

import { createClient, custom } from "viem";
import { describe, expect, it, vi } from "vitest";
import { estimateUserOperationFees } from "@/lib/wallets/user-operation-fees";

const GAS_PRICE = {
  low: { maxPriorityFeePerGas: "138406241187", maxFeePerGas: "162406241187" },
  medium: { maxPriorityFeePerGas: "145326553246", maxFeePerGas: "170526553246" },
  high: { maxPriorityFeePerGas: "152246865305", maxFeePerGas: "178646865305" },
  deployed: "600000",
  notDeployed: "1700000",
};

const clientFor = (request: (args: { method: string; params?: unknown }) => Promise<unknown>) =>
  createClient({ transport: custom({ request }, { retryCount: 0 }) });

describe("estimateUserOperationFees", () => {
  it("asks the Circle bundler for its gas price and uses the high level", async () => {
    const request = vi.fn<(args: { method: string }) => Promise<unknown>>(async () => GAS_PRICE);

    await expect(estimateUserOperationFees(clientFor(request))).resolves.toEqual({
      maxFeePerGas: BigInt("178646865305"),
      maxPriorityFeePerGas: BigInt("152246865305"),
    });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][0]).toMatchObject({ method: "circle_getUserOperationGasPrice" });
  });

  it("fails instead of guessing when the bundler gas price is unavailable", async () => {
    const request = vi.fn(async () => {
      throw new Error("bundler unavailable");
    });

    await expect(estimateUserOperationFees(clientFor(request))).rejects.toThrow();
  });
});
