const express = require('express');
const router = express.Router();
const authController = require('./auth.controller');
const { authenticateToken } = require('../../middleware/auth.middleware');

/**
 * @openapi
 * /api/auth/register:
 *   post:
 *     summary: Đăng ký tài khoản
 *     tags: [General - Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password, fullName]
 *             properties:
 *               email:
 *                 type: string
 *                 example: newuser@ticketbox.vn
 *               password:
 *                 type: string
 *                 example: MyPassword123
 *               fullName:
 *                 type: string
 *                 example: Nguyễn Văn D
 *               phone:
 *                 type: string
 *                 example: "0901234567"
 *     responses:
 *       201:
 *         description: Đăng ký thành công
 *       400:
 *         description: Thiếu thông tin
 *       409:
 *         description: Email đã tồn tại
 */
router.post('/register', authController.register);

/**
 * @openapi
 * /api/auth/guest:
 *   post:
 *     summary: Tạo tài khoản Guest để mua vé không cần đăng nhập
 *     tags: [General - Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, fullName, phone]
 *             properties:
 *               email:
 *                 type: string
 *               fullName:
 *                 type: string
 *               phone:
 *                 type: string
 *     responses:
 *       201:
 *         description: Trả về JWT token cho Guest
 */
router.post('/guest', authController.guest);


const rateLimit = require('express-rate-limit');

const loginLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 5, // Limit each IP to 5 login requests per `window` (here, per minute)
  message: { error: 'Quá nhiều lần đăng nhập sai. Vui lòng thử lại sau 1 phút.' },
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
});

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     summary: Đăng nhập
 *     tags: [General - Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 example: admin@ticketbox.vn
 *               password:
 *                 type: string
 *                 example: admin123
 *     responses:
 *       200:
 *         description: Đăng nhập thành công, trả về JWT token
 *       401:
 *         description: Sai email hoặc mật khẩu
 *       429:
 *         description: Quá nhiều lần thử đăng nhập
 */
router.post('/login', loginLimiter, authController.login);
router.post('/login/admin', loginLimiter, authController.adminLogin);
router.post('/login/checker', loginLimiter, authController.checkerLogin);

/**
 * @openapi
 * /api/auth/me:
 *   get:
 *     summary: Thông tin user hiện tại
 *     tags: [General - Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Thông tin user
 *       401:
 *         description: Chưa đăng nhập
 */
router.get('/me', authenticateToken, authController.getMe);

/**
 * @openapi
 * /api/auth/me:
 *   put:
 *     summary: Cập nhật thông tin cá nhân
 *     tags: [General - Auth]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               fullName:
 *                 type: string
 *                 example: Nguyễn Văn Mới
 *               phone:
 *                 type: string
 *                 example: "0999999999"
 *     responses:
 *       200:
 *         description: Cập nhật thành công
 *       400:
 *         description: Thông tin không hợp lệ
 */
router.put('/me', authenticateToken, authController.updateMe);

/**
 * @openapi
 * /api/auth/change-password:
 *   put:
 *     summary: Đổi mật khẩu
 *     tags: [General - Auth]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [currentPassword, newPassword]
 *             properties:
 *               currentPassword:
 *                 type: string
 *               newPassword:
 *                 type: string
 *     responses:
 *       200:
 *         description: Đổi mật khẩu thành công
 */
router.put('/change-password', authenticateToken, authController.changePassword);

/**
 * @openapi
 * /api/auth/logout:
 *   post:
 *     summary: Đăng xuất
 *     tags: [General - Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Đăng xuất thành công
 *       401:
 *         description: Chưa đăng nhập
 */
router.post('/logout', authenticateToken, authController.logout);
/**
 * @openapi
 * /api/auth/forgot-password:
 *   post:
 *     summary: Yêu cầu khôi phục mật khẩu
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *     responses:
 *       200:
 *         description: Đã gửi email khôi phục
 */
router.post('/forgot-password', authController.forgotPassword);

/**
 * @openapi
 * /api/auth/reset-password:
 *   post:
 *     summary: Đặt lại mật khẩu bằng token
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token, newPassword]
 *             properties:
 *               token:
 *                 type: string
 *               newPassword:
 *                 type: string
 *     responses:
 *       200:
 *         description: Đổi mật khẩu thành công
 *       400:
 *         description: Token không hợp lệ hoặc lỗi dữ liệu
 */
router.post('/reset-password', authController.resetPassword);

module.exports = router;
