/**
 * Notification System
 * 
 * Handles multi-channel notifications:
 * - In-app notifications
 * - Push notifications (Web Push API)
 * - WhatsApp notifications (via Twilio or WhatsApp Business API)
 */

const webpush = require('web-push');

class NotificationService {
  constructor(config) {
    this.config = config;
    
    // Configure Web Push
    if (config.vapidPublicKey && config.vapidPrivateKey) {
      webpush.setVapidDetails(
        config.vapidSubject || 'mailto:admin@operationshub.com',
        config.vapidPublicKey,
        config.vapidPrivateKey
      );
    }

    // WhatsApp configuration (Twilio or Business API)
    this.whatsappProvider = config.whatsappProvider || 'twilio';
    this.whatsappConfig = config.whatsapp || {};
  }

  /**
   * Send notification to user via all enabled channels
   */
  async sendNotification(userId, notification, db) {
    try {
      // Get user preferences
      const userSettings = await this.getUserNotificationSettings(
        userId,
        notification.type,
        db
      );

      const results = {
        inApp: false,
        push: false,
        whatsapp: false
      };

      // In-app notification (always sent)
      results.inApp = await this.sendInAppNotification(userId, notification, db);

      // Push notification
      if (userSettings.pushEnabled) {
        results.push = await this.sendPushNotification(userId, notification, db);
      }

      // WhatsApp notification
      if (userSettings.whatsappEnabled) {
        results.whatsapp = await this.sendWhatsAppNotification(userId, notification, db);
      }

      return results;
    } catch (error) {
      console.error('Error sending notification:', error);
      throw error;
    }
  }

  /**
   * In-app notification (stored in database)
   */
  async sendInAppNotification(userId, notification, db) {
    try {
      await db.query(
        `INSERT INTO notifications 
         (user_id, notification_type, title, message, data, sent_in_app)
         VALUES ($1, $2, $3, $4, $5, true)`,
        [
          userId,
          notification.type,
          notification.title,
          notification.message,
          JSON.stringify(notification.data || {})
        ]
      );
      return true;
    } catch (error) {
      console.error('Error sending in-app notification:', error);
      return false;
    }
  }

  /**
   * Push notification via Web Push API
   */
  async sendPushNotification(userId, notification, db) {
    try {
      // Get user's push subscriptions
      const subscriptions = await db.query(
        'SELECT subscription FROM push_subscriptions WHERE user_id = $1 AND active = true',
        [userId]
      );

      if (subscriptions.rows.length === 0) {
        return false;
      }

      const payload = JSON.stringify({
        title: notification.title,
        body: notification.message,
        icon: '/icon-192.png',
        badge: '/badge-72.png',
        data: notification.data || {},
        actions: notification.actions || []
      });

      const promises = subscriptions.rows.map(({ subscription }) => {
        return webpush.sendNotification(
          JSON.parse(subscription),
          payload
        ).catch(error => {
          // Handle expired subscriptions
          if (error.statusCode === 410) {
            db.query(
              'UPDATE push_subscriptions SET active = false WHERE subscription = $1',
              [subscription]
            );
          }
        });
      });

      await Promise.all(promises);

      // Update notification record
      await db.query(
        `UPDATE notifications 
         SET sent_push = true 
         WHERE user_id = $1 
         AND notification_type = $2 
         AND created_at >= NOW() - INTERVAL '1 minute'`,
        [userId, notification.type]
      );

      return true;
    } catch (error) {
      console.error('Error sending push notification:', error);
      return false;
    }
  }

  /**
   * WhatsApp notification
   */
  async sendWhatsAppNotification(userId, notification, db) {
    try {
      // Get user's WhatsApp number
      const userResult = await db.query(
        'SELECT whatsapp FROM users WHERE id = $1',
        [userId]
      );

      if (userResult.rows.length === 0 || !userResult.rows[0].whatsapp) {
        return false;
      }

      const whatsappNumber = userResult.rows[0].whatsapp;

      // Send via configured provider
      if (this.whatsappProvider === 'twilio') {
        await this.sendViaTwilio(whatsappNumber, notification);
      } else if (this.whatsappProvider === 'whatsapp-business-api') {
        await this.sendViaWhatsAppBusinessAPI(whatsappNumber, notification);
      }

      // Update notification record
      await db.query(
        `UPDATE notifications 
         SET sent_whatsapp = true 
         WHERE user_id = $1 
         AND notification_type = $2 
         AND created_at >= NOW() - INTERVAL '1 minute'`,
        [userId, notification.type]
      );

      return true;
    } catch (error) {
      console.error('Error sending WhatsApp notification:', error);
      return false;
    }
  }

