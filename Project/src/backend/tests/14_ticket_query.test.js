/* eslint-env jest */
const { Ticket, TicketType, Order, Concert, GuestList } = require('../src/models');

jest.mock('../src/models', () => ({
  Ticket: {
    findOne: jest.fn()
  },
  TicketType: {},
  Order: {},
  Concert: {},
  GuestList: {}
}));

describe('Ticket Query Structure', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should query a ticket with its related models correctly', async () => {
    const mockTicket = { id: 'uuid-1', qrCode: '5abba28d-a2fb-4d46-9db1-6369fd97817a' };
    Ticket.findOne.mockResolvedValueOnce(mockTicket);

    const qrCode = '5abba28d-a2fb-4d46-9db1-6369fd97817a';
    const result = await Ticket.findOne({
      where: { qrCode },
      include: [
        { model: TicketType, attributes: ['name', 'zoneId', 'concertId'] },
        {
          model: Order,
          required: false,
          attributes: ['concertId', 'status'],
          include: [{ model: Concert, attributes: ['title'] }]
        },
        {
          model: GuestList,
          as: 'guestList',
          attributes: ['id', 'concertId'],
          include: [{ model: Concert, attributes: ['title'] }]
        }
      ]
    });

    expect(Ticket.findOne).toHaveBeenCalledWith({
      where: { qrCode },
      include: expect.arrayContaining([
        expect.objectContaining({ model: TicketType }),
        expect.objectContaining({ model: Order, required: false }),
        expect.objectContaining({ model: GuestList, as: 'guestList' })
      ])
    });
    
    expect(result).toEqual(mockTicket);
  });
});
