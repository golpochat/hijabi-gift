import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PushService {
  private readonly log = new Logger(PushService.name);

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async notifyUser(
    userId: string | null | undefined,
    message: { title: string; body: string; data?: Record<string, string> },
  ) {
    if (!userId) return { skipped: true as const };
    const rows = await this.prisma.pushToken.findMany({ where: { userId }, select: { token: true } });
    if (!rows.length) return { skipped: true as const };
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
    const access = process.env.EXPO_ACCESS_TOKEN?.trim();
    if (access) headers.Authorization = `Bearer ${access}`;
    try {
      const res = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers,
        body: JSON.stringify(
          rows.map((row) => ({
            to: row.token,
            sound: 'default',
            title: message.title,
            body: message.body,
            data: message.data ?? {},
          })),
        ),
      });
      if (!res.ok) {
        this.log.error(`Expo push failed: ${res.status}`);
        return { ok: false as const };
      }
      return { ok: true as const };
    } catch (err) {
      this.log.error(`Expo push failed: ${err instanceof Error ? err.message : err}`);
      return { ok: false as const };
    }
  }
}
