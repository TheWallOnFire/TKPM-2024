erDiagram
    USERS {
        UUID id PK
        VARCHAR email
        VARCHAR password_hash
        VARCHAR full_name
        VARCHAR phone
        TEXT address
        VARCHAR role
        TEXT avatar
        VARCHAR facebook_link
        VARCHAR x_link
        TEXT bio
        TIMESTAMP created_at
        TIMESTAMP updatedAt
    }
    CONCERTS {
        UUID id PK
        VARCHAR title
        TEXT description
        VARCHAR artist_name
        TEXT artist_bio
        VARCHAR venue
        TEXT address
        TIMESTAMP event_date
        TIMESTAMP doors_open
        VARCHAR cover_image
        TEXT seat_map_svg
        VARCHAR status
        TIMESTAMP sale_start_date
        UUID created_by FK
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    TICKET_TYPES {
        UUID id PK
        UUID concert_id FK
        VARCHAR name
        DECIMAL price
        INTEGER total_quantity
        INTEGER remaining_quantity
        INTEGER max_per_user
        TIMESTAMP sale_start
        TIMESTAMP sale_end
        VARCHAR zone_id
        TIMESTAMP createdAt
        TIMESTAMP updatedAt
    }
    ORDERS {
        UUID id PK
        UUID user_id FK
        UUID concert_id FK
        DECIMAL total_amount
        VARCHAR status
        VARCHAR idempotency_key
        VARCHAR payment_method
        VARCHAR payment_ref
        TIMESTAMP created_at
        TIMESTAMP paid_at
        TIMESTAMP updatedAt
    }
    ORDER_ITEMS {
        UUID id PK
        UUID order_id FK
        UUID ticket_type_id FK
        INTEGER quantity
        DECIMAL unit_price
        TIMESTAMP createdAt
        TIMESTAMP updatedAt
    }
    TICKETS {
        UUID id PK
        UUID order_id FK
        UUID ticket_type_id FK
        UUID user_id FK
        VARCHAR qr_code
        VARCHAR status
        TIMESTAMP checked_in_at
        UUID checked_in_by FK
        TIMESTAMP createdAt
        TIMESTAMP updatedAt
    }
    GUEST_LIST {
        UUID id PK
        UUID concert_id FK
        VARCHAR guest_name
        VARCHAR guest_email
        VARCHAR guest_phone
        VARCHAR sponsor_name
        VARCHAR zone
        VARCHAR status
        VARCHAR csv_batch_id
        TIMESTAMP imported_at
        TIMESTAMP createdAt
        TIMESTAMP updatedAt
    }
    CHECK_IN_SYNC {
        UUID id PK
        UUID ticket_id FK
        UUID guest_id FK
        UUID checker_id FK
        TIMESTAMP checked_at
        TIMESTAMP synced_at
        VARCHAR device_id
        BOOLEAN is_synced
        TIMESTAMP createdAt
        TIMESTAMP updatedAt
    }
    NOTIFICATIONS {
        UUID id PK
        UUID user_id FK
        VARCHAR type
        VARCHAR channel
        TEXT content
        VARCHAR status
        TIMESTAMP sent_at
        TIMESTAMP createdAt
        TIMESTAMP updatedAt
    }

    USERS ||--o{ ORDERS : "places"
    USERS ||--o{ TICKETS : "owns"
    USERS ||--o{ NOTIFICATIONS : "receives"
    CONCERTS ||--o{ TICKET_TYPES : "has"
    CONCERTS ||--o{ GUEST_LIST : "has"
    CONCERTS ||--o{ ORDERS : "has"
    TICKET_TYPES ||--o{ ORDER_ITEMS : "included in"
    TICKET_TYPES ||--o{ TICKETS : "issued as"
    ORDERS ||--o{ ORDER_ITEMS : "contains"
    ORDERS ||--o{ TICKETS : "generates"
    ORDER_ITEMS ||--o{ TICKETS : "relates to"
    TICKETS ||--o{ CHECK_IN_SYNC : "checked in via"
    GUEST_LIST ||--o{ CHECK_IN_SYNC : "linked to"