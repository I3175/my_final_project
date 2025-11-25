const db = require('../config/database');
const {
  USER_TYPES,
  VALIDATION,
  PAGINATION
} = require('../config/constants');

class ReviewService {
  constructor() {
    this.defaultLimit = PAGINATION.DEFAULT_LIMIT;
  }

  sanitizeTags(tags = []) {
    if (!Array.isArray(tags)) return [];
    return tags
      .map(tag => (typeof tag === 'string' ? tag.trim() : ''))
      .filter(Boolean)
      .slice(0, 8);
  }

  normalizeReview(row = {}) {
    if (!row) return null;

    return {
      id: row.id,
      task_id: row.task_id,
      task_title: row.task_title || null,
      reviewer_id: row.reviewer_id,
      reviewer_name: row.reviewer_name || null,
      reviewer_type: row.reviewer_type || null,
      reviewee_id: row.reviewee_id,
      reviewee_name: row.reviewee_name || null,
      reviewee_type: row.reviewee_type || null,
      rating: Number(row.rating),
      comment: row.comment,
      tags: row.tags ? JSON.parse(row.tags) : [],
      is_public: Boolean(row.is_public),
      created_at: row.created_at
    };
  }

  buildPagination(page = PAGINATION.DEFAULT_PAGE, limit = this.defaultLimit, total = 0) {
    const safePage = Math.max(1, parseInt(page, 10) || PAGINATION.DEFAULT_PAGE);
    const safeLimit = Math.min(
      PAGINATION.MAX_LIMIT,
      Math.max(1, parseInt(limit, 10) || this.defaultLimit)
    );

    return {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit))
    };
  }

  validateRating(rating) {
    const parsed = Number(rating);
    if (
      Number.isNaN(parsed) ||
      parsed < VALIDATION.RATING_MIN ||
      parsed > VALIDATION.RATING_MAX
    ) {
      throw new Error(`Rating must be between ${VALIDATION.RATING_MIN} and ${VALIDATION.RATING_MAX}`);
    }
    return parsed;
  }

  async ensureAssignment(taskId) {
    const assignment = await db.get(
      `SELECT 
         ta.id,
         ta.task_id,
         ta.worker_id,
         ta.agreed_price,
         ta.started_at,
         ta.completed_at,
         t.client_id,
         t.status as task_status,
         t.title as task_title
       FROM task_assignments ta
       JOIN tasks t ON t.id = ta.task_id
       WHERE ta.task_id = ?`,
      [taskId]
    );

    if (!assignment) {
      throw new Error('This task has not been assigned yet, so reviews are not available');
    }

    return assignment;
  }

  async recalculateUserScore(userId) {
    const stats = await db.get(
      `SELECT 
         COUNT(*) as total_reviews,
         COALESCE(AVG(rating), 0) as average_rating
       FROM reviews
       WHERE reviewee_id = ?`,
      [userId]
    );

    await db.run(
      `UPDATE users
       SET total_reviews = ?,
           rating = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        stats?.total_reviews || 0,
        Number((stats?.average_rating || 0).toFixed(2)),
        userId
      ]
    );
  }

  async getReviewSummary(userId, type = 'received') {
    const column = type === 'given' ? 'reviewer_id' : 'reviewee_id';

    const [totals, breakdown] = await Promise.all([
      db.get(
        `SELECT 
           COUNT(*) as total_reviews,
           COALESCE(AVG(rating), 0) as average_rating
         FROM reviews
         WHERE ${column} = ?`,
        [userId]
      ),
      db.query(
        `SELECT rating, COUNT(*) as count
         FROM reviews
         WHERE ${column} = ?
         GROUP BY rating
         ORDER BY rating DESC`,
        [userId]
      )
    ]);

    const distribution = {
      5: 0,
      4: 0,
      3: 0,
      2: 0,
      1: 0
    };

    breakdown.forEach(item => {
      if (distribution[item.rating] !== undefined) {
        distribution[item.rating] = item.count;
      }
    });

    return {
      total_reviews: totals?.total_reviews || 0,
      average_rating: Number((totals?.average_rating || 0).toFixed(2)),
      distribution
    };
  }

  async getReviewsReceived(userId, filters = {}) {
    const {
      rating,
      page = PAGINATION.DEFAULT_PAGE,
      limit = this.defaultLimit
    } = filters;

    const pagination = this.buildPagination(page, limit);
    const params = [userId];
    let whereClause = 'WHERE r.reviewee_id = ?';

    if (rating) {
      params.push(Number(rating));
      whereClause += ' AND r.rating = ?';
    }

    const [rows, { total }] = await Promise.all([
      db.query(
        `SELECT 
           r.*,
           reviewer.full_name as reviewer_name,
           reviewer.type as reviewer_type,
           reviewee.full_name as reviewee_name,
           reviewee.type as reviewee_type,
           t.title as task_title
         FROM reviews r
         JOIN users reviewer ON reviewer.id = r.reviewer_id
         JOIN users reviewee ON reviewee.id = r.reviewee_id
         JOIN tasks t ON t.id = r.task_id
         ${whereClause}
         ORDER BY r.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, pagination.limit, (pagination.page - 1) * pagination.limit]
      ),
      db.get(
        `SELECT COUNT(*) as total
         FROM reviews r
         ${whereClause}`,
        params
      )
    ]);

    const reviews = rows.map(row => this.normalizeReview(row));
    const summary = await this.getReviewSummary(userId, 'received');

    return {
      reviews,
      pagination: this.buildPagination(pagination.page, pagination.limit, total),
      summary
    };
  }

  async getReviewsGiven(userId, filters = {}) {
    const {
      rating,
      page = PAGINATION.DEFAULT_PAGE,
      limit = this.defaultLimit
    } = filters;

    const pagination = this.buildPagination(page, limit);
    const params = [userId];
    let whereClause = 'WHERE r.reviewer_id = ?';

    if (rating) {
      params.push(Number(rating));
      whereClause += ' AND r.rating = ?';
    }

    const [rows, { total }] = await Promise.all([
      db.query(
        `SELECT 
           r.*,
           reviewer.full_name as reviewer_name,
           reviewer.type as reviewer_type,
           reviewee.full_name as reviewee_name,
           reviewee.type as reviewee_type,
           t.title as task_title
         FROM reviews r
         JOIN users reviewer ON reviewer.id = r.reviewer_id
         JOIN users reviewee ON reviewee.id = r.reviewee_id
         JOIN tasks t ON t.id = r.task_id
         ${whereClause}
         ORDER BY r.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, pagination.limit, (pagination.page - 1) * pagination.limit]
      ),
      db.get(
        `SELECT COUNT(*) as total
         FROM reviews r
         ${whereClause}`,
        params
      )
    ]);

    const reviews = rows.map(row => this.normalizeReview(row));
    const summary = await this.getReviewSummary(userId, 'given');

    return {
      reviews,
      pagination: this.buildPagination(pagination.page, pagination.limit, total),
      summary
    };
  }

  async getPendingReviewTargets(userId, userType) {
    if (![USER_TYPES.CLIENT, USER_TYPES.WORKER].includes(userType)) {
      throw new Error('Pending review list is only available for clients and workers');
    }

    const isClient = userType === USER_TYPES.CLIENT;

    const assignments = await db.query(
      `SELECT 
         ta.task_id,
         ta.worker_id,
         t.client_id,
         t.status as task_status,
         t.title as task_title,
         t.updated_at,
         t.completed_at,
         worker.full_name as worker_name,
         worker.avatar as worker_avatar,
         worker.rating as worker_rating,
         client.full_name as client_name,
         client.avatar as client_avatar,
         client.rating as client_rating
       FROM task_assignments ta
       JOIN tasks t ON t.id = ta.task_id
       JOIN users worker ON worker.id = ta.worker_id
       JOIN users client ON client.id = t.client_id
       WHERE ${isClient ? 't.client_id' : 'ta.worker_id'} = ?
       ORDER BY t.updated_at DESC`,
      [userId]
    );

    if (assignments.length === 0) {
      return [];
    }

    const reviewRows = await db.query(
      `SELECT task_id, reviewee_id
       FROM reviews
       WHERE reviewer_id = ?`,
      [userId]
    );

    const existing = new Set(
      reviewRows.map(row => `${row.task_id}:${row.reviewee_id}`)
    );

    return assignments
      .map(item => {
        const revieweeId = isClient ? item.worker_id : item.client_id;
        const alreadyReviewed = existing.has(`${item.task_id}:${revieweeId}`);
        return {
          task_id: item.task_id,
          task_title: item.task_title,
          task_status: item.task_status,
          completed_at: item.completed_at,
          updated_at: item.updated_at,
          reviewee_id: revieweeId,
          reviewee_name: isClient ? item.worker_name : item.client_name,
          reviewee_rating: isClient ? item.worker_rating : item.client_rating,
          direction: isClient ? 'client_to_worker' : 'worker_to_client',
          already_reviewed: alreadyReviewed
        };
      })
      .filter(item => !item.already_reviewed);
  }

  async getReviewById(reviewId) {
    const row = await db.get(
      `SELECT 
         r.*,
         reviewer.full_name as reviewer_name,
         reviewer.type as reviewer_type,
         reviewee.full_name as reviewee_name,
         reviewee.type as reviewee_type,
         t.title as task_title
       FROM reviews r
       JOIN users reviewer ON reviewer.id = r.reviewer_id
       JOIN users reviewee ON reviewee.id = r.reviewee_id
       JOIN tasks t ON t.id = r.task_id
       WHERE r.id = ?`,
      [reviewId]
    );

    if (!row) {
      throw new Error('Review not found');
    }

    return this.normalizeReview(row);
  }

  async createReview(reviewerId, payload = {}) {
    const {
      task_id,
      reviewee_id,
      rating,
      comment,
      tags = [],
      is_public = true
    } = payload;

    if (!task_id || !reviewee_id) {
      throw new Error('Task and reviewee are required');
    }

    const assignment = await this.ensureAssignment(task_id);

    const isClientReview = assignment.client_id === reviewerId && assignment.worker_id === reviewee_id;
    const isWorkerReview = assignment.worker_id === reviewerId && assignment.client_id === reviewee_id;

    if (!isClientReview && !isWorkerReview) {
      throw new Error('You are not allowed to review this user for the selected task');
    }

    const duplicate = await db.get(
      `SELECT id FROM reviews 
       WHERE task_id = ? AND reviewer_id = ? AND reviewee_id = ?`,
      [task_id, reviewerId, reviewee_id]
    );

    if (duplicate) {
      throw new Error('You have already reviewed this user for this task');
    }

    const sanitizedTags = this.sanitizeTags(tags);
    const normalizedRating = this.validateRating(rating);

    const result = await db.run(
      `INSERT INTO reviews (
         task_id,
         reviewer_id,
         reviewee_id,
         rating,
         comment,
         tags,
         is_public
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        task_id,
        reviewerId,
        reviewee_id,
        normalizedRating,
        comment || null,
        sanitizedTags.length ? JSON.stringify(sanitizedTags) : null,
        is_public ? 1 : 0
      ]
    );

    await this.recalculateUserScore(reviewee_id);
    return this.getReviewById(result.id);
  }

  async updateReview(reviewId, reviewerId, updates = {}) {
    const review = await db.get(
      `SELECT id, reviewer_id, reviewee_id
       FROM reviews
       WHERE id = ?`,
      [reviewId]
    );

    if (!review) {
      throw new Error('Review not found');
    }

    if (review.reviewer_id !== reviewerId) {
      throw new Error('You can only update your own reviews');
    }

    const fields = [];
    const values = [];

    if (updates.rating !== undefined) {
      fields.push('rating = ?');
      values.push(this.validateRating(updates.rating));
    }

    if (updates.comment !== undefined) {
      fields.push('comment = ?');
      values.push(updates.comment || null);
    }

    if (updates.tags !== undefined) {
      const sanitizedTags = this.sanitizeTags(updates.tags);
      fields.push('tags = ?');
      values.push(sanitizedTags.length ? JSON.stringify(sanitizedTags) : null);
    }

    if (updates.is_public !== undefined) {
      fields.push('is_public = ?');
      values.push(updates.is_public ? 1 : 0);
    }

    if (fields.length === 0) {
      throw new Error('No valid fields to update');
    }

    values.push(reviewId);

    await db.run(
      `UPDATE reviews
       SET ${fields.join(', ')},
           created_at = created_at
       WHERE id = ?`,
      values
    );

    await this.recalculateUserScore(review.reviewee_id);
    return this.getReviewById(reviewId);
  }

  async deleteReview(reviewId, reviewerId) {
    const review = await db.get(
      `SELECT id, reviewer_id, reviewee_id
       FROM reviews
       WHERE id = ?`,
      [reviewId]
    );

    if (!review) {
      throw new Error('Review not found');
    }

    if (review.reviewer_id !== reviewerId) {
      throw new Error('You can only delete your own reviews');
    }

    await db.run('DELETE FROM reviews WHERE id = ?', [reviewId]);
    await this.recalculateUserScore(review.reviewee_id);

    return { message: 'Review deleted successfully' };
  }

  async adminListReviews(filters = {}) {
    const {
      reviewerType,
      revieweeType,
      rating,
      taskId,
      isPublic,
      page = PAGINATION.DEFAULT_PAGE,
      limit = this.defaultLimit
    } = filters;

    const pagination = this.buildPagination(page, limit);
    const conditions = [];
    const params = [];

    if (reviewerType) {
      conditions.push('reviewer.type = ?');
      params.push(reviewerType);
    }

    if (revieweeType) {
      conditions.push('reviewee.type = ?');
      params.push(revieweeType);
    }

    if (rating) {
      conditions.push('r.rating = ?');
      params.push(Number(rating));
    }

    if (taskId) {
      conditions.push('r.task_id = ?');
      params.push(Number(taskId));
    }

    if (isPublic !== undefined) {
      conditions.push('r.is_public = ?');
      params.push(isPublic ? 1 : 0);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows, { total }] = await Promise.all([
      db.query(
        `SELECT 
           r.*,
           reviewer.full_name as reviewer_name,
           reviewer.type as reviewer_type,
           reviewee.full_name as reviewee_name,
           reviewee.type as reviewee_type,
           t.title as task_title
         FROM reviews r
         JOIN users reviewer ON reviewer.id = r.reviewer_id
         JOIN users reviewee ON reviewee.id = r.reviewee_id
         JOIN tasks t ON t.id = r.task_id
         ${whereClause}
         ORDER BY r.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, pagination.limit, (pagination.page - 1) * pagination.limit]
      ),
      db.get(
        `SELECT COUNT(*) as total
         FROM reviews r
         JOIN users reviewer ON reviewer.id = r.reviewer_id
         JOIN users reviewee ON reviewee.id = r.reviewee_id
         ${whereClause}`,
        params
      )
    ]);

    return {
      reviews: rows.map(row => this.normalizeReview(row)),
      pagination: this.buildPagination(pagination.page, pagination.limit, total)
    };
  }

  async adminModerateReview(reviewId, updates = {}) {
    const review = await db.get(
      `SELECT id, reviewee_id
       FROM reviews
       WHERE id = ?`,
      [reviewId]
    );

    if (!review) {
      throw new Error('Review not found');
    }

    const fields = [];
    const values = [];

    if (updates.is_public !== undefined) {
      fields.push('is_public = ?');
      values.push(updates.is_public ? 1 : 0);
    }

    if (updates.comment !== undefined) {
      fields.push('comment = ?');
      values.push(updates.comment || null);
    }

    if (fields.length === 0) {
      throw new Error('No moderation fields provided');
    }

    values.push(reviewId);

    await db.run(
      `UPDATE reviews
       SET ${fields.join(', ')},
           created_at = created_at
       WHERE id = ?`,
      values
    );

    await this.recalculateUserScore(review.reviewee_id);
    return this.getReviewById(reviewId);
  }

  async adminDeleteReview(reviewId) {
    const review = await db.get(
      `SELECT id, reviewee_id
       FROM reviews
       WHERE id = ?`,
      [reviewId]
    );

    if (!review) {
      throw new Error('Review not found');
    }

    await db.run('DELETE FROM reviews WHERE id = ?', [reviewId]);
    await this.recalculateUserScore(review.reviewee_id);

    return { message: 'Review deleted successfully' };
  }
}

module.exports = new ReviewService();
