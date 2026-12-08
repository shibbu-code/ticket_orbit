import { apiClient } from './client';

export const authApi = {
  register: (payload) => apiClient.post('/auth/register', payload).then((r) => r.data.data),
  login: (payload) => apiClient.post('/auth/login', payload).then((r) => r.data.data),
  logout: () => apiClient.post('/auth/logout').then((r) => r.data),
  getProfile: () => apiClient.get('/auth/profile').then((r) => r.data.data.user),
  updateProfile: (payload) => apiClient.put('/auth/profile', payload).then((r) => r.data.data.user),
};

export const trainsApi = {
  listStations: (q = '') =>
    apiClient.get('/trains/stations', { params: { q } }).then((r) => r.data.data.stations),
  searchTrains: (params) =>
    apiClient.get('/trains/search', { params }).then((r) => r.data.data),
  getTrainDetails: (trainId, params = {}) =>
    apiClient.get(`/trains/${trainId}`, { params }).then((r) => r.data.data),
  getSeatMap: (trainId, params) =>
    apiClient.get(`/trains/${trainId}/seats`, { params }).then((r) => r.data.data),
  getAllocationHistory: (trainId, params = {}) =>
    apiClient
      .get(`/trains/${trainId}/allocations/history`, { params })
      .then((r) => r.data.data.history),
};

export const bookingsApi = {
  getDashboard: () => apiClient.get('/bookings/dashboard').then((r) => r.data.data),
  listMyBookings: (status = '') =>
    apiClient.get('/bookings', { params: status ? { status } : {} }).then((r) => r.data.data.bookings),
  getBookingDetails: (bookingId) =>
    apiClient.get(`/bookings/${bookingId}`).then((r) => r.data.data),
  createDraft: (payload) =>
    apiClient.post('/bookings', payload).then((r) => r.data.data.booking),
  createInstant: (payload) =>
    apiClient.post('/bookings/instant', payload).then((r) => r.data.data),
  suggestGroupSeats: (payload) =>
    apiClient.post('/bookings/group/suggest', payload).then((r) => r.data.data),
  cancelBooking: (bookingId, reason) =>
    apiClient.post(`/bookings/${bookingId}/cancel`, { reason }).then((r) => r.data.data),
};

export const waitingApi = {
  getMyWaitingList: () =>
    apiClient.get('/waiting-list/my').then((r) => r.data.data.entries),
  getTrainQueue: (params) =>
    apiClient.get('/waiting-list/train', { params }).then((r) => r.data.data.queue),
};

export const upgradesApi = {
  getMyUpgrades: () =>
    apiClient.get('/upgrades').then((r) => r.data.data.bookings),
  setPreference: (bookingId, payload) =>
    apiClient.post(`/upgrades/${bookingId}/preference`, payload).then((r) => r.data.data.booking),
  respondOffer: (bookingId, action) =>
    apiClient.post(`/upgrades/${bookingId}/respond`, { action }).then((r) => r.data.data),
};

export const paymentsApi = {
  processPayment: (payload) =>
    apiClient.post('/payments/process', payload).then((r) => r.data.data),
  getBookingPayments: (bookingId) =>
    apiClient.get(`/payments/booking/${bookingId}`).then((r) => r.data.data.payments),
};

export const notificationsApi = {
  list: () => apiClient.get('/notifications').then((r) => r.data.data),
  markRead: (id) => apiClient.patch(`/notifications/${id}/read`).then((r) => r.data.data),
  markAllRead: () => apiClient.patch('/notifications/read-all').then((r) => r.data.data),
};

export const aiApi = {
  predictConfirmation: (payload) =>
    apiClient.post('/ai/predict/confirmation', payload).then((r) => r.data.data),
  predictWaitlistTrend: (payload) =>
    apiClient.post('/ai/predict/waitlist-trend', payload).then((r) => r.data.data),
  predictDemand: (payload) =>
    apiClient.post('/ai/predict/demand', payload).then((r) => r.data.data),
  forecastAvailability: (payload) =>
    apiClient.post('/ai/predict/availability-forecast', payload).then((r) => r.data.data),
  getRecommendations: (payload) =>
    apiClient.post('/ai/recommendations', payload).then((r) => r.data.data),
  getHistoricalAnalytics: (params = {}) =>
    apiClient.get('/ai/analytics/historical', { params }).then((r) => r.data.data),
  getAdminModelMetrics: () =>
    apiClient.get('/ai/admin/model-metrics').then((r) => r.data.data),
  retrainModels: () =>
    apiClient.post('/ai/admin/retrain', {}).then((r) => r.data.data),
};

