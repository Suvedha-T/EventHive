const Notification = require('../models/Notification');

/**
 * Create a single notification safely without breaking caller workflow on transient failure
 */
const createNotification = async ({
  user,
  message,
  type = 'system',
  relatedEvent = null,
  relatedExternalEvent = null,
}) => {
  try {
    if (!user || !message) return null;
    return await Notification.create({
      user,
      message,
      type,
      relatedEvent,
      relatedExternalEvent,
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('Failed to create notification:', err.message);
    }
    return null;
  }
};

/**
 * Bulk-insert notifications for multiple recipients
 */
const createBulkNotifications = async (notifications) => {
  try {
    if (!Array.isArray(notifications) || notifications.length === 0) return [];
    return await Notification.insertMany(notifications, { ordered: false });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('Failed to create bulk notifications:', err.message);
    }
    return [];
  }
};

module.exports = { createNotification, createBulkNotifications };
