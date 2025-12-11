const express = require('express');
const router = express.Router();
const { 
  createRazorpayOrder, verifyAndSaveOrder, 
  requestBooking, manageBookingRequest, 
  getEventBookings, getMyOrders 
} = require('../controllers/orderController');

router.post('/payment/create', createRazorpayOrder);
router.post('/payment/verify', verifyAndSaveOrder);

router.post('/request', requestBooking);
router.put('/manage-request', manageBookingRequest);

router.get('/event/:eventId', getEventBookings);
router.get('/myorders/:userId', getMyOrders);

module.exports = router;