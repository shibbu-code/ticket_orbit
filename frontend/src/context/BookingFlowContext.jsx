import { createContext, useContext, useEffect, useState } from 'react';

const BookingFlowContext = createContext(null);
const STORAGE_KEY = 'to_booking_flow';

const defaultFlow = {
  train: null,
  journeyDate: '',
  fromCode: '',
  toCode: '',
  coachClass: '',
  selectedSeats: [],
  farePerPassenger: 0,
  bookingType: 'STANDARD',
  groupBookingMeta: null,
  waitlistMode: false,
};

export function BookingFlowProvider({ children }) {
  const [flow, setFlow] = useState(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      return saved ? { ...defaultFlow, ...JSON.parse(saved) } : defaultFlow;
    } catch {
      return defaultFlow;
    }
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(flow));
    } catch {
      // ignore storage errors
    }
  }, [flow]);

  const updateFlow = (patch) => {
    setFlow((prev) => ({ ...prev, ...patch }));
  };

  const resetFlow = () => {
    setFlow(defaultFlow);
    sessionStorage.removeItem(STORAGE_KEY);
  };

  return (
    <BookingFlowContext.Provider value={{ flow, updateFlow, resetFlow }}>
      {children}
    </BookingFlowContext.Provider>
  );
}

export function useBookingFlow() {
  const ctx = useContext(BookingFlowContext);
  if (!ctx) throw new Error('useBookingFlow must be used inside BookingFlowProvider');
  return ctx;
}
