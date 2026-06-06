const { Review, Concert, Ticket, Order, User, UserProfile } = require('../../models');
const { Op } = require('sequelize');

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

exports.createReview = async (req, res) => {
  const { concertId, rating, comment } = req.body;
  const userId = req.user.id;

  if (!uuidRegex.test(concertId || '')) {
    return res.status(400).json({ error: 'Invalid concert id.' });
  }
  const numericRating = Number(rating);
  if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
    return res.status(400).json({ error: 'Rating must be an integer from 1 to 5.' });
  }

  try {
    const concert = await Concert.findByPk(concertId);
    if (!concert) {
      return res.status(404).json({ error: 'Concert not found.' });
    }

    const usedTicket = await Ticket.findOne({
      where: { userId, status: 'USED' },
      include: [{
        model: Order,
        where: { concertId, status: { [Op.in]: ['PAID', 'COMPLETED'] } },
        attributes: []
      }]
    });
    if (!usedTicket) {
      return res.status(403).json({ error: 'You can review this concert after check-in.' });
    }

    const [review, created] = await Review.findOrCreate({
      where: { concertId, userId },
      defaults: {
        concertId,
        organizerId: concert.createdBy,
        userId,
        rating: numericRating,
        comment: comment || null,
        status: 'PUBLISHED'
      }
    });

    if (!created) {
      review.rating = numericRating;
      review.comment = comment || null;
      review.status = 'PUBLISHED';
      await review.save();
    }

    return res.status(created ? 201 : 200).json({ review });
  } catch (err) {
    console.error('[Review] Create error:', err);
    return res.status(500).json({ error: 'Server error while saving review.' });
  }
};

exports.listOrganizerReviews = async (req, res) => {
  const { organizerId } = req.params;

  if (!uuidRegex.test(organizerId || '')) {
    return res.status(400).json({ error: 'Invalid organizer id.' });
  }

  try {
    const reviews = await Review.findAll({
      where: { organizerId, status: 'PUBLISHED' },
      include: [
        { model: User, as: 'reviewer', attributes: ['id'], include: [{ model: UserProfile, as: 'profile', attributes: ['fullName', 'avatar'] }] },
        { model: Concert, attributes: ['id', 'title', 'eventDate'] }
      ],
      order: [['createdAt', 'DESC']],
      limit: 50
    });

    const avgRating = reviews.length
      ? reviews.reduce((sum, review) => sum + Number(review.rating), 0) / reviews.length
      : 0;

    return res.json({
      reviews,
      summary: {
        total: reviews.length,
        avgRating: Number(avgRating.toFixed(2))
      }
    });
  } catch (err) {
    console.error('[Review] List error:', err);
    return res.status(500).json({ error: 'Server error while loading reviews.' });
  }
};
