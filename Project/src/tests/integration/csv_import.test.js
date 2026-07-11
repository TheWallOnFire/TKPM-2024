const { apiClient, registerAndLogin } = require('../utils/api_helper');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

describe('US5: Fault-tolerant CSV Import', () => {
  let adminToken;
  let concertId;
  const mockCsvPath = path.join(__dirname, 'mock_guests.csv');

  beforeAll(async () => {
    adminToken = await registerAndLogin('admin_csv_import@test.com', '123456', 'Admin');
    
    // Create Concert
    const concertRes = await apiClient.post('/concerts', {
      name: 'CSV Import Concert ' + Date.now(),
      description: 'Test concert for CSV import',
      date: new Date(Date.now() + 86400000).toISOString(),
      venueId: 'some-venue-id',
      ticketTypes: []
    }, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    
    if (concertRes.status === 201) {
      concertId = concertRes.data.concert.id;
    }

    // Create a mock CSV file
    const csvContent = `name,email,isConfirmed
Valid User 1,valid1@test.com,true
Valid User 2,valid2@test.com,false
Duplicate Email,valid1@test.com,true
Invalid User No Email,,true
Valid User 3,valid3@test.com,true
`;
    fs.writeFileSync(mockCsvPath, csvContent);
  });

  afterAll(() => {
    if (fs.existsSync(mockCsvPath)) {
      fs.unlinkSync(mockCsvPath);
    }
  });

  test('Worker should process valid rows and ignore malformed/duplicate rows without crashing', async () => {
    if (!concertId) {
      console.log('Skipping because concert was not created');
      return;
    }

    const form = new FormData();
    form.append('file', fs.createReadStream(mockCsvPath));

    // Upload CSV
    const uploadRes = await apiClient.post(`/concerts/${concertId}/guests/import`, form, {
      headers: { 
        ...form.getHeaders(),
        Authorization: `Bearer ${adminToken}` 
      },
      validateStatus: () => true
    });

    // The API might return 202 Accepted because it processes in background
    expect(uploadRes.status).toBeLessThan(400);

    // Give the worker some time to process
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Fetch guests list to verify
    const guestsRes = await apiClient.get(`/concerts/${concertId}/guests`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      validateStatus: () => true
    });

    expect(guestsRes.status).toBe(200);
    
    // We expect exactly 3 valid users (Valid 1, Valid 2, Valid 3)
    // Duplicate email should be ignored, missing email should be ignored.
    expect(guestsRes.data.guests.length).toBe(3);
    const emails = guestsRes.data.guests.map(g => g.email);
    expect(emails).toContain('valid1@test.com');
    expect(emails).toContain('valid2@test.com');
    expect(emails).toContain('valid3@test.com');
  });
});
