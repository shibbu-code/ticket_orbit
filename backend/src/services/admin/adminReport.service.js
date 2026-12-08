import crypto from 'crypto';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { Report } from '../../models/Report.js';
import { Booking } from '../../models/Booking.js';
import { User } from '../../models/User.js';
import { WaitingQueue } from '../../models/WaitingQueue.js';
import { Complaint } from '../../models/Complaint.js';
import { FoodOrder } from '../../models/FoodOrder.js';
import { AccessibilityRequest } from '../../models/AccessibilityRequest.js';
import { EmergencyRequest } from '../../models/EmergencyRequest.js';
import { PredictionLog } from '../../models/PredictionLog.js';
import { Seat } from '../../models/Seat.js';
import { SeatAllocation } from '../../models/SeatAllocation.js';
import { AppError } from '../../utils/AppError.js';
import { resolveDateFilter } from './adminDashboard.service.js';
import { getRevenueOverview } from './adminRevenue.service.js';
import { recordAuditLog } from './auditSystem.service.js';

const REPORT_PERMISSION_MAP = {
  BOOKINGS: 'BOOKINGS_VIEW',
  PASSENGERS: 'PASSENGERS_VIEW',
  OCCUPANCY: 'OPERATIONS_VIEW',
  WAITING_LIST: 'BOOKINGS_VIEW',
  COMPLAINTS: 'SUPPORT_MANAGE',
  FOOD_ORDERS: 'VENDORS_MANAGE',
  ASSISTANCE: 'SUPPORT_MANAGE',
  REVENUE: 'REVENUE_VIEW',
  AI_PREDICTIONS: 'AI_ANALYTICS_VIEW',
};

async function collectReportRows(reportType, filters = {}) {
  const dateMatch = resolveDateFilter(filters);

  switch (reportType) {
    case 'BOOKINGS': {
      const list = await Booking.find(dateMatch)
        .sort({ createdAt: -1 })
        .limit(500)
        .populate('train', 'trainNumber name')
        .lean();
      return list.map((b) => ({
        PNR: b.pnr,
        Train: b.train?.trainNumber || '',
        Route: `${b.fromStationCode}-${b.toStationCode}`,
        Date: b.journeyDate,
        Class: b.coachClass,
        Type: b.bookingType,
        Status: b.status,
        FareINR: b.totalFare,
      }));
    }
    case 'PASSENGERS': {
      const list = await User.find({ role: 'PASSENGER', ...dateMatch })
        .sort({ createdAt: -1 })
        .limit(500)
        .lean();
      return list.map((u) => ({
        Name: u.fullName,
        Email: u.email,
        Active: u.isActive !== false ? 'Yes' : 'No',
        PreferredBerth: u.preferredBerth,
        RegisteredAt: new Date(u.createdAt).toISOString().slice(0, 10),
      }));
    }
    case 'OCCUPANCY': {
      const [seats, allocs] = await Promise.all([
        Seat.aggregate([{ $group: { _id: '$coachClass', totalSeats: { $sum: 1 } } }]),
        SeatAllocation.aggregate([
          { $match: { status: 'ACTIVE' } },
          { $group: { _id: '$coachClass', activeAllocations: { $sum: 1 } } },
        ]),
      ]);
      const aMap = new Map(allocs.map((a) => [a._id, a.activeAllocations]));
      return seats.map((s) => ({
        CoachClass: s._id,
        TotalSeats: s.totalSeats,
        ActiveAllocations: aMap.get(s._id) || 0,
      }));
    }
    case 'WAITING_LIST': {
      const list = await WaitingQueue.find(dateMatch)
        .sort({ createdAt: -1 })
        .limit(500)
        .populate('train', 'trainNumber')
        .populate('booking', 'pnr')
        .lean();
      return list.map((w) => ({
        PNR: w.booking?.pnr || '',
        Train: w.train?.trainNumber || '',
        Route: `${w.fromStationCode}-${w.toStationCode}`,
        Date: w.journeyDate,
        Class: w.coachClass,
        QueuePosition: w.queueNumber,
        Status: w.status,
      }));
    }
    case 'COMPLAINTS': {
      const list = await Complaint.find(dateMatch).sort({ createdAt: -1 }).limit(500).lean();
      return list.map((c) => ({
        ComplaintID: c.complaintId,
        Category: c.category,
        Status: c.status,
        PNR: c.pnr || '-',
        SubmittedAt: new Date(c.createdAt).toISOString().slice(0, 10),
      }));
    }
    case 'FOOD_ORDERS': {
      const list = await FoodOrder.find(dateMatch).sort({ createdAt: -1 }).limit(500).lean();
      return list.map((o) => ({
        OrderNumber: o.orderNumber,
        Station: o.deliveryStationCode,
        ItemsCount: o.items.length,
        AmountINR: o.totalAmount,
        Status: o.status,
        Simulated: 'Yes',
      }));
    }
    case 'ASSISTANCE': {
      const [acc, emg] = await Promise.all([
        AccessibilityRequest.find(dateMatch).limit(250).lean(),
        EmergencyRequest.find(dateMatch).limit(250).lean(),
      ]);
      return [
        ...acc.map((a) => ({
          RequestID: a.requestId,
          Kind: 'Accessibility',
          Station: a.stationCode,
          Status: a.status,
        })),
        ...emg.map((e) => ({
          RequestID: e.requestId,
          Kind: 'Emergency (Demo)',
          Station: e.stationCode || '-',
          Status: e.status,
        })),
      ];
    }
    case 'REVENUE': {
      const rev = await getRevenueOverview(filters);
      return rev.dailyTrends.map((d) => ({
        Date: d.date,
        SimulatedBookingGrossINR: d.bookingsGross,
        SimulatedFoodGrossINR: d.foodGross,
        EstimatedMargin5PctINR: Math.round((d.bookingsGross + d.foodGross) * 0.05),
      }));
    }
    case 'AI_PREDICTIONS': {
      const logs = await PredictionLog.find(dateMatch).sort({ createdAt: -1 }).limit(500).lean();
      return logs.map((l) => ({
        Type: l.predictionType,
        Train: l.trainNumber || '-',
        Route: `${l.sourceStation}-${l.destinationStation}`,
        Class: l.bookingClass,
        Model: l.modelUsed,
        LatencyMs: l.latencyMs,
        Status: l.status,
      }));
    }
    default:
      throw new AppError(`Unsupported reportType: ${reportType}`, 400, 'INVALID_REPORT_TYPE');
  }
}

