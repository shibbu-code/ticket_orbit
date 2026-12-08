import { Train } from '../../models/Train.js';
import { TrainStatus } from '../../models/TrainStatus.js';
import { PlatformInformation } from '../../models/PlatformInformation.js';
import { JourneyInterruption } from '../../models/JourneyInterruption.js';
import { JourneyConnection } from '../../models/JourneyConnection.js';
import { BoardingVerification } from '../../models/BoardingVerification.js';
import { getTrainLiveOccupancy } from '../journey/occupancy.service.js';
import { getAdminModelMetrics, getHistoricalAnalytics } from '../ai.service.js';

export async function getOperationsOverview({ journeyDate = '' } = {}) {
  const targetDate = journeyDate || new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const [statuses, platforms, interruptions, highRiskConns, verifiedBoardings, issuedBoardings] =
    await Promise.all([
      TrainStatus.find({ journeyDate: targetDate }).sort({ lastUpdatedAt: -1 }).lean(),
      PlatformInformation.find({}).sort({ lastUpdatedAt: -1 }).limit(20).lean(),
      JourneyInterruption.find({}).sort({ createdAt: -1 }).limit(15).lean(),
      JourneyConnection.find({ riskLevel: { $in: ['MEDIUM', 'HIGH'] } })
        .sort({ lastEvaluatedAt: -1 })
        .limit(15)
        .lean(),
      BoardingVerification.countDocuments({ status: 'VERIFIED' }),
      BoardingVerification.countDocuments({}),
    ]);

  return {
    journeyDate: targetDate,
    isSimulated: true,
    disclaimer: 'Real-time operational telemetry reflects simulated demo status records.',
    trainStatuses: statuses,
    platforms,
    interruptions,
    connectionRisks: highRiskConns,
    boardingStats: {
      totalIssuedPasses: issuedBoardings,
      verifiedCount: verifiedBoardings,
      pendingCount: Math.max(0, issuedBoardings - verifiedBoardings),
    },
    lastUpdatedAt: new Date().toISOString(),
  };
}

export async function getAllTrainsOccupancy({ journeyDate = '' } = {}) {
  const targetDate = journeyDate || new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const trains = await Train.find({ isActive: true }).sort({ trainNumber: 1 }).lean();

  const occupancies = [];
  for (const t of trains) {
    try {
      const occ = await getTrainLiveOccupancy({ trainId: t._id, journeyDate: targetDate });
      occupancies.push(occ);
    } catch {
      // skip if train has no route
    }
  }
  return { journeyDate: targetDate, trains: occupancies };
}

export async function getAdminAiAnalyticsData() {
  try {
    return await getHistoricalAnalytics();
  } catch (err) {
    return {
      unavailable: true,
      message: err.message,
      popular_routes: [],
      class_breakdown: [],
      monthly_trends: [],
    };
  }
}

export async function getAdminAiModelPerformanceData() {
  try {
    return await getAdminModelMetrics();
  } catch (err) {
    return {
      unavailable: true,
      message: err.message,
      classification_metrics: {},
      regression_metrics: {},
      recent_prediction_logs: [],
    };
  }
}
