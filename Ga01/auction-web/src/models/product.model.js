import db from '../utils/db.js';

// --- QUERY HELPERS (DRY) ---

const BID_COUNT_SUBQUERY = `(
  SELECT COUNT(*)
  FROM bidding_history
  WHERE bidding_history.product_id = products.id
)`;

// 1. Thêm số lượt đấu giá
export const withBidCount = (qb) => {
	return qb.select(db.raw(`${BID_COUNT_SUBQUERY} AS bid_count`));
};

// 2. Thêm tên người đấu giá cao nhất (Masked)
export const withBidderName = (qb) => {
	return qb.select(db.raw(`mask_name_alternating(bidder.fullname) AS bidder_name`));
};

// 3. Thêm trạng thái yêu thích
export const withFavoriteStatus = (qb, userId) => {
	if (!userId) {
		return qb.select(db.raw('false AS is_favorite'));
	}
	return qb
		.leftJoin('watchlists', function () {
			this.on('products.id', '=', 'watchlists.product_id').andOnVal('watchlists.user_id', '=', userId);
		})
		.select(db.raw('watchlists.product_id IS NOT NULL AS is_favorite'));
};

// 4. Lọc sản phẩm đang ACTIVE
export const withActiveFilter = (qb) => {
	return qb.where('products.end_at', '>', new Date()).whereNull('products.closed_at');
};

// 5. Join cơ bản (Bidder, Seller, Category)
export const withBaseJoins = (qb) => {
	return qb
		.leftJoin('users as bidder', 'products.highest_bidder_id', 'bidder.id')
		.leftJoin('users as seller', 'products.seller_id', 'seller.id')
		.leftJoin('categories', 'products.category_id', 'categories.id');
};

export function findAll() {
	return db('products')
		.modify(withBaseJoins)
		.modify(withBidCount)
		.select(
			'products.*',
			'seller.fullname as seller_name',
			'bidder.fullname as highest_bidder_name',
		);
}

export async function findByProductIdForAdmin(productId, userId) {
	const rows = await db('products')
		.leftJoin('product_images', 'products.id', 'product_images.product_id')
		.where('products.id', productId)
		.modify(withBaseJoins)
		.modify(withBidCount)
		.modify(withFavoriteStatus, userId)
		.select(
			'products.*',
			'product_images.img_link',
			'categories.name as category_name',
			'bidder.fullname as highest_bidder_name',
			'seller.fullname as seller_name',
		);

	if (rows.length === 0) return null;
	const product = rows[0];
	product.sub_images = rows.map((row) => row.img_link).filter((link) => link && link !== product.thumbnail);
	return product;
}

export function findPage(limit, offset) {
	return db('products')
		.modify(withBaseJoins)
		.modify(withBidCount)
		.modify(withBidderName)
		.select('products.*')
		.limit(limit)
		.offset(offset);
}

function normalizeSearchQuery(keywords) {
	return keywords
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/đ/g, 'd')
		.replace(/Đ/g, 'D');
}

function applyKeywordMatch(builder, word) {
	builder
		.whereRaw(`LOWER(remove_accents(products.name)) LIKE ?`, [`%${word}%`])
		.orWhereRaw(`LOWER(remove_accents(categories.name)) LIKE ?`, [`%${word}%`])
		.orWhereRaw(`LOWER(remove_accents(parent_category.name)) LIKE ?`, [`%${word}%`]);
}

function applyKeywordFilter(builder, words, logic) {
	if (logic === 'and') {
		words.forEach((word) => {
			builder.where(function () {
				applyKeywordMatch(this, word);
			});
		});
		return;
	}

	words.forEach((word) => {
		builder.orWhere(function () {
			applyKeywordMatch(this, word);
		});
	});
}

