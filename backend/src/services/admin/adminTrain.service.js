import { Train } from '../../models/Train.js';
import { TrainRoute } from '../../models/TrainRoute.js';
import { Station } from '../../models/Station.js';
import { Coach } from '../../models/Coach.js';
import { Seat } from '../../models/Seat.js';
import { AppError } from '../../utils/AppError.js';
import { CLASS_MULTIPLIERS } from '../../utils/segmentHelpers.js';
import { recordAuditLog } from './auditSystem.service.js';

function createSeatsList(trainId, coach) {
  const seats = [];
  const pattern =
    coach.coachClass === 'CC'
      ? ['WS', 'MS', 'AS', 'AS', 'WS']
      : coach.coachClass === '1A'
      ? ['LB', 'UB', 'LB', 'UB']
      : coach.coachClass === '2A'
      ? ['LB', 'UB', 'LB', 'UB', 'SL', 'SU']
      : ['LB', 'MB', 'UB', 'LB', 'MB', 'UB', 'SL', 'SU'];

  const baySize = pattern.length;
  for (let n = 1; n <= coach.totalSeats; n += 1) {
    const berthType = pattern[(n - 1) % baySize];
    seats.push({
      train: trainId,
      coach: coach._id,
      coachCode: coach.coachCode,
      coachClass: coach.coachClass,
      seatNumber: n,
      seatLabel: `${coach.coachCode}-${n}`,
      berthType,
      bayNumber: Math.ceil(n / baySize),
      isWindow: ['WS', 'SL', 'LB'].includes(berthType),
      isAccessible: n <= 2,
    });
  }
  return seats;
}

export async function listAdminTrains({ q = '', type = '', includeInactive = true, page = 1, limit = 20 } = {}) {
  const filter = {};
  if (!includeInactive) filter.isActive = true;
  if (type) filter.type = type.toUpperCase();
  if (q) {
    filter.$or = [
      { trainNumber: { $regex: q, $options: 'i' } },
      { name: { $regex: q, $options: 'i' } },
    ];
  }

  const pageSize = Math.min(100, Number(limit));
  const skip = (Math.max(1, Number(page)) - 1) * pageSize;

  const [trains, total] = await Promise.all([
    Train.find(filter).sort({ trainNumber: 1 }).skip(skip).limit(pageSize).lean(),
    Train.countDocuments(filter),
  ]);

  const trainIds = trains.map((t) => t._id);
  const [routes, coaches] = await Promise.all([
    TrainRoute.find({ train: { $in: trainIds } }).lean(),
    Coach.find({ train: { $in: trainIds } }).sort({ coachOrder: 1 }).lean(),
  ]);

  const routeMap = new Map(routes.map((r) => [String(r.train), r.stops]));
  const coachMap = new Map();
  for (const c of coaches) {
    const k = String(c.train);
    if (!coachMap.has(k)) coachMap.set(k, []);
    coachMap.get(k).push(c);
  }

  const enriched = trains.map((t) => {
    const stops = routeMap.get(String(t._id)) || [];
    return {
      ...t,
      stops,
      sourceCode: stops[0]?.stationCode || '',
      destinationCode: stops[stops.length - 1]?.stationCode || '',
      coaches: coachMap.get(String(t._id)) || [],
    };
  });

  return { trains: enriched, total, page: Number(page), limit: pageSize };
}

export async function createAdminTrain({
  actor,
  trainNumber,
  name,
  type = 'SUPERFAST',
  baseFarePerKm = 1.25,
  runningDays = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
  stops = [],
  coaches = [],
}) {
  if (!trainNumber || !name || !Array.isArray(stops) || stops.length < 2) {
    throw new AppError(
      'trainNumber, name, and at least 2 route stops are required.',
      400,
      'INVALID_TRAIN_PAYLOAD'
    );
  }

  const cleanNumber = String(trainNumber).trim();
  const exists = await Train.findOne({ trainNumber: cleanNumber });
  if (exists) {
    throw new AppError(`Train number ${cleanNumber} already exists.`, 409, 'TRAIN_EXISTS');
  }

  // Validate station sequence & ascending distances
  const allStations = await Station.find({}).lean();
  const stMap = new Map(allStations.map((s) => [s.code, s]));
  let prevDist = -1;
  const resolvedStops = [];

  for (let i = 0; i < stops.length; i += 1) {
    const s = stops[i];
    const code = String(s.stationCode || s.code || '').toUpperCase().trim();
    const stDoc = stMap.get(code);
    if (!stDoc) {
      throw new AppError(`Unknown station code: ${code}`, 400, 'INVALID_STATION_CODE');
    }
    const dist = Number(s.distanceKm ?? i * 100);
    if (dist <= prevDist && i > 0) {
      throw new AppError('Route stop distances must strictly increase.', 400, 'INVALID_DISTANCE_SEQUENCE');
    }
    prevDist = dist;
    resolvedStops.push({
      station: stDoc._id,
      stationCode: stDoc.code,
      stationName: stDoc.name,
      stopOrder: i,
      arrivalTime: i === 0 ? null : s.arrivalTime || '10:00',
      departureTime: i === stops.length - 1 ? null : s.departureTime || '10:15',
      dayOffset: Number(s.dayOffset || 0),
      distanceKm: dist,
      platform: Number(s.platform || 1),
    });
  }

  const coachConfigs =
    Array.isArray(coaches) && coaches.length > 0
      ? coaches
      : [
          { coachCode: 'A1', coachClass: '2A', totalSeats: 12 },
          { coachCode: 'B1', coachClass: '3A', totalSeats: 16 },
          { coachCode: 'S1', coachClass: 'SL', totalSeats: 24 },
        ];

  const classes = [...new Set(coachConfigs.map((c) => c.coachClass.toUpperCase()))];

  const train = await Train.create({
    trainNumber: cleanNumber,
    name: name.trim(),
    type: type.toUpperCase(),
    runningDays,
    baseFarePerKm: Number(baseFarePerKm),
    classes,
    isActive: true,
  });

  await TrainRoute.create({ train: train._id, stops: resolvedStops });

  let order = 1;
  for (const cCfg of coachConfigs) {
    const cls = cCfg.coachClass.toUpperCase();
    const coach = await Coach.create({
      train: train._id,
      coachCode: cCfg.coachCode.toUpperCase(),
      coachClass: cls,
      coachOrder: order++,
      totalSeats: Number(cCfg.totalSeats || 16),
      fareMultiplier: CLASS_MULTIPLIERS[cls] || 1.0,
    });
    await Seat.insertMany(createSeatsList(train._id, coach));
  }

  await recordAuditLog({
    actor,
    action: 'CREATE_TRAIN',
    module: 'TRAINS',
    recordId: train._id,
    details: { trainNumber: train.trainNumber, name: train.name, stopsCount: resolvedStops.length },
  });

  return { train: train.toObject(), stops: resolvedStops };
}

