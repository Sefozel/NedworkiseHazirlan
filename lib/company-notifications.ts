import { prisma } from "@/lib/prisma";

export type CompanyNotificationView = {
  id: string;
  type: string;
  title: string;
  message: string;
  targetUrl: string;
  readAt?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
};

export async function listCompanyNotifications({
  companyProfileId,
  limit = 10,
}: {
  companyProfileId: string;
  limit?: number;
}) {
  const rows = await prisma.companyNotification.findMany({
    where: { companyProfileId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return rows.map(mapCompanyNotification);
}

export async function getUnreadCompanyNotificationCount(companyProfileId: string) {
  return prisma.companyNotification.count({
    where: { companyProfileId, readAt: null },
  });
}

export async function markCompanyNotificationRead({
  companyProfileId,
  notificationId,
}: {
  companyProfileId: string;
  notificationId: string;
}) {
  const updated = await prisma.companyNotification.updateMany({
    where: { id: notificationId, companyProfileId },
    data: { readAt: new Date() },
  });
  if (updated.count !== 1) return null;
  const row = await prisma.companyNotification.findFirst({
    where: { id: notificationId, companyProfileId },
  });
  return row ? mapCompanyNotification(row) : null;
}

export async function createCompanyNotification({
  companyProfileId,
  type,
  title,
  message,
  targetUrl,
  metadata = {},
}: {
  companyProfileId: string;
  type: string;
  title: string;
  message: string;
  targetUrl: string;
  metadata?: Record<string, unknown>;
}) {
  const row = await prisma.companyNotification.create({
    data: {
      companyProfileId,
      type,
      title,
      message,
      targetUrl,
      metadataJson: JSON.stringify(metadata),
    },
  });
  return mapCompanyNotification(row);
}

function mapCompanyNotification(row: {
  id: string;
  type: string;
  title: string;
  message: string;
  targetUrl: string;
  readAt: Date | null;
  metadataJson: string;
  createdAt: Date;
}): CompanyNotificationView {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.message,
    targetUrl: row.targetUrl,
    readAt: row.readAt?.toISOString(),
    metadata: parseMetadata(row.metadataJson),
    createdAt: row.createdAt.toISOString(),
  };
}

function parseMetadata(value: string) {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}
