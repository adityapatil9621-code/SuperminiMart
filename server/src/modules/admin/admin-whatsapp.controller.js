
import {
  getWhatsAppAdminSummary,
  listWhatsAppAdminMessages,
  listWhatsAppAdminEvents,
} from "./admin-whatsapp.service.js";

export async function whatsappSummary(req, res, next) {
  try {
    const data = await getWhatsAppAdminSummary();

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function whatsappMessages(req, res, next) {
  try {
    const data = await listWhatsAppAdminMessages({
      page: req.query.page,
      limit: req.query.limit,
      status: req.query.status,
      direction: req.query.direction,
      orderId: req.query.orderId,
      search: req.query.search,
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function whatsappEvents(req, res, next) {
  try {
    const data = await listWhatsAppAdminEvents({
      page: req.query.page,
      limit: req.query.limit,
      eventType: req.query.eventType,
      messageId: req.query.messageId,
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    return next(error);
  }
}
