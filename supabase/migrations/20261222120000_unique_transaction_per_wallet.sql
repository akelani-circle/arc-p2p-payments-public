-- Copyright 2026 Circle Internet Group, Inc.  All rights reserved.
--
-- Licensed under the Apache License, Version 2.0 (the "License");
-- you may not use this file except in compliance with the License.
-- You may obtain a copy of the License at
--
--     http://www.apache.org/licenses/LICENSE-2.0
--
-- Unless required by applicable law or agreed to in writing, software
-- distributed under the License is distributed on an "AS IS" BASIS,
-- WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
-- See the License for the specific language governing permissions and
-- limitations under the License.
--
-- SPDX-License-Identifier: Apache-2.0

-- One row per wallet per on-chain transaction.
--
-- The Activity sync read the wallet's stored hashes and then inserted the missing ones,
-- so two syncs that overlapped (React re-running the effect in development, two open
-- tabs, a realtime update during a sync) both inserted the same transfer. The sync now
-- inserts with ON CONFLICT DO NOTHING against this constraint.

-- Keep the oldest copy of each duplicate before adding the constraint.
DELETE FROM public.transactions AS t
WHERE t.circle_transaction_id IS NOT NULL
  AND t.id <> (
    SELECT kept.id
    FROM public.transactions AS kept
    WHERE kept.wallet_id = t.wallet_id
      AND kept.circle_transaction_id = t.circle_transaction_id
    ORDER BY kept.created_at NULLS LAST, kept.id
    LIMIT 1
  );

ALTER TABLE public.transactions
  ADD CONSTRAINT transactions_wallet_id_circle_transaction_id_key
  UNIQUE (wallet_id, circle_transaction_id);
