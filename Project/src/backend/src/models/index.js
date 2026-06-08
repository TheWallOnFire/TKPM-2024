const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

// 1. User Model
const User = sequelize.define('User', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  email: { type: DataTypes.STRING(255), unique: true, allowNull: false },
  passwordHash: { type: DataTypes.STRING(255), allowNull: false, field: 'password_hash' },
  status: { type: DataTypes.STRING(50), defaultValue: 'ACTIVE' },
  role: { type: DataTypes.STRING(50), defaultValue: 'AUDIENCE' },
  lastActivityAt: { type: DataTypes.DATE, field: 'last_activity_at' },
  isVerified: { type: DataTypes.BOOLEAN, defaultValue: false, field: 'is_verified' },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'created_at' }
}, { tableName: 'users', timestamps: false });

const UserProfile = sequelize.define('UserProfile', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  userId: { type: DataTypes.UUID, allowNull: false, field: 'user_id', unique: true },
  fullName: { type: DataTypes.STRING(255), field: 'full_name' },
  phone: { type: DataTypes.STRING(50) },
  avatar: { type: DataTypes.STRING(255) },
  bio: { type: DataTypes.TEXT },
  facebookLink: { type: DataTypes.STRING(255), field: 'facebook_link' },
  xLink: { type: DataTypes.STRING(255), field: 'x_link' },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'created_at' },
  updatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'updated_at' }
}, { tableName: 'user_profiles', timestamps: false });

const UserAddress = sequelize.define('UserAddress', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  userId: { type: DataTypes.UUID, allowNull: false, field: 'user_id' },
  address: { type: DataTypes.STRING(255) },
  city: { type: DataTypes.STRING(100) },
  state: { type: DataTypes.STRING(100) },
  country: { type: DataTypes.STRING(100), defaultValue: 'Vietnam' },
  isDefault: { type: DataTypes.BOOLEAN, defaultValue: false, field: 'is_default' },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'created_at' },
  updatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'updated_at' }
}, { tableName: 'user_addresses', timestamps: false });

User.hasOne(UserProfile, { foreignKey: 'userId', as: 'profile' });
UserProfile.belongsTo(User, { foreignKey: 'userId' });

User.hasMany(UserAddress, { foreignKey: 'userId', as: 'addresses' });
UserAddress.belongsTo(User, { foreignKey: 'userId' });

// Venue Model
const Venue = sequelize.define('Venue', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  name: { type: DataTypes.STRING(255), allowNull: false },
  address: { type: DataTypes.STRING(255) },
  city: { type: DataTypes.STRING(100) },
  capacity: { type: DataTypes.INTEGER },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'created_at' },
  updatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'updated_at' }
}, { tableName: 'venues', timestamps: false });

// 2. Concert Model
const Concert = sequelize.define('Concert', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  title: { type: DataTypes.STRING(255), allowNull: false },
  description: { type: DataTypes.TEXT },
  venueId: { type: DataTypes.UUID, field: 'venue_id' },
  eventDate: { type: DataTypes.DATE, allowNull: false, field: 'event_date' },
  doorsOpen: { type: DataTypes.DATE, field: 'doors_open' },
  coverImage: { type: DataTypes.STRING(255), field: 'cover_image' },
  seatMapSvg: { type: DataTypes.TEXT, field: 'seat_map_svg' },
  seatMapConfig: { type: DataTypes.JSONB, field: 'seat_map_config' },
  status: { type: DataTypes.STRING(50), defaultValue: 'DRAFT' },
  saleStartDate: { type: DataTypes.DATE, allowNull: false, field: 'sale_start_date' },
  saleEndDate: { type: DataTypes.DATE, field: 'sale_end_date' },
  endTime: { type: DataTypes.DATE, field: 'end_time' },
  createdBy: { type: DataTypes.UUID, field: 'created_by' },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'created_at' },
  updatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'updated_at' }
}, { tableName: 'concerts', timestamps: false });

Venue.hasMany(Concert, { foreignKey: 'venueId', as: 'concerts' });
Concert.belongsTo(Venue, { foreignKey: 'venueId', as: 'venue' });

