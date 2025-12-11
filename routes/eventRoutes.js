const express = require('express');
const router = express.Router();
const { 
  createEvent, 
  getEvents, 
  getEventById, 
  getAllEventsForAdmin, 
  updateEventStatus ,
  getEventsByOrganizer
} = require('../controllers/eventController');

router.post('/', createEvent);
router.get('/', getEvents);
router.get('/admin/all', getAllEventsForAdmin);
router.get('/:id', getEventById);
router.get('/organizer/:organizerId', getEventsByOrganizer);

router.put('/:id/status', updateEventStatus); 

module.exports = router;