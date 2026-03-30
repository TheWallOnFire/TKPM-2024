// src/utils/productStatus.js

/**
 * Xác định trạng thái sản phẩm dựa trên dữ liệu từ database.
 * ĐÂY LÀ NƠI DUY NHẤT chứa logic này.
 * 
 * @param {Object} product - Object sản phẩm từ DB
 * @returns {string} Một trong: 'ACTIVE', 'SOLD', 'CANCELLED', 'PENDING', 'EXPIRED'
 */
export function resolveProductStatus(product) {
    const now = new Date();
    const endDate = new Date(product.end_at);

    // 1. Đã bán thành công
    if (product.is_sold === true) return 'SOLD';

    // 2. Đã bị huỷ
    if (product.is_sold === false) return 'CANCELLED';

    // 3. Hết hạn/đóng + có người thắng → chờ thanh toán
    if ((endDate <= now || product.closed_at) && product.highest_bidder_id) return 'PENDING';

    // 4. Hết hạn + không có ai đấu giá
    if (endDate <= now && !product.highest_bidder_id) return 'EXPIRED';

    // 5. Mặc định: đang hoạt động
    return 'ACTIVE';
}

/**
 * Tương tự resolveProductStatus nhưng trả về label tiếng Anh cho SQL/Admin
 * Dùng thay cho SQL CASE WHEN trong product.model.js
 */
export function resolveStatusLabel(product) {
    const statusMap = {
        'SOLD': 'Sold',
        'CANCELLED': 'Cancelled',
        'PENDING': 'Pending',
        'EXPIRED': 'No Bidders',
        'ACTIVE': 'Active'
    };
    return statusMap[resolveProductStatus(product)] || 'Unknown';
}