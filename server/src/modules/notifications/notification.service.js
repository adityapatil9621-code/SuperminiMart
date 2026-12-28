
const ORDER_NOTIFICATION_MESSAGES = {
  CONFIRMED: {
    title: "Order confirmed",
    body: "Your order has been confirmed. We're getting it ready.",
  },
  PREPARING: {
    title: "Order being prepared",
    body: "We're preparing your groceries.",
  },
  OUT_FOR_DELIVERY: {
    title: "Your order is on its way",
    body: "Your groceries are out for delivery.",
  },
  READY_FOR_PICKUP: {
    title: "Ready for pickup",
    body: "Your order is ready. You can collect it from the store.",
  },
  DELIVERED: {
    title: "Order delivered",
    body: "Your groceries have been delivered. Thank you for shopping with us!",
  },
  PICKED_UP: {
    title: "Order picked up",
    body: "Your order has been successfully picked up. Thank you!",
  },
  CANCELLED: {
    title: "Order cancelled",
    body: "Your order has been cancelled.",
  },
};

export function buildOrderNotification(event) {
  if (event.eventType !== "ORDER_STATUS_CHANGED") {
    return null;
  }

  const payload = event.payload;

  if (!payload || typeof payload !== "object") {
    throw new Error("Invalid order notification payload.");
  }

  const message = ORDER_NOTIFICATION_MESSAGES[payload.newStatus];

  if (!message) {
    return null;
  }

  return {
    title: message.title,
    body: `${message.body} Order: ${payload.orderNumber || ""}`,
    url: `/orders/${payload.orderId}`,
    tag: `order-${payload.orderId}-${payload.newStatus}`,
    eventId: event.id,
  };
}
