const reviewService = require('../../services/reviewService');

const getReviews = async (req, res, next) => {
  try {
    const data = await reviewService.getReviewsReceived(req.user.id, req.query);
    res.json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
};

const getGivenReviews = async (req, res, next) => {
  try {
    const data = await reviewService.getReviewsGiven(req.user.id, req.query);
    res.json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
};

const getEligibleTargets = async (req, res, next) => {
  try {
    const data = await reviewService.getPendingReviewTargets(req.user.id, req.user.type);
    res.json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
};

const createReview = async (req, res, next) => {
  try {
    const review = await reviewService.createReview(req.user.id, req.body);
    res.status(201).json({
      success: true,
      message: 'Review submitted successfully',
      data: review
    });
  } catch (error) {
    next(error);
  }
};

const updateReview = async (req, res, next) => {
  try {
    const review = await reviewService.updateReview(req.params.id, req.user.id, req.body);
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
    const result = await reviewService.deleteReview(req.params.id, req.user.id);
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
  getGivenReviews,
  getEligibleTargets,
  createReview,
  updateReview,
  deleteReview
};
