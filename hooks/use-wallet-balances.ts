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

import { useState, useEffect, useCallback, useRef } from "react";
import { useWeb3 } from "@/components/web3-provider";
import { toast } from "sonner";
import type { RealtimeChannel, RealtimePostgresUpdatePayload } from "@supabase/supabase-js";
import axios from "axios";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser-client";
import { CHANNEL_CONFIG, subscribeOrPoll } from "@/lib/supabase/subscribe-or-poll";

export function useWalletBalances() {
  const { account, isConnected, isInitialized } = useWeb3();
  const supabaseRef = useRef(createSupabaseBrowserClient());

  const [balance, setBalance] = useState({
    native: 0,
    token: 0,
    loading: true,
  });

  const balancesLoadedRef = useRef(false);
  const prevAddressRef = useRef<string | null>(null);
  const isRefreshingRef = useRef(false);
  const realtimeChannelRef = useRef<RealtimeChannel | null>(null);
  // Goes up on every refresh and Realtime update, so an older reload can tell it is outdated.
  const versionRef = useRef(0);
  const shownBalanceRef = useRef(0);

  useEffect(() => {
    shownBalanceRef.current = balance.token;
  }, [balance.token]);

  interface BalanceResponse {
    balance: string;
  }

  const fetchBalanceFromDB = useCallback(
    async (address: string): Promise<string> => {
      if (!address) return "0";

      try {
        const { data, error } = await supabaseRef.current
          .from("wallets")
          .select("balance")
          .eq("wallet_address", address.toLowerCase())
          .eq("blockchain", "ARC")
          .single();

        if (error) {
          console.error("Error fetching balance from DB:", error);
          return "0";
        }

        return data?.balance || "0";
      } catch (error) {
        console.error("Error fetching balance from DB:", error);
        return "0";
      }
    },
    [],
  );

  const fetchBalanceFromAPI = useCallback(
    async (address: string): Promise<string> => {
      if (!address) return "0";

      try {
        const response = await axios.post<BalanceResponse>(
          "/api/wallet/balance",
          {
            walletId: address,
            blockchain: "arc",
          },
        );

        return response.data.balance || "0";
      } catch (error) {
        console.error("Error fetching balance from API:", error);
        return "0";
      }
    },
    [],
  );

  const loadBalances = useCallback(async () => {
    if (!isConnected || isRefreshingRef.current) return;

    if (!account.address) {
      setBalance((prev) => ({ ...prev, loading: false }));
      return;
    }

    isRefreshingRef.current = true;
    versionRef.current++;

    setBalance((prev) => ({
      ...prev,
      loading: true,
    }));

    try {
      const dbBalance = await fetchBalanceFromDB(account.address);

      setBalance((prev) => ({
        native: prev.native,
        token: parseFloat(dbBalance) || 0,
        loading: true,
      }));

      const apiBalance = await fetchBalanceFromAPI(account.address);

      const finalBalance = parseFloat(apiBalance) || 0;
      prevBalanceRef.current = finalBalance;
      setBalance((prev) => ({
        native: prev.native,
        token: finalBalance || prev.token,
        loading: false,
      }));

      balancesLoadedRef.current = true;
    } catch (error) {
      console.error("Error refreshing balances:", error);
      toast.error("Failed to refresh balances");

      setBalance((prev) => ({ ...prev, loading: false }));
    } finally {
      isRefreshingRef.current = false;
    }
  }, [account, fetchBalanceFromDB, fetchBalanceFromAPI, isConnected]);

  const hasAccountChanged = useCallback(() => {
    const prev = prevAddressRef.current;
    const current = account.address;

    prevAddressRef.current = current;

    return prev !== current;
  }, [account]);

  const prevBalanceRef = useRef<number | null>(null);

  const showNewBalance = useCallback((newBalance: number) => {
    prevBalanceRef.current = newBalance;
    toast.info(`Balance: ${newBalance} USDC`);

    setBalance((prev) => ({
      ...prev,
      token: newBalance,
    }));
  }, []);

  const updateWalletBalance = useCallback(
    (payload: RealtimePostgresUpdatePayload<Record<string, string>>) => {
      versionRef.current++;
      const newBalance = Number(payload.new.balance);

      if (isNaN(newBalance)) {
        console.error(
          "Invalid balance update received:",
          payload.new.balance,
        );
        return;
      }

      const prevBalance = prevBalanceRef.current;
      if (prevBalance !== null && newBalance === prevBalance) {
        return;
      }

      showNewBalance(newBalance);
    },
    [showNewBalance],
  );

  // Picks up a stored balance that Realtime did not deliver, without asking Circle.
  const reloadBalance = useCallback(
    async (address: string): Promise<boolean> => {
      // The first load and refreshes read the balance themselves.
      if (!balancesLoadedRef.current || isRefreshingRef.current) return false;

      const version = versionRef.current;
      const { data, error } = await supabaseRef.current
        .from("wallets")
        .select("balance")
        .eq("wallet_address", address.toLowerCase())
        .eq("blockchain", "ARC")
        .maybeSingle();

      if (error) console.error("Error fetching balance from DB:", error);
      if (error || versionRef.current !== version) return false;

      const storedBalance = Number(data?.balance ?? NaN);
      if (!isNaN(storedBalance) && storedBalance !== shownBalanceRef.current) {
        showNewBalance(storedBalance);
      }
      return true;
    },
    [showNewBalance],
  );

  useEffect(() => {
    if (!isInitialized) return;

    const accountChanged = hasAccountChanged();
    const isFirstLoad = !balancesLoadedRef.current;

    const freshInitialization =
      typeof window !== "undefined" &&
      localStorage.getItem("wallet_just_initialized");

    if (freshInitialization) {
      localStorage.removeItem("wallet_just_initialized");
      balancesLoadedRef.current = false;

      const timeoutId = setTimeout(() => {
        loadBalances();
      }, 1000);

      return () => clearTimeout(timeoutId);
    } else if (isFirstLoad || accountChanged) {
      loadBalances();
    }
  }, [isConnected, isInitialized, loadBalances, hasAccountChanged]);

  useEffect(() => {
    if (realtimeChannelRef.current) {
      supabaseRef.current.removeChannel(realtimeChannelRef.current);
      realtimeChannelRef.current = null;
    }

    const address = account.address;
    if (!address) return;

    const walletChannel = supabaseRef.current
      .channel("wallet-updates", CHANNEL_CONFIG)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "wallets",
        },
        (payload) => {
          const updatedAddress = payload.new.wallet_address.toLowerCase();
          const blockchain = payload.new.blockchain;

          if (
            blockchain === "ARC" &&
            updatedAddress === address.toLowerCase()
          ) {
            updateWalletBalance(payload);
          }
        },
      );
    const stopReloads = subscribeOrPoll(walletChannel, () => reloadBalance(address));

    realtimeChannelRef.current = walletChannel;

    return () => {
      stopReloads();
      versionRef.current++;
      if (realtimeChannelRef.current) {
        supabaseRef.current.removeChannel(realtimeChannelRef.current);
        realtimeChannelRef.current = null;
      }
    };
  }, [account.address, updateWalletBalance, reloadBalance]);

  return {
    balance,
    refreshBalances: loadBalances,
    isRefreshing: isRefreshingRef.current,
  };
}
