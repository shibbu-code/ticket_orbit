import { Station } from '../models/Station.js';
import { Train } from '../models/Train.js';
import { TrainRoute } from '../models/TrainRoute.js';
import { Coach } from '../models/Coach.js';
import { Seat } from '../models/Seat.js';
import { User } from '../models/User.js';
import { Booking } from '../models/Booking.js';
import { SeatAllocation } from '../models/SeatAllocation.js';
import { WaitingQueue } from '../models/WaitingQueue.js';
import { Payment } from '../models/Payment.js';
import { Notification } from '../models/Notification.js';
import { TrainStatus } from '../models/TrainStatus.js';
import { JourneyConnection } from '../models/JourneyConnection.js';
import { PlatformInformation } from '../models/PlatformInformation.js';
import { BoardingVerification } from '../models/BoardingVerification.js';
import { JourneyInterruption } from '../models/JourneyInterruption.js';
import { TravelExpense } from '../models/TravelExpense.js';
import { FoodItem } from '../models/FoodItem.js';
import { FoodOrder } from '../models/FoodOrder.js';
import { Complaint } from '../models/Complaint.js';
import { LostFoundReport } from '../models/LostFoundReport.js';
import { LostFoundClaim } from '../models/LostFoundClaim.js';
import { AccessibilityRequest } from '../models/AccessibilityRequest.js';
import { EmergencyRequest } from '../models/EmergencyRequest.js';
import { TravelReminder } from '../models/TravelReminder.js';
import { Role } from '../models/Role.js';
import { FoodVendor } from '../models/FoodVendor.js';
import { AuditLog } from '../models/AuditLog.js';
import { SystemErrorLog } from '../models/SystemErrorLog.js';
import { Report } from '../models/Report.js';
import { ROLE_PERMISSION_DEFAULTS } from '../utils/rbac.js';
import { createAndConfirmAtomicBooking } from '../services/booking.service.js';
import { getOrInitTrainStatus, simulateTrainStatusUpdate } from '../services/journey/trainStatus.service.js';
import { getOrInitPlatformInfo } from '../services/journey/platformCoach.service.js';
import { createJourneyConnection } from '../services/journey/connectionProtection.service.js';
import { createAndBroadcastInterruption } from '../services/journey/interruption.service.js';
import { CLASS_MULTIPLIERS } from '../utils/segmentHelpers.js';

function getOffsetDateString(daysAhead = 1) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

function buildSeatsForCoach(trainId, coach) {
  const seats = [];
  const classType = coach.coachClass;

  if (classType === 'CC') {
    // Chair car: WS, MS, AS, AS, WS in bays of 5
    const pattern = ['WS', 'MS', 'AS', 'AS', 'WS'];
    for (let n = 1; n <= coach.totalSeats; n += 1) {
      const berthType = pattern[(n - 1) % pattern.length];
      seats.push({
        train: trainId,
        coach: coach._id,
        coachCode: coach.coachCode,
        coachClass: coach.coachClass,
        seatNumber: n,
        seatLabel: `${coach.coachCode}-${n}`,
        berthType,
        bayNumber: Math.ceil(n / 5),
        isWindow: berthType === 'WS',
        isAccessible: n <= 2,
      });
    }
    return seats;
  }

  if (classType === '1A') {
    // First AC: 4 seats per cabin (LB, UB, LB, UB)
    const pattern = ['LB', 'UB', 'LB', 'UB'];
    for (let n = 1; n <= coach.totalSeats; n += 1) {
      const berthType = pattern[(n - 1) % pattern.length];
      seats.push({
        train: trainId,
        coach: coach._id,
        coachCode: coach.coachCode,
        coachClass: coach.coachClass,
        seatNumber: n,
        seatLabel: `${coach.coachCode}-${n}`,
        berthType,
        bayNumber: Math.ceil(n / 4),
        isWindow: berthType === 'LB',
        isAccessible: n <= 2,
      });
    }
    return seats;
  }

  if (classType === '2A') {
    // 2A: 6 berths per bay (LB, UB, LB, UB, SL, SU)
    const pattern = ['LB', 'UB', 'LB', 'UB', 'SL', 'SU'];
    for (let n = 1; n <= coach.totalSeats; n += 1) {
      const berthType = pattern[(n - 1) % pattern.length];
      seats.push({
        train: trainId,
        coach: coach._id,
        coachCode: coach.coachCode,
        coachClass: coach.coachClass,
        seatNumber: n,
        seatLabel: `${coach.coachCode}-${n}`,
        berthType,
        bayNumber: Math.ceil(n / 6),
        isWindow: berthType === 'SL' || berthType === 'LB',
        isAccessible: n <= 2,
      });
    }
    return seats;
  }

  // 3A & SL: 8 berths per bay (LB, MB, UB, LB, MB, UB, SL, SU)
  const pattern = ['LB', 'MB', 'UB', 'LB', 'MB', 'UB', 'SL', 'SU'];
  for (let n = 1; n <= coach.totalSeats; n += 1) {
    const berthType = pattern[(n - 1) % pattern.length];
    seats.push({
      train: trainId,
      coach: coach._id,
      coachCode: coach.coachCode,
      coachClass: coach.coachClass,
      seatNumber: n,
      seatLabel: `${coach.coachCode}-${n}`,
      berthType,
      bayNumber: Math.ceil(n / 8),
      isWindow: berthType === 'SL' || berthType === 'LB',
      isAccessible: n <= 2,
    });
  }
  return seats;
}