// Genre Model
const Genre = sequelize.define('Genre', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  name: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'created_at' }
}, { tableName: 'genres', timestamps: false });

const ConcertGenre = sequelize.define('ConcertGenre', {
  concertId: { type: DataTypes.UUID, primaryKey: true, field: 'concert_id' },
  genreId: { type: DataTypes.UUID, primaryKey: true, field: 'genre_id' },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'created_at' }
}, { tableName: 'concert_genres', timestamps: false });

Concert.belongsToMany(Genre, { through: ConcertGenre, foreignKey: 'concertId', otherKey: 'genreId', as: 'genres' });
Genre.belongsToMany(Concert, { through: ConcertGenre, foreignKey: 'genreId', otherKey: 'concertId', as: 'concerts' });

// Zone Model
const Zone = sequelize.define('Zone', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  concertId: { type: DataTypes.UUID, allowNull: false, field: 'concert_id' },
  name: { type: DataTypes.STRING(100), allowNull: false },
  color: { type: DataTypes.STRING(20) },
  level: { type: DataTypes.STRING(50) },
  side: { type: DataTypes.STRING(50) },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'created_at' }
}, { tableName: 'zones', timestamps: false });

Concert.hasMany(Zone, { foreignKey: 'concertId', as: 'zones' });
Zone.belongsTo(Concert, { foreignKey: 'concertId' });

// 3. TicketType Model
const TicketType = sequelize.define('TicketType', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  concertId: { type: DataTypes.UUID, allowNull: false, field: 'concert_id' },
  name: { type: DataTypes.STRING(50), allowNull: false },
  price: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  totalQuantity: { type: DataTypes.INTEGER, allowNull: false, field: 'total_quantity' },
  maxPerUser: { type: DataTypes.INTEGER, defaultValue: 4, field: 'max_per_user' },
  saleStart: { type: DataTypes.DATE, field: 'sale_start' },
  saleEnd: { type: DataTypes.DATE, field: 'sale_end' },
  zoneId: { type: DataTypes.STRING(50), allowNull: false, field: 'zone_id' },
  benefits: { type: DataTypes.TEXT },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'createdAt' },
  updatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'updatedAt' }
}, { tableName: 'ticket_types', timestamps: false });

Concert.hasMany(TicketType, { foreignKey: 'concertId', as: 'ticketTypes' });
TicketType.belongsTo(Concert, { foreignKey: 'concertId' });

// Seat Model
const Seat = sequelize.define('Seat', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  zoneId: { type: DataTypes.UUID, allowNull: false, field: 'zone_id' },
  row: { type: DataTypes.STRING(10) },
  number: { type: DataTypes.STRING(10) },
  status: { type: DataTypes.STRING(50), defaultValue: 'AVAILABLE' },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'created_at' }
}, { tableName: 'seats', timestamps: false });

Zone.hasMany(Seat, { foreignKey: 'zoneId', as: 'seats' });
Seat.belongsTo(Zone, { foreignKey: 'zoneId' });

// Guest Model
const Guest = sequelize.define('Guest', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  name: { type: DataTypes.STRING(255), allowNull: false },
  email: { type: DataTypes.STRING(255) },
  phone: { type: DataTypes.STRING(50) },
  facebookLink: { type: DataTypes.STRING(255), field: 'facebook_link' },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'created_at' }
}, { tableName: 'guests', timestamps: false });

// Sponsor Model
const Sponsor = sequelize.define('Sponsor', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  name: { type: DataTypes.STRING(255), allowNull: false },
  contactInfo: { type: DataTypes.TEXT, field: 'contact_info' },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'created_at' }
}, { tableName: 'sponsors', timestamps: false });

