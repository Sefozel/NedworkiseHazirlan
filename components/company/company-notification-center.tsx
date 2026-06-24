"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { cn } from "@/lib/utils";

type NotificationView = {
  id: string;
  type: string;
  title: string;
  message: string;
  targetUrl: string;
  readAt?: string;
  createdAt: string;
};

type NotificationResponse = {
  ok: boolean;
  notifications?: NotificationView[];
  unreadCount?: number;
};

export function CompanyNotificationCenter() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [notifications, setNotifications] = React.useState<NotificationView[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);

  const load = React.useCallback(async () => {
    const response = await fetch("/api/company/notifications", {
      cache: "no-store",
    }).catch(() => null);
    if (!response?.ok) return;
    const json = (await response.json()) as NotificationResponse;
    if (!json.ok) return;
    setNotifications(json.notifications ?? []);
    setUnreadCount(json.unreadCount ?? 0);
  }, []);

  React.useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  const openNotification = async (notification: NotificationView) => {
    await fetch(`/api/company/notifications/${notification.id}/read`, {
      method: "POST",
    }).catch(() => null);
    setUnreadCount((count) => Math.max(0, count - (notification.readAt ? 0 : 1)));
    setOpen(false);
    router.push(notification.targetUrl);
  };

  return (
    <div className="relative">
      <button
        type="button"
        className={cn(
          "relative inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground",
          open && "bg-muted text-foreground"
        )}
        aria-label="Bildirimler"
        onClick={() => setOpen((value) => !value)}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 ? (
          <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-sky-50 dark:bg-sky-950/400" />
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 top-10 z-50 w-80 rounded-md border border-border bg-card p-2 text-sm shadow-lg">
          <div className="flex items-center justify-between px-2 py-1.5">
            <p className="font-semibold text-foreground">Bildirimler</p>
            {unreadCount > 0 ? (
              <span className="rounded-full bg-sky-50 dark:bg-sky-950/40 px-2 py-0.5 text-xs font-medium text-sky-700 dark:text-sky-300">
                {unreadCount} yeni
              </span>
            ) : null}
          </div>
          <div className="mt-1 max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="rounded-md bg-muted/30 px-3 py-4 text-sm text-muted-foreground">
                Henüz bildirim yok.
              </div>
            ) : (
              notifications.map((notification) => (
                <button
                  key={notification.id}
                  type="button"
                  className="block w-full rounded-md px-3 py-2 text-left transition-colors hover:bg-muted/60"
                  onClick={() => void openNotification(notification)}
                >
                  <div className="flex items-start gap-2">
                    {!notification.readAt ? (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-sky-50 dark:bg-sky-950/400" />
                    ) : (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-transparent" />
                    )}
                    <div>
                      <p className="font-medium text-foreground">
                        {notification.title}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {notification.message}
                      </p>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
