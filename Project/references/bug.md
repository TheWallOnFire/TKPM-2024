ticketbox-backend        | Executing (50236528-7b8b-4a36-a754-3fa47962bf0c): COMMIT;
ticketbox-backend        | 📡 [REQ] POST /api/auth/register → 201 (78ms)
ticketbox-backend        | prisma:error
ticketbox-backend        | Invalid `prisma.concerts.findMany()` invocation in
ticketbox-backend        | /app/src/modules/concert/concert.controller.js:333:23
ticketbox-backend        | 
ticketbox-backend        |   330
ticketbox-backend        |   331 const [count, rows] = await Promise.all([
ticketbox-backend        |   332   prisma.concerts.count({ where: whereClause }),
ticketbox-backend        | → 333   prisma.concerts.findMany({
ticketbox-backend        |           where: {
ticketbox-backend        |             status: "PUBLISHED"
ticketbox-backend        |           },
ticketbox-backend        |           include: {
ticketbox-backend        |             ticket_types: {
ticketbox-backend        |               select: {
ticketbox-backend        |                 id: true,
ticketbox-backend        |                 name: true,
ticketbox-backend        |                 price: true,
ticketbox-backend        |                 total_quantity: true,
ticketbox-backend        |                 remaining_quantity: true,
ticketbox-backend        |                 ~~~~~~~~~~~~~~~~~~
ticketbox-backend        |                 zone_id: true,
ticketbox-backend        |                 benefits: true,
ticketbox-backend        |         ?       concert_id?: true,
ticketbox-backend        |         ?       max_per_user?: true,
ticketbox-backend        |         ?       sale_start?: true,
ticketbox-backend        |         ?       sale_end?: true,
ticketbox-backend        |         ?       createdAt?: true,
ticketbox-backend        |         ?       updatedAt?: true,
ticketbox-backend        |         ?       order_items?: true,
ticketbox-backend        |         ?       concerts?: true,
ticketbox-backend        |         ?       tickets?: true,
ticketbox-backend        |         ?       _count?: true
ticketbox-backend        |               }
ticketbox-backend        |             },
ticketbox-backend        |             concert_artists: {
ticketbox-backend        |               include: {
ticketbox-backend        |                 artists: {
ticketbox-backend        |                   select: {
ticketbox-backend        |                     id: true,
ticketbox-backend        |                     name: true,
ticketbox-backend        |                     bio: true,
ticketbox-backend        |                     avatar: true
ticketbox-backend        |                   }
ticketbox-backend        |                 }
ticketbox-backend        |               }
ticketbox-backend        |             }
ticketbox-backend        |           },
ticketbox-backend        |           orderBy: [
ticketbox-backend        |             {
ticketbox-backend        |               event_date: "asc"
ticketbox-backend        |             }
ticketbox-backend        |           ],
ticketbox-backend        |           skip: 0,
ticketbox-backend        |           take: 10
ticketbox-backend        |         })
ticketbox-backend        | 
ticketbox-backend        | Unknown field `remaining_quantity` for select statement on model `ticket_types`. Available options are marked with ?.
ticketbox-backend        | [Concert] List error: PrismaClientValidationError:
ticketbox-backend        | Invalid `prisma.concerts.findMany()` invocation in
ticketbox-backend        | /app/src/modules/concert/concert.controller.js:333:23
ticketbox-backend        | 
ticketbox-backend        |   330
ticketbox-backend        |   331 const [count, rows] = await Promise.all([
ticketbox-backend        |   332   prisma.concerts.count({ where: whereClause }),
ticketbox-backend        | → 333   prisma.concerts.findMany({
ticketbox-backend        |           where: {
ticketbox-backend        |             status: "PUBLISHED"
ticketbox-backend        |           },
ticketbox-backend        |           include: {
ticketbox-backend        |             ticket_types: {
ticketbox-backend        |               select: {
ticketbox-backend        |                 id: true,
ticketbox-backend        |                 name: true,
ticketbox-backend        |                 price: true,
ticketbox-backend        |                 total_quantity: true,
ticketbox-backend        |                 remaining_quantity: true,
ticketbox-backend        |                 ~~~~~~~~~~~~~~~~~~
ticketbox-backend        |                 zone_id: true,
ticketbox-backend        |                 benefits: true,
ticketbox-backend        |         ?       concert_id?: true,
ticketbox-backend        |         ?       max_per_user?: true,
ticketbox-backend        |         ?       sale_start?: true,
ticketbox-backend        |         ?       sale_end?: true,
ticketbox-backend        |         ?       createdAt?: true,
ticketbox-backend        |         ?       updatedAt?: true,
ticketbox-backend        |         ?       order_items?: true,
ticketbox-backend        |         ?       concerts?: true,
ticketbox-backend        |         ?       tickets?: true,
ticketbox-backend        |         ?       _count?: true
ticketbox-backend        |               }
ticketbox-backend        |             },
ticketbox-backend        |             concert_artists: {
ticketbox-backend        |               include: {
ticketbox-backend        |                 artists: {
ticketbox-backend        |                   select: {
ticketbox-backend        |                     id: true,
ticketbox-backend        |                     name: true,
ticketbox-backend        |                     bio: true,
ticketbox-backend        |                     avatar: true
ticketbox-backend        |                   }
ticketbox-backend        |                 }
ticketbox-backend        |               }
ticketbox-backend        |             }
ticketbox-backend        |           },
ticketbox-backend        |           orderBy: [
ticketbox-backend        |             {
ticketbox-backend        |               event_date: "asc"
ticketbox-backend        |             }
ticketbox-backend        |           ],
ticketbox-backend        |           skip: 0,
ticketbox-backend        |           take: 10
ticketbox-backend        |         })
ticketbox-backend        | 
ticketbox-backend        | Unknown field `remaining_quantity` for select statement on model `ticket_types`. Available options are marked with ?.
ticketbox-backend        |     at ar (/app/node_modules/@prisma/client/runtime/client.js:10:1374)
ticketbox-backend        |     at zr.handleRequestError (/app/node_modules/@prisma/client/runtime/client.js:65:7929)
ticketbox-backend        |     at zr.handleAndLogRequestError (/app/node_modules/@prisma/client/runtime/client.js:65:7581)
ticketbox-backend        |     at zr.request (/app/node_modules/@prisma/client/runtime/client.js:65:7288)
ticketbox-backend        |     at process.processTicksAndRejections (node:internal/process/task_queues:103:5)
ticketbox-backend        |     at async a (/app/node_modules/@prisma/client/runtime/client.js:75:6862)
ticketbox-backend        |     at async Promise.all (index 1)
ticketbox-backend        |     at async exports.listConcerts (/app/src/modules/concert/concert.controller.js:331:27) {
ticketbox-backend        |   clientVersion: '7.8.0'
ticketbox-backend        | }
ticketbox-backend        | 📡 [REQ] GET /api/concerts → 500 (211ms)
ticketbox-backend        | prisma:error
ticketbox-backend        | Invalid `prisma.concerts.findMany()` invocation in
ticketbox-backend        | /app/src/modules/concert/concert.controller.js:333:23
ticketbox-backend        | 
ticketbox-backend        |   330
ticketbox-backend        |   331 const [count, rows] = await Promise.all([
ticketbox-backend        |   332   prisma.concerts.count({ where: whereClause }),
ticketbox-backend        | → 333   prisma.concerts.findMany({
ticketbox-backend        |           where: {
ticketbox-backend        |             status: "PUBLISHED"
ticketbox-backend        |           },
ticketbox-backend        |           include: {
ticketbox-backend        |             ticket_types: {
ticketbox-backend        |               select: {
ticketbox-backend        |                 id: true,
ticketbox-backend        |                 name: true,
ticketbox-backend        |                 price: true,
ticketbox-backend        |                 total_quantity: true,
ticketbox-backend        |                 remaining_quantity: true,
ticketbox-backend        |                 ~~~~~~~~~~~~~~~~~~
ticketbox-backend        |                 zone_id: true,
ticketbox-backend        |                 benefits: true,
ticketbox-backend        |         ?       concert_id?: true,
ticketbox-backend        |         ?       max_per_user?: true,
ticketbox-backend        |         ?       sale_start?: true,
ticketbox-backend        |         ?       sale_end?: true,
ticketbox-backend        |         ?       createdAt?: true,
ticketbox-backend        |         ?       updatedAt?: true,
ticketbox-backend        |         ?       order_items?: true,
ticketbox-backend        |         ?       concerts?: true,
ticketbox-backend        |         ?       tickets?: true,
ticketbox-backend        |         ?       _count?: true
ticketbox-backend        |               }
ticketbox-backend        |             },
ticketbox-backend        |             concert_artists: {
ticketbox-backend        |               include: {
ticketbox-backend        |                 artists: {
ticketbox-backend        |                   select: {
ticketbox-backend        |                     id: true,
ticketbox-backend        |                     name: true,
ticketbox-backend        |                     bio: true,
ticketbox-backend        |                     avatar: true
ticketbox-backend        |                   }
ticketbox-backend        |                 }
ticketbox-backend        |               }
ticketbox-backend        |             }
ticketbox-backend        |           },
ticketbox-backend        |           orderBy: [
ticketbox-backend        |             {
ticketbox-backend        |               event_date: "asc"
ticketbox-backend        |             }
ticketbox-backend        |           ],
ticketbox-backend        |           skip: 0,
ticketbox-backend        |           take: 50
ticketbox-backend        |         })
ticketbox-backend        | 
ticketbox-backend        | Unknown field `remaining_quantity` for select statement on model `ticket_types`. Available options are marked with ?.
ticketbox-backend        | [Concert] List error: PrismaClientValidationError:
ticketbox-backend        | Invalid `prisma.concerts.findMany()` invocation in
ticketbox-backend        | /app/src/modules/concert/concert.controller.js:333:23
ticketbox-backend        | 
ticketbox-backend        |   330
ticketbox-backend        |   331 const [count, rows] = await Promise.all([
ticketbox-backend        |   332   prisma.concerts.count({ where: whereClause }),
ticketbox-backend        | → 333   prisma.concerts.findMany({
ticketbox-backend        |           where: {
ticketbox-backend        |             status: "PUBLISHED"
ticketbox-backend        |           },
ticketbox-backend        |           include: {
ticketbox-backend        |             ticket_types: {
ticketbox-backend        |               select: {
ticketbox-backend        |                 id: true,
ticketbox-backend        |                 name: true,
ticketbox-backend        |                 price: true,
ticketbox-backend        |                 total_quantity: true,
ticketbox-backend        |                 remaining_quantity: true,
ticketbox-backend        |                 ~~~~~~~~~~~~~~~~~~
ticketbox-backend        |                 zone_id: true,
ticketbox-backend        |                 benefits: true,
ticketbox-backend        |         ?       concert_id?: true,
ticketbox-backend        |         ?       max_per_user?: true,
ticketbox-backend        |         ?       sale_start?: true,
ticketbox-backend        |         ?       sale_end?: true,
ticketbox-backend        |         ?       createdAt?: true,
ticketbox-backend        |         ?       updatedAt?: true,
ticketbox-backend        |         ?       order_items?: true,
ticketbox-backend        |         ?       concerts?: true,
ticketbox-backend        |         ?       tickets?: true,
ticketbox-backend        |         ?       _count?: true
ticketbox-backend        |               }
ticketbox-backend        |             },
ticketbox-backend        |             concert_artists: {
ticketbox-backend        |               include: {
ticketbox-backend        |                 artists: {
ticketbox-backend        |                   select: {
ticketbox-backend        |                     id: true,
ticketbox-backend        |                     name: true,
ticketbox-backend        |                     bio: true,
ticketbox-backend        |                     avatar: true
ticketbox-backend        |                   }
ticketbox-backend        |                 }
ticketbox-backend        |               }
ticketbox-backend        |             }
ticketbox-backend        |           },
ticketbox-backend        |           orderBy: [
ticketbox-backend        |             {
ticketbox-backend        |               event_date: "asc"
ticketbox-backend        |             }
ticketbox-backend        |           ],
ticketbox-backend        |           skip: 0,
ticketbox-backend        |           take: 50
ticketbox-backend        |         })
ticketbox-backend        | 
ticketbox-backend        | Unknown field `remaining_quantity` for select statement on model `ticket_types`. Available options are marked with ?.
ticketbox-backend        |     at ar (/app/node_modules/@prisma/client/runtime/client.js:10:1374)
ticketbox-backend        |     at zr.handleRequestError (/app/node_modules/@prisma/client/runtime/client.js:65:7929)
ticketbox-backend        |     at zr.handleAndLogRequestError (/app/node_modules/@prisma/client/runtime/client.js:65:7581)
ticketbox-backend        |     at zr.request (/app/node_modules/@prisma/client/runtime/client.js:65:7288)
ticketbox-backend        |     at process.processTicksAndRejections (node:internal/process/task_queues:103:5)
ticketbox-backend        |     at async a (/app/node_modules/@prisma/client/runtime/client.js:75:6862)
ticketbox-backend        |     at async Promise.all (index 1)
ticketbox-backend        |     at async exports.listConcerts (/app/src/modules/concert/concert.controller.js:331:27) {
ticketbox-backend        |   clientVersion: '7.8.0'
ticketbox-backend        | }
ticketbox-backend        | 📡 [REQ] GET /api/concerts?limit=50&sortBy=eventDate&sortOrder=ASC → 500 (3ms)
ticketbox-health-logger  | 📡 [REQ] GET /health → 200
ticketbox-health-logger  | 📡 [REQ] GET /health → 200