  /**
   * Send WhatsApp via Twilio
   */
  async sendViaTwilio(to, notification) {
    const accountSid = this.whatsappConfig.twilioAccountSid;
    const authToken = this.whatsappConfig.twilioAuthToken;
    const from = this.whatsappConfig.twilioWhatsAppNumber;

    if (!accountSid || !authToken || !from) {
      throw new Error('Twilio configuration missing');
    }

    const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        From: `whatsapp:${from}`,
        To: `whatsapp:${to}`,
        Body: `*${notification.title}*\n\n${notification.message}`
      })
    });

    if (!response.ok) {
      throw new Error(`Twilio API error: ${response.status}`);
    }

    return await response.json();
  }

  /**
   * Send WhatsApp via WhatsApp Business API
   */
  async sendViaWhatsAppBusinessAPI(to, notification) {
    const apiUrl = this.whatsappConfig.businessApiUrl;
    const apiKey = this.whatsappConfig.businessApiKey;

    if (!apiUrl || !apiKey) {
      throw new Error('WhatsApp Business API configuration missing');
    }

    const response = await fetch(`${apiUrl}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: to,
        type: 'template',
        template: {
          name: 'notification_template',
          language: { code: 'en' },
          components: [
            {
              type: 'body',
              parameters: [
                { type: 'text', text: notification.title },
                { type: 'text', text: notification.message }
              ]
            }
          ]
        }
      })
    });

    if (!response.ok) {
      throw new Error(`WhatsApp Business API error: ${response.status}`);
    }

    return await response.json();
  }

  /**
   * Get user notification settings
   */
  async getUserNotificationSettings(userId, notificationType, db) {
    try {
      const result = await db.query(
        `SELECT in_app_enabled, push_enabled, whatsapp_enabled
         FROM notification_settings
         WHERE user_id = $1 AND notification_type = $2`,
        [userId, notificationType]
      );

      if (result.rows.length > 0) {
        return {
          inAppEnabled: result.rows[0].in_app_enabled,
          pushEnabled: result.rows[0].push_enabled,
          whatsappEnabled: result.rows[0].whatsapp_enabled
        };
      }

      // Default settings
      return {
        inAppEnabled: true,
        pushEnabled: true,
        whatsappEnabled: false
      };
    } catch (error) {
      console.error('Error getting notification settings:', error);
      return { inAppEnabled: true, pushEnabled: false, whatsappEnabled: false };
    }
  }

  /**
   * Register push subscription for a user
   */
  async registerPushSubscription(userId, subscription, db) {
    try {
      await db.query(
        `INSERT INTO push_subscriptions (user_id, subscription, active)
         VALUES ($1, $2, true)
         ON CONFLICT (subscription) DO UPDATE SET active = true`,
        [userId, JSON.stringify(subscription)]
      );
      return true;
    } catch (error) {
      console.error('Error registering push subscription:', error);
      return false;
    }
  }
}

/**
 * Notification Templates
 */
class NotificationTemplates {
  static jobNotStarted(job, property) {
    return {
      type: 'jobNotStarted',
      title: 'Job Not Started',
      message: `Turnover job for ${property.name} has not been started. Deadline: 3:00 PM`,
      data: {
        jobId: job.id,
        propertyId: property.id,
        url: `/jobs/${job.id}`
      },
      actions: [
        { action: 'view', title: 'View Job' },
        { action: 'dismiss', title: 'Dismiss' }
      ]
    };
  }

  static jobNotCompleted(job, property) {
    return {
      type: 'jobNotCompleted',
      title: 'Job Overdue',
      message: `Turnover job for ${property.name} is overdue. Deadline was 3:00 PM`,
      data: {
        jobId: job.id,
        propertyId: property.id,
        url: `/jobs/${job.id}`
      },
      actions: [
        { action: 'view', title: 'View Job' },
        { action: 'escalate', title: 'Escalate' }
      ]
    };
  }

  static missingInventory(issue, item, property) {
    return {
      type: 'missingInventory',
      title: 'Missing Inventory Reported',
      message: `${issue.quantity}x ${item.name} reported missing at ${property.name}`,
      data: {
        issueId: issue.id,
        propertyId: property.id,
        url: `/issues/${issue.id}`
      },
      actions: [
        { action: 'view', title: 'View Issue' },
        { action: 'order', title: 'Order Replacement' }
      ]
    };
  }

  static lowStock(item, property, currentCount, parLevel) {
    return {
      type: 'lowStock',
      title: 'Low Stock Alert',
      message: `${item.name} at ${property.name} is low (${currentCount}/${parLevel})`,
      data: {
        itemId: item.id,
        propertyId: property.id,
        url: `/inventory?property=${property.id}`
      },
      actions: [
        { action: 'restock', title: 'Restock' },
        { action: 'dismiss', title: 'Dismiss' }
      ]
    };
  }

  static maintenanceIssue(job, property) {
    return {
      type: 'maintenanceIssue',
      title: 'Maintenance Issue Reported',
      message: `${job.title} at ${property.name}`,
      data: {
        jobId: job.id,
        propertyId: property.id,
        url: `/maintenance/${job.id}`
      },
      actions: [
        { action: 'view', title: 'View Job' },
        { action: 'assign', title: 'Assign' }
      ]
    };
  }

  static newJobAssigned(job, property, assignee) {
    return {
      type: 'newJobAssigned',
      title: 'New Job Assigned',
      message: `You've been assigned a turnover job at ${property.name}`,
      data: {
        jobId: job.id,
        propertyId: property.id,
        url: `/jobs/${job.id}`
      },
      actions: [
        { action: 'view', title: 'View Job' },
        { action: 'start', title: 'Start Now' }
      ]
    };
  }

  static deadlineReminder(job, property, hoursRemaining) {
    return {
      type: 'deadlineReminder',
      title: 'Deadline Reminder',
      message: `${hoursRemaining} hours until deadline for ${property.name}`,
      data: {
        jobId: job.id,
        propertyId: property.id,
        url: `/jobs/${job.id}`
      },
      actions: [
        { action: 'view', title: 'View Job' }
      ]
    };
  }

  static overdueAlert(job, property) {
    return {
      type: 'overdueAlert',
      title: 'Job Overdue!',
      message: `Turnover job for ${property.name} is now overdue`,
      data: {
        jobId: job.id,
        propertyId: property.id,
        url: `/jobs/${job.id}`
      },
      actions: [
        { action: 'view', title: 'View Job' },
        { action: 'complete', title: 'Mark Complete' }
      ]
    };
  }
}

