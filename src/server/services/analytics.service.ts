import { BookingStatus, PaymentStatus, UserRole } from "@prisma/client";
import prisma from "@/lib/prisma";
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
  ]);

  return {
    clients,
    paidAmountThisMonth: paidThisMonth._sum.amount?.toString() ?? "0",
    paidCountThisMonth: paidThisMonth._count,
    sessionsThisMonth,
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
