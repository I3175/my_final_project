const serviceService = require('../services/serviceService');

/**
 * Get all services (public endpoint)
 */
const getAllServices = async (req, res, next) => {
  try {
    const services = await serviceService.getAllServices();
    res.json({
      success: true,
      data: services
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get active services only (public endpoint)
 */
const getActiveServices = async (req, res, next) => {
  try {
    const services = await serviceService.getActiveServices();
    res.json({
      success: true,
      data: services
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get service by ID (public endpoint)
 */
const getServiceById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const service = await serviceService.getServiceById(parseInt(id, 10));
    res.json({
      success: true,
      data: service
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Create service (Admin only)
 */
const createService = async (req, res, next) => {
  try {
    const service = await serviceService.createService(req.body);
    res.json({
      success: true,
      data: service,
      message: 'Service created successfully'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update service (Admin only)
 */
const updateService = async (req, res, next) => {
  try {
    const { id } = req.params;
    const service = await serviceService.updateService(parseInt(id, 10), req.body);
    res.json({
      success: true,
      data: service,
      message: 'Service updated successfully'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete service (Admin only)
 */
const deleteService = async (req, res, next) => {
  try {
    const { id } = req.params;
    await serviceService.deleteService(parseInt(id, 10));
    res.json({
      success: true,
      message: 'Service deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllServices,
  getActiveServices,
  getServiceById,
  createService,
  updateService,
  deleteService
};

