// src/services/ProductService.js
import db from '../utils/db.js';
import * as productModel from '../models/product.model.js';

/**
 * Huỷ sản phẩm — chuyển từ product.model.js dòng 759-798
 * Business rules: verify seller → cancel orders → update product
 */
export async function cancelProduct(productId, sellerId) {
    // Copy toàn bộ logic từ product.model.js dòng 759-798
    const product = await db('products').where('id', productId).first();
    if (!product) throw new Error('Product not found');
    if (product.seller_id !== sellerId) throw new Error('Unauthorized');

    // Cancel active orders
    const activeOrders = await db('orders')
        .where('product_id', productId)
        .whereNotIn('status', ['completed', 'cancelled']);
    for (let order of activeOrders) {
        await db('orders').where('id', order.id).update({
            status: 'cancelled', cancelled_by: sellerId,
            cancellation_reason: 'Seller cancelled the product',
            cancelled_at: new Date(), updated_at: new Date()
        });
    }

    await productModel.updateProduct(productId, { is_sold: false, closed_at: new Date() });
    return product;
}

/**
 * Thống kê seller — chuyển từ product.model.js dòng 550-589
 */
export async function getSellerStats(sellerId) {
    // Copy logic từ product.model.js dòng 550-589
    const [total, active, sold, pending, expired, soldStats, pendingStats] =
        await Promise.all([
            productModel.countProductsBySellerId(sellerId),
            productModel.countActiveProductsBySellerId(sellerId),
            productModel.countSoldProductsBySellerId(sellerId),
            productModel.countPendingProductsBySellerId(sellerId),
            productModel.countExpiredProductsBySellerId(sellerId),
            productModel.getSoldProductsStats(sellerId),
            productModel.getPendingProductsStats(sellerId),
        ]);
    const completedRev = parseFloat(soldStats?.total_revenue) || 0;
    const pendingRev = parseFloat(pendingStats?.pending_revenue) || 0;
    return {
        total_products: parseInt(total?.count) || 0,
        active_products: parseInt(active?.count) || 0,
        sold_products: parseInt(sold?.count) || 0,
        pending_products: parseInt(pending?.count) || 0,
        expired_products: parseInt(expired?.count) || 0,
        total_revenue: pendingRev + completedRev,
        pending_revenue: pendingRev,
        completed_revenue: completedRev
    };
}