// GuestList Model (Batch Import)
const GuestList = sequelize.define('GuestList', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  concertId: { type: DataTypes.UUID, allowNull: false, field: 'concert_id' },
  guestName: { type: DataTypes.STRING(255), field: 'guest_name' },
  guestEmail: { type: DataTypes.STRING(255), field: 'guest_email' },
  guestPhone: { type: DataTypes.STRING(50), field: 'guest_phone' },
  sponsorName: { type: DataTypes.STRING(255), field: 'sponsor_name' },
  zone: { type: DataTypes.STRING(50), defaultValue: 'VIP' },
  sponsorId: { type: DataTypes.UUID, field: 'sponsor_id' },
  totalQuota: { type: DataTypes.INTEGER, field: 'total_quota', defaultValue: 0 },
  importedCount: { type: DataTypes.INTEGER, field: 'imported_count', defaultValue: 0 },
  csvBatchId: { type: DataTypes.STRING(255), field: 'csv_batch_id' },
  status: { type: DataTypes.STRING(50), defaultValue: 'COMPLETED' },
  importedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'imported_at' },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'created_at' },
  updatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'updatedAt' }
}, { tableName: 'guest_list', timestamps: false });

// 4. Order Model
const Order = sequelize.define('Order', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  userId: { type: DataTypes.UUID, allowNull: true, field: 'user_id' },
  guestId: { type: DataTypes.UUID, allowNull: true, field: 'guest_id' },
  concertId: { type: DataTypes.UUID, allowNull: false, field: 'concert_id' },
  totalAmount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, field: 'total_amount' },
  status: { type: DataTypes.STRING(50), defaultValue: 'PENDING' },
  idempotencyKey: { type: DataTypes.STRING(255), unique: true, field: 'idempotency_key' },
  paymentMethod: { type: DataTypes.STRING(50), field: 'payment_method' },
  paymentRef: { type: DataTypes.STRING(255), field: 'payment_ref' },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'created_at' },
  paidAt: { type: DataTypes.DATE, field: 'paid_at' }
}, { tableName: 'orders', timestamps: false });

Order.belongsTo(Guest, { foreignKey: 'guestId', as: 'guest' });
Guest.hasMany(Order, { foreignKey: 'guestId' });

// 5. OrderItem Model
const OrderItem = sequelize.define('OrderItem', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  orderId: { type: DataTypes.UUID, allowNull: false, field: 'order_id' },
  ticketTypeId: { type: DataTypes.UUID, allowNull: false, field: 'ticket_type_id' },
  quantity: { type: DataTypes.INTEGER, allowNull: false },
  unitPrice: { type: DataTypes.DECIMAL(12, 2), allowNull: false, field: 'unit_price' }
}, { tableName: 'order_items', timestamps: false });

// 6. Ticket Model
const Ticket = sequelize.define('Ticket', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  orderId: { type: DataTypes.UUID, allowNull: true, field: 'order_id' },
  ticketTypeId: { type: DataTypes.UUID, allowNull: false, field: 'ticket_type_id' },
  userId: { type: DataTypes.UUID, allowNull: true, field: 'user_id' },
  guestListId: { type: DataTypes.UUID, allowNull: true, field: 'guest_list_id' },
  guestName: { type: DataTypes.STRING(255), field: 'guest_name' },
  guestEmail: { type: DataTypes.STRING(255), field: 'guest_email' },
  guestPhone: { type: DataTypes.STRING(50), field: 'guest_phone' },
  qrCode: { type: DataTypes.STRING(255), unique: true, allowNull: false, field: 'qr_code' },
  status: { type: DataTypes.STRING(50), defaultValue: 'VALID' },
  checkedInAt: { type: DataTypes.DATE, field: 'checked_in_at' },
  checkedInBy: { type: DataTypes.UUID, field: 'checked_in_by' },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'createdAt' },
  updatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'updatedAt' }
}, { tableName: 'tickets', timestamps: false });

// 8. CheckInSync Model
const CheckInSync = sequelize.define('CheckInSync', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  ticketId: { type: DataTypes.UUID, field: 'ticket_id' },
  guestId: { type: DataTypes.UUID, field: 'guest_id' },
  checkerId: { type: DataTypes.UUID, field: 'checker_id' },
  checkedAt: { type: DataTypes.DATE, allowNull: false, field: 'checked_at' },
  syncedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'synced_at' },
  deviceId: { type: DataTypes.STRING(255), field: 'device_id' },
  isSynced: { type: DataTypes.BOOLEAN, defaultValue: true, field: 'is_synced' },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'createdAt' },
  updatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'updatedAt' }
}, { tableName: 'check_in_sync', timestamps: false });

