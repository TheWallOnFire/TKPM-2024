const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

// 1. User Model
const User = sequelize.define('User', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  email: {
    type: DataTypes.STRING(255),
    unique: true,
    allowNull: false
  },
  passwordHash: {
    type: DataTypes.STRING(255),
    allowNull: false,
    field: 'password_hash'
  },
  fullName: {
    type: DataTypes.STRING(255),
    allowNull: false,
    field: 'full_name'
  },
  phone: {
    type: DataTypes.STRING(50)
  },
  address: {
    type: DataTypes.TEXT
  },
  role: {
    type: DataTypes.STRING(50),
    defaultValue: 'AUDIENCE'
  },
  avatar: {
    type: DataTypes.STRING(255)
  },
  facebookLink: {
    type: DataTypes.STRING(255),
    field: 'facebook_link'
  },
  xLink: {
    type: DataTypes.STRING(255),
    field: 'x_link'
  },
  bio: {
    type: DataTypes.TEXT
  },
  status: {
    type: DataTypes.STRING(50),
    defaultValue: 'ACTIVE'
  },
  lastActivityAt: {
    type: DataTypes.DATE,
    field: 'last_activity_at'
  },
  isVerified: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'is_verified'
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'created_at'
  }
}, {
  tableName: 'users'
});

// 2. Concert Model
const Concert = sequelize.define('Concert', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  title: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  description: {
    type: DataTypes.TEXT
  },
  venue: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  address: {
    type: DataTypes.TEXT
  },
  eventDate: {
    type: DataTypes.DATE,
    allowNull: false,
    field: 'event_date'
  },
  doorsOpen: {
    type: DataTypes.DATE,
    field: 'doors_open'
  },
  coverImage: {
    type: DataTypes.STRING(255),
    field: 'cover_image'
  },
  seatMapSvg: {
    type: DataTypes.TEXT,
    field: 'seat_map_svg'
  },
  seatMapConfig: {
    type: DataTypes.JSONB,
    field: 'seat_map_config'
  },
  status: {
    type: DataTypes.STRING(50),
    defaultValue: 'DRAFT'
  },
  saleStartDate: {
    type: DataTypes.DATE,
    allowNull: false,
    field: 'sale_start_date'
  },
  saleEndDate: {
    type: DataTypes.DATE,
    field: 'sale_end_date'
  },
  genres: {
    type: DataTypes.ARRAY(DataTypes.STRING),
    defaultValue: []
  },
  endTime: {
    type: DataTypes.DATE,
    field: 'end_time'
  },
  minPrice: {
    type: DataTypes.DECIMAL(12, 2),
    field: 'min_price'
  },
  maxPrice: {
    type: DataTypes.DECIMAL(12, 2),
    field: 'max_price'
  },
  totalTickets: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    field: 'total_tickets'
  },
  availableTickets: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    field: 'available_tickets'
  },
  createdBy: {
    type: DataTypes.UUID,
    field: 'created_by'
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'created_at'
  },
  updatedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'updated_at'
  }
}, {
  tableName: 'concerts'
});

// 3. TicketType Model
const TicketType = sequelize.define('TicketType', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  concertId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'concert_id'
  },
  name: {
    type: DataTypes.STRING(50),
    allowNull: false
  },
  price: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false
  },
  totalQuantity: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'total_quantity'
  },
  remainingQuantity: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'remaining_quantity'
  },
  maxPerUser: {
    type: DataTypes.INTEGER,
    defaultValue: 4,
    field: 'max_per_user'
  },
  saleStart: {
    type: DataTypes.DATE,
    field: 'sale_start'
  },
  saleEnd: {
    type: DataTypes.DATE,
    field: 'sale_end'
  },
  zoneId: {
    type: DataTypes.STRING(50),
    allowNull: false,
    field: 'zone_id'
  },
  benefits: {
    type: DataTypes.TEXT
  }
}, {
  tableName: 'ticket_types'
});

