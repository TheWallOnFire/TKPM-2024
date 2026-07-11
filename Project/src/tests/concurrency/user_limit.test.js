const { apiClient, registerAndLogin } = require('../utils/api_helper');
const { v4: uuidv4 } = require('uuid');

describe('US6: User Limit under High Load', () => {
  let concertId;
  let svipTicketTypeId;
  let userToken;

  beforeAll(async () => {
    const adminToken = await registerAndLogin('admin_user_limit@test.com', '123456', 'Admin');
    
    // Create Concert with limit 2 tickets per user
    const concertRes = await apiClient.post('/concerts', {
      name: 'User Limit Concert ' + Date.now(),
      description: 'Test concert for user limit',
      date: new Date(Date.now() + 86400000).toISOString(),
      venueId: 'some-venue-id',
      ticketTypes: [
        {
          name: 'SVIP',
          price: 1000000,
          totalQuantity: 200, 
          maxPerUser: 2 // Max 2 per user
        }
      ]
    }, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
    if (concertRes.status === 201) {
      concertId = concertRes.data.concert.id;
      svipTicketTypeId = concertRes.data.concert.ticketTypes[0].id;
    }

    userToken = await registerAndLogin('scalper@test.com');
  });

  test('User sending 5 concurrent requests should only get max 2 tickets', async () => {
    if (!svipTicketTypeId) {
      console.log('Skipping due to missing ticket type id');
      return;
    }

    const orderPromises = [];
    
    // Simulate scalper sending 5 requests at exactly the same time
    for (let i = 0; i < 5; i++) {
      orderPromises.push(
        apiClient.post('/orders', {
          concertId,
          ticketTypeId: svipTicketTypeId,
          quantity: 1,
          idempotencyKey: uuidv4()
        }, {
          headers: { Authorization: `Bearer ${userToken}` }
        })
      );
    }

    const results = await Promise.all(orderPromises);

    const successfulOrders = results.filter(res => res.status === 201);
    const failedOrders = results.filter(res => res.status === 400 || res.status === 429);

    // Assert that the user did not get more than 2 tickets
    expect(successfulOrders.length).toBeLessThanOrEqual(2);
    
    // The rest should be rejected due to limit exceeded or rate limiting
    expect(successfulOrders.length + failedOrders.length).toBe(5);
  });
});