// 9. Notification Model
const Notification = sequelize.define('Notification', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  userId: { type: DataTypes.UUID, allowNull: false, field: 'user_id' },
  type: { type: DataTypes.STRING(50) },
  channel: { type: DataTypes.STRING(50) },
  content: { type: DataTypes.TEXT, allowNull: false },
  status: { type: DataTypes.STRING(50), defaultValue: 'PENDING' },
  sentAt: { type: DataTypes.DATE, field: 'sent_at' },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'createdAt' },
  updatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'updatedAt' }
}, { tableName: 'notifications', timestamps: false });

// 10. EventMetric Model
const EventMetric = sequelize.define('EventMetric', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  concertId: { type: DataTypes.UUID, allowNull: false, field: 'concert_id' },
  metricDate: { type: DataTypes.DATEONLY, allowNull: false, field: 'metric_date' },
  pageViews: { type: DataTypes.INTEGER, defaultValue: 0, field: 'page_views' },
  uniqueVisitors: { type: DataTypes.INTEGER, defaultValue: 0, field: 'unique_visitors' },
  conversionRate: { type: DataTypes.DECIMAL(5, 2), defaultValue: 0, field: 'conversion_rate' },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'created_at' }
}, { tableName: 'event_metrics', timestamps: false });

// CheckerAssignment Model
const CheckerAssignment = sequelize.define('CheckerAssignment', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  checkerId: { type: DataTypes.UUID, allowNull: false, field: 'checker_id' },
  concertId: { type: DataTypes.UUID, allowNull: false, field: 'concert_id' },
  assignedBy: { type: DataTypes.UUID, field: 'assigned_by' },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'created_at' }
}, { tableName: 'checker_assignments', timestamps: false });

// Review Model
const Review = sequelize.define('Review', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  concertId: { type: DataTypes.UUID, allowNull: false, field: 'concert_id' },
  organizerId: { type: DataTypes.UUID, allowNull: false, field: 'organizer_id' },
  userId: { type: DataTypes.UUID, allowNull: false, field: 'user_id' },
  rating: { type: DataTypes.INTEGER, allowNull: false },
  comment: { type: DataTypes.TEXT },
  status: { type: DataTypes.STRING(50), defaultValue: 'PUBLISHED' },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'created_at' }
}, { tableName: 'reviews', timestamps: false });

const Artist = sequelize.define('Artist', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  name: { type: DataTypes.STRING(255), allowNull: false },
  bio: { type: DataTypes.TEXT },
  avatar: { type: DataTypes.STRING(255) },
  pdfUrl: { type: DataTypes.STRING(255), field: 'pdf_url' },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'created_at' },
  updatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'updated_at' }
}, { tableName: 'artists', timestamps: false });

const ConcertArtist = sequelize.define('ConcertArtist', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  concertId: { type: DataTypes.UUID, allowNull: false, field: 'concert_id' },
  artistId: { type: DataTypes.UUID, allowNull: false, field: 'artist_id' },
  createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW, field: 'created_at' }
}, { tableName: 'concert_artists', timestamps: false });


// Add remaining associations
User.hasMany(Concert, { foreignKey: 'createdBy', as: 'createdConcerts' });
Concert.belongsTo(User, { foreignKey: 'createdBy', as: 'creator' });

User.hasMany(Order, { foreignKey: 'userId', as: 'orders' });
Order.belongsTo(User, { foreignKey: 'userId' });

Concert.hasMany(Order, { foreignKey: 'concertId', as: 'orders' });
Order.belongsTo(Concert, { foreignKey: 'concertId' });

Order.hasMany(OrderItem, { foreignKey: 'orderId', as: 'items' });
OrderItem.belongsTo(Order, { foreignKey: 'orderId' });

