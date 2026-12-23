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

import Link from "next/link";
import { ConfirmResetForm } from "@/components/confirm-reset-form";

export default async function ConfirmReset(props: {
  searchParams: Promise<{ token_hash?: string | string[] }>;
}) {
  const { token_hash: tokenHash } = await props.searchParams;

  return (
    <div className="flex flex-col w-full max-w-md p-4 gap-4">
      <h1 className="text-2xl font-medium">Reset password</h1>
      {typeof tokenHash === "string" && tokenHash ? (
        <ConfirmResetForm tokenHash={tokenHash} />
      ) : (
        <>
          <p className="text-sm text-foreground/60">
            This reset link is invalid, has expired or was already used.
          </p>
          <Link className="text-sm text-primary underline" href="/forgot-password">
            Request a new link
          </Link>
        </>
      )}
    </div>
  );
}
