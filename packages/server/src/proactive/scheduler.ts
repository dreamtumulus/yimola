import type { Server as SocketIOServer, Socket } from "socket.io";
import { prisma } from "../db/prisma";
import { orchestrator } from "../agents/orchestrator";

type Frequency = "low" | "medium" | "high";
type ProactiveConfig = {
  enabled: boolean;
  frequency: Frequency;
  quietStart: string;
  quietEnd: string;
};

const frequencyIntervalsMs: Record<Frequency, number> = {
  low: 60 * 60 * 1000,
  medium: 30 * 60 * 1000,
  high: 10 * 60 * 1000,
};

function toMinutes(hhmm: string): number {
  const [hour, minute] = hhmm.split(":").map((value) => Number(value));
  return hour * 60 + minute;
}

function isWithinQuietHours(now: Date, quietStart: string, quietEnd: string): boolean {
  const current = now.getHours() * 60 + now.getMinutes();
  const start = toMinutes(quietStart);
  const end = toMinutes(quietEnd);

  if (start === end) {
    return false;
  }

  if (start < end) {
    return current >= start && current < end;
  }

  return current >= start || current < end;
}

export class ProactiveScheduler {
  private timer: NodeJS.Timeout | null = null;

  private readonly lastSentAtByUser = new Map<string, number>();

  constructor(private readonly io: SocketIOServer) {}

  start(): void {
    if (this.timer) {
      return;
    }

    this.timer = setInterval(() => {
      void this.tick();
    }, 60 * 1000);
  }

  stop(): void {
    if (!this.timer) {
      return;
    }

    clearInterval(this.timer);
    this.timer = null;
  }

  private async tick(): Promise<void> {
    const sockets = Array.from(this.io.of("/").sockets.values());
    if (!sockets.length) {
      return;
    }

    const latestSocketByUser = new Map<string, Socket>();
    for (const socket of sockets) {
      const userId = socket.data.userId as string | undefined;
      if (!userId) {
        continue;
      }
      latestSocketByUser.set(userId, socket);
    }

    for (const [userId, socket] of latestSocketByUser.entries()) {
      const config = (await (prisma as any).proactiveChatConfig.findUnique({
        where: { userId },
      })) as ProactiveConfig | null;

      if (!this.shouldSendNow(userId, config)) {
        continue;
      }

      try {
        const content = await orchestrator.chatAsHost("请给用户一句简短的主动关心问候，不超过30字。", userId);
        const conversationId = (socket.data.activeConversationId as string | undefined) ?? null;

        socket.emit("proactive_message", {
          conversationId,
          message: content,
          createdAt: new Date().toISOString(),
        });

        this.lastSentAtByUser.set(userId, Date.now());
      } catch {
        // Swallow tick errors to keep scheduler healthy.
      }
    }
  }

  private shouldSendNow(userId: string, config: ProactiveConfig | null): boolean {
    const enabled = config?.enabled ?? true;
    if (!enabled) {
      return false;
    }

    const now = new Date();
    const quietStart = config?.quietStart ?? "23:00";
    const quietEnd = config?.quietEnd ?? "08:00";
    if (isWithinQuietHours(now, quietStart, quietEnd)) {
      return false;
    }

    const frequency = (config?.frequency as Frequency | undefined) ?? "low";
    const interval = frequencyIntervalsMs[frequency] ?? frequencyIntervalsMs.low;
    const lastSentAt = this.lastSentAtByUser.get(userId);

    if (!lastSentAt) {
      return true;
    }

    return Date.now() - lastSentAt >= interval;
  }
}