TicketType.hasMany(OrderItem, { foreignKey: 'ticketTypeId' });
OrderItem.belongsTo(TicketType, { foreignKey: 'ticketTypeId' });

Order.hasMany(Ticket, { foreignKey: 'orderId', as: 'tickets' });
Ticket.belongsTo(Order, { foreignKey: 'orderId' });

TicketType.hasMany(Ticket, { foreignKey: 'ticketTypeId' });
Ticket.belongsTo(TicketType, { foreignKey: 'ticketTypeId' });

Concert.hasMany(GuestList, { foreignKey: 'concertId', as: 'guestList' });
GuestList.belongsTo(Concert, { foreignKey: 'concertId' });

Sponsor.hasMany(GuestList, { foreignKey: 'sponsorId', as: 'guestLists' });
GuestList.belongsTo(Sponsor, { foreignKey: 'sponsorId', as: 'sponsor' });

GuestList.hasMany(Ticket, { foreignKey: 'guestListId', as: 'tickets' });
Ticket.belongsTo(GuestList, { foreignKey: 'guestListId', as: 'guestList' });

User.hasMany(Notification, { foreignKey: 'userId', as: 'notifications' });
Notification.belongsTo(User, { foreignKey: 'userId' });

Concert.hasMany(EventMetric, { foreignKey: 'concertId', as: 'metrics' });
EventMetric.belongsTo(Concert, { foreignKey: 'concertId' });

Ticket.hasOne(CheckInSync, { foreignKey: 'ticketId' });
CheckInSync.belongsTo(Ticket, { foreignKey: 'ticketId' });

GuestList.hasOne(CheckInSync, { foreignKey: 'guestId' });
CheckInSync.belongsTo(GuestList, { foreignKey: 'guestId' });

User.hasMany(CheckInSync, { foreignKey: 'checkerId', as: 'scannedTickets' });
CheckInSync.belongsTo(User, { foreignKey: 'checkerId', as: 'checker' });

Concert.hasMany(CheckerAssignment, { foreignKey: 'concertId', as: 'checkerAssignments' });
CheckerAssignment.belongsTo(Concert, { foreignKey: 'concertId' });

User.hasMany(CheckerAssignment, { foreignKey: 'checkerId', as: 'assignments' });
CheckerAssignment.belongsTo(User, { foreignKey: 'checkerId', as: 'checker' });

User.hasMany(CheckerAssignment, { foreignKey: 'assignedBy', as: 'assignedCheckers' });
CheckerAssignment.belongsTo(User, { foreignKey: 'assignedBy', as: 'assigner' });

Artist.belongsToMany(Concert, { through: ConcertArtist, foreignKey: 'artistId', otherKey: 'concertId', as: 'concerts' });
Concert.belongsToMany(Artist, { through: ConcertArtist, foreignKey: 'concertId', otherKey: 'artistId', as: 'artists' });

Concert.hasMany(Review, { foreignKey: 'concertId', as: 'reviews' });
Review.belongsTo(Concert, { foreignKey: 'concertId' });
User.hasMany(Review, { foreignKey: 'userId', as: 'reviews' });
Review.belongsTo(User, { foreignKey: 'userId', as: 'reviewer' });
User.hasMany(Review, { foreignKey: 'organizerId', as: 'organizerReviews' });
Review.belongsTo(User, { foreignKey: 'organizerId', as: 'organizer' });

const Transaction = require('./transaction.model');
Order.hasMany(Transaction, { foreignKey: 'orderId', as: 'transactions' });
Transaction.belongsTo(Order, { foreignKey: 'orderId' });

module.exports = {
  sequelize,
  User,
  UserProfile,
  UserAddress,
  Venue,
  Genre,
  ConcertGenre,
  Zone,
  Seat,
  Guest,
  Concert,
  TicketType,
  Order,
  OrderItem,
  Ticket,
  Sponsor,
  GuestList,
  CheckInSync,
  Notification,
  EventMetric,
  CheckerAssignment,
  Review,
  Transaction,
  Artist,
  ConcertArtist
};
