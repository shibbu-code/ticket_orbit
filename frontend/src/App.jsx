import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { BookingFlowProvider } from './context/BookingFlowContext';
import { CartProvider } from './context/CartContext';
import { AppLayout } from './components/AppLayout';
import { ProtectedRoute } from './components/ProtectedRoute';

import { LandingPage } from './pages/LandingPage';
import { RegisterPage } from './pages/RegisterPage';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { TrainSearchPage } from './pages/TrainSearchPage';
import { SearchResultsPage } from './pages/SearchResultsPage';
import { TrainDetailsPage } from './pages/TrainDetailsPage';
import { SeatSelectionPage } from './pages/SeatSelectionPage';
import { PassengerDetailsPage } from './pages/PassengerDetailsPage';
import { BookingConfirmationPage } from './pages/BookingConfirmationPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { BookingDetailsPage } from './pages/BookingDetailsPage';
import { WaitingListDashboardPage } from './pages/WaitingListDashboardPage';
import { GroupBookingPage } from './pages/GroupBookingPage';
import { SeatUpgradePage } from './pages/SeatUpgradePage';
import { ProfilePage } from './pages/ProfilePage';
import { AIDashboardPage } from './pages/AIDashboardPage';
import { AdminAIPage } from './pages/AdminAIPage';
import { JourneyDashboardPage } from './pages/journey/JourneyDashboardPage';
import { TrainLiveStatusPage } from './pages/journey/TrainLiveStatusPage';
import { JourneyTimelinePage } from './pages/journey/JourneyTimelinePage';
import { ConnectingJourneyPage } from './pages/journey/ConnectingJourneyPage';
import { PlatformCoachFinderPage } from './pages/journey/PlatformCoachFinderPage';
import { BoardingPassPage } from './pages/journey/BoardingPassPage';
import { BoardingVerificationPage } from './pages/journey/BoardingVerificationPage';
import { TrainOccupancyPage } from './pages/journey/TrainOccupancyPage';
import { JourneyInterruptionsPage } from './pages/journey/JourneyInterruptionsPage';
import { AlternativeTrainsPage } from './pages/journey/AlternativeTrainsPage';
import { NotificationCenterPage } from './pages/journey/NotificationCenterPage';
import { ServicesDashboardPage } from './pages/services/ServicesDashboardPage';
import { ExpenseCalculatorPage } from './pages/services/ExpenseCalculatorPage';
import { ExpenseHistoryPage } from './pages/services/ExpenseHistoryPage';
import { FoodOrderingPage } from './pages/services/FoodOrderingPage';
import { ShoppingCartPage } from './pages/services/ShoppingCartPage';
import { MyFoodOrdersPage } from './pages/services/MyFoodOrdersPage';
import { ComplaintSubmissionPage } from './pages/services/ComplaintSubmissionPage';
import { MyComplaintsPage } from './pages/services/MyComplaintsPage';
import { LostFoundPage } from './pages/services/LostFoundPage';
import { LostItemReportPage } from './pages/services/LostItemReportPage';
import { FoundItemReportPage } from './pages/services/FoundItemReportPage';
import { ClaimRequestPage } from './pages/services/ClaimRequestPage';
import { AccessibilityAssistancePage } from './pages/services/AccessibilityAssistancePage';
import { EmergencyAssistancePage } from './pages/services/EmergencyAssistancePage';
import { TravelCompanionPage } from './pages/services/TravelCompanionPage';
import { AssistanceHistoryPage } from './pages/services/AssistanceHistoryPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminTrainsPage, AdminRoutesStationsPage, AdminCoachesSeatsPage } from './pages/admin/AdminTrainsSuite';
import { AdminBookingsPage, AdminWaitingListPage, AdminPassengersPage } from './pages/admin/AdminBookingsSuite';
import { AdminOperationsPage } from './pages/admin/AdminOperationsPage';
import { AdminComplaintsPage, AdminLostFoundPage, AdminAccessibilityPage, AdminEmergencyPage } from './pages/admin/AdminSupportSuite';
import { AdminVendorsPage, AdminFoodOrdersPage, AdminRevenuePage, AdminTransactionsPage } from './pages/admin/AdminVendorsFinanceSuite';
import { AdminReportsPage, AdminStaffPage, AdminRolesPage, AdminSystemMonitoringPage, AdminAuditLogsPage, AdminSettingsPage } from './pages/admin/AdminReportsSystemSuite';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <BookingFlowProvider>
            <CartProvider>
              <AppLayout>
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/search" element={<TrainSearchPage />} />
                <Route path="/results" element={<SearchResultsPage />} />
                <Route path="/trains/:trainId" element={<TrainDetailsPage />} />
                <Route path="/trains/:trainId/seats" element={<SeatSelectionPage />} />

                {/* Protected Passenger Routes */}
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <DashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/booking/passengers"
                  element={
                    <ProtectedRoute>
                      <PassengerDetailsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/booking/confirmation/:bookingId"
                  element={
                    <ProtectedRoute>
                      <BookingConfirmationPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/bookings"
                  element={
                    <ProtectedRoute>
                      <MyBookingsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/bookings/:bookingId"
                  element={
                    <ProtectedRoute>
                      <BookingDetailsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/waiting-list"
                  element={
                    <ProtectedRoute>
                      <WaitingListDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/group-booking"
                  element={
                    <ProtectedRoute>
                      <GroupBookingPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/seat-upgrade"
                  element={
                    <ProtectedRoute>
                      <SeatUpgradePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <ProfilePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/ai-insights"
                  element={
                    <ProtectedRoute>
                      <AIDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/ai-analytics"
                  element={
                    <ProtectedRoute>
                      <AdminAIPage />
                    </ProtectedRoute>
                  }
                />

                {/* Part 3: Real-Time Journey Management Routes */}
                <Route
                  path="/journey"
                  element={
                    <ProtectedRoute>
                      <JourneyDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/journey/live-status"
                  element={
                    <ProtectedRoute>
                      <TrainLiveStatusPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/journey/timeline"
                  element={
                    <ProtectedRoute>
                      <JourneyTimelinePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/journey/timeline/:bookingId"
                  element={
                    <ProtectedRoute>
                      <JourneyTimelinePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/journey/connections"
                  element={
                    <ProtectedRoute>
                      <ConnectingJourneyPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/journey/platform-coach"
                  element={
                    <ProtectedRoute>
                      <PlatformCoachFinderPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/journey/boarding-pass/:bookingId"
                  element={
                    <ProtectedRoute>
                      <BoardingPassPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/staff/boarding-verify"
                  element={
                    <ProtectedRoute>
                      <BoardingVerificationPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/journey/occupancy"
                  element={
                    <ProtectedRoute>
                      <TrainOccupancyPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/journey/interruptions"
                  element={
                    <ProtectedRoute>
                      <JourneyInterruptionsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/journey/alternatives"
                  element={
                    <ProtectedRoute>
                      <AlternativeTrainsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/notifications"
                  element={
                    <ProtectedRoute>
                      <NotificationCenterPage />
                    </ProtectedRoute>
                  }
                />

                {/* Part 4: Passenger Assistance & Travel Services Routes */}
                <Route path="/services" element={<ProtectedRoute><ServicesDashboardPage /></ProtectedRoute>} />
                <Route path="/services/expenses/calculator" element={<ProtectedRoute><ExpenseCalculatorPage /></ProtectedRoute>} />
                <Route path="/services/expenses/history" element={<ProtectedRoute><ExpenseHistoryPage /></ProtectedRoute>} />
                <Route path="/services/food" element={<ProtectedRoute><FoodOrderingPage /></ProtectedRoute>} />
                <Route path="/services/food/cart" element={<ProtectedRoute><ShoppingCartPage /></ProtectedRoute>} />
                <Route path="/services/food/orders" element={<ProtectedRoute><MyFoodOrdersPage /></ProtectedRoute>} />
                <Route path="/services/complaints/new" element={<ProtectedRoute><ComplaintSubmissionPage /></ProtectedRoute>} />
                <Route path="/services/complaints" element={<ProtectedRoute><MyComplaintsPage /></ProtectedRoute>} />
                <Route path="/services/lost-found" element={<ProtectedRoute><LostFoundPage /></ProtectedRoute>} />
                <Route path="/services/lost-found/report-lost" element={<ProtectedRoute><LostItemReportPage /></ProtectedRoute>} />
                <Route path="/services/lost-found/report-found" element={<ProtectedRoute><FoundItemReportPage /></ProtectedRoute>} />
                <Route path="/services/lost-found/claim/:reportId" element={<ProtectedRoute><ClaimRequestPage /></ProtectedRoute>} />
                <Route path="/services/accessibility" element={<ProtectedRoute><AccessibilityAssistancePage /></ProtectedRoute>} />
                <Route path="/services/emergency" element={<ProtectedRoute><EmergencyAssistancePage /></ProtectedRoute>} />
                <Route path="/services/companion" element={<ProtectedRoute><TravelCompanionPage /></ProtectedRoute>} />
                <Route path="/services/history" element={<ProtectedRoute><AssistanceHistoryPage /></ProtectedRoute>} />

                {/* Part 5: Admin, Analytics & Business Management Routes */}
                <Route path="/admin" element={<ProtectedRoute><AdminDashboardPage /></ProtectedRoute>} />
                <Route path="/admin/operations" element={<ProtectedRoute><AdminOperationsPage /></ProtectedRoute>} />
                <Route path="/admin/trains" element={<ProtectedRoute><AdminTrainsPage /></ProtectedRoute>} />
                <Route path="/admin/routes-stations" element={<ProtectedRoute><AdminRoutesStationsPage /></ProtectedRoute>} />
                <Route path="/admin/coaches-seats" element={<ProtectedRoute><AdminCoachesSeatsPage /></ProtectedRoute>} />
                <Route path="/admin/bookings" element={<ProtectedRoute><AdminBookingsPage /></ProtectedRoute>} />
                <Route path="/admin/waiting-list" element={<ProtectedRoute><AdminWaitingListPage /></ProtectedRoute>} />
                <Route path="/admin/passengers" element={<ProtectedRoute><AdminPassengersPage /></ProtectedRoute>} />
                <Route path="/admin/support/complaints" element={<ProtectedRoute><AdminComplaintsPage /></ProtectedRoute>} />
                <Route path="/admin/support/lost-found" element={<ProtectedRoute><AdminLostFoundPage /></ProtectedRoute>} />
                <Route path="/admin/support/accessibility" element={<ProtectedRoute><AdminAccessibilityPage /></ProtectedRoute>} />
                <Route path="/admin/support/emergency" element={<ProtectedRoute><AdminEmergencyPage /></ProtectedRoute>} />
                <Route path="/admin/vendors" element={<ProtectedRoute><AdminVendorsPage /></ProtectedRoute>} />
                <Route path="/admin/food-orders" element={<ProtectedRoute><AdminFoodOrdersPage /></ProtectedRoute>} />
                <Route path="/admin/revenue" element={<ProtectedRoute><AdminRevenuePage /></ProtectedRoute>} />
                <Route path="/admin/transactions" element={<ProtectedRoute><AdminTransactionsPage /></ProtectedRoute>} />
                <Route path="/admin/reports" element={<ProtectedRoute><AdminReportsPage /></ProtectedRoute>} />
                <Route path="/admin/staff" element={<ProtectedRoute><AdminStaffPage /></ProtectedRoute>} />
                <Route path="/admin/roles" element={<ProtectedRoute><AdminRolesPage /></ProtectedRoute>} />
                <Route path="/admin/system" element={<ProtectedRoute><AdminSystemMonitoringPage /></ProtectedRoute>} />
                <Route path="/admin/audit-logs" element={<ProtectedRoute><AdminAuditLogsPage /></ProtectedRoute>} />
                <Route path="/admin/settings" element={<ProtectedRoute><AdminSettingsPage /></ProtectedRoute>} />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </AppLayout>
            </CartProvider>
          </BookingFlowProvider>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
