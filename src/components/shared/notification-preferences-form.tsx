"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updateNotificationPreferenceAction } from "@/actions/notification-preferences";
import {
  NOTIFICATION_EVENT_TYPES,
  type NotificationChannelValue,
  type NotificationEventTypeValue,
} from "@/lib/services/notifications-core";

interface Props {
  initialPreferences: Array<{
    eventType: NotificationEventTypeValue;
    channel: NotificationChannelValue;
    enabled: boolean;
  }>;
}

const CHANNELS: NotificationChannelValue[] = ["IN_APP", "EMAIL", "SMS"];

export function NotificationPreferencesForm({ initialPreferences }: Props) {
  const [isPending, startTransition] = useTransition();
  const [state, setState] = useState<Map<string, boolean>>(() => {
    const map = new Map<string, boolean>();
    for (const ev of NOTIFICATION_EVENT_TYPES) {
      map.set(`${ev}:IN_APP`, true);
      map.set(`${ev}:EMAIL`, true);
      map.set(`${ev}:SMS`, false);
    }
    for (const p of initialPreferences) {
      map.set(`${p.eventType}:${p.channel}`, p.enabled);
    }
    return map;
  });

  function toggle(eventType: NotificationEventTypeValue, channel: NotificationChannelValue) {
    const key = `${eventType}:${channel}`;
    const nextValue = !(state.get(key) ?? false);
    setState((prev) => new Map(prev).set(key, nextValue));

    startTransition(async () => {
      const res = await updateNotificationPreferenceAction({
        eventType,
        channel,
        enabled: nextValue,
      });
      if (!res.ok) {
        toast.error(res.error);
        setState((prev) => new Map(prev).set(key, !nextValue));
      } else {
        toast.success("Preference saved.");
      }
    });
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left">
          <tr>
            <th className="px-4 py-2 font-medium">Event</th>
            {CHANNELS.map((ch) => (
              <th key={ch} className="px-4 py-2 text-center font-medium">
                {ch.replace("_", " ")}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {NOTIFICATION_EVENT_TYPES.map((ev) => (
            <tr key={ev}>
              <td className="px-4 py-2.5">{ev.replaceAll("_", " ")}</td>
              {CHANNELS.map((ch) => {
                const checked = state.get(`${ev}:${ch}`) ?? false;
                return (
                  <td key={ch} className="px-4 py-2.5 text-center">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={isPending}
                      onChange={() => toggle(ev, ch)}
                      aria-label={`${ev} via ${ch}`}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