export async function updateAdminTrain({ actor, id, updates }) {
  const train = await Train.findById(id);
  if (!train) throw new AppError('Train not found.', 404, 'TRAIN_NOT_FOUND');

  if (updates.name) train.name = updates.name.trim();
  if (updates.type) train.type = updates.type.toUpperCase();
  if (updates.baseFarePerKm !== undefined) train.baseFarePerKm = Number(updates.baseFarePerKm);
  if (Array.isArray(updates.runningDays)) train.runningDays = updates.runningDays;
  if (typeof updates.isActive === 'boolean') train.isActive = updates.isActive;
  await train.save();

  if (Array.isArray(updates.stops) && updates.stops.length >= 2) {
    const route = await TrainRoute.findOne({ train: train._id });
    if (route) {
      const allStations = await Station.find({}).lean();
      const stMap = new Map(allStations.map((s) => [s.code, s]));
      route.stops = updates.stops.map((s, idx) => {
        const code = String(s.stationCode).toUpperCase();
        const stDoc = stMap.get(code);
        return {
          station: stDoc?._id || s.station,
          stationCode: code,
          stationName: stDoc?.name || s.stationName || code,
          stopOrder: idx,
          arrivalTime: idx === 0 ? null : s.arrivalTime,
          departureTime: idx === updates.stops.length - 1 ? null : s.departureTime,
          dayOffset: Number(s.dayOffset || 0),
          distanceKm: Number(s.distanceKm || idx * 100),
          platform: Number(s.platform || 1),
        };
      });
      await route.save();
    }
  }

  await recordAuditLog({
    actor,
    action: 'UPDATE_TRAIN',
    module: 'TRAINS',
    recordId: train._id,
    details: { trainNumber: train.trainNumber, isActive: train.isActive },
  });

  return train.toObject();
}

export async function deactivateAdminTrain({ actor, id }) {
  const train = await Train.findByIdAndUpdate(
    id,
    { $set: { isActive: false } },
    { new: true }
  ).lean();
  if (!train) throw new AppError('Train not found.', 404, 'TRAIN_NOT_FOUND');

  await recordAuditLog({
    actor,
    action: 'DEACTIVATE_TRAIN',
    module: 'TRAINS',
    recordId: train._id,
    details: { trainNumber: train.trainNumber },
  });

  return train;
}

export async function listAdminStations() {
  return Station.find({}).sort({ name: 1 }).lean();
}

export async function createAdminStation({ actor, code, name, city, state, zone = 'CENTRAL', platformsCount = 4 }) {
  if (!code || !name || !city || !state) {
    throw new AppError('code, name, city, and state are required.', 400, 'INVALID_STATION');
  }
  const station = await Station.create({
    code: code.toUpperCase().trim(),
    name: name.trim(),
    city: city.trim(),
    state: state.trim(),
    zone,
    platformsCount: Number(platformsCount),
  });

  await recordAuditLog({
    actor,
    action: 'CREATE_STATION',
    module: 'TRAINS',
    recordId: station._id,
    details: { code: station.code, name: station.name },
  });

  return station.toObject();
}

export async function getTrainCoachesAndSeats(trainId) {
  const [train, coaches, seats] = await Promise.all([
    Train.findById(trainId).lean(),
    Coach.find({ train: trainId }).sort({ coachOrder: 1 }).lean(),
    Seat.find({ train: trainId }).sort({ coachCode: 1, seatNumber: 1 }).lean(),
  ]);
  if (!train) throw new AppError('Train not found.', 404, 'TRAIN_NOT_FOUND');
  return { train, coaches, seats };
}