export const journeyApi = {
  listTrains: () => apiClient.get('/journey/trains').then((r) => r.data.data.trains),
  getTrainStatus: (trainId, date) =>
    apiClient.get(`/journey/train-status/${trainId}`, { params: { date } }).then((r) => r.data.data.status),
  getTrainStatusHistory: (trainId, date) =>
    apiClient.get(`/journey/train-status/${trainId}/history`, { params: { date } }).then((r) => r.data.data),
  simulateTrainStatus: (trainId, payload) =>
    apiClient.post(`/journey/train-status/${trainId}/simulate`, payload).then((r) => r.data.data.status),

  createConnection: (payload) =>
    apiClient.post('/journey/connections', payload).then((r) => r.data.data.connection),
  listConnections: () =>
    apiClient.get('/journey/connections').then((r) => r.data.data.connections),
  getConnectionDetails: (id) =>
    apiClient.get(`/journey/connections/${id}`).then((r) => r.data.data),

  getPlatformInfo: (trainId, stationCode) =>
    apiClient.get(`/journey/platform/${trainId}`, { params: { stationCode } }).then((r) => r.data.data),
  getCoachFinder: (trainId, params = {}) =>
    apiClient.get(`/journey/coaches/${trainId}`, { params }).then((r) => r.data.data),

  getBoardingPass: (bookingId) =>
    apiClient.get(`/journey/boarding-pass/${bookingId}`).then((r) => r.data.data.boardingPass),
  verifyBoarding: (qrToken) =>
    apiClient.post('/journey/verify-boarding', { qrToken }).then((r) => r.data.data),
  getVerificationHistory: () =>
    apiClient.get('/journey/verifications/history').then((r) => r.data.data.history),

  getTrainOccupancy: (trainId, date) =>
    apiClient.get(`/journey/occupancy/${trainId}`, { params: { date } }).then((r) => r.data.data),
  getCoachOccupancy: (trainId, date) =>
    apiClient.get(`/journey/occupancy/${trainId}/coaches`, { params: { date } }).then((r) => r.data.data),

  listInterruptions: () =>
    apiClient.get('/journey/interruptions').then((r) => r.data.data.interruptions),
  createInterruption: (payload) =>
    apiClient.post('/journey/interruptions', payload).then((r) => r.data.data.interruption),
  getInterruptionDetails: (id) =>
    apiClient.get(`/journey/interruptions/${id}`).then((r) => r.data.data),

  findAlternatives: (params) =>
    apiClient.get('/journey/alternatives', { params }).then((r) => r.data.data),

  listJourneyNotifications: () =>
    apiClient.get('/journey/notifications').then((r) => r.data.data),
  markJourneyNotificationRead: (id) =>
    apiClient.patch(`/journey/notifications/${id}/read`).then((r) => r.data.data),
};

