/**
 * Concert DTOs
 */

class ConcertDTO {
  static toListResponse(r) {
    if (!r) return null;
    
    // Support both Prisma and Sequelize responses
    const ticketTypes = r.ticket_types || r.ticketTypes || [];
    const venues = r.venues || r.venue || {};
    const artistsData = r.concert_artists || r.artists || [];
    const genresData = r.concert_genres || r.genres || [];
    
    const totalTickets = ticketTypes.reduce((acc, tt) => acc + (tt.total_quantity || tt.totalQuantity || 0), 0);
    const minPrice = ticketTypes.length ? Math.min(...ticketTypes.map(t => Number(t.price))) : 0;
    const maxPrice = ticketTypes.length ? Math.max(...ticketTypes.map(t => Number(t.price))) : 0;

    return {
      id: r.id,
      title: r.title,
      description: r.description,
      artists: artistsData.map(ca => ca.artists || ca) || [],
      genres: genresData.map(cg => cg.genres?.name || cg.name || cg).filter(Boolean) || [],
      venue: venues.name || null,
      address: venues.address || null,
      eventDate: r.event_date || r.eventDate,
      doorsOpen: r.doors_open || r.doorsOpen,
      endTime: r.end_time || r.endTime,
      saleStartDate: r.sale_start_date || r.saleStartDate,
      saleEndDate: r.sale_end_date || r.saleEndDate,
      minPrice,
      maxPrice,
      totalTickets,
      availableTickets: totalTickets, // Mocked for now, update with real stock logic where needed
      coverImage: r.cover_image || r.coverImage,
      venueMap: r.seat_map_svg || r.seatMapSvg,
      seatMapConfig: r.seat_map_config || r.seatMapConfig,
      status: r.status,
      ticketTypes: ticketTypes.map(tt => ({
        id: tt.id,
        name: tt.name,
        price: tt.price,
        totalQuantity: tt.total_quantity || tt.totalQuantity,
        remainingQuantity: tt.total_quantity || tt.totalQuantity, // Mocked for now
        zoneId: tt.zone_id || tt.zoneId,
        benefits: tt.benefits
      }))
    };
  }

  static toDetailResponse(concert, currentStocks = null) {
    if (!concert) return null;
    
    // Support mapping from Sequelize entity
    const concertData = typeof concert.toJSON === 'function' ? concert.toJSON() : concert;
    
    if (concertData.genres && typeof concertData.genres[0] === 'object') {
      concertData.genres = concertData.genres.map(g => g.name);
    }
    
    if (concertData.creator && concertData.creator.profile) {
      concertData.creator.fullName = concertData.creator.profile.fullName;
      delete concertData.creator.profile;
    }
    
    if (concertData.venue && typeof concertData.venue === 'object') {
      concertData.address = concertData.venue.address;
      concertData.venue = concertData.venue.name;
    }

    if (concertData.ticketTypes && concertData.ticketTypes.length > 0 && currentStocks) {
      concertData.ticketTypes.forEach(tt => {
        tt.remainingQuantity = currentStocks[tt.id] !== undefined ? currentStocks[tt.id] : tt.totalQuantity;
      });
    }

    return concertData;
  }
}

module.exports = ConcertDTO;