function applyProductSort(queryBuilder, sort, fallbackColumn = 'products.created_at', fallbackDirection = 'desc') {
	if (sort === 'price_asc') {
		queryBuilder.orderBy('products.current_price', 'asc');
		return;
	}

	if (sort === 'price_desc') {
		queryBuilder.orderBy('products.current_price', 'desc');
		return;
	}

	if (sort === 'newest') {
		queryBuilder.orderBy('products.created_at', 'desc');
		return;
	}

	if (sort === 'oldest') {
		queryBuilder.orderBy('products.created_at', 'asc');
		return;
	}

	queryBuilder.orderBy(fallbackColumn, fallbackDirection);
}

// 1. Hàm tìm kiếm phân trang (Simplified FTS - Search in product name and category)
export function searchPageByKeywords(keywords, limit, offset, userId, logic = 'or', sort = '') {
	const words = normalizeSearchQuery(keywords)
		.split(/\s+/)
		.filter((w) => w.length > 0);

	let query = db('products')
		.leftJoin('categories as parent_category', 'categories.parent_id', 'parent_category.id')
		.where((builder) => {
			applyKeywordFilter(builder, words, logic);
		})
		.modify(withBaseJoins)
		.modify(withBidCount)
		.modify(withBidderName)
		.modify(withFavoriteStatus, userId)
		.modify(withActiveFilter)
		.select('products.*', 'categories.name as category_name');

	applyProductSort(query, sort, 'products.end_at', 'asc');

	return query.limit(limit).offset(offset);
}

// 2. Hàm đếm tổng số lượng (Simplified)
export function countByKeywords(keywords, logic = 'or') {
	const words = normalizeSearchQuery(keywords)
		.split(/\s+/)
		.filter((w) => w.length > 0);

	return (
		db('products')
			.leftJoin('categories', 'products.category_id', 'categories.id')
			.leftJoin('categories as parent_category', 'categories.parent_id', 'parent_category.id')
			// Chỉ đếm sản phẩm ACTIVE
			.where('products.end_at', '>', new Date())
			.whereNull('products.closed_at')
			.where((builder) => {
				applyKeywordFilter(builder, words, logic);
			})
			.count('products.id as count')
			.first()
	);
}
export function countAll() {
	return db('products').count('id as count').first();
}

export function findByCategoryId(categoryId, limit, offset, sort, currentUserId) {
	return db('products')
		.where('products.category_id', categoryId)
		.modify(withBaseJoins)
		.modify(withBidCount)
		.modify(withBidderName)
		.modify(withFavoriteStatus, currentUserId)
		.modify(withActiveFilter)
		.select('products.*')
		.modify((queryBuilder) => {
			applyProductSort(queryBuilder, sort, 'products.created_at', 'desc');
		})
		.limit(limit)
		.offset(offset);
}

export function countByCategoryId(categoryId) {
	return db('products').where('category_id', categoryId).count('id as count').first();
}

export function findByCategoryIds(categoryIds, limit, offset, sort, currentUserId) {
	return db('products')
		.whereIn('products.category_id', categoryIds)
		.modify(withBaseJoins)
		.modify(withBidCount)
		.modify(withBidderName)
		.modify(withFavoriteStatus, currentUserId)
		.modify(withActiveFilter)
		.select('products.*')
		.modify((queryBuilder) => {
			applyProductSort(queryBuilder, sort, 'products.created_at', 'desc');
		})
		.limit(limit)
		.offset(offset);
}

export function countByCategoryIds(categoryIds) {
	return (
		db('products')
			.whereIn('category_id', categoryIds)
			// Chỉ đếm sản phẩm ACTIVE
			.where('end_at', '>', new Date())
			.whereNull('closed_at')
			.count('id as count')
			.first()
	);
}

// Helper chung để select cột và che tên bidder
const BASE_QUERY = db('products')
	.modify(withBaseJoins)
	.modify(withBidCount)
	.modify(withBidderName)
	.select('products.*')
	.modify(withActiveFilter)
	.limit(5); // Top 5

