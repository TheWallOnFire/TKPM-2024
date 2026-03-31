// src/models/product.model.js
// [I1 Refactored] File gốc giờ chỉ re-export từ các sub-modules
// để tất cả import cũ (import * as productModel from '../models/product.model.js') vẫn hoạt động.
//
// Sub-modules:
//   - product/productQuery.model.js  : Listing, search, detail, top-N queries
//   - product/productCrud.model.js   : INSERT, UPDATE, DELETE operations
//   - product/sellerProducts.model.js: Seller dashboard stats & product lists

export * from './product/productQuery.model.js';
export * from './product/productCrud.model.js';
export * from './product/sellerProducts.model.js';
