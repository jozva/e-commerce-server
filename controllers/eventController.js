const Event = require('../models/Event');

const createEvent = async (req, res) => {
  try {
    const { title, description, date, time, location, category, ticketTypes , image } = req.body;
    
    
    const event = new Event({
      organizer: req.body.organizer, 
      title,
      description,
      date,
      time,
      location,
      category,
      ticketTypes,
      image:image || 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30'
    });

    const createdEvent = await event.save();
    res.status(201).json(createdEvent);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const getEvents = async (req, res) => {
  try {
    const events = await Event.find({ status: 'approved' });
    res.json(events);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getEventById = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (event) {
      res.json(event);
    } else {
      res.status(404).json({ message: 'Event not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
const getAllEventsForAdmin = async (req, res) => {
  try {
    const events = await Event.aggregate([
      {
        $lookup: {
          from: 'orders',
          let: { eventId: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ['$event', '$$eventId'] },
                status: 'confirmed' 
              }
            }
          ],
          as: 'orderData'
        }
      },

      {
        $lookup: {
          from: 'users',
          localField: 'organizer',
          foreignField: '_id',
          as: 'organizerInfo'
        }
      },
      { $unwind: '$organizerInfo' }, 
      
      {
        $addFields: {
          organizer: '$organizerInfo', 
          ticketsSold: { $sum: '$orderData.quantity' }, 
          totalRevenue: { $sum: '$orderData.totalPrice' } 
        }
      },
      
      { $project: { orderData: 0, 'organizerInfo.password': 0 } },
      
      { $sort: { createdAt: -1 } }
    ]);

    res.json(events);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateEventStatus = async (req, res) => {
  try {
    const { status } = req.body; 
    const event = await Event.findById(req.params.id);

    if (event) {
      event.status = status;
      const updatedEvent = await event.save();
      res.json(updatedEvent);
    } else {
      res.status(404).json({ message: 'Event not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
const getEventsByOrganizer = async (req, res) => {
  try {
    const organizerId = req.params.organizerId;
    const events = await Event.find({ organizer: organizerId }).sort({ createdAt: -1 });
    res.json(events);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { 
  createEvent, 
  getEvents, 
  getEventById, 
  getAllEventsForAdmin, 
  updateEventStatus ,
  getEventsByOrganizer
};

