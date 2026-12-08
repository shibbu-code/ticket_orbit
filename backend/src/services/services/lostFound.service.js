import crypto from 'crypto';
import { LostFoundReport } from '../../models/LostFoundReport.js';
import { LostFoundClaim } from '../../models/LostFoundClaim.js';
import { Train } from '../../models/Train.js';
import { AppError } from '../../utils/AppError.js';
import { createAndEmitNotification } from '../notification.service.js';

function genReportId(type) {
  return `${type === 'LOST' ? 'LST' : 'FND'}-${crypto.randomInt(100000, 999999)}`;
}

function genClaimId() {
  return `CLM-${crypto.randomInt(100000, 999999)}`;
}

/**
 * Strips reporter contact/identity fields from public Lost & Found search listings.
 */
function sanitizePublicReport(doc) {
  return {
    _id: doc._id,
    reportId: doc.reportId,
    reportType: doc.reportType,
    itemName: doc.itemName,
    category: doc.category,
    description: doc.description,
    locationStationCode: doc.locationStationCode,
    locationDetails: doc.locationDetails,
    trainNumber: doc.trainNumber,
    journeyDate: doc.journeyDate,
    photoUrl: doc.photoUrl,
    status: doc.status,
    createdAt: doc.createdAt,
  };
}

function computeMatchScore(target, candidate) {
  let score = 0;
  if (target.locationStationCode === candidate.locationStationCode) score += 40;
  if (target.category === candidate.category) score += 25;
  if (target.trainNumber && candidate.trainNumber && target.trainNumber === candidate.trainNumber) {
    score += 20;
  }
  const tWords = new Set(target.itemName.toLowerCase().split(/\s+/).filter((w) => w.length > 2));
  const cText = `${candidate.itemName} ${candidate.description}`.toLowerCase();
  for (const w of tWords) {
    if (cText.includes(w)) score += 15;
  }
  return Math.min(100, score);
}

export async function createLostFoundReport({
  userId,
  reportType,
  itemName,
  category = 'OTHER',
  description,
  locationStationCode,
  locationDetails = '',
  trainId = null,
  trainNumber = '',
  journeyDate = '',
  photoUrl = '',
}) {
  if (!['LOST', 'FOUND'].includes(reportType) || !itemName || !description || !locationStationCode) {
    throw new AppError(
      'reportType (LOST/FOUND), itemName, description, and locationStationCode are required.',
      400,
      'INVALID_LF_REPORT'
    );
  }

  let resolvedTrainNo = trainNumber;
  if (trainId && !resolvedTrainNo) {
    const t = await Train.findById(trainId).lean();
    if (t) resolvedTrainNo = t.trainNumber;
  }

  const created = await LostFoundReport.create({
    reportId: genReportId(reportType),
    user: userId,
    reportType,
    itemName: itemName.trim(),
    category,
    description: description.trim(),
    locationStationCode: locationStationCode.toUpperCase().trim(),
    locationDetails: locationDetails.trim(),
    train: trainId || null,
    trainNumber: resolvedTrainNo,
    journeyDate,
    photoUrl,
    status: 'OPEN',
    isSimulated: true,
  });

  // Find possible opposite-type matches
  const oppositeType = reportType === 'LOST' ? 'FOUND' : 'LOST';
  const candidates = await LostFoundReport.find({
    reportType: oppositeType,
    status: { $in: ['OPEN', 'MATCH_FOUND'] },
  }).lean();

  const matches = candidates
    .map((c) => ({ ...sanitizePublicReport(c), matchScore: computeMatchScore(created, c) }))
    .filter((c) => c.matchScore >= 40)
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 5);

  if (matches.length > 0) {
    created.status = 'MATCH_FOUND';
    await created.save();
  }

  return {
    report: sanitizePublicReport(created),
    possibleMatches: matches,
  };
}

