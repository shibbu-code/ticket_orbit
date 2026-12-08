import crypto from 'crypto';
import { AccessibilityRequest } from '../../models/AccessibilityRequest.js';
import { EmergencyRequest } from '../../models/EmergencyRequest.js';
import { Booking } from '../../models/Booking.js';
import { Station } from '../../models/Station.js';
import { AppError } from '../../utils/AppError.js';
import { createAndEmitNotification } from '../notification.service.js';

const DEMO_STATION_ACCESSIBILITY = [
  {
    stationCode: 'BPL',
    stationName: 'Bhopal Junction',
    wheelchairsAvailable: true,
    rampsAndElevators: true,
    tactilePathways: true,
    batteryCartAvailable: true,
    accessibleRestrooms: true,
    helpDeskLocation: 'Platform 1 Main Concourse (Demo Info)',
  },
  {
    stationCode: 'ET',
    stationName: 'Itarsi Junction',
    wheelchairsAvailable: true,
    rampsAndElevators: true,
    tactilePathways: false,
    batteryCartAvailable: true,
    accessibleRestrooms: true,
    helpDeskLocation: 'Platform 1 Waiting Hall (Demo Info)',
  },
  {
    stationCode: 'NGP',
    stationName: 'Nagpur Junction',
    wheelchairsAvailable: true,
    rampsAndElevators: true,
    tactilePathways: true,
    batteryCartAvailable: true,
    accessibleRestrooms: true,
    helpDeskLocation: 'East Gate Divyangjan Desk (Demo Info)',
  },
  {
    stationCode: 'R',
    stationName: 'Raipur Junction',
    wheelchairsAvailable: true,
    rampsAndElevators: true,
    tactilePathways: true,
    batteryCartAvailable: false,
    accessibleRestrooms: true,
    helpDeskLocation: 'Platform 1 Inquiry Counter (Demo Info)',
  },
  {
    stationCode: 'NDLS',
    stationName: 'New Delhi',
    wheelchairsAvailable: true,
    rampsAndElevators: true,
    tactilePathways: true,
    batteryCartAvailable: true,
    accessibleRestrooms: true,
    helpDeskLocation: 'Paharganj & Ajmeri Gate Concourses (Demo Info)',
  },
];

export function getStationAccessibilityDirectory() {
  return {
    stations: DEMO_STATION_ACCESSIBILITY,
    disclaimer: 'Simulated station accessibility directory for prototype demonstration.',
  };
}

export async function createAccessibilityRequest({
  userId,
  bookingId = null,
  stationCode,
  journeyDate,
  assistanceTypes = [],
  notes = '',
}) {
  if (!stationCode || !journeyDate || !Array.isArray(assistanceTypes) || assistanceTypes.length === 0) {
    throw new AppError(
      'Station code, journey date, and at least one assistance type are required.',
      400,
      'INVALID_ACCESSIBILITY_REQUEST'
    );
  }

  let linkedBooking = null;
  if (bookingId) {
    linkedBooking = await Booking.findOne({ _id: bookingId, user: userId }).lean();
    if (!linkedBooking) throw new AppError('Linked booking not found.', 404, 'BOOKING_NOT_FOUND');
  }

  const station = await Station.findOne({ code: stationCode.toUpperCase() }).lean();

  const created = await AccessibilityRequest.create({
    requestId: `ACC-${crypto.randomInt(100000, 999999)}`,
    user: userId,
    booking: linkedBooking?._id || null,
    pnr: linkedBooking?.pnr || '',
    stationCode: stationCode.toUpperCase(),
    stationName: station?.name || stationCode.toUpperCase(),
    journeyDate,
    assistanceTypes,
    notes: notes.trim(),
    status: 'Requested',
    auditLog: [
      {
        updatedAt: new Date(),
        status: 'Requested',
        updatedBy: userId,
        notes: 'Accessibility assistance requested.',
      },
    ],
    isSimulated: true,
  });

  await createAndEmitNotification({
    userId,
    title: `Accessibility Request Logged (${created.requestId})`,
    message: `Your assistance request at ${created.stationCode} on ${created.journeyDate} has been received.`,
    type: 'ACCESSIBILITY',
    actionUrl: '/services/accessibility',
  });

  return created.toObject();
}

export async function listAccessibilityRequests({ userId, role }) {
  const filter = ['STAFF', 'ADMIN'].includes(role) ? {} : { user: userId };
  return AccessibilityRequest.find(filter).sort({ createdAt: -1 }).lean();
}

