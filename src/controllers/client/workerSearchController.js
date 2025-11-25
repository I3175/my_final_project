// src/controllers/client/workerSearchController.js
const clientWorkerService = require('../../services/clientWorkerService');

const searchWorkers = async (req, res, next) => {
  try {
    const result = await clientWorkerService.searchWorkers(req.query);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

const getWorkerProfile = async (req, res, next) => {
  try {
    const worker = await clientWorkerService.getWorkerProfile(req.params.id);
    if (!worker) {
      return res.status(404).json({
        success: false,
        message: 'Worker not found'
      });
    }

    res.json({ success: true, data: worker });
  } catch (error) {
    next(error);
  }
};

module.exports = { searchWorkers, getWorkerProfile };

