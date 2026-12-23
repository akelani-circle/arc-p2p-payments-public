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

interface AuthAnswer {
  redirectTo?: string;
  error?: string;
}

/** Posts to one of the /api/auth routes. A failure comes back as `error`, never as an exception. */
export async function postAuth(path: string, body: unknown): Promise<AuthAnswer> {
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const answer: AuthAnswer = await response.json();
    return response.ok ? answer : { error: answer.error ?? "Something went wrong" };
  } catch {
    return { error: "Could not reach the server. Try again." };
  }
}
