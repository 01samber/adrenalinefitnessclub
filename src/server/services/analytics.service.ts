import { BookingStatus, PaymentStatus, UserRole, UserStatus } from "@prisma/client";
import prisma from "@/lib/prisma";
import { countWeeklySessionsThisMonth } from "@/lib/weekly-occurrences";
import { endOfMonth, startOfMonth } from "@/server/utils/dates";
import { listOwnerPlans } from "@/server/services/pricing.service";

export async function getOwnerAnalytics() {
  const now = new Date();
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);

  const [
    plans,
    clients,
    paidThisMonth,
    sessionsThisMonth,
    completedSessions,
    measurementsThisMonth,
    connectedWatches,
    recentSessions,
    weeklySessions,
  ] = await Promise.all([
    listOwnerPlans(),
    prisma.user.count({ where: { role: UserRole.CLIENT } }),
    prisma.payment.aggregate({
      where: {
        status: PaymentStatus.PAID,
        paymentDate: { gte: monthStart, lte: monthEnd },
      },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.booking.count({
      where: { startTime: { gte: monthStart, lte: monthEnd } },
    }),
    prisma.booking.count({
      where: {
        status: BookingStatus.COMPLETED,
        startTime: { gte: monthStart, lte: monthEnd },
      },
    }),
    prisma.bodyMeasurement.count({
      where: { measuredAt: { gte: monthStart, lte: monthEnd } },
    }),
    prisma.wearableConnection.count({ where: { status: "CONNECTED" } }),
    prisma.booking.findMany({
      orderBy: { startTime: "desc" },
      take: 6,
      include: { client: { select: { fullName: true } } },
    }),
    prisma.weeklySession.findMany({
      where: { client: { status: UserStatus.ACTIVE } },
      select: { dayOfWeek: true, startMinutes: true, durationMinutes: true },
    }),
  ]);

  return {
    clients,
    paidAmountThisMonth: paidThisMonth._sum.amount?.toString() ?? "0",
    paidCountThisMonth: paidThisMonth._count,
    sessionsThisMonth:
      sessionsThisMonth + countWeeklySessionsThisMonth(weeklySessions, now),
    completedSessions,
    measurementsThisMonth,
    connectedWatches,
    plans: plans.items,
    recentSessions: recentSessions.map((session) => ({
      id: session.id,
      status: session.status,
      startTime: session.startTime.toISOString(),
      athlete: session.client.fullName,
    })),
  };
}
