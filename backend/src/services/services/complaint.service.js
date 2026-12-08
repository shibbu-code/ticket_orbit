import crypto from 'crypto';
import { Complaint } from '../../models/Complaint.js';
import { Booking } from '../../models/Booking.js';
import { AppError } from '../../utils/AppError.js';
import { createAndEmitNotification } from '../notification.service.js';

function genComplaintId() {
  return `CMP-${crypto.randomInt(100000, 999999)}`;
}

export async function createComplaint({
  userId,
  bookingId = null,
  category,
  description,
  attachmentUrl = '',
}) {
  if (!category || !description || description.trim().length < 10) {
    throw new AppError(
      'Complaint category and a description of at least 10 characters are required.',
      400,
      'INVALID_COMPLAINT'
    );
  }

  let linkedBooking = null;
  if (bookingId) {
    linkedBooking = await Booking.findOne({ _id: bookingId, user: userId })
      .populate('train', 'trainNumber')
      .lean();
    if (!linkedBooking) {
      throw new AppError('Linked booking not found.', 404, 'BOOKING_NOT_FOUND');
    }
  }

  const created = await Complaint.create({
    complaintId: genComplaintId(),
    user: userId,
    booking: linkedBooking?._id || null,
    pnr: linkedBooking?.pnr || '',
    trainNumber: linkedBooking?.train?.trainNumber || '',
    category,
    description: description.trim(),
    attachmentUrl,
    status: 'Submitted',
    auditLog: [
      {
        updatedAt: new Date(),
        status: 'Submitted',
        updatedBy: userId,
        notes: 'Complaint submitted by passenger.',
      },
    ],
    isSimulated: true,
  });

  return created.toObject();
}

export async function listComplaints({ userId, role }) {
  const filter = role === 'ADMIN' ? {} : { user: userId };
  return Complaint.find(filter).sort({ createdAt: -1 }).lean();
}

export async function getComplaintById({ userId, role, id }) {
  const doc = await Complaint.findById(id).lean();
  if (!doc) throw new AppError('Complaint not found.', 404, 'COMPLAINT_NOT_FOUND');
  if (role !== 'ADMIN' && String(doc.user) !== String(userId)) {
    throw new AppError('You do not have permission to view this complaint.', 403, 'FORBIDDEN');
  }
  return doc;
}

export async function updateComplaintStatus({ adminUserId, id, status, adminResponse = '' }) {
  const doc = await Complaint.findById(id);
  if (!doc) throw new AppError('Complaint not found.', 404, 'COMPLAINT_NOT_FOUND');

  doc.status = status;
  if (adminResponse) doc.adminResponse = adminResponse.trim();
  doc.auditLog.push({
    updatedAt: new Date(),
    status,
    updatedBy: adminUserId,
    notes: adminResponse || `Status updated to ${status} by administrator.`,
  });
  await doc.save();

  await createAndEmitNotification({
    userId: doc.user,
    title: `Complaint ${doc.complaintId}: ${status}`,
    message: adminResponse || `Your complaint status has been updated to ${status}.`,
    type: 'COMPLAINT_UPDATE',
    actionUrl: '/services/complaints',
  });

  return doc.toObject();
}