/**
 * Scheduled Notification Checker
 * Run periodically to send time-based notifications
 */
class NotificationScheduler {
  constructor(notificationService, db) {
    this.notificationService = notificationService;
    this.db = db;
  }

  /**
   * Check for jobs that need notifications
   */
  async checkJobs() {
    const now = new Date();
    const twoHoursFromNow = new Date(now.getTime() + 2 * 60 * 60 * 1000);

    // Jobs not started (1 hour before deadline)
    const notStartedResult = await this.db.query(
      `SELECT tj.*, p.name as property_name, u.id as user_id
       FROM turnover_jobs tj
       JOIN properties p ON tj.property_id = p.id
       LEFT JOIN users u ON tj.assigned_to = u.id
       WHERE tj.status = 'needs-cleaning'
       AND tj.deadline BETWEEN $1 AND $2
       AND tj.assigned_to IS NOT NULL`,
      [now, twoHoursFromNow]
    );

    for (const job of notStartedResult.rows) {
      const notification = NotificationTemplates.jobNotStarted(
        job,
        { name: job.property_name }
      );
      await this.notificationService.sendNotification(
        job.user_id,
        notification,
        this.db
      );
    }

    // Overdue jobs
    const overdueResult = await this.db.query(
      `SELECT tj.*, p.name as property_name, u.id as user_id
       FROM turnover_jobs tj
       JOIN properties p ON tj.property_id = p.id
       LEFT JOIN users u ON tj.assigned_to = u.id
       WHERE tj.status != 'completed'
       AND tj.deadline < $1
       AND tj.assigned_to IS NOT NULL`,
      [now]
    );

    for (const job of overdueResult.rows) {
      const notification = NotificationTemplates.overdueAlert(
        job,
        { name: job.property_name }
      );
      await this.notificationService.sendNotification(
        job.user_id,
        notification,
        this.db
      );
    }

    // Low stock checks
    const lowStockResult = await this.db.query(
      `SELECT pi.*, p.name as property_name, i.name as item_name,
              ic.name as category_name
       FROM property_inventory pi
       JOIN properties p ON pi.property_id = p.id
       JOIN inventory_items i ON pi.item_id = i.id
       JOIN inventory_categories ic ON i.category_id = ic.id
       WHERE pi.current_count < pi.par_level`
    );

    // Notify admins about low stock
    const admins = await this.db.query(
      "SELECT id FROM users WHERE role = 'Admin' AND active = true"
    );

    for (const item of lowStockResult.rows) {
      const notification = NotificationTemplates.lowStock(
        { name: item.item_name },
        { name: item.property_name, id: item.property_id },
        item.current_count,
        item.par_level
      );

      for (const admin of admins.rows) {
        await this.notificationService.sendNotification(
          admin.id,
          notification,
          this.db
        );
      }
    }
  }

  /**
   * Start periodic checking
   */
  start(intervalMinutes = 15) {
    this.interval = setInterval(
      () => this.checkJobs(),
      intervalMinutes * 60 * 1000
    );
    console.log(`Notification scheduler started (checking every ${intervalMinutes} minutes)`);
  }

  stop() {
    if (this.interval) {
      clearInterval(this.interval);
      console.log('Notification scheduler stopped');
    }
  }
}

module.exports = {
  NotificationService,
  NotificationTemplates,
  NotificationScheduler
};