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

import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { toast } from "sonner";

type Props = Omit<ComponentProps<"form">, "action"> & {
  /** API route that answers with `redirectWithMessage`. */
  action: string;
};

/** Posts its fields to an API route, then opens the page the route answers with. */
export function ApiForm({ action, ...props }: Props) {
  const router = useRouter();

  const submit = async (formData: FormData) => {
    try {
      const response = await fetch(action, { method: "POST", body: formData });
      if (!response.ok) throw new Error(`${action} returned ${response.status}`);
      const { redirectTo } = await response.json();
      router.push(redirectTo);
    } catch (error) {
      console.error("Form submission failed:", error);
      toast.error("Something went wrong. Please try again.");
    }
  };

  return <form action={submit} {...props} />;
}
