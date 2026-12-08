export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Ticket Orbit – Part 1 API',
    version: '1.0.0',
    description:
      'Smart Railway Booking & Dynamic Seat Management System API (Modules A–H). Demo data only.',
  },
  servers: [{ url: '/api', description: 'API Base Path' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
  },
  paths: {
    '/health': { get: { summary: 'Health check', responses: { 200: { description: 'OK' } } } },
    '/auth/register': { post: { summary: 'Register passenger', responses: { 201: { description: 'Created' } } } },
    '/auth/login': { post: { summary: 'Login passenger', responses: { 200: { description: 'JWT token' } } } },
    '/auth/logout': { post: { summary: 'Logout passenger', security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } } },
    '/auth/profile': {
      get: { summary: 'Get profile', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Profile' } } },
      put: { summary: 'Update profile', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Updated' } } },
    },
    '/trains/stations': { get: { summary: 'List or search stations', responses: { 200: { description: 'Stations' } } } },
    '/trains/search': { get: { summary: 'Search trains by source, destination, and date', responses: { 200: { description: 'Trains' } } } },
    '/trains/{trainId}': { get: { summary: 'Get train details and route stops', responses: { 200: { description: 'Train details' } } } },
    '/trains/{trainId}/seats': { get: { summary: 'Get dynamic segment-aware seat availability map', responses: { 200: { description: 'Seat map' } } } },
    '/trains/{trainId}/allocations/history': { get: { summary: 'Get seat allocation history', responses: { 200: { description: 'History' } } } },
    '/bookings/dashboard': { get: { summary: 'Passenger dashboard stats & upcoming journeys', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Summary' } } } },
    '/bookings': {
      get: { summary: 'List user bookings', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Bookings' } } },
      post: { summary: 'Create booking draft', security: [{ bearerAuth: [] }], responses: { 201: { description: 'Draft created' } } },
    },
    '/bookings/instant': { post: { summary: 'Atomic instant create & seat allocation', security: [{ bearerAuth: [] }], responses: { 201: { description: 'Confirmed or Waitlisted' } } } },
    '/bookings/group/suggest': { post: { summary: 'Find smart adjacent/coach seat combinations for groups', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Group options' } } } },
    '/bookings/{bookingId}': { get: { summary: 'Booking details with QR & allocations', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Details' } } } },
    '/bookings/{bookingId}/cancel': { post: { summary: 'Cancel booking and trigger waitlist reallocation', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Cancelled' } } } },
    '/waiting-list/my': { get: { summary: 'User waiting queue entries & live positions', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Queue' } } } },
    '/waiting-list/train': { get: { summary: 'Train waiting queue summary', responses: { 200: { description: 'Queue' } } } },
    '/upgrades': { get: { summary: 'List user bookings with upgrade eligibility & offers', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Upgrades' } } } },
    '/upgrades/{bookingId}/preference': { post: { summary: 'Set smart seat upgrade preference', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Updated' } } } },
    '/upgrades/{bookingId}/respond': { post: { summary: 'Accept or decline upgrade offer', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Result' } } } },
    '/payments/process': { post: { summary: 'Process simulated payment (SUCCESS / FAIL) with idempotency', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Processed' } } } },
    '/notifications': { get: { summary: 'List passenger notifications', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Notifications' } } } },
  },
};