export const servicesApi = {
  // Expenses
  createExpense: (payload) =>
    apiClient.post('/services/expenses', payload).then((r) => r.data.data.expense),
  listExpenses: () =>
    apiClient.get('/services/expenses').then((r) => r.data.data.expenses),
  updateExpense: (id, payload) =>
    apiClient.put(`/services/expenses/${id}`, payload).then((r) => r.data.data.expense),
  deleteExpense: (id) =>
    apiClient.delete(`/services/expenses/${id}`).then((r) => r.data.data),

  // Food
  listFoodMenu: (params = {}) =>
    apiClient.get('/services/food', { params }).then((r) => r.data.data.items),
  createFoodItem: (payload) =>
    apiClient.post('/services/food', payload).then((r) => r.data.data.item),
  updateFoodItem: (id, payload) =>
    apiClient.patch(`/services/food/${id}`, payload).then((r) => r.data.data.item),
  createFoodOrder: (payload) =>
    apiClient.post('/services/food/orders', payload).then((r) => r.data.data.order),
  listFoodOrders: () =>
    apiClient.get('/services/food/orders').then((r) => r.data.data.orders),
  updateFoodOrderStatus: (id, payload) =>
    apiClient.patch(`/services/food/orders/${id}/status`, payload).then((r) => r.data.data.order),

  // Complaints
  createComplaint: (formDataOrJson) =>
    apiClient
      .post('/services/complaints', formDataOrJson, {
        headers: formDataOrJson instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : {},
      })
      .then((r) => r.data.data.complaint),
  listComplaints: () =>
    apiClient.get('/services/complaints').then((r) => r.data.data.complaints),
  updateComplaintStatus: (id, payload) =>
    apiClient.patch(`/services/complaints/${id}/status`, payload).then((r) => r.data.data.complaint),

  // Lost & Found
  createLostFoundReport: (formDataOrJson) =>
    apiClient
      .post('/services/lost-found', formDataOrJson, {
        headers: formDataOrJson instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : {},
      })
      .then((r) => r.data.data),
  searchLostFound: (params = {}) =>
    apiClient.get('/services/lost-found/search', { params }).then((r) => r.data.data.reports),
  submitClaim: (reportId, verificationDetails) =>
    apiClient.post(`/services/lost-found/${reportId}/claim`, { verificationDetails }).then((r) => r.data.data.claim),
  listMyClaims: () =>
    apiClient.get('/services/lost-found/claims/my').then((r) => r.data.data.claims),
  listAllClaims: () =>
    apiClient.get('/services/lost-found/claims/all').then((r) => r.data.data.claims),
  reviewClaim: (claimId, payload) =>
    apiClient.patch(`/services/lost-found/claims/${claimId}/status`, payload).then((r) => r.data.data.claim),

  // Accessibility & Emergency
  getAccessibilityStationsInfo: () =>
    apiClient.get('/services/accessibility/stations-info').then((r) => r.data.data),
  createAccessibilityRequest: (payload) =>
    apiClient.post('/services/accessibility', payload).then((r) => r.data.data.request),
  listAccessibilityRequests: () =>
    apiClient.get('/services/accessibility').then((r) => r.data.data.requests),
  updateAccessibilityStatus: (id, payload) =>
    apiClient.patch(`/services/accessibility/${id}/status`, payload).then((r) => r.data.data.request),

  getEmergencyContacts: () =>
    apiClient.get('/services/emergency/contacts').then((r) => r.data.data),
  createEmergencyRequest: (payload) =>
    apiClient.post('/services/emergency', payload).then((r) => r.data.data.request),
  listEmergencyRequests: () =>
    apiClient.get('/services/emergency').then((r) => r.data.data.requests),
  updateEmergencyStatus: (id, payload) =>
    apiClient.patch(`/services/emergency/${id}/status`, payload).then((r) => r.data.data.request),

  // Travel Companion
  getTravelCompanion: () =>
    apiClient.get('/services/travel-companion').then((r) => r.data.data),
  createReminder: (payload) =>
    apiClient.post('/services/travel-companion/reminders', payload).then((r) => r.data.data.reminder),
  toggleReminder: (id, isCompleted) =>
    apiClient.patch(`/services/travel-companion/reminders/${id}`, { isCompleted }).then((r) => r.data.data.reminder),
};

