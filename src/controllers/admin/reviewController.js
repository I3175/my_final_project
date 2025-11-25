const reviewService = require('../../services/reviewService');

const getReviews = async (req, res, next) => {
  try {
    const data = await reviewService.adminListReviews(req.query);
    res.json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
};

const getReviewById = async (req, res, next) => {
  try {
    const review = await reviewService.getReviewById(req.params.id);
    res.json({
      success: true,
      data: review
    });
  } catch (error) {
    next(error);
  }
};

const moderateReview = async (req, res, next) => {
  try {
    const review = await reviewService.adminModerateReview(req.params.id, req.body);
    res.json({
      success: true,
      message: 'Review updated successfully',
      data: review
    });
  } catch (error) {
    next(error);
  }
};

const deleteReview = async (req, res, next) => {
  try {
    const result = await reviewService.adminDeleteReview(req.params.id);
    res.json({
      success: true,
      message: result.message
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getReviews,
  getReviewById,
  moderateReview,
  deleteReview
};
