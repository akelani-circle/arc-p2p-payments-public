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

"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/** Uses the reset link only on a click, since email scanners open links in advance. */
export function ConfirmResetForm({ tokenHash }: { tokenHash: string }) {
  // The link works once, so a second click would fail.
  const [submitted, setSubmitted] = useState(false);

  return (
    <form
      action="/api/auth/confirm"
      method="post"
      className="flex flex-col gap-4"
      onSubmit={() => setSubmitted(true)}
    >
      <p className="text-sm text-foreground/60">Continue to choose a new password.</p>
      <input type="hidden" name="token_hash" value={tokenHash} />
      <Button type="submit" disabled={submitted}>
        Continue
      </Button>
    </form>
  );
}