export const adminApi = {
  getDashboard: (params = {}) =>
    apiClient.get('/admin/dashboard', { params }).then((r) => r.data.data),
  getDashboardAnalytics: (params = {}) =>
    apiClient.get('/admin/dashboard/analytics', { params }).then((r) => r.data.data),

  listTrains: (params = {}) =>
    apiClient.get('/admin/trains', { params }).then((r) => r.data.data),
  createTrain: (payload) =>
    apiClient.post('/admin/trains', payload).then((r) => r.data.data),
  updateTrain: (id, payload) =>
    apiClient.put(`/admin/trains/${id}`, payload).then((r) => r.data.data.train),
  deactivateTrain: (id) =>
    apiClient.delete(`/admin/trains/${id}`).then((r) => r.data.data.train),
  listStations: () =>
    apiClient.get('/admin/stations').then((r) => r.data.data.stations),
  createStation: (payload) =>
    apiClient.post('/admin/stations', payload).then((r) => r.data.data.station),
  getTrainCoaches: (id) =>
    apiClient.get(`/admin/trains/${id}/coaches`).then((r) => r.data.data),

  listPassengers: (params = {}) =>
    apiClient.get('/admin/passengers', { params }).then((r) => r.data.data),
  getPassenger360: (id) =>
    apiClient.get(`/admin/passengers/${id}`).then((r) => r.data.data),
  updatePassengerStatus: (id, isActive) =>
    apiClient.patch(`/admin/passengers/${id}/status`, { isActive }).then((r) => r.data.data.user),
  updateUserRole: (id, payload) =>
    apiClient.patch(`/admin/passengers/${id}/role`, payload).then((r) => r.data.data.user),

  listBookings: (params = {}) =>
    apiClient.get('/admin/bookings', { params }).then((r) => r.data.data),
  getBookingAnalytics: () =>
    apiClient.get('/admin/bookings/analytics').then((r) => r.data.data),
  getBookingDetails: (id) =>
    apiClient.get(`/admin/bookings/${id}`).then((r) => r.data.data),
  listWaitingList: (params = {}) =>
    apiClient.get('/admin/waiting-list', { params }).then((r) => r.data.data),

  getOperations: (params = {}) =>
    apiClient.get('/admin/operations', { params }).then((r) => r.data.data),
  getOperationsOccupancy: (params = {}) =>
    apiClient.get('/admin/operations/occupancy', { params }).then((r) => r.data.data),

  listSupportComplaints: (params = {}) =>
    apiClient.get('/admin/support/complaints', { params }).then((r) => r.data.data),
  listSupportLostFound: (params = {}) =>
    apiClient.get('/admin/support/lost-found', { params }).then((r) => r.data.data),
  listSupportAccessibility: (params = {}) =>
    apiClient.get('/admin/support/accessibility', { params }).then((r) => r.data.data),
  listSupportEmergency: (params = {}) =>
    apiClient.get('/admin/support/emergency', { params }).then((r) => r.data.data),

  listVendors: () =>
    apiClient.get('/admin/vendors').then((r) => r.data.data.vendors),
  createVendor: (payload) =>
    apiClient.post('/admin/vendors', payload).then((r) => r.data.data.vendor),
  toggleVendorStatus: (id, isActive) =>
    apiClient.patch(`/admin/vendors/${id}/status`, { isActive }).then((r) => r.data.data.vendor),

  getRevenueOverview: (params = {}) =>
    apiClient.get('/admin/revenue/overview', { params }).then((r) => r.data.data),
  listTransactions: (params = {}) =>
    apiClient.get('/admin/revenue/transactions', { params }).then((r) => r.data.data),

  generateReport: (payload) =>
    apiClient.post('/admin/reports/generate', payload).then((r) => r.data.data.report),
  listReports: () =>
    apiClient.get('/admin/reports').then((r) => r.data.data.reports),
  downloadReportBlob: (id) =>
    apiClient.get(`/admin/reports/${id}/download`, { responseType: 'blob' }),

  listRoles: () =>
    apiClient.get('/admin/roles').then((r) => r.data.data.roles),
  createRole: (payload) =>
    apiClient.post('/admin/roles', payload).then((r) => r.data.data.role),
  updateRole: (id, payload) =>
    apiClient.put(`/admin/roles/${id}`, payload).then((r) => r.data.data.role),
  listPermissions: () =>
    apiClient.get('/admin/permissions').then((r) => r.data.data.permissions),
  listAuditLogs: (params = {}) =>
    apiClient.get('/admin/audit-logs', { params }).then((r) => r.data.data),
  getSystemHealth: () =>
    apiClient.get('/admin/system/health').then((r) => r.data.data),
  listSystemLogs: (params = {}) =>
    apiClient.get('/admin/system/logs', { params }).then((r) => r.data.data),
};
