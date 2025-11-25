const db = require('../config/database');

class ServiceService {
  /**
   * Get all services (active and coming soon)
   */
  async getAllServices() {
    const services = await db.query(
      `SELECT * FROM services ORDER BY is_coming_soon ASC, name ASC`
    );

    // Load skills for each service
    for (const service of services) {
      service.skills = await this.getServiceSkills(service.id);
    }

    return services;
  }

  /**
   * Get active services only
   */
  async getActiveServices() {
    const services = await db.query(
      `SELECT * FROM services WHERE is_active = 1 AND is_coming_soon = 0 ORDER BY name ASC`
    );

    // Load skills for each service
    for (const service of services) {
      service.skills = await this.getServiceSkills(service.id);
    }

    return services;
  }

  /**
   * Get service by ID with skills
   */
  async getServiceById(serviceId) {
    const service = await db.get(
      `SELECT * FROM services WHERE id = ?`,
      [serviceId]
    );

    if (!service) {
      throw new Error('Service not found');
    }

    service.skills = await this.getServiceSkills(serviceId);
    return service;
  }

  /**
   * Get skills for a service
   */
  async getServiceSkills(serviceId) {
    return await db.query(
      `SELECT * FROM service_skills WHERE service_id = ? ORDER BY is_service_type DESC, name ASC`,
      [serviceId]
    );
  }

  /**
   * Create new service (Admin only)
   */
  async createService(serviceData) {
    const {
      name,
      icon,
      description,
      pricing_type,
      default_price,
      min_hours,
      max_hours,
      min_unit,
      is_coming_soon = 0,
      is_active = 1
    } = serviceData;

    const result = await db.run(
      `INSERT INTO services (name, icon, description, pricing_type, default_price, min_hours, max_hours, min_unit, is_coming_soon, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, icon, description, pricing_type, default_price, min_hours, max_hours, min_unit, is_coming_soon, is_active]
    );

    return this.getServiceById(result.id);
  }

  /**
   * Update service (Admin only)
   */
  async updateService(serviceId, serviceData) {
    const {
      name,
      icon,
      description,
      pricing_type,
      default_price,
      min_hours,
      max_hours,
      min_unit,
      is_coming_soon,
      is_active
    } = serviceData;

    await db.run(
      `UPDATE services 
       SET name = ?, icon = ?, description = ?, pricing_type = ?, default_price = ?,
           min_hours = ?, max_hours = ?, min_unit = ?, is_coming_soon = ?, is_active = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [name, icon, description, pricing_type, default_price, min_hours, max_hours, min_unit, is_coming_soon, is_active, serviceId]
    );

    return this.getServiceById(serviceId);
  }

  /**
   * Delete service (Admin only)
   */
  async deleteService(serviceId) {
    await db.run(`DELETE FROM services WHERE id = ?`, [serviceId]);
    return { success: true };
  }
}

module.exports = new ServiceService();

