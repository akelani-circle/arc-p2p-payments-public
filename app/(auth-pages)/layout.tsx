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

import { GlobalContextProvider } from "@/contexts/global-context";
import { getSession } from "@/lib/auth/browser-session";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false)

  const checkSession = async () => {
    const session = await getSession().catch(() => null)

    // Onboarding is for signed-in users, and its own layout decides who may see it.
    if (session && pathname !== '/onboarding') {
      router.push('/dashboard')
      return
    }

    setReady(true)
  }

  useEffect(() => {
    checkSession()
  }, [])

  if (!ready) return null;

  return (
    <GlobalContextProvider>
      <div className="flex flex-col flex-1 items-center px-5 pb-5 mt-[66px]">{children}</div>
    </GlobalContextProvider>
  );
}
