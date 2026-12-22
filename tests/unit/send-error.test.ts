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

import { BaseError } from "viem";
import { UserOperationExecutionError } from "viem/account-abstraction";
import { describe, expect, it } from "vitest";
import { getSendErrorMessage } from "@/lib/wallets/send-error";

const FALLBACK = "Failed to send USDC";

describe("getSendErrorMessage", () => {
  it("uses the short message of a viem error, not the full dump", () => {
    const revert = new BaseError(
      "Execution reverted with reason: ERC20: transfer amount exceeds balance.",
      { details: "execution reverted" },
    );
    const error = new UserOperationExecutionError(revert, {
      callData: "0x1234",
      callGasLimit: BigInt(1),
      maxFeePerGas: BigInt(1),
      maxPriorityFeePerGas: BigInt(1),
      nonce: BigInt(0),
      preVerificationGas: BigInt(1),
      sender: `0x${"ab".repeat(20)}`,
      signature: "0x",
      verificationGasLimit: BigInt(1),
    });

    expect(error.message).toContain("Request Arguments:");
    expect(getSendErrorMessage(error, FALLBACK)).toBe(
      "Execution reverted with reason: ERC20: transfer amount exceeds balance.",
    );
  });

  it("uses the message of any other error", () => {
    expect(getSendErrorMessage(new Error("Account not initialized"), FALLBACK)).toBe(
      "Account not initialized",
    );
  });

  it.each([undefined, null, "boom", { message: "not an Error" }, new Error("")])(
    "falls back for %j",
    (value) => {
      expect(getSendErrorMessage(value, FALLBACK)).toBe(FALLBACK);
    },
  );
});
