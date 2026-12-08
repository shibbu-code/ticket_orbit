import { Complaint } from '../../models/Complaint.js';
import { LostFoundReport } from '../../models/LostFoundReport.js';
import { LostFoundClaim } from '../../models/LostFoundClaim.js';
import { AccessibilityRequest } from '../../models/AccessibilityRequest.js';
import { EmergencyRequest } from '../../models/EmergencyRequest.js';

export async function listAdminComplaints({ status = '', category = '', page = 1, limit = 25 } = {}) {
  const filter = {};
  if (status) filter.status = status;
  if (category) filter.category = category;

  const pageSize = Math.min(100, Number(limit));
  const skip = (Math.max(1, Number(page)) - 1) * pageSize;

  const [complaints, total] = await Promise.all([
    Complaint.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .populate('user', 'fullName email')
      .lean(),
    Complaint.countDocuments(filter),
  ]);
  return { complaints, total, page: Number(page), limit: pageSize };
}

export async function listAdminLostFound({ reportType = '', status = '', page = 1, limit = 25 } = {}) {
  const filter = {};
  if (reportType) filter.reportType = reportType.toUpperCase();
  if (status) filter.status = status.toUpperCase();

  const pageSize = Math.min(100, Number(limit));
  const skip = (Math.max(1, Number(page)) - 1) * pageSize;

  const [reports, claims, total] = await Promise.all([
    LostFoundReport.find(filter).sort({ createdAt: -1 }).skip(skip).limit(pageSize).lean(),
    LostFoundClaim.find({})
      .sort({ createdAt: -1 })
      .limit(30)
      .populate('report', 'reportId itemName reportType locationStationCode status')
      .populate('claimant', 'fullName email')
      .lean(),
    LostFoundReport.countDocuments(filter),
  ]);

  return { reports, claims, total, page: Number(page), limit: pageSize };
}

export async function listAdminAccessibility({ status = '', page = 1, limit = 25 } = {}) {
  const filter = {};
  if (status) filter.status = status;

  const pageSize = Math.min(100, Number(limit));
  const skip = (Math.max(1, Number(page)) - 1) * pageSize;

  const [requests, total] = await Promise.all([
    AccessibilityRequest.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .populate('user', 'fullName email')
      .lean(),
    AccessibilityRequest.countDocuments(filter),
  ]);

  return { requests, total, page: Number(page), limit: pageSize };
}

export async function listAdminEmergency({ status = '', page = 1, limit = 25 } = {}) {
  const filter = {};
  if (status) filter.status = status;

  const pageSize = Math.min(100, Number(limit));
  const skip = (Math.max(1, Number(page)) - 1) * pageSize;

  const [requests, total] = await Promise.all([
    EmergencyRequest.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .populate('user', 'fullName email')
      .lean(),
    EmergencyRequest.countDocuments(filter),
  ]);

  return {
    requests,
    total,
    page: Number(page),
    limit: pageSize,
    disclaimer: 'Simulated demo emergency assistance requests — not a live emergency dispatch system.',
  };
}
