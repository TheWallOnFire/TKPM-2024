# Ticket design




- Ticket generation
    - Using UUID v4 on
    - 

- Ofline Scan
    - Checker does "Online/Offline" scanning — offline implies local caching and a sync step later. You'll need conflict resolution for double check-ins (two devices scanning the same ticket while offline) and a way to reconcile scan timestamps on reconnect.
        - PWA will scan ticket and save it to local storage, then sync to server when have network.
        