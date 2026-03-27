// src/models/otp.model.js
// Copy 3 hàm từ user.model.js dòng 42-73:
import db from '../utils/db.js';

export function createOtp({ user_id, otp_code, purpose, expires_at }) {
    return db('user_otps').insert({ user_id, otp_code, purpose, expires_at });
}

export function findValidOtp({ user_id, otp_code, purpose }) {
    return db('user_otps')
        .where({ user_id, otp_code, purpose, used: false })
        .andWhere('expires_at', '>', db.fn.now())
        .orderBy('id', 'desc').first();
}

export function markOtpUsed(id) {
    return db('user_otps').where('id', id).update({ used: true });
}