"use client";

import { WifiOff } from "lucide-react";
import { useEffect, useState } from "react";

import { isFailingChannelStatus, watchBrowserOnline, watchChannelFailure } from "@/lib/connectivity";
import { FADE_IN } from "@/lib/motion";

// channelStatus: estado del canal Realtime (SUBSCRIBED, CHANNEL_ERROR, TIMED_OUT, CLOSED).
export function OfflineBanner({ channelStatus }: { channelStatus?: string }) {
  const [browserOffline, setBrowserOffline] = useState(false);
  const [channelDown, setChannelDown] = useState(false);
  const failing = isFailingChannelStatus(channelStatus);

  useEffect(() => watchBrowserOnline(setBrowserOffline), []);
  useEffect(() => watchChannelFailure(failing, setChannelDown), [failing]);

  if (!browserOffline && !channelDown) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center gap-2 rounded-card border border-border bg-surface px-4 py-3 text-base font-semibold text-ink ${FADE_IN}`}
    >
      <WifiOff aria-hidden="true" className="size-5 shrink-0 text-brand-strong" />
      <span>Sin conexión</span>
    </div>
  );
}
