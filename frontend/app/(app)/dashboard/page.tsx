"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getAuthMe, getDefaultDashboardPath, storeAuthMe } from "@/features/auth";

export default function DashboardPage() {
  const router = useRouter();

  useEffect(() => {
    let mounted = true;
    getAuthMe()
      .then((authMe) => {
        if (!mounted) return;
        storeAuthMe(authMe);
        const landing: string = getDefaultDashboardPath(authMe);
        router.replace(landing === "/dashboard" ? "/today" : landing);
      })
      .catch(() => {
        if (mounted) router.replace("/login");
      });
    return () => {
      mounted = false;
    };
  }, [router]);

  return <p className="text-sm text-slate-500">Opening your workspace...</p>;
}
