import { prisma } from './prisma.js';

export async function recordAuditLog(params: {
  userId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  details?: Record<string, any>;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId || null,
        action: params.action,
        resourceType: params.resourceType,
        resourceId: params.resourceId || null,
        detailsJson: params.details ? JSON.stringify(params.details) : null,
      },
    });
  } catch (err) {
    console.error('Audit log error:', err);
  }
}

export async function createNotification(params: {
  userId: string;
  type: 'ADMISSION' | 'BOOKING' | 'TOURNAMENT' | 'VERIFICATION' | 'SYSTEM';
  title: string;
  message: string;
  linkUrl?: string;
}) {
  try {
    return await prisma.notification.create({
      data: {
        userId: params.userId,
        type: params.type,
        title: params.title,
        message: params.message,
        linkUrl: params.linkUrl || null,
      },
    });
  } catch (err) {
    console.error('Notification error:', err);
    return null;
  }
}
