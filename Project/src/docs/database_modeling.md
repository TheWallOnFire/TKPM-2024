# Modeling Database

## Conceptual ER Diagram

```mermaid
erDiagram
    %% Core Entities
    users ||--o| user_profiles : "has"
    users ||--o{ user_addresses : "has"
    users ||--o{ orders : "places"
    users ||--o{ reviews : "writes"
    users ||--o{ notifications : "receives"

    %% Concerts & Venue
    venues ||--o{ concerts : "hosts"
    venues ||--o{ zones : "contains"
    zones ||--o{ seats : "has"

    concerts ||--o{ ticket_types : "offers"
    concerts ||--o{ reviews : "receives"
    concerts ||--o{ event_metrics : "tracked_by"

    %% Many-to-Many Mappings for Concerts
    concerts ||--o{ concert_artists : "features"
    artists ||--o{ concert_artists : "performs_in"

    concerts ||--o{ concert_genres : "classified_as"
    genres ||--o{ concert_genres : "belongs_to"

    %% Ordering & Tickets
    orders ||--o{ order_items : "contains"
    orders ||--|| transactions : "paid_via"
    
    order_items }|--|| ticket_types : "specifies"
    order_items ||--o{ tickets : "generates"
    
    tickets }|--|| ticket_types : "is_of_type"
    tickets ||--o{ check_in_sync : "tracked_by"

    %% Check-in & Guest List
    concerts ||--o{ checker_assignments : "assigns"
    users ||--o{ checker_assignments : "works_as"
    
    concerts ||--o{ guest_list : "has"
    guests ||--o{ guest_list : "included_in"
```