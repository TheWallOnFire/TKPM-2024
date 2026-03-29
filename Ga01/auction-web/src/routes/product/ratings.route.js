import express from 'express';
import * as productModel from '../../models/product.model.js';
import * as reviewModel from '../../models/review.model.js';
import * as userModel from '../../models/user.model.js';
import * as watchListModel from '../../models/watchlist.model.js';
import * as biddingHistoryModel from '../../models/biddingHistory.model.js';
import * as productCommentModel from '../../models/productComment.model.js';
import * as categoryModel from '../../models/category.model.js';
import * as productDescUpdateModel from '../../models/productDescriptionUpdate.model.js';
import * as autoBiddingModel from '../../models/autoBidding.model.js';
import * as systemSettingModel from '../../models/systemSetting.model.js';
import * as rejectedBidderModel from '../../models/rejectedBidder.model.js';
import * as orderModel from '../../models/order.model.js';
import * as invoiceModel from '../../models/invoice.model.js';
import * as orderChatModel from '../../models/orderChat.model.js';
import { isAuthenticated } from '../../middlewares/auth.mdw.js';
import { sendMail } from '../../utils/mailer.js';
import db from '../../utils/db.js';
import multer from 'multer';
import path from 'path';
import { upload } from '../../config/multer.config.js';
import { resolveProductStatus } from '../../utils/productStatus.js';
import { submitRating } from '../../services/ReviewService.js';
import * as BiddingService from '../../services/BiddingService.js';
import * as NotificationService from '../../services/NotificationService.js';

// Re-export prepareProductList manually inside the files that need it
// but for standard route files, we just need the router
const router = express.Router();

router.get('/seller/:sellerId/ratings', async (req, res) => {
  try {
    const sellerId = parseInt(req.params.sellerId);

    if (!sellerId) {
      return res.redirect('/');
    }

    // Get seller info
    const seller = await userModel.findById(sellerId);
    if (!seller) {
      return res.redirect('/');
    }

    // Get rating point
    const ratingData = await reviewModel.calculateRatingPoint(sellerId);
    const rating_point = ratingData ? ratingData.rating_point : 0;

    // Get all reviews
    const reviews = await reviewModel.getReviewsByUserId(sellerId);

    // Calculate statistics
    const totalReviews = reviews.length;
    const positiveReviews = reviews.filter(r => r.rating === 1).length;
    const negativeReviews = reviews.filter(r => r.rating === -1).length;

    res.render('vwProduct/seller-ratings', {
      sellerName: seller.fullname,
      rating_point,
      totalReviews,
      positiveReviews,
      negativeReviews,
      reviews
    });

  } catch (error) {
    console.error('Error loading seller ratings page:', error);
    res.redirect('/');
  }
});

router.get('/bidder/:bidderId/ratings', async (req, res) => {
  try {
    const bidderId = parseInt(req.params.bidderId);

    if (!bidderId) {
      return res.redirect('/');
    }

    // Get bidder info
    const bidder = await userModel.findById(bidderId);
    if (!bidder) {
      return res.redirect('/');
    }

    // Get rating point
    const ratingData = await reviewModel.calculateRatingPoint(bidderId);
    const rating_point = ratingData ? ratingData.rating_point : 0;

    // Get all reviews
    const reviews = await reviewModel.getReviewsByUserId(bidderId);

    // Calculate statistics
    const totalReviews = reviews.length;
    const positiveReviews = reviews.filter(r => r.rating === 1).length;
    const negativeReviews = reviews.filter(r => r.rating === -1).length;

    // Mask bidder name
    const maskedName = bidder.fullname ? bidder.fullname.split('').map((char, index) =>
      index % 2 === 0 ? char : '*'
    ).join('') : '';

    res.render('vwProduct/bidder-ratings', {
      bidderName: maskedName,
      rating_point,
      totalReviews,
      positiveReviews,
      negativeReviews,
      reviews
    });

  } catch (error) {
    console.error('Error loading bidder ratings page:', error);
    res.redirect('/');
  }
});

export default router;