// 4. Order Model
const Order = sequelize.define('Order', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: true,
    field: 'user_id'
  },
  guestName: {
    type: DataTypes.STRING(255),
    field: 'guest_name'
  },
  guestEmail: {
    type: DataTypes.STRING(255),
    field: 'guest_email'
  },
  guestPhone: {
    type: DataTypes.STRING(50),
    field: 'guest_phone'
  },
  guestFacebook: {
    type: DataTypes.STRING(255),
    field: 'guest_facebook'
  },
  concertId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'concert_id'
  },
  totalAmount: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    field: 'total_amount'
  },
  status: {
    type: DataTypes.STRING(50),
    defaultValue: 'PENDING'
  },
  idempotencyKey: {
    type: DataTypes.STRING(255),
    unique: true,
    field: 'idempotency_key'
  },
  paymentMethod: {
    type: DataTypes.STRING(50),
    field: 'payment_method'
  },
  paymentRef: {
    type: DataTypes.STRING(255),
    field: 'payment_ref'
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'created_at'
  },
  paidAt: {
    type: DataTypes.DATE,
    field: 'paid_at'
  }
}, {
  tableName: 'orders'
});

// 5. OrderItem Model
const OrderItem = sequelize.define('OrderItem', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  orderId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'order_id'
  },
  ticketTypeId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'ticket_type_id'
  },
  quantity: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  unitPrice: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    field: 'unit_price'
  }
}, {
  tableName: 'order_items'
});

// 6. Ticket Model
const Ticket = sequelize.define('Ticket', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  orderId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'order_id'
  },
  ticketTypeId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'ticket_type_id'
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: true,
    field: 'user_id'
  },
  qrCode: {
    type: DataTypes.STRING(255),
    unique: true,
    allowNull: false,
    field: 'qr_code'
  },
  status: {
    type: DataTypes.STRING(50),
    defaultValue: 'UNUSED'
  },
  checkedInAt: {
    type: DataTypes.DATE,
    field: 'checked_in_at'
  },
  checkedInBy: {
    type: DataTypes.UUID,
    field: 'checked_in_by'
  }
}, {
  tableName: 'tickets'
});

// 7. GuestList Model
const GuestList = sequelize.define('GuestList', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  concertId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'concert_id'
  },
  guestName: {
    type: DataTypes.STRING(255),
    allowNull: false,
    field: 'guest_name'
  },
  guestEmail: {
    type: DataTypes.STRING(255),
    field: 'guest_email'
  },
  guestPhone: {
    type: DataTypes.STRING(50),
    field: 'guest_phone'
  },
  sponsorName: {
    type: DataTypes.STRING(255),
    field: 'sponsor_name'
  },
  zone: {
    type: DataTypes.STRING(50),
    defaultValue: 'VIP'
  },
  status: {
    type: DataTypes.STRING(50),
    defaultValue: 'PENDING'
  },
  csvBatchId: {
    type: DataTypes.STRING(255),
    field: 'csv_batch_id'
  },
  importedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'imported_at'
  }
}, {
  tableName: 'guest_list'
});

// 8. CheckInSync Model
const CheckInSync = sequelize.define('CheckInSync', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  ticketId: {
    type: DataTypes.UUID,
    field: 'ticket_id'
  },
  guestId: {
    type: DataTypes.UUID,
    field: 'guest_id'
  },
  checkerId: {
    type: DataTypes.UUID,
    field: 'checker_id'
  },
  checkedAt: {
    type: DataTypes.DATE,
    allowNull: false,
    field: 'checked_at'
  },
  syncedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'synced_at'
  },
  deviceId: {
    type: DataTypes.STRING(255),
    field: 'device_id'
  },
  isSynced: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    field: 'is_synced'
  }
}, {
  tableName: 'check_in_sync'
});

// 9. Notification Model
const Notification = sequelize.define('Notification', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'user_id'
  },
  type: {
    type: DataTypes.STRING(50)
  },
  channel: {
    type: DataTypes.STRING(50)
  },
  content: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  status: {
    type: DataTypes.STRING(50),
    defaultValue: 'PENDING'
  },
  sentAt: {
    type: DataTypes.DATE,
    field: 'sent_at'
  }
}, {
  tableName: 'notifications'
});

// 10. EventMetric Model
const EventMetric = sequelize.define('EventMetric', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  concertId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'concert_id'
  },
  metricDate: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    field: 'metric_date'
  },
  pageViews: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    field: 'page_views'
  },
  uniqueVisitors: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    field: 'unique_visitors'
  },
  conversionRate: {
    type: DataTypes.DECIMAL(5, 2),
    defaultValue: 0,
    field: 'conversion_rate'
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'created_at'
  }
}, {
  tableName: 'event_metrics',
  timestamps: false
});

const CheckerAssignment = sequelize.define('CheckerAssignment', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  checkerId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'checker_id'
  },
  concertId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'concert_id'
  },
  assignedBy: {
    type: DataTypes.UUID,
    field: 'assigned_by'
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'created_at'
  }
}, {
  tableName: 'checker_assignments',
  timestamps: false
});