export async function listLostFoundReports({ reportType = '', stationCode = '', q = '' } = {}) {
  const filter = {};
  if (reportType) filter.reportType = reportType.toUpperCase();
  if (stationCode) filter.locationStationCode = stationCode.toUpperCase();
  if (q) {
    filter.$or = [
      { itemName: { $regex: q, $options: 'i' } },
      { description: { $regex: q, $options: 'i' } },
      { reportId: { $regex: q, $options: 'i' } },
    ];
  }

  const list = await LostFoundReport.find(filter).sort({ createdAt: -1 }).limit(60).lean();
  return list.map(sanitizePublicReport);
}

export async function submitLostFoundClaim({ userId, reportId, verificationDetails }) {
  if (!verificationDetails || verificationDetails.trim().length < 8) {
    throw new AppError(
      'Please provide at least 8 characters of verification details describing unique identifiers.',
      400,
      'INVALID_CLAIM_DETAILS'
    );
  }

  const report = await LostFoundReport.findById(reportId);
  if (!report) throw new AppError('Lost & Found report not found.', 404, 'REPORT_NOT_FOUND');

  const existing = await LostFoundClaim.findOne({
    report: report._id,
    claimant: userId,
    status: { $in: ['Pending', 'Under Verification', 'Approved'] },
  });
  if (existing) {
    throw new AppError('You already have an active claim on this report.', 409, 'DUPLICATE_CLAIM');
  }

  const claim = await LostFoundClaim.create({
    claimId: genClaimId(),
    report: report._id,
    claimant: userId,
    verificationDetails: verificationDetails.trim(),
    status: 'Pending',
    auditLog: [
      {
        updatedAt: new Date(),
        status: 'Pending',
        updatedBy: userId,
        notes: 'Claim submitted by passenger.',
      },
    ],
  });

  if (report.status === 'OPEN' || report.status === 'MATCH_FOUND') {
    report.status = 'CLAIMED';
    await report.save();
  }

  return claim.toObject();
}

export async function listMyClaims(userId) {
  return LostFoundClaim.find({ claimant: userId })
    .sort({ createdAt: -1 })
    .populate('report', 'reportId itemName reportType locationStationCode status')
    .lean();
}

export async function listAllClaimsForAdmin() {
  return LostFoundClaim.find({})
    .sort({ createdAt: -1 })
    .populate('report', 'reportId itemName reportType locationStationCode description status')
    .populate('claimant', 'fullName email')
    .lean();
}

export async function reviewLostFoundClaim({ adminUserId, claimId, status, adminNotes = '' }) {
  const claim = await LostFoundClaim.findById(claimId);
  if (!claim) throw new AppError('Claim not found.', 404, 'CLAIM_NOT_FOUND');

  if (status === 'Returned' && !['Under Verification', 'Approved'].includes(claim.status)) {
    throw new AppError(
      'Item must be verified or approved before marking as Returned.',
      400,
      'VERIFICATION_REQUIRED'
    );
  }

  claim.status = status;
  if (adminNotes) claim.adminNotes = adminNotes.trim();
  claim.reviewedBy = adminUserId;
  claim.reviewedAt = new Date();
  claim.auditLog.push({
    updatedAt: new Date(),
    status,
    updatedBy: adminUserId,
    notes: adminNotes || `Claim reviewed as ${status}.`,
  });
  await claim.save();

  if (status === 'Returned') {
    await LostFoundReport.findByIdAndUpdate(claim.report, { $set: { status: 'RETURNED' } });
  } else if (status === 'Rejected') {
    await LostFoundReport.findByIdAndUpdate(claim.report, { $set: { status: 'OPEN' } });
  }

  await createAndEmitNotification({
    userId: claim.claimant,
    title: `Lost & Found Claim ${claim.claimId}: ${status}`,
    message: adminNotes || `Your claim status has been updated to ${status}.`,
    type: 'LOST_FOUND',
    actionUrl: '/services/lost-found',
  });

  return claim.toObject();
}