export async function updateAccessibilityStatus({
  actorId,
  actorRole,
  id,
  status,
  assignedStaffName = '',
  staffNotes = '',
}) {
  const doc = await AccessibilityRequest.findById(id);
  if (!doc) throw new AppError('Accessibility request not found.', 404, 'REQUEST_NOT_FOUND');

  const isStaff = ['STAFF', 'ADMIN'].includes(actorRole);
  const isOwner = String(doc.user) === String(actorId);

  if (!isStaff && !(isOwner && status === 'Cancelled' && doc.status === 'Requested')) {
    throw new AppError('Unauthorized to update this accessibility request.', 403, 'FORBIDDEN');
  }

  doc.status = status;
  if (assignedStaffName) doc.assignedStaffName = assignedStaffName.trim();
  if (staffNotes) doc.staffNotes = staffNotes.trim();
  doc.auditLog.push({
    updatedAt: new Date(),
    status,
    updatedBy: actorId,
    notes: staffNotes || `Status updated to ${status}.`,
  });
  await doc.save();

  await createAndEmitNotification({
    userId: doc.user,
    title: `Accessibility ${doc.requestId}: ${status}`,
    message: staffNotes || `Your assistance request at ${doc.stationCode} is now ${status}.`,
    type: 'ACCESSIBILITY',
    actionUrl: '/services/accessibility',
  });

  return doc.toObject();
}

export function getEmergencyDirectory() {
  return {
    disclaimer:
      'IMPORTANT: Ticket Orbit Emergency Assistance is a simulated prototype workflow. It does NOT dispatch official emergency responders or guarantee immediate help. For real emergencies, contact official emergency services directly.',
    officialGuidanceContacts: [
      { label: 'National Emergency Helpline (India)', number: '112', scope: 'Police / Fire / Medical' },
      { label: 'Railway Security / Passenger Helpline', number: '139', scope: 'General Rail Assistance' },
      { label: 'Ambulance / Medical Emergency', number: '108', scope: 'Urgent Medical Care' },
    ],
  };
}

export async function createEmergencyRequest({
  userId,
  bookingId = null,
  stationCode = '',
  issueCategory,
  description,
}) {
  if (!issueCategory || !description || description.trim().length < 8) {
    throw new AppError(
      'Issue category and description (at least 8 characters) are required.',
      400,
      'INVALID_EMERGENCY_REQUEST'
    );
  }

  let linkedBooking = null;
  if (bookingId) {
    linkedBooking = await Booking.findOne({ _id: bookingId, user: userId })
      .populate('train', 'trainNumber')
      .lean();
  }

  const created = await EmergencyRequest.create({
    requestId: `EMG-${crypto.randomInt(100000, 999999)}`,
    user: userId,
    booking: linkedBooking?._id || null,
    pnr: linkedBooking?.pnr || '',
    trainNumber: linkedBooking?.train?.trainNumber || '',
    stationCode: stationCode.toUpperCase() || linkedBooking?.fromStationCode || '',
    issueCategory,
    description: description.trim(),
    status: 'Submitted',
    auditLog: [
      {
        updatedAt: new Date(),
        status: 'Submitted',
        updatedBy: userId,
        notes: 'Demo emergency assistance request submitted.',
      },
    ],
    isSimulated: true,
  });

  await createAndEmitNotification({
    userId,
    title: `Emergency Request Logged (${created.requestId})`,
    message: 'Simulated request recorded. If immediate danger exists, please dial 112 / 139 directly.',
    type: 'EMERGENCY',
    actionUrl: '/services/emergency',
  });

  return created.toObject();
}

export async function listEmergencyRequests({ userId, role }) {
  const filter = ['STAFF', 'ADMIN'].includes(role) ? {} : { user: userId };
  return EmergencyRequest.find(filter).sort({ createdAt: -1 }).lean();
}

export async function updateEmergencyStatus({ staffId, id, status, staffNotes = '' }) {
  const doc = await EmergencyRequest.findById(id);
  if (!doc) throw new AppError('Emergency request not found.', 404, 'REQUEST_NOT_FOUND');

  doc.status = status;
  if (staffNotes) doc.staffNotes = staffNotes.trim();
  doc.auditLog.push({
    updatedAt: new Date(),
    status,
    updatedBy: staffId,
    notes: staffNotes || `Status updated to ${status}.`,
  });
  await doc.save();

  await createAndEmitNotification({
    userId: doc.user,
    title: `Assistance Update ${doc.requestId}: ${status}`,
    message: staffNotes || `Request status updated to ${status}.`,
    type: 'EMERGENCY',
    actionUrl: '/services/emergency',
  });

  return doc.toObject();
}
