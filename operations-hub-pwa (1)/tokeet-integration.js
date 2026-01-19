/**
 * Tokeet API Integration Layer
 * 
 * This module handles integration with Tokeet PMS for:
 * - Property synchronization
 * - Booking/reservation import
 * - Automated turnover job creation
 * 
 * Documentation: https://docs.tokeet.com/api
 */

const TOKEET_API_BASE = 'https://api.tokeet.com/v2';

class TokeetIntegration {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.headers = {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    };
  }

  /**
   * Fetch all properties from Tokeet
   */
  async fetchProperties() {
    try {
      const response = await fetch(`${TOKEET_API_BASE}/rentals`, {
        headers: this.headers
      });

      if (!response.ok) {
        throw new Error(`Tokeet API error: ${response.status}`);
      }

      const data = await response.json();
      
      return data.rentals.map(rental => ({
        tokeetId: rental.pkey,
        name: rental.name,
        address: rental.address,
        bedrooms: rental.bedrooms,
        bathrooms: rental.bathrooms,
        maxGuests: rental.max_guests,
        metadata: {
          description: rental.description,
          amenities: rental.amenities,
          rules: rental.rules
        }
      }));
    } catch (error) {
      console.error('Error fetching Tokeet properties:', error);
      throw error;
    }
  }

  /**
   * Fetch bookings/inquiries for a date range
   */
  async fetchBookings(startDate, endDate) {
    try {
      const params = new URLSearchParams({
        start: startDate, // YYYY-MM-DD
        end: endDate
      });

      const response = await fetch(
        `${TOKEET_API_BASE}/inquiries?${params}`,
        { headers: this.headers }
      );

      if (!response.ok) {
        throw new Error(`Tokeet API error: ${response.status}`);
      }

      const data = await response.json();

      return data.inquiries
        .filter(inquiry => inquiry.status === 'booked')
        .map(inquiry => ({
          tokeetId: inquiry.pkey,
          propertyTokeetId: inquiry.rental_pkey,
          guestName: inquiry.name,
          guestEmail: inquiry.email,
          guestPhone: inquiry.phone,
          checkIn: inquiry.arrive,
          checkOut: inquiry.depart,
          bookingReference: inquiry.confirmation_code,
          status: this.mapTokeetStatus(inquiry.status),
          adults: inquiry.adults,
          children: inquiry.children,
          metadata: {
            source: inquiry.source,
            channel: inquiry.channel,
            totalCost: inquiry.cost,
            paid: inquiry.paid
          }
        }));
    } catch (error) {
      console.error('Error fetching Tokeet bookings:', error);
      throw error;
    }
  }

  /**
   * Fetch a single booking by ID
   */
  async fetchBooking(bookingId) {
    try {
      const response = await fetch(
        `${TOKEET_API_BASE}/inquiries/${bookingId}`,
        { headers: this.headers }
      );

      if (!response.ok) {
        throw new Error(`Tokeet API error: ${response.status}`);
      }

      const inquiry = await response.json();

      return {
        tokeetId: inquiry.pkey,
        propertyTokeetId: inquiry.rental_pkey,
        guestName: inquiry.name,
        guestEmail: inquiry.email,
        guestPhone: inquiry.phone,
        checkIn: inquiry.arrive,
        checkOut: inquiry.depart,
        bookingReference: inquiry.confirmation_code,
        status: this.mapTokeetStatus(inquiry.status)
      };
    } catch (error) {
      console.error('Error fetching Tokeet booking:', error);
      throw error;
    }
  }

  /**
   * Set up webhook to receive checkout notifications
   */
  async setupCheckoutWebhook(callbackUrl) {
    try {
      const response = await fetch(`${TOKEET_API_BASE}/webhooks`, {
        method: 'POST',
        headers: this.headers,
        body: JSON.stringify({
          url: callbackUrl,
          events: ['inquiry.checkout'],
          active: true
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to setup webhook: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error setting up Tokeet webhook:', error);
      throw error;
    }
  }

  /**
   * Map Tokeet status to internal status
   */
  mapTokeetStatus(tokeetStatus) {
    const statusMap = {
      'booked': 'confirmed',
      'checked-in': 'checked-in',
      'checked-out': 'checked-out',
      'cancelled': 'cancelled'
    };
    return statusMap[tokeetStatus] || 'confirmed';
  }

  /**
   * Sync properties from Tokeet to local database
   */
  async syncProperties(db) {
    try {
      const tokeetProperties = await this.fetchProperties();
      
      for (const property of tokeetProperties) {
        // Check if property exists
        const existing = await db.query(
          'SELECT id FROM properties WHERE tokeet_id = $1',
          [property.tokeetId]
        );

        if (existing.rows.length > 0) {
          // Update existing
          await db.query(
            `UPDATE properties 
             SET name = $1, address = $2, metadata = $3, updated_at = CURRENT_TIMESTAMP
             WHERE tokeet_id = $4`,
            [property.name, property.address, property.metadata, property.tokeetId]
          );
        } else {
          // Insert new
          await db.query(
            `INSERT INTO properties (tokeet_id, name, address, metadata)
             VALUES ($1, $2, $3, $4)`,
            [property.tokeetId, property.name, property.address, property.metadata]
          );
        }
      }

      return { success: true, count: tokeetProperties.length };
    } catch (error) {
      console.error('Error syncing properties:', error);
      throw error;
    }
  }

  /**
   * Sync bookings from Tokeet to local database
   */
  async syncBookings(db, startDate, endDate) {
    try {
      const tokeetBookings = await this.fetchBookings(startDate, endDate);
      
      for (const booking of tokeetBookings) {
        // Get property ID from Tokeet ID
        const propertyResult = await db.query(
          'SELECT id FROM properties WHERE tokeet_id = $1',
          [booking.propertyTokeetId]
        );

        if (propertyResult.rows.length === 0) {
          console.warn(`Property not found for Tokeet ID: ${booking.propertyTokeetId}`);
          continue;
        }

        const propertyId = propertyResult.rows[0].id;

        // Check if booking exists
        const existing = await db.query(
          'SELECT id FROM bookings WHERE tokeet_id = $1',
          [booking.tokeetId]
        );

        if (existing.rows.length > 0) {
          // Update existing
          await db.query(
            `UPDATE bookings 
             SET property_id = $1, guest_name = $2, guest_email = $3, 
                 guest_phone = $4, check_in = $5, check_out = $6, 
                 booking_reference = $7, status = $8, metadata = $9,
                 updated_at = CURRENT_TIMESTAMP
             WHERE tokeet_id = $10`,
            [propertyId, booking.guestName, booking.guestEmail, 
             booking.guestPhone, booking.checkIn, booking.checkOut,
             booking.bookingReference, booking.status, booking.metadata,
             booking.tokeetId]
          );
        } else {
          // Insert new
          await db.query(
            `INSERT INTO bookings 
             (tokeet_id, property_id, guest_name, guest_email, guest_phone,
              check_in, check_out, booking_reference, status, metadata)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
            [booking.tokeetId, propertyId, booking.guestName, 
             booking.guestEmail, booking.guestPhone, booking.checkIn,
             booking.checkOut, booking.bookingReference, booking.status,
             booking.metadata]
          );
        }
      }

      return { success: true, count: tokeetBookings.length };
    } catch (error) {
      console.error('Error syncing bookings:', error);
      throw error;
    }
  }

  /**
   * Handle webhook notification for checkout
   */
  async handleCheckoutWebhook(webhookData, db) {
    try {
      const { inquiry_pkey } = webhookData;
      
      // Fetch full booking details
      const booking = await this.fetchBooking(inquiry_pkey);
      
      // Get booking from database
      const bookingResult = await db.query(
        'SELECT id, property_id FROM bookings WHERE tokeet_id = $1',
        [booking.tokeetId]
      );

      if (bookingResult.rows.length === 0) {
        throw new Error(`Booking not found: ${booking.tokeetId}`);
      }

      const { id: bookingId, property_id: propertyId } = bookingResult.rows[0];

      // Update booking status
      await db.query(
        'UPDATE bookings SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        ['checked-out', bookingId]
      );

      // Create turnover job
      const deadline = new Date(booking.checkOut);
      deadline.setHours(15, 0, 0, 0); // 3:00 PM

      await db.query(
        `INSERT INTO turnover_jobs 
         (property_id, booking_id, turnover_date, deadline, status)
         VALUES ($1, $2, $3, $4, $5)`,
        [propertyId, bookingId, booking.checkOut, deadline, 'needs-cleaning']
      );

      return { success: true, bookingId };
    } catch (error) {
      console.error('Error handling checkout webhook:', error);
      throw error;
    }
  }
}

/**
 * Fallback: iCal Feed Parser
 * For properties that use iCal sync instead of API
 */
class ICalParser {
  async parseICalFeed(icalUrl) {
    try {
      const response = await fetch(icalUrl);
      const icalData = await response.text();
      
      // Parse iCal format (simplified example)
      const events = this.parseICalEvents(icalData);
      
      return events.map(event => ({
        checkIn: event.start,
        checkOut: event.end,
        guestName: event.summary || 'Guest',
        bookingReference: event.uid,
        source: 'ical'
      }));
    } catch (error) {
      console.error('Error parsing iCal feed:', error);
      throw error;
    }
  }

  parseICalEvents(icalData) {
    const events = [];
    const lines = icalData.split('\n');
    let currentEvent = null;

    for (const line of lines) {
      if (line.startsWith('BEGIN:VEVENT')) {
        currentEvent = {};
      } else if (line.startsWith('END:VEVENT')) {
        if (currentEvent) {
          events.push(currentEvent);
          currentEvent = null;
        }
      } else if (currentEvent) {
        const [key, value] = line.split(':');
        if (key === 'DTSTART') {
          currentEvent.start = this.parseICalDate(value);
        } else if (key === 'DTEND') {
          currentEvent.end = this.parseICalDate(value);
        } else if (key === 'SUMMARY') {
          currentEvent.summary = value;
        } else if (key === 'UID') {
          currentEvent.uid = value;
        }
      }
    }

    return events;
  }

  parseICalDate(dateString) {
    // Parse iCal date format: YYYYMMDD or YYYYMMDDTHHmmssZ
    const year = dateString.substr(0, 4);
    const month = dateString.substr(4, 2);
    const day = dateString.substr(6, 2);
    return `${year}-${month}-${day}`;
  }
}

/**
 * CSV Import Handler
 * For manual CSV uploads of booking data
 */
class CSVBookingImporter {
  async importFromCSV(csvData, propertyMapping) {
    try {
      const lines = csvData.split('\n');
      const headers = lines[0].split(',').map(h => h.trim());
      const bookings = [];

      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map(v => v.trim());
        if (values.length < headers.length) continue;

        const booking = {};
        headers.forEach((header, index) => {
          booking[header] = values[index];
        });

        // Map CSV columns to our format
        bookings.push({
          propertyName: booking['Property'] || booking['property'],
          guestName: booking['Guest Name'] || booking['guest_name'],
          guestEmail: booking['Email'] || booking['email'],
          checkIn: booking['Check In'] || booking['check_in'],
          checkOut: booking['Check Out'] || booking['check_out'],
          bookingReference: booking['Reference'] || booking['confirmation']
        });
      }

      return bookings;
    } catch (error) {
      console.error('Error importing CSV:', error);
      throw error;
    }
  }
}

/**
 * Integration Manager
 * Coordinates all integration methods
 */
class IntegrationManager {
  constructor(config) {
    this.tokeet = config.tokeetApiKey 
      ? new TokeetIntegration(config.tokeetApiKey)
      : null;
    this.icalParser = new ICalParser();
    this.csvImporter = new CSVBookingImporter();
  }

  /**
   * Determine best integration method and sync
   */
  async sync(db, method = 'auto') {
    if (method === 'tokeet' || (method === 'auto' && this.tokeet)) {
      return await this.syncViaTokeet(db);
    } else if (method === 'ical') {
      return await this.syncViaICal(db);
    } else if (method === 'csv') {
      return { success: false, message: 'CSV import requires manual upload' };
    }
  }

  async syncViaTokeet(db) {
    const propertiesResult = await this.tokeet.syncProperties(db);
    
    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + 6);
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - 1);

    const bookingsResult = await this.tokeet.syncBookings(
      db,
      startDate.toISOString().split('T')[0],
      endDate.toISOString().split('T')[0]
    );

    return {
      success: true,
      properties: propertiesResult.count,
      bookings: bookingsResult.count
    };
  }

  async syncViaICal(db, icalFeeds) {
    let totalBookings = 0;

    for (const feed of icalFeeds) {
      const events = await this.icalParser.parseICalFeed(feed.url);
      
      for (const event of events) {
        // Import booking into database
        // ... implementation similar to Tokeet sync
        totalBookings++;
      }
    }

    return {
      success: true,
      bookings: totalBookings
    };
  }
}

module.exports = {
  TokeetIntegration,
  ICalParser,
  CSVBookingImporter,
  IntegrationManager
};