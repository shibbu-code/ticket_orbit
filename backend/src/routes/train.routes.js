import { Router } from 'express';
import {
  getTrainDetails,
  listStations,
  searchTrains,
} from '../services/trainSearch.service.js';
import {
  getSeatAllocationHistory,
  getSeatAvailabilityMap,
} from '../services/seatAllocation.service.js';

const router = Router();

router.get('/stations', async (req, res, next) => {
  try {
    const stations = await listStations(req.query.q || '');
    res.json({ success: true, data: { stations } });
  } catch (err) {
    next(err);
  }
});

router.get('/search', async (req, res, next) => {
  try {
    const { from, to, date, coachClass, trainType, onlyAvailable, sortBy } = req.query;
    const data = await searchTrains({
      fromCode: from,
      toCode: to,
      journeyDate: date,
      coachClass,
      trainType,
      onlyAvailable: onlyAvailable === 'true',
      sortBy,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/:trainId', async (req, res, next) => {
  try {
    const { from, to, date } = req.query;
    const data = await getTrainDetails(req.params.trainId, {
      fromCode: from,
      toCode: to,
      journeyDate: date,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/:trainId/seats', async (req, res, next) => {
  try {
    const { date, from, to, coachClass } = req.query;
    const data = await getSeatAvailabilityMap({
      trainId: req.params.trainId,
      journeyDate: date,
      fromCode: from,
      toCode: to,
      coachClass,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/:trainId/allocations/history', async (req, res, next) => {
  try {
    const { date, seatId } = req.query;
    const history = await getSeatAllocationHistory({
      trainId: req.params.trainId,
      journeyDate: date,
      seatId,
    });
    res.json({ success: true, data: { history } });
  } catch (err) {
    next(err);
  }
});

export default router;
