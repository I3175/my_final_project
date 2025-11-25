const skillService = require('../services/skillService');

const getCatalog = async (req, res, next) => {
  try {
    const includeEmpty = req.query.includeEmpty === 'true';
    const includeInactive = req.query.includeInactive === 'true';

    const catalog = await skillService.getCatalog({
      includeEmpty,
      includeInactive
    });

    res.json({
      success: true,
      data: catalog
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCatalog
};

