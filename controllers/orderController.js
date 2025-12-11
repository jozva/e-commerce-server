const Order = require('../models/Order');
const Event = require('../models/Event');
const Razorpay = require('razorpay');
const crypto = require('crypto');

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const createRazorpayOrder = async (req, res) => {
  try {
    const { amount, eventId, ticketName, quantity } = req.body;

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: "Event not found" });

    const ticket = event.ticketTypes.find(t => t.name === ticketName);
    if (!ticket) return res.status(400).json({ message: "Ticket type not found" });

    if (ticket.seats < quantity) {
      return res.status(400).json({ message: `Only ${ticket.seats} seats left!` });
    }

    const options = {
      amount: amount * 100, 
      currency: "INR",
      receipt: "receipt_" + Date.now(),
    };

    const order = await razorpay.orders.create(options);
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const verifyAndSaveOrder = async (req, res) => {
  try {
    const { 
      razorpay_order_id, razorpay_payment_id, razorpay_signature, 
      userId, eventId, ticketName, quantity, totalPrice 
    } = req.body;

    const sign = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSign = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(sign.toString())
      .digest("hex");

    if (razorpay_signature !== expectedSign) {
      return res.status(400).json({ message: "Invalid Payment Signature" });
    }

    const event = await Event.findById(eventId);
    const ticketIndex = event.ticketTypes.findIndex(t => t.name === ticketName);
    
    if (event.ticketTypes[ticketIndex].seats < quantity) {
      return res.status(400).json({ message: "Transaction Failed. Seats filled just now!" });
    }

    event.ticketTypes[ticketIndex].seats -= quantity;
    await event.save(); 

    const order = new Order({
      user: userId,
      event: eventId,
      ticketName,
      quantity,
      totalPrice,
      status: 'confirmed',
      paymentId: razorpay_payment_id
    });

    const createdOrder = await order.save();
    res.status(201).json({ message: "Order Placed Successfully", order: createdOrder });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const requestBooking = async (req, res) => {
  try {
    const { eventId, ticketName, quantity, userId, totalPrice } = req.body;

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: "Event not found" });

    const ticket = event.ticketTypes.find(t => t.name === ticketName);
    
    if (ticket.seats < quantity) {
      return res.status(400).json({ message: "Not enough seats to request!" });
    }

    const order = new Order({
      user: userId,
      event: eventId,
      ticketName,
      quantity,
      totalPrice,
      status: 'pending_approval',
      paymentId: 'manual_request'
    });

    await order.save();
    res.status(201).json({ message: "Request Sent to Organizer" });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


const manageBookingRequest = async (req, res) => {
  try {
    const { orderId, action } = req.body; 
    const order = await Order.findById(orderId);
    
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (action === 'reject') {
      order.status = 'rejected';
      await order.save();
      return res.json({ message: "Request Rejected" });
    }

    if (action === 'approve') {
      const event = await Event.findById(order.event);
      const ticketIndex = event.ticketTypes.findIndex(t => t.name === order.ticketName);

      if (event.ticketTypes[ticketIndex].seats < order.quantity) {
        return res.status(400).json({ message: "Cannot Approve. Seats are full now!" });
      }

      event.ticketTypes[ticketIndex].seats -= order.quantity;
      await event.save();

      order.status = 'confirmed';
      await order.save();
      return res.json({ message: "Request Approved & Seat Booked" });
    }

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.params.userId }).populate('event').sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getDashboardStats = async (req, res) => {
  try {
    const userId = req.params.userId;
    const User = require('../models/User'); 
    const user = await User.findById(userId);

    let matchStage = { status: 'confirmed' }; 

    if (user.role === 'organizer') {
      const myEvents = await Event.find({ organizer: userId }).select('_id');
      const myEventIds = myEvents.map(e => e._id);
      
      matchStage = { 
        event: { $in: myEventIds },
        status: 'confirmed' 
      };
    }

    const overallStats = await Order.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$totalPrice' },
          totalTickets: { $sum: '$quantity' },
          totalOrders: { $sum: 1 }
        }
      }
    ]);

    const eventStats = await Order.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: '$event',
          ticketsSold: { $sum: '$quantity' },
          revenue: { $sum: '$totalPrice' }
        }
      },
      {
        $lookup: {
          from: 'events',
          localField: '_id',
          foreignField: '_id',
          as: 'eventData'
        }
      },
      { $unwind: '$eventData' },
      {
        $project: {
          eventName: '$eventData.title',
          ticketsSold: 1,
          revenue: 1
        }
      }
    ]);

    res.json({
      overall: overallStats[0] || { totalRevenue: 0, totalTickets: 0, totalOrders: 0 },
      events: eventStats
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getEventBookings = async (req, res) => {
  try {
    const eventId = req.params.eventId;
    const orders = await Order.find({ event: eventId })
      .populate('user', 'name email')
      .sort({ createdAt: -1 });

    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const createOrder = async (req, res) => {
  try {
    const { userId, eventId, ticketName, quantity, totalPrice } = req.body;
    if (!userId || !eventId || !quantity || !totalPrice) {
      return res.status(400).json({ message: 'Please fill all fields' });
    }
    const order = new Order({
      user: userId, event: eventId, ticketName, quantity, totalPrice, status: 'confirmed'
    });
    const createdOrder = await order.save();
    res.status(201).json(createdOrder);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { 
  createRazorpayOrder, 
  verifyAndSaveOrder, 
  requestBooking, 
  manageBookingRequest, 
  getMyOrders, 
  getDashboardStats, 
  getEventBookings, 
  createOrder 
};