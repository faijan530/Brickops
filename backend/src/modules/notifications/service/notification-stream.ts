import type { Response } from "express";

type StreamPayload = {
  type: "notification.created" | "notification.updated" | "notification.count";
  data: unknown;
};

class NotificationStreamBroker {
  private readonly clients = new Map<string, Set<Response>>();

  subscribe(userId: string, res: Response) {
    const current = this.clients.get(userId) ?? new Set<Response>();
    current.add(res);
    this.clients.set(userId, current);

    return () => {
      current.delete(res);
      if (current.size === 0) this.clients.delete(userId);
    };
  }

  publish(userIds: string[], payload: StreamPayload) {
    const frame = `event: ${payload.type}\ndata: ${JSON.stringify(payload.data)}\n\n`;
    for (const userId of userIds) {
      for (const client of this.clients.get(userId) ?? []) {
        if (!client.writableEnded) client.write(frame);
      }
    }
  }
}

export const notificationStreamBroker = new NotificationStreamBroker();
