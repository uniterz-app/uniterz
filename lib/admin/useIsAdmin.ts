"use client";

import { useEffect, useState } from "react";
import { useFirebaseUser } from "@/lib/useFirebaseUser";
import { resolveIsAdminClient } from "@/lib/admin/resolveIsAdminClient";

export function useIsAdmin() {
  const { fUser, status } = useFirebaseUser();
  const [result, setResult] = useState<{ user: typeof fUser; allowed: boolean } | null>(null);

  useEffect(() => {
    if (!fUser || status === "loading") {
      setResult(null);
      return;
    }
    let cancelled = false;
    void resolveIsAdminClient(fUser).then(allowed => {
      if (!cancelled) setResult({ user: fUser, allowed });
    });
    return () => {
      cancelled = true;
    };
  }, [fUser, status]);

  const loading = status === "loading" || (!!fUser && result?.user !== fUser);
  return { isAdmin: !loading && !!fUser && result?.allowed === true, loading };
}