export function findTopEnding() {
	// Sắp hết hạn: Sắp xếp thời gian kết thúc TĂNG DẦN (gần nhất lên đầu)
	return BASE_QUERY.clone().orderBy('end_at', 'asc');
}

export function findTopPrice() {
	// Giá cao nhất: Sắp xếp giá hiện tại GIẢM DẦN
	return BASE_QUERY.clone().orderBy('current_price', 'desc');
}

export function findTopBids() {
	// Nhiều lượt ra giá nhất: Sắp xếp theo số lượt bid GIẢM DẦN
	return BASE_QUERY.clone().orderBy('bid_count', 'desc');
}

export function findByProductId(productId) {
	return db('products')
		.leftJoin('product_images', 'products.id', 'product_images.product_id')
		.where('products.id', productId)
		.modify(withBaseJoins)
		.modify(withBidCount)
		.modify(withBidderName)
		.select(
			'products.*',
			'product_images.img_link',
			'seller.fullname as seller_name',
			'seller.created_at as seller_created_at',
			'categories.name as category_name',
		);
}

export function findRelatedProducts(productId) {
	return db('products')
		.leftJoin('products as p2', 'products.category_id', 'p2.category_id')
		.where('products.id', productId)
		.andWhere('p2.id', '!=', productId)
		.select('p2.*')
		.limit(5);
}

export async function findByProductId2(productId, userId) {
	const rows = await db('products')
		.leftJoin('product_images', 'products.id', 'product_images.product_id')
		.where('products.id', productId)
		.modify(withBaseJoins)
		.modify(withBidCount)
		.modify(withBidderName)
		.modify(withFavoriteStatus, userId)
		.select(
			'products.*',
			'product_images.img_link',
			'seller.fullname as seller_name',
			'seller.email as seller_email',
			'seller.created_at as seller_created_at',
			'categories.name as category_name',
			'bidder.fullname as highest_bidder_name',
			'bidder.email as highest_bidder_email',
		);

	if (rows.length === 0) return null;
	const product = rows[0];
	product.sub_images = rows.map((row) => row.img_link).filter((link) => link && link !== product.thumbnail);
	return product;
}

export function addProduct(product) {
	return db('products').insert(product).returning('id');
}

export function addProductImages(images) {
	return db('product_images').insert(images);
}

export function updateProductThumbnail(productId, thumbnailPath) {
	return db('products').where('id', productId).update({ thumbnail: thumbnailPath });
}

export function updateProduct(productId, productData) {
	return db('products').where('id', productId).update(productData);
}

export function deleteProduct(productId) {
	return db('products').where('id', productId).del();
}

// Seller Statistics Functions
export function countProductsBySellerId(sellerId) {
	return db('products').where('seller_id', sellerId).count('id as count').first();
}

export function countActiveProductsBySellerId(sellerId) {
	return db('products').where('seller_id', sellerId).where('end_at', '>', new Date()).whereNull('closed_at').count('id as count').first();
}

export function countSoldProductsBySellerId(sellerId) {
	return db('products').where('seller_id', sellerId).where('end_at', '<=', new Date()).where('is_sold', true).count('id as count').first();
}

export function countPendingProductsBySellerId(sellerId) {
	return db('products')
		.where('seller_id', sellerId)
		.where(function () {
			this.where('end_at', '<=', new Date()).orWhereNotNull('closed_at');
		})
		.whereNotNull('highest_bidder_id')
		.whereNull('is_sold')
		.count('id as count')
		.first();
}

export function countExpiredProductsBySellerId(sellerId) {
	return db('products')
		.where('seller_id', sellerId)
		.where(function () {
			this.where(function () {
				this.where('end_at', '<=', new Date()).whereNull('highest_bidder_id');
			}).orWhere('is_sold', false);
		})
		.count('id as count')
		.first();
}