export async function generateAdminReport({
  actor,
  userPermissions,
  reportType,
  format = 'CSV',
  filters = {},
}) {
  const typeUpper = String(reportType || '').toUpperCase();
  const fmtUpper = String(format || 'CSV').toUpperCase();
  const requiredPerm = REPORT_PERMISSION_MAP[typeUpper];
  if (!requiredPerm) {
    throw new AppError('Invalid report type.', 400, 'INVALID_REPORT_TYPE');
  }
  if (!userPermissions.includes(requiredPerm)) {
    throw new AppError(
      `Missing permission ${requiredPerm} required to export ${typeUpper} report.`,
      403,
      'INSUFFICIENT_PERMISSION'
    );
  }
  if (!['CSV', 'XLSX', 'PDF'].includes(fmtUpper)) {
    throw new AppError('Supported export formats are CSV, XLSX, and PDF.', 400, 'INVALID_FORMAT');
  }

  const rows = await collectReportRows(typeUpper, filters);
  const report = await Report.create({
    reportId: `RPT-${crypto.randomInt(100000, 999999)}`,
    title: `Ticket Orbit ${typeUpper.replace(/_/g, ' ')} Report`,
    reportType: typeUpper,
    format: fmtUpper,
    filters,
    recordCount: rows.length,
    status: 'READY',
    generatedBy: actor._id,
  });

  await recordAuditLog({
    actor,
    action: 'GENERATE_REPORT',
    module: 'REPORTS',
    recordId: report._id,
    details: { reportId: report.reportId, reportType: typeUpper, format: fmtUpper, recordCount: rows.length },
  });

  return report.toObject();
}

export async function listAdminReports() {
  return Report.find({})
    .sort({ createdAt: -1 })
    .limit(50)
    .populate('generatedBy', 'fullName email')
    .lean();
}

export async function buildReportDownload({ reportId, userPermissions }) {
  const report = await Report.findById(reportId).lean();
  if (!report) throw new AppError('Report not found.', 404, 'REPORT_NOT_FOUND');

  const requiredPerm = REPORT_PERMISSION_MAP[report.reportType];
  if (requiredPerm && !userPermissions.includes(requiredPerm)) {
    throw new AppError('Insufficient permission to download this report.', 403, 'FORBIDDEN');
  }

  const rows = await collectReportRows(report.reportType, report.filters);
  const headers = rows.length ? Object.keys(rows[0]) : ['Message'];
  const effectiveRows = rows.length ? rows : [{ Message: 'No records matched filter criteria.' }];

  if (report.format === 'CSV') {
    const csvLines = [
      `# ${report.title} (${report.reportId}) | Generated: ${new Date(report.createdAt).toISOString()}`,
      headers.join(','),
      ...effectiveRows.map((r) =>
        headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(',')
      ),
    ];
    return {
      filename: `${report.reportId}_${report.reportType}.csv`,
      mimeType: 'text/csv; charset=utf-8',
      buffer: Buffer.from(csvLines.join('\n'), 'utf8'),
    };
  }

  if (report.format === 'XLSX') {
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet(report.reportType.slice(0, 31));
    sheet.addRow([`${report.title} (${report.reportId})`]);
    sheet.addRow([`Generated: ${new Date(report.createdAt).toISOString()}`]);
    sheet.addRow([]);
    sheet.addRow(headers);
    for (const r of effectiveRows) {
      sheet.addRow(headers.map((h) => r[h] ?? ''));
    }
    const buf = await wb.xlsx.writeBuffer();
    return {
      filename: `${report.reportId}_${report.reportType}.xlsx`,
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from(buf),
    };
  }

  // PDF generation via pdfkit
  const pdfBuffer = await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(16).fillColor('#0A192F').text(report.title);
    doc.fontSize(9).fillColor('#475569').text(`Report ID: ${report.reportId} | Records: ${rows.length} | Timestamp: ${new Date(report.createdAt).toISOString()}`);
    doc.moveDown();

    doc.fontSize(9).fillColor('#1D4ED8').text(headers.join('  |  '));
    doc.moveDown(0.5);
    doc.fillColor('#0F172A');

    for (const r of effectiveRows.slice(0, 80)) {
      doc.fontSize(8).text(headers.map((h) => String(r[h] ?? '')).join('  |  '));
    }
    doc.end();
  });

  return {
    filename: `${report.reportId}_${report.reportType}.pdf`,
    mimeType: 'application/pdf',
    buffer: pdfBuffer,
  };
}
