// src/services/ReviewService.js
import * as reviewModel from '../models/review.model.js';

/**
 * Submit hoặc update rating
 * Thay thế logic lặp ở account.route.js:598, seller.route.js:236, product.route.js:1237
 */
export async function submitRating({ reviewerId, revieweeId, productId, rating, comment }) {
  const ratingValue = rating === 'positive' ? 1 : (rating === 'negative' ? -1 : parseInt(rating));

  const existing = await reviewModel.findByReviewerAndProduct(reviewerId, productId);

  if (existing) {
    await reviewModel.updateByReviewerAndProduct(reviewerId, productId, {
      rating: ratingValue,
      comment: comment || null
    });
  } else {
    await reviewModel.create({
      reviewer_id: reviewerId,
      reviewed_user_id: revieweeId,
      product_id: productId,
      rating: ratingValue,
      comment: comment || null
    });
  }

  return { updated: !!existing };
}