export async function getSellerStats(sellerId) {
	const [total, active, sold, pending, expired, pendingRevenue, completedRevenue] = await Promise.all([
		countProductsBySellerId(sellerId),
		countActiveProductsBySellerId(sellerId),
		countSoldProductsBySellerId(sellerId),
		countPendingProductsBySellerId(sellerId),
		countExpiredProductsBySellerId(sellerId),
		// Pending Revenue: Sản phẩm hết hạn hoặc closed, có người thắng nhưng chưa thanh toán
		db('products')
			.where('seller_id', sellerId)
			.where(function () {
				this.where('end_at', '<=', new Date()).orWhereNotNull('closed_at');
			})
			.whereNotNull('highest_bidder_id')
			.whereNull('is_sold')
			.sum('current_price as revenue')
			.first(),
		// Completed Revenue: Sản phẩm đã bán thành công
		db('products').where('seller_id', sellerId).where('is_sold', true).sum('current_price as revenue').first(),
	]);

	const pendingRev = parseFloat(pendingRevenue.revenue) || 0;
	const completedRev = parseFloat(completedRevenue.revenue) || 0;

	return {
		total_products: parseInt(total.count) || 0,
		active_products: parseInt(active.count) || 0,
		sold_products: parseInt(sold.count) || 0,
		pending_products: parseInt(pending.count) || 0,
		expired_products: parseInt(expired.count) || 0,
		pending_revenue: pendingRev,
		completed_revenue: completedRev,
		total_revenue: pendingRev + completedRev,
	};
}

export function findAllProductsBySellerId(sellerId) {
	return db('products')
		.leftJoin('categories', 'products.category_id', 'categories.id')
		.where('seller_id', sellerId)
		.modify(withBidCount)
		.select(
			'products.*',
			'categories.name as category_name',
			db.raw(`
        CASE
          WHEN is_sold IS TRUE THEN 'Sold'
          WHEN is_sold IS FALSE THEN 'Cancelled'
          WHEN (end_at <= NOW() OR closed_at IS NOT NULL) AND highest_bidder_id IS NOT NULL AND is_sold IS NULL THEN 'Pending'
          WHEN end_at <= NOW() AND highest_bidder_id IS NULL THEN 'No Bidders'
          WHEN end_at > NOW() AND closed_at IS NULL THEN 'Active'
        END AS status
      `),
		);
}

export function findActiveProductsBySellerId(sellerId) {
	return db('products')
		.leftJoin('categories', 'products.category_id', 'categories.id')
		.where('seller_id', sellerId)
		.modify(withActiveFilter)
		.modify(withBidCount)
		.select('products.*', 'categories.name as category_name');
}

export function findPendingProductsBySellerId(sellerId) {
	return db('products')
		.leftJoin('categories', 'products.category_id', 'categories.id')
		.leftJoin('users', 'products.highest_bidder_id', 'users.id')
		.where('seller_id', sellerId)
		.where(function () {
			this.where('end_at', '<=', new Date()).orWhereNotNull('closed_at');
		})
		.whereNotNull('highest_bidder_id')
		.whereNull('is_sold')
		.modify(withBidCount)
		.select(
			'products.*',
			'categories.name as category_name',
			'users.fullname as highest_bidder_name',
			'users.email as highest_bidder_email',
		);
}

export function findSoldProductsBySellerId(sellerId) {
	return db('products')
		.leftJoin('categories', 'products.category_id', 'categories.id')
		.leftJoin('users', 'products.highest_bidder_id', 'users.id')
		.where('seller_id', sellerId)
		.where('end_at', '<=', new Date())
		.where('is_sold', true)
		.modify(withBidCount)
		.select(
			'products.*',
			'categories.name as category_name',
			'users.fullname as highest_bidder_name',
			'users.email as highest_bidder_email',
		);
}

