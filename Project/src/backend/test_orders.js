const API_URL = 'http://localhost:5000/api';

async function request(method, path, body, token = '') {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error('HTTP Error ' + res.status);
    err.response = { status: res.status, data };
    throw err;
  }
  return { data };
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function runTests() {
  console.log('=== BẮT ĐẦU TEST SCRIPT ===');

  let token = '';

  try {
    const loginRes = await request('POST', '/auth/login', {
      email: 'tuongmanhhuynh5002physic@gmail.com',
      password: 'Password@2024'
    });
    token = loginRes.data.token;
  } catch (err) { }

  const concertsRes = await request('GET', '/concerts?limit=3&concertStatus=FUTURE', null, token);
  let concerts = [];
  if (Array.isArray(concertsRes.data)) concerts = concertsRes.data;
  else if (Array.isArray(concertsRes.data?.data)) concerts = concertsRes.data.data;
  else if (Array.isArray(concertsRes.data?.concerts)) concerts = concertsRes.data.concerts;
  
  const c1res = await request('GET', `/concerts/${concerts[0].id}`, null, token);
  const c1 = c1res.data.concert || c1res.data.data || c1res.data;
  const c2res = await request('GET', `/concerts/${concerts[1].id}`, null, token);
  const c2 = c2res.data.concert || c2res.data.data || c2res.data;
  const c3res = await request('GET', `/concerts/${concerts[2].id}`, null, token);
  const c3 = c3res.data.concert || c3res.data.data || c3res.data;

  // Function helper để tạo Order
  const createOrder = async (testName, concertId, items) => {
    try {
      console.log(`\n▶️ TEST: ${testName}`);
      const res = await request('POST', '/orders', {
        concertId,
        idempotencyKey: 'test-' + Date.now() + '-' + Math.random().toString(36).substring(7),
        customerInfo: { fullName: 'Tường Mạnh Huynh', email: 'tuongmanhhuynh5002physic@gmail.com', phone: '0901234567' },
        items
      }, token);
      console.log(`✅ Thành công! Order ID: ${res.data.id} - Tổng tiền: ${res.data.totalAmount}`);
    } catch (err) {
      console.error(`❌ Thất bại!`, err.response?.data || err.message);
    }
    // Rate limit delay: at least 2-3 seconds between orders to bypass "thao tác quá nhanh"
    await sleep(3500); 
  };

  // Test 1: mua 1 vé của 1 concert
  await createOrder('Mua 1 vé của 1 concert', c1.id, [
    { ticketTypeId: c1.ticketTypes[0].id, quantity: 1 }
  ]);

  // Test 2: mua 2 vé khác loại của 1 concert
  await createOrder('Mua 2 vé khác loại của 1 concert', c1.id, [
    { ticketTypeId: c1.ticketTypes[0].id, quantity: 1 },
    { ticketTypeId: c1.ticketTypes[1].id, quantity: 1 }
  ]);

  // Test 3: mua 2 vé cùng loại của 1 concert
  await createOrder('Mua 2 vé cùng loại của 1 concert', c1.id, [
    { ticketTypeId: c1.ticketTypes[0].id, quantity: 2 }
  ]);

  // Test 4: mua 2 vé loại CAT1 và 2 vé loại CAT2 của 1 concert
  const cat1 = c1.ticketTypes.find(t => t.name.includes('CAT1') || t.zoneId === 'CAT1') || c1.ticketTypes[0];
  const cat2 = c1.ticketTypes.find(t => t.name.includes('CAT2') || t.zoneId === 'CAT2') || c1.ticketTypes[1];
  await createOrder('Mua 2 vé loại CAT1 và 2 vé loại CAT2 của 1 concert', c1.id, [
    { ticketTypeId: cat1.id, quantity: 2 },
    { ticketTypeId: cat2.id, quantity: 2 }
  ]);

  // Test 5: mua 2 vé khác nhau của 2 concert
  console.log('\n▶️ TEST: Mua 2 vé khác nhau của 2 concert (Tạo 2 Order)');
  await createOrder('Đơn 1 (Concert 1)', c1.id, [{ ticketTypeId: c1.ticketTypes[0].id, quantity: 1 }]);
  await createOrder('Đơn 2 (Concert 2)', c2.id, [{ ticketTypeId: c2.ticketTypes[0].id, quantity: 1 }]);

  // Test 6: mua 6 vé khác nhau của 3 concert
  console.log('\n▶️ TEST: Mua 6 vé khác nhau của 3 concert (Tạo 3 Order)');
  await createOrder('Đơn 1 (Concert 1 - 2 vé)', c1.id, [
    { ticketTypeId: c1.ticketTypes[0].id, quantity: 1 },
    { ticketTypeId: c1.ticketTypes[1].id, quantity: 1 }
  ]);
  await createOrder('Đơn 2 (Concert 2 - 2 vé)', c2.id, [
    { ticketTypeId: c2.ticketTypes[0].id, quantity: 1 },
    { ticketTypeId: c2.ticketTypes[1].id, quantity: 1 }
  ]);
  await createOrder('Đơn 3 (Concert 3 - 2 vé)', c3.id, [
    { ticketTypeId: c3.ticketTypes[0].id, quantity: 1 },
    { ticketTypeId: c3.ticketTypes[1].id, quantity: 1 }
  ]);

  console.log('\n=== HOÀN TẤT TEST SCRIPT ===');
}

runTests();