export async function seedDatabase({ clearExisting = false } = {}) {
  const existingStations = await Station.countDocuments();
  if (existingStations > 0 && !clearExisting) {
    return { skipped: true };
  }

  if (clearExisting) {
    await Promise.all([
      Notification.deleteMany({}),
      Payment.deleteMany({}),
      WaitingQueue.deleteMany({}),
      SeatAllocation.deleteMany({}),
      Booking.deleteMany({}),
      TrainStatus.deleteMany({}),
      JourneyConnection.deleteMany({}),
      PlatformInformation.deleteMany({}),
      BoardingVerification.deleteMany({}),
      JourneyInterruption.deleteMany({}),
      TravelExpense.deleteMany({}),
      FoodItem.deleteMany({}),
      FoodOrder.deleteMany({}),
      Complaint.deleteMany({}),
      LostFoundReport.deleteMany({}),
      LostFoundClaim.deleteMany({}),
      AccessibilityRequest.deleteMany({}),
      EmergencyRequest.deleteMany({}),
      TravelReminder.deleteMany({}),
      Role.deleteMany({}),
      FoodVendor.deleteMany({}),
      AuditLog.deleteMany({}),
      SystemErrorLog.deleteMany({}),
      Report.deleteMany({}),
      Seat.deleteMany({}),
      Coach.deleteMany({}),
      TrainRoute.deleteMany({}),
      Train.deleteMany({}),
      Station.deleteMany({}),
      User.deleteMany({}),
    ]);
  }

  // 1. Stations
  const stationsData = [
    { code: 'BPL', name: 'Bhopal Junction', city: 'Bhopal', state: 'Madhya Pradesh', zone: 'WCR', platformsCount: 6, isMajorHub: true },
    { code: 'ET', name: 'Itarsi Junction', city: 'Itarsi', state: 'Madhya Pradesh', zone: 'WCR', platformsCount: 7, isMajorHub: true },
    { code: 'NGP', name: 'Nagpur Junction', city: 'Nagpur', state: 'Maharashtra', zone: 'CR', platformsCount: 8, isMajorHub: true },
    { code: 'R', name: 'Raipur Junction', city: 'Raipur', state: 'Chhattisgarh', zone: 'SECR', platformsCount: 7, isMajorHub: true },
    { code: 'BSP', name: 'Bilaspur Junction', city: 'Bilaspur', state: 'Chhattisgarh', zone: 'SECR', platformsCount: 8, isMajorHub: false },
    { code: 'NDLS', name: 'New Delhi', city: 'New Delhi', state: 'Delhi', zone: 'NR', platformsCount: 16, isMajorHub: true },
    { code: 'AGC', name: 'Agra Cantt', city: 'Agra', state: 'Uttar Pradesh', zone: 'NCR', platformsCount: 6, isMajorHub: false },
    { code: 'JHS', name: 'Jhansi Junction', city: 'Jhansi', state: 'Uttar Pradesh', zone: 'NCR', platformsCount: 8, isMajorHub: false },
    { code: 'PUNE', name: 'Pune Junction', city: 'Pune', state: 'Maharashtra', zone: 'CR', platformsCount: 6, isMajorHub: true },
    { code: 'CSMT', name: 'Mumbai CSMT', city: 'Mumbai', state: 'Maharashtra', zone: 'CR', platformsCount: 18, isMajorHub: true },
    { code: 'SBC', name: 'KSR Bengaluru', city: 'Bengaluru', state: 'Karnataka', zone: 'SWR', platformsCount: 10, isMajorHub: true },
    { code: 'MAS', name: 'Chennai Central', city: 'Chennai', state: 'Tamil Nadu', zone: 'SR', platformsCount: 12, isMajorHub: true },
  ];

  const createdStations = await Station.insertMany(stationsData);
  const stMap = new Map(createdStations.map((s) => [s.code, s]));

  // 2. Trains + Routes + Coaches + Seats
  const trainConfigs = [
    {
      train: {
        trainNumber: '22101',
        name: 'Deccan Orbit Superfast',
        type: 'SUPERFAST',
        baseFarePerKm: 1.2,
        classes: ['2A', '3A', 'SL'],
        amenities: ['Wi-Fi', 'Charging Ports', 'Dynamic Berth Display', 'Pantry'],
      },
      stops: [
        { code: 'BPL', arrivalTime: null, departureTime: '06:30', dayOffset: 0, distanceKm: 0, platform: 2 },
        { code: 'ET', arrivalTime: '08:05', departureTime: '08:15', dayOffset: 0, distanceKm: 92, platform: 4 },
        { code: 'NGP', arrivalTime: '12:40', departureTime: '12:50', dayOffset: 0, distanceKm: 390, platform: 1 },
        { code: 'R', arrivalTime: '17:15', departureTime: '17:25', dayOffset: 0, distanceKm: 692, platform: 3 },
        { code: 'BSP', arrivalTime: '19:10', departureTime: null, dayOffset: 0, distanceKm: 803, platform: 2 },
      ],
      coaches: [
        { coachCode: 'A1', coachClass: '2A', totalSeats: 12 },
        { coachCode: 'B1', coachClass: '3A', totalSeats: 16 },
        { coachCode: 'B2', coachClass: '3A', totalSeats: 16 },
        { coachCode: 'S1', coachClass: 'SL', totalSeats: 24 },
        { coachCode: 'S2', coachClass: 'SL', totalSeats: 24 },
      ],
    },
    {
      train: {
        trainNumber: '12061',
        name: 'Satpura Orbit Shatabdi',
        type: 'SHATABDI',
        baseFarePerKm: 1.45,
        classes: ['1A', '2A', 'CC'],
        amenities: ['Onboard Meals', 'High-Speed Wi-Fi', 'Reclining Seats', 'Bio-Toilets'],
      },
      stops: [
        { code: 'BPL', arrivalTime: null, departureTime: '14:15', dayOffset: 0, distanceKm: 0, platform: 1 },
        { code: 'ET', arrivalTime: '15:35', departureTime: '15:40', dayOffset: 0, distanceKm: 92, platform: 2 },
        { code: 'NGP', arrivalTime: '19:30', departureTime: '19:40', dayOffset: 0, distanceKm: 390, platform: 5 },
        { code: 'R', arrivalTime: '23:20', departureTime: null, dayOffset: 0, distanceKm: 692, platform: 1 },
      ],
      coaches: [
        { coachCode: 'H1', coachClass: '1A', totalSeats: 8 },
        { coachCode: 'A1', coachClass: '2A', totalSeats: 12 },
        { coachCode: 'C1', coachClass: 'CC', totalSeats: 20 },
        { coachCode: 'C2', coachClass: 'CC', totalSeats: 20 },
      ],
    },
    {
      train: {
        trainNumber: '12952',
        name: 'Central Corridor Rajdhani',
        type: 'RAJDHANI',
        baseFarePerKm: 1.55,
        classes: ['1A', '2A', '3A'],
        amenities: ['Gourmet Catering', 'Bedding Included', 'GPS Tracking', 'Priority Boarding'],
      },
      stops: [
        { code: 'NDLS', arrivalTime: null, departureTime: '16:55', dayOffset: 0, distanceKm: 0, platform: 3 },
        { code: 'AGC', arrivalTime: '19:10', departureTime: '19:15', dayOffset: 0, distanceKm: 195, platform: 2 },
        { code: 'JHS', arrivalTime: '21:40', departureTime: '21:48', dayOffset: 0, distanceKm: 410, platform: 1 },
        { code: 'BPL', arrivalTime: '00:55', departureTime: '01:05', dayOffset: 1, distanceKm: 702, platform: 1 },
        { code: 'ET', arrivalTime: '02:25', departureTime: '02:30', dayOffset: 1, distanceKm: 794, platform: 3 },
        { code: 'NGP', arrivalTime: '06:45', departureTime: null, dayOffset: 1, distanceKm: 1092, platform: 2 },
      ],
      coaches: [
        { coachCode: 'H1', coachClass: '1A', totalSeats: 8 },
        { coachCode: 'A1', coachClass: '2A', totalSeats: 12 },
        { coachCode: 'B1', coachClass: '3A', totalSeats: 16 },
        { coachCode: 'B2', coachClass: '3A', totalSeats: 16 },
      ],
    },
    {
      train: {
        trainNumber: '11078',
        name: 'Western Orbit Express',
        type: 'EXPRESS',
        baseFarePerKm: 1.1,
        classes: ['2A', '3A', 'SL'],
        amenities: ['Charging Ports', 'Reading Lamps', 'CCTV Security'],
      },
      stops: [
        { code: 'NDLS', arrivalTime: null, departureTime: '09:20', dayOffset: 0, distanceKm: 0, platform: 6 },
        { code: 'AGC', arrivalTime: '11:50', departureTime: '11:55', dayOffset: 0, distanceKm: 195, platform: 4 },
        { code: 'BPL', arrivalTime: '18:30', departureTime: '18:40', dayOffset: 0, distanceKm: 702, platform: 5 },
        { code: 'ET', arrivalTime: '20:15', departureTime: '20:25', dayOffset: 0, distanceKm: 794, platform: 6 },
        { code: 'PUNE', arrivalTime: '07:40', departureTime: '07:50', dayOffset: 1, distanceKm: 1480, platform: 2 },
        { code: 'CSMT', arrivalTime: '11:15', departureTime: null, dayOffset: 1, distanceKm: 1672, platform: 8 },
      ],
      coaches: [
        { coachCode: 'A1', coachClass: '2A', totalSeats: 12 },
        { coachCode: 'B1', coachClass: '3A', totalSeats: 16 },
        { coachCode: 'S1', coachClass: 'SL', totalSeats: 24 },
      ],
    },
    {
      train: {
        trainNumber: '12608',
        name: 'Southern Meridian Express',
        type: 'SUPERFAST',
        baseFarePerKm: 1.25,
        classes: ['2A', '3A', 'CC', 'SL'],
        amenities: ['Wi-Fi', 'Charging Ports', 'Pantry', 'Medical Kit'],
      },
      stops: [
        { code: 'SBC', arrivalTime: null, departureTime: '06:00', dayOffset: 0, distanceKm: 0, platform: 1 },
        { code: 'MAS', arrivalTime: '11:30', departureTime: '11:45', dayOffset: 0, distanceKm: 362, platform: 4 },
        { code: 'NGP', arrivalTime: '04:10', departureTime: '04:20', dayOffset: 1, distanceKm: 1452, platform: 3 },
        { code: 'BPL', arrivalTime: '10:05', departureTime: null, dayOffset: 1, distanceKm: 1842, platform: 2 },
      ],
      coaches: [
        { coachCode: 'A1', coachClass: '2A', totalSeats: 12 },
        { coachCode: 'B1', coachClass: '3A', totalSeats: 16 },
        { coachCode: 'C1', coachClass: 'CC', totalSeats: 20 },
        { coachCode: 'S1', coachClass: 'SL', totalSeats: 24 },
      ],
    },
  ];

  const createdTrains = [];
  for (const cfg of trainConfigs) {
    const train = await Train.create(cfg.train);
    createdTrains.push(train);

    const stops = cfg.stops.map((s, idx) => {
      const station = stMap.get(s.code);
      return {
        station: station._id,
        stationCode: station.code,
        stationName: station.name,
        stopOrder: idx,
        arrivalTime: s.arrivalTime,
        departureTime: s.departureTime,
        dayOffset: s.dayOffset,
        distanceKm: s.distanceKm,
        platform: s.platform,
      };
    });
    await TrainRoute.create({ train: train._id, stops });

    let coachOrder = 1;
    for (const cCfg of cfg.coaches) {
      const coach = await Coach.create({
        train: train._id,
        coachCode: cCfg.coachCode,
        coachClass: cCfg.coachClass,
        coachOrder: coachOrder++,
        totalSeats: cCfg.totalSeats,
        fareMultiplier: CLASS_MULTIPLIERS[cCfg.coachClass] || 1.0,
      });
      const seats = buildSeatsForCoach(train._id, coach);
      await Seat.insertMany(seats);
    }
  }

  // 3. Demo Users
  const demoPassHash = await User.hashPassword('Orbit@2026');
  const adminPassHash = await User.hashPassword('Admin@2026');
  const staffPassHash = await User.hashPassword('Staff@2026');
  const [aarav, priya] = await User.insertMany([
    {
      fullName: 'Aarav Sharma',
      email: 'demo@ticketorbit.dev',
      passwordHash: demoPassHash,
      phone: '+91 9876543210',
      age: 29,
      gender: 'MALE',
      preferredBerth: 'LB',
      idProofType: 'NATIONAL_ID',
      idProofNumber: 'ID-8492-TO',
      preferences: { autoUpgradeOptIn: true, notificationsEnabled: true },
    },
    {
      fullName: 'Priya Verma',
      email: 'priya@ticketorbit.dev',
      passwordHash: demoPassHash,
      phone: '+91 9811223344',
      age: 26,
      gender: 'FEMALE',
      preferredBerth: 'SL',
      preferences: { autoUpgradeOptIn: true, notificationsEnabled: true },
    },
    {
      fullName: 'Vikram Nair (Admin)',
      email: 'admin@ticketorbit.dev',
      passwordHash: adminPassHash,
      phone: '+91 9900001122',
      age: 35,
      gender: 'MALE',
      role: 'ADMIN',
      adminRole: 'SUPER_ADMIN',
      preferences: { autoUpgradeOptIn: false, notificationsEnabled: true },
    },
    {
      fullName: 'Meera Iyer (Station Staff)',
      email: 'staff@ticketorbit.dev',
      passwordHash: staffPassHash,
      phone: '+91 9988776655',
      age: 32,
      gender: 'FEMALE',
      role: 'STAFF',
      preferences: { autoUpgradeOptIn: false, notificationsEnabled: true },
    },
  ]);

  // 4. Seed Dynamic Seat Reallocation showcase on 22101 (BPL -> ET -> NGP -> R) for tomorrow
  const deccanTrain = createdTrains[0];
  const tomorrow = getOffsetDateString(1);
  const b1Seats = await Seat.find({ train: deccanTrain._id, coachCode: 'B1' })
    .sort({ seatNumber: 1 })
    .lean();

  if (b1Seats.length >= 4) {
    // Same physical seat B1-1 booked for BPL -> ET and NGP -> R (leaving ET -> NGP open!)
    await createAndConfirmAtomicBooking({
      userId: priya._id,
      trainId: deccanTrain._id,
      journeyDate: tomorrow,
      fromCode: 'BPL',
      toCode: 'ET',
      coachClass: '3A',
      passengers: [{ name: 'Priya Verma', age: 26, gender: 'FEMALE', berthPreference: 'LB' }],
      requestedSeatIds: [b1Seats[0]._id],
      strictRequestedSeats: true,
      allowWaitlist: false,
    });

    await createAndConfirmAtomicBooking({
      userId: priya._id,
      trainId: deccanTrain._id,
      journeyDate: tomorrow,
      fromCode: 'NGP',
      toCode: 'R',
      coachClass: '3A',
      passengers: [{ name: 'Rohan Mehta', age: 34, gender: 'MALE', berthPreference: 'LB' }],
      requestedSeatIds: [b1Seats[0]._id],
      strictRequestedSeats: true,
      allowWaitlist: false,
    });

    // Demo user Aarav has a booking on B1-2 (BPL -> ET) with upgrade opt-in enabled!
    await createAndConfirmAtomicBooking({
      userId: aarav._id,
      trainId: deccanTrain._id,
      journeyDate: tomorrow,
      fromCode: 'BPL',
      toCode: 'ET',
      coachClass: '3A',
      passengers: [{ name: 'Aarav Sharma', age: 29, gender: 'MALE', berthPreference: 'MB' }],
      requestedSeatIds: [b1Seats[1]._id],
      strictRequestedSeats: true,
      allowWaitlist: false,
      upgradeOptIn: true,
    });
  }

  // 5. Seed a Demo Waiting List booking for Aarav on 12061 (1A has 8 seats) so AI Prediction UI shows live data
  const shatabdiTrain = createdTrains[1];
  const dayAfter = getOffsetDateString(3);
  await createAndConfirmAtomicBooking({
    userId: priya._id,
    trainId: shatabdiTrain._id,
    journeyDate: dayAfter,
    fromCode: 'BPL',
    toCode: 'R',
    coachClass: '1A',
    passengers: Array.from({ length: 6 }).map((_, idx) => ({
      name: `Executive Group A${idx + 1}`,
      age: 30 + idx,
      gender: 'MALE',
    })),
  });
  await createAndConfirmAtomicBooking({
    userId: priya._id,
    trainId: shatabdiTrain._id,
    journeyDate: dayAfter,
    fromCode: 'BPL',
    toCode: 'R',
    coachClass: '1A',
    passengers: Array.from({ length: 2 }).map((_, idx) => ({
      name: `Executive Group B${idx + 1}`,
      age: 28 + idx,
      gender: 'FEMALE',
    })),
  });
  await createAndConfirmAtomicBooking({
    userId: aarav._id,
    trainId: shatabdiTrain._id,
    journeyDate: dayAfter,
    fromCode: 'BPL',
    toCode: 'R',
    coachClass: '1A',
    allowWaitlist: true,
    passengers: [{ name: 'Aarav Sharma', age: 29, gender: 'MALE', berthPreference: 'LB' }],
  });

  // 6. Seed Part 3 Real-Time Journey Management Demo Data
  const rajdhaniTrain = createdTrains[2]; // 12952
  const westernTrain = createdTrains[3]; // 11078
  await Promise.all([
    getOrInitTrainStatus(deccanTrain._id, tomorrow),
    getOrInitTrainStatus(shatabdiTrain._id, tomorrow),
    getOrInitPlatformInfo(deccanTrain._id, 'BPL'),
    getOrInitPlatformInfo(shatabdiTrain._id, 'BPL'),
    getOrInitPlatformInfo(rajdhaniTrain._id, 'NDLS'),
  ]);

  // Simulate a 25-min delay on 22101 at ET & a Connecting Journey monitor for Aarav (12952 -> 22101 at BPL)
  await createJourneyConnection({
    userId: aarav._id,
    firstTrainId: rajdhaniTrain._id,
    secondTrainId: deccanTrain._id,
    transferStationCode: 'BPL',
    journeyDate: tomorrow,
    fromCode: 'NDLS',
    toCode: 'R',
  });

  await simulateTrainStatusUpdate({
    trainId: deccanTrain._id,
    journeyDate: tomorrow,
    delayMinutes: 25,
    runningState: 'DELAYED',
    currentStationCode: 'BPL',
    delayReason: 'Simulated signal clearance delay at Bhopal outer',
  });

  await createAndBroadcastInterruption({
    trainId: westernTrain._id,
    journeyDate: tomorrow,
    interruptionType: 'ROUTE_INTERRUPTION',
    severity: 'MEDIUM',
    reason: 'Simulated single-line maintenance block near Itarsi (ET) — +30m speed restriction.',
    affectedStationCodes: ['BPL', 'ET', 'PUNE'],
    delayMinutes: 30,
    revisedEstimatedArrival: '11:45',
  });

  // 7. Seed Part 4 Passenger Assistance & Travel Services Demo Data
  await FoodItem.insertMany([
    {
      name: 'Executive Veg Thali',
      category: 'MEALS',
      description: 'Paneer butter masala, dal tadka, jeera rice, 3 rotis, salad & sweet.',
      price: 220,
      isVegetarian: true,
      preparationMinutes: 20,
      vendorName: 'Orbit Express Kitchen (Demo)',
      availableStations: ['BPL', 'ET', 'NGP', 'R', 'NDLS'],
    },
    {
      name: 'Royal Biryani Combo',
      category: 'COMBOS',
      description: 'Fragrant vegetable dum biryani with raita and masala buttermilk.',
      price: 260,
      isVegetarian: true,
      preparationMinutes: 20,
      vendorName: 'Deccan Pantry Hub (Demo)',
      availableStations: ['BPL', 'ET', 'NGP', 'R', 'SBC', 'MAS'],
    },
    {
      name: 'Masala Dosa & Filter Coffee',
      category: 'COMBOS',
      description: 'Crispy dosa with sambar, coconut chutney, and hot filter coffee.',
      price: 150,
      isVegetarian: true,
      preparationMinutes: 15,
      vendorName: 'Southern Tiffin Express (Demo)',
      availableStations: ['SBC', 'MAS', 'NGP', 'BPL'],
    },
    {
      name: 'Poha & Jalebi Breakfast Box',
      category: 'SNACKS',
      description: 'Bhopal specialty steamed poha with sev, lemon, and crisp jalebi.',
      price: 95,
      isVegetarian: true,
      preparationMinutes: 10,
      vendorName: 'Central Junction Cafe (Demo)',
      availableStations: ['BPL', 'ET', 'JHS', 'AGC'],
    },
    {
      name: 'Grilled Paneer Tikka Sandwich',
      category: 'SNACKS',
      description: 'Whole-wheat grilled sandwich packed with spiced cottage cheese.',
      price: 130,
      isVegetarian: true,
      preparationMinutes: 12,
      vendorName: 'Orbit Express Kitchen (Demo)',
      availableStations: ['BPL', 'ET', 'NGP', 'R', 'NDLS', 'PUNE'],
    },
    {
      name: 'Kulhad Masala Chai (2 Cups)',
      category: 'BEVERAGES',
      description: 'Freshly brewed cardamom & ginger tea served hot.',
      price: 60,
      isVegetarian: true,
      preparationMinutes: 8,
      vendorName: 'Chai Orbit Express (Demo)',
      availableStations: ['BPL', 'ET', 'NGP', 'R', 'NDLS', 'AGC', 'JHS', 'PUNE', 'CSMT'],
    },
    {
      name: 'Cold Brew Iced Coffee',
      category: 'BEVERAGES',
      description: 'Chilled lightly sweetened arabica cold brew.',
      price: 110,
      isVegetarian: true,
      preparationMinutes: 5,
      vendorName: 'Chai Orbit Express (Demo)',
      availableStations: ['BPL', 'NGP', 'NDLS', 'PUNE', 'SBC'],
    },
    {
      name: 'Gulab Jamun (2 Pcs)',
      category: 'DESSERTS',
      description: 'Warm cardamom syrup khoya dumplings.',
      price: 75,
      isVegetarian: true,
      preparationMinutes: 5,
      vendorName: 'Orbit Express Kitchen (Demo)',
      availableStations: ['BPL', 'ET', 'NGP', 'R', 'NDLS'],
    },
  ]);

  await TravelExpense.create({
    user: aarav._id,
    sourceCode: 'BPL',
    destinationCode: 'ET',
    journeyDate: tomorrow,
    passengersCount: 2,
    estimated: { ticket: 1200, food: 500, hotel: 1500, localTransport: 300, other: 200 },
    actual: { ticket: 1200, food: 260, hotel: 0, localTransport: 0, other: 0 },
    totalEstimated: 3700,
    totalActual: 1460,
    perPassengerShare: 1850,
    budgetLimit: 4000,
    notes: 'Demo trip budget estimate for Bhopal → Itarsi excursion.',
  });

  await LostFoundReport.insertMany([
    {
      reportId: 'FND-401822',
      user: priya._id,
      reportType: 'FOUND',
      itemName: 'Navy Blue Sony Wireless Headphones',
      category: 'ELECTRONICS',
      description: 'Found near Coach B1 lower berth charging socket after arrival at Nagpur.',
      locationStationCode: 'NGP',
      locationDetails: 'Platform 1 / Coach B1',
      train: deccanTrain._id,
      trainNumber: deccanTrain.trainNumber,
      journeyDate: tomorrow,
      status: 'OPEN',
    },
    {
      reportId: 'LST-409110',
      user: aarav._id,
      reportType: 'LOST',
      itemName: 'Black Leather Passport Holder',
      category: 'DOCUMENTS',
      description: 'Misplaced near Bhopal Junction Platform 2 waiting lounge.',
      locationStationCode: 'BPL',
      locationDetails: 'Platform 2 Waiting Area',
      train: deccanTrain._id,
      trainNumber: deccanTrain.trainNumber,
      journeyDate: tomorrow,
      status: 'OPEN',
    },
  ]);

  await TravelReminder.insertMany([
    {
      user: aarav._id,
      title: 'Keep Govt ID & Ticket Orbit QR Pass ready',
      reminderTime: '06:00',
      category: 'DOCUMENT_CHECK',
      isCompleted: false,
      notes: 'Required for platform entry and boarding scan.',
    },
    {
      user: aarav._id,
      title: 'Reach Bhopal Jn Platform 2 before 06:15',
      reminderTime: '06:15',
      category: 'BOARDING',
      isCompleted: false,
      notes: 'Train 22101 departs at 06:30.',
    },
  ]);

  // 8. Seed Part 5 RBAC Roles & Demo Food Vendors
  await Role.insertMany([
    {
      code: 'SUPER_ADMIN',
      name: 'Super Admin',
      description: 'Full administrative access across all Ticket Orbit Parts 1–5.',
      permissions: ROLE_PERMISSION_DEFAULTS.SUPER_ADMIN,
      isSystemRole: true,
    },
    {
      code: 'TRAIN_MANAGER',
      name: 'Train Manager',
      description: 'Manage trains, routes, stations, coaches, seats, and live operations.',
      permissions: ROLE_PERMISSION_DEFAULTS.TRAIN_MANAGER,
      isSystemRole: true,
    },
    {
      code: 'BOOKING_MANAGER',
      name: 'Booking Manager',
      description: 'Monitor and manage bookings, waiting lists, and seat allocations.',
      permissions: ROLE_PERMISSION_DEFAULTS.BOOKING_MANAGER,
      isSystemRole: true,
    },
    {
      code: 'CUSTOMER_SUPPORT',
      name: 'Customer Support Staff',
      description: 'Manage passenger complaints, lost & found claims, accessibility, and emergency requests.',
      permissions: ROLE_PERMISSION_DEFAULTS.CUSTOMER_SUPPORT,
      isSystemRole: true,
    },
    {
      code: 'FOOD_VENDOR_MANAGER',
      name: 'Food Vendor Manager',
      description: 'Manage demo food vendors, menus, and simulated food orders.',
      permissions: ROLE_PERMISSION_DEFAULTS.FOOD_VENDOR_MANAGER,
      isSystemRole: true,
    },
    {
      code: 'ANALYTICS_VIEWER',
      name: 'Analytics Viewer',
      description: 'Read-only access to dashboards, AI analytics, revenue overview, and exports.',
      permissions: ROLE_PERMISSION_DEFAULTS.ANALYTICS_VIEWER,
      isSystemRole: true,
    },
  ]);

  await FoodVendor.insertMany([
    {
      vendorCode: 'VND-ORBIT',
      name: 'Orbit Express Kitchen (Demo)',
      description: 'North & Central Indian thalis, snacks, and desserts.',
      stationCodes: ['BPL', 'ET', 'NGP', 'R', 'NDLS', 'PUNE'],
      rating: 4.7,
      isActive: true,
    },
    {
      vendorCode: 'VND-DECCAN',
      name: 'Deccan Pantry Hub (Demo)',
      description: 'Biryani combos and regional meals.',
      stationCodes: ['BPL', 'ET', 'NGP', 'R', 'SBC', 'MAS'],
      rating: 4.5,
      isActive: true,
    },
    {
      vendorCode: 'VND-CHAI',
      name: 'Chai Orbit Express (Demo)',
      description: 'Hot kulhad chai and cold brew beverages.',
      stationCodes: ['BPL', 'ET', 'NGP', 'R', 'NDLS', 'AGC', 'JHS', 'PUNE', 'CSMT', 'SBC'],
      rating: 4.8,
      isActive: true,
    },
  ]);

  console.log('[Seed] Ticket Orbit demo railway network seeded successfully.');
  return { skipped: false, trainsCount: createdTrains.length };
}
