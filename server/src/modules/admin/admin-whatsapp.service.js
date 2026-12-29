
import { prisma } from "../../config/database.js";

const MESSAGE_STATUSES = [
  "ACCEPTED",
  "SENT",
  "DELIVERED",
  "READ",
  "FAILED",
  "RECEIVED",
  "UNKNOWN",
];

const DIRECTIONS = ["INBOUND", "OUTBOUND"];

function normalizePagination(page, limit) {
  const parsedPage = Number.parseInt(page, 10);
  const parsedLimit = Number.parseInt(limit, 10);

  return {
    page:
      Number.isInteger(parsedPage) && parsedPage > 0
        ? Math.min(parsedPage, 100000)
        : 1,

    limit:
      Number.isInteger(parsedLimit) && parsedLimit > 0
        ? Math.min(parsedLimit, 100)
        : 20,
  };
}

function buildMessageWhere(filters = {}) {
  const where = {};

  if (MESSAGE_STATUSES.includes(filters.status)) {
    where.status = filters.status;
  }

  if (DIRECTIONS.includes(filters.direction)) {
    where.direction = filters.direction;
  }

  if (filters.orderId) {
    where.orderId = filters.orderId;
  }

  const search = String(filters.search || "")
    .trim()
    .slice(0, 120);

  if (search) {
    where.OR = [
      { waMessageId: { contains: search, mode: "insensitive" } },
      { fromPhone: { contains: search, mode: "insensitive" } },
      { toPhone: { contains: search, mode: "insensitive" } },
      { templateName: { contains: search, mode: "insensitive" } },
      { text: { contains: search, mode: "insensitive" } },
    ];
  }

  return where;
}

export async function getWhatsAppAdminSummary() {
  const [
    totalMessages,
    messagesByStatus,
    messagesByDirection,
    totalWebhookEvents,
    recentWebhookEvents,
    outboxByStatus,
  ] = await Promise.all([
    prisma.whatsAppMessage.count(),

    prisma.whatsAppMessage.groupBy({
      by: ["status"],
      _count: {
        _all: true,
      },
    }),

    prisma.whatsAppMessage.groupBy({
      by: ["direction"],
      _count: {
        _all: true,
      },
    }),

    prisma.whatsAppWebhookEvent.count(),

    prisma.whatsAppWebhookEvent.count({
      where: {
        createdAt: {
          gte: new Date(Date.now() - 24 * 60 * 60 * 1000),
        },
      },
    }),

    prisma.outboxEvent.groupBy({
      by: ["status"],
      where: {
        eventType: "ORDER_STATUS_WHATSAPP",
      },
      _count: {
        _all: true,
      },
    }),
  ]);

  const statusCounts = Object.fromEntries(
    messagesByStatus.map((item) => [
      item.status,
      item._count._all,
    ])
  );

  const directionCounts = Object.fromEntries(
    messagesByDirection.map((item) => [
      item.direction,
      item._count._all,
    ])
  );

  const outboxCounts = Object.fromEntries(
    outboxByStatus.map((item) => [
      item.status,
      item._count._all,
    ])
  );

  return {
    totalMessages,
    inboundMessages: directionCounts.INBOUND || 0,
    outboundMessages: directionCounts.OUTBOUND || 0,

    statuses: {
      accepted: statusCounts.ACCEPTED || 0,
      sent: statusCounts.SENT || 0,
      delivered: statusCounts.DELIVERED || 0,
      read: statusCounts.READ || 0,
      failed: statusCounts.FAILED || 0,
      received: statusCounts.RECEIVED || 0,
      unknown: statusCounts.UNKNOWN || 0,
    },

    webhookEvents: {
      total: totalWebhookEvents,
      last24Hours: recentWebhookEvents,
    },

    outbox: {
      pending: outboxCounts.PENDING || 0,
      processing: outboxCounts.PROCESSING || 0,
      completed: outboxCounts.COMPLETED || 0,
      failed: outboxCounts.FAILED || 0,
    },

    generatedAt: new Date().toISOString(),
  };
}

export async function listWhatsAppAdminMessages(filters = {}) {
  const { page, limit } = normalizePagination(
    filters.page,
    filters.limit
  );

  const where = buildMessageWhere(filters);

  const [total, messages] = await Promise.all([
    prisma.whatsAppMessage.count({ where }),

    prisma.whatsAppMessage.findMany({
      where,

      orderBy: {
        createdAt: "desc",
      },

      skip: (page - 1) * limit,
      take: limit,

      select: {
        id: true,
        waMessageId: true,
        direction: true,
        fromPhone: true,
        toPhone: true,
        messageType: true,
        text: true,
        templateName: true,
        status: true,
        messageTimestamp: true,
        failureDetails: true,
        orderId: true,
        createdAt: true,
        updatedAt: true,

        order: {
          select: {
            orderNumber: true,
          },
        },
      },
    }),
  ]);

  return {
    items: messages,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    },
  };
}

export async function listWhatsAppAdminEvents(filters = {}) {
  const { page, limit } = normalizePagination(
    filters.page,
    filters.limit
  );

  const where = {};

  const eventType = String(filters.eventType || "")
    .trim()
    .slice(0, 80);

  const messageId = String(filters.messageId || "")
    .trim()
    .slice(0, 200);

  if (eventType) {
    where.eventType = eventType;
  }

  if (messageId) {
    where.messageId = messageId;
  }

  const [total, events] = await Promise.all([
    prisma.whatsAppWebhookEvent.count({ where }),

    prisma.whatsAppWebhookEvent.findMany({
      where,

      orderBy: {
        createdAt: "desc",
      },

      skip: (page - 1) * limit,
      take: limit,

      select: {
        id: true,
        eventId: true,
        eventType: true,
        phoneNumberId: true,
        senderPhone: true,
        messageId: true,
        processedAt: true,
        processingError: true,
        createdAt: true,
      },
    }),
  ]);

  return {
    items: events,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    },
  };
}