export function findExpiredProductsBySellerId(sellerId) {
	return db('products')
		.leftJoin('categories', 'products.category_id', 'categories.id')
		.where('seller_id', sellerId)
		.where(function () {
			this.where(function () {
				this.where('end_at', '<=', new Date()).whereNull('highest_bidder_id');
			}).orWhere('is_sold', false);
		})
		.select(
			'products.*',
			'categories.name as category_name',
			db.raw(`
        CASE
          WHEN highest_bidder_id IS NULL THEN 'No Bidders'
          ELSE 'Cancelled'
        END AS status
      `),
		);
}

export async function getSoldProductsStats(sellerId) {
	const result = await db('products')
		.where('seller_id', sellerId)
		.where('end_at', '<=', new Date())
		.where('is_sold', true)
		.select(
			db.raw('COUNT(products.id) as total_sold'),
			db.raw('COALESCE(SUM(products.current_price), 0) as total_revenue'),
			db.raw(`COALESCE(SUM(${BID_COUNT_SUBQUERY}), 0) as total_bids`),
		)
		.first();

	return {
		total_sold: parseInt(result.total_sold) || 0,
		total_revenue: parseFloat(result.total_revenue) || 0,
		total_bids: parseInt(result.total_bids) || 0,
	};
}

export async function getPendingProductsStats(sellerId) {
	const result = await db('products')
		.where('seller_id', sellerId)
		.where(function () {
			this.where('end_at', '<=', new Date()).orWhereNotNull('closed_at');
		})
		.whereNotNull('highest_bidder_id')
		.whereNull('is_sold')
		.select(
			db.raw('COUNT(products.id) as total_pending'),
			db.raw('COALESCE(SUM(products.current_price), 0) as pending_revenue'),
			db.raw(`COALESCE(SUM(${BID_COUNT_SUBQUERY}), 0) as total_bids`),
		)
		.first();

	return {
		total_pending: parseInt(result.total_pending) || 0,
		pending_revenue: parseFloat(result.pending_revenue) || 0,
		total_bids: parseInt(result.total_bids) || 0,
	};
}

export async function cancelProduct(productId, sellerId) {
	// Get product to verify seller
	const product = await db('products').where('id', productId).first();

	if (!product) {
		throw new Error('Product not found');
	}

	if (product.seller_id !== sellerId) {
		throw new Error('Unauthorized');
	}

	// Cancel any active orders for this product
	const activeOrders = await db('orders').where('product_id', productId).whereNotIn('status', ['completed', 'cancelled']);

	// Cancel all active orders
	for (let order of activeOrders) {
		await db('orders').where('id', order.id).update({
			status: 'cancelled',
			cancelled_by: sellerId,
			cancellation_reason: 'Seller cancelled the product',
			cancelled_at: new Date(),
		});
	}

	// Update product - mark as cancelled
	await updateProduct(productId, {
		is_sold: false,
		closed_at: new Date(),
	});

	// Return product data for route to use
	return product;
}

/**
 * Lấy các auction vừa kết thúc mà chưa gửi thông báo
 * Điều kiện: end_at < now() AND end_notification_sent IS NULL
 * @returns {Promise<Array>} Danh sách các sản phẩm kết thúc cần gửi thông báo
 */
export async function getNewlyEndedAuctions() {
	return db('products')
		.leftJoin('users as seller', 'products.seller_id', 'seller.id')
		.leftJoin('users as winner', 'products.highest_bidder_id', 'winner.id')
		.where('products.end_at', '<', new Date())
		.whereNull('products.end_notification_sent')
		.select(
			'products.id',
			'products.name',
			'products.current_price',
			'products.highest_bidder_id',
			'products.seller_id',
			'products.end_at',
			'products.is_sold',
			'seller.fullname as seller_name',
			'seller.email as seller_email',
			'winner.fullname as winner_name',
			'winner.email as winner_email',
		);
}

/**
 * Đánh dấu auction đã gửi thông báo kết thúc
 * @param {number} productId - ID sản phẩm
 */
export async function markEndNotificationSent(productId) {
	return db('products').where('id', productId).update({
		end_notification_sent: new Date(),
	});
}