const Review = sequelize.define('Review', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  concertId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'concert_id'
  },
  organizerId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'organizer_id'
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'user_id'
  },
  rating: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  comment: {
    type: DataTypes.TEXT
  },
  status: {
    type: DataTypes.STRING(50),
    defaultValue: 'PUBLISHED'
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'created_at'
  }
}, {
  tableName: 'reviews',
  timestamps: false
});

const Artist = sequelize.define('Artist', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  name: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  bio: {
    type: DataTypes.TEXT
  },
  avatar: {
    type: DataTypes.STRING(255)
  },
  pdfUrl: {
    type: DataTypes.STRING(255),
    field: 'pdf_url'
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'created_at'
  },
  updatedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'updated_at'
  }
}, {
  tableName: 'artists'
});

const ConcertArtist = sequelize.define('ConcertArtist', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  concertId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'concert_id'
  },
  artistId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'artist_id'
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'created_at'
  }
}, {
  tableName: 'concert_artists',
  timestamps: false
});

// Associations
User.hasMany(Concert, { foreignKey: 'createdBy' });
Concert.belongsTo(User, { foreignKey: 'createdBy', as: 'creator' });

Concert.belongsToMany(Artist, { through: ConcertArtist, foreignKey: 'concertId', as: 'artists' });
Artist.belongsToMany(Concert, { through: ConcertArtist, foreignKey: 'artistId', as: 'concerts' });

Concert.hasMany(TicketType, { foreignKey: 'concertId', as: 'ticketTypes' });
TicketType.belongsTo(Concert, { foreignKey: 'concertId' });

User.hasMany(Order, { foreignKey: 'userId' });
Order.belongsTo(User, { foreignKey: 'userId' });

Concert.hasMany(Order, { foreignKey: 'concertId' });
Order.belongsTo(Concert, { foreignKey: 'concertId' });

Order.hasMany(OrderItem, { foreignKey: 'orderId', as: 'items' });
OrderItem.belongsTo(Order, { foreignKey: 'orderId' });

TicketType.hasMany(OrderItem, { foreignKey: 'ticketTypeId' });
OrderItem.belongsTo(TicketType, { foreignKey: 'ticketTypeId' });

Order.hasMany(Ticket, { foreignKey: 'orderId' });
Ticket.belongsTo(Order, { foreignKey: 'orderId' });

TicketType.hasMany(Ticket, { foreignKey: 'ticketTypeId' });
Ticket.belongsTo(TicketType, { foreignKey: 'ticketTypeId' });

User.hasMany(Ticket, { foreignKey: 'userId' });
Ticket.belongsTo(User, { foreignKey: 'userId' });

Ticket.belongsTo(User, { foreignKey: 'checkedInBy', as: 'checker' });

Concert.hasMany(GuestList, { foreignKey: 'concertId' });
GuestList.belongsTo(Concert, { foreignKey: 'concertId' });

Ticket.hasOne(CheckInSync, { foreignKey: 'ticketId' });
CheckInSync.belongsTo(Ticket, { foreignKey: 'ticketId' });

GuestList.hasOne(CheckInSync, { foreignKey: 'guestId' });
CheckInSync.belongsTo(GuestList, { foreignKey: 'guestId' });

User.hasMany(CheckInSync, { foreignKey: 'checkerId' });
CheckInSync.belongsTo(User, { foreignKey: 'checkerId', as: 'checker' });

User.hasMany(Notification, { foreignKey: 'userId' });
Notification.belongsTo(User, { foreignKey: 'userId' });

Concert.hasMany(EventMetric, { foreignKey: 'concertId', as: 'metrics' });
EventMetric.belongsTo(Concert, { foreignKey: 'concertId' });

User.hasMany(CheckerAssignment, { foreignKey: 'checkerId', as: 'checkerAssignments' });
CheckerAssignment.belongsTo(User, { foreignKey: 'checkerId', as: 'checker' });
Concert.hasMany(CheckerAssignment, { foreignKey: 'concertId', as: 'checkerAssignments' });
CheckerAssignment.belongsTo(Concert, { foreignKey: 'concertId' });
User.hasMany(CheckerAssignment, { foreignKey: 'assignedBy', as: 'createdCheckerAssignments' });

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
  Concert,
  TicketType,
  Order,
  OrderItem,
  Ticket,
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

