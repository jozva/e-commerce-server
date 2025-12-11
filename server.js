const express = require('express');
const dotenv = require('dotenv');
dotenv.config();
const cors = require('cors');
const connectDB = require('./config/db');
const eventRoutes = require('./routes/eventRoutes');
const userRoutes = require('./routes/userRoutes');
const orderRoutes = require('./routes/orderRoutes')


const app = express();

app.use(express.json()); 
app.use(cors()); 

connectDB();

app.get('/', (req, res) => {
    res.send('API is running successfully...');
});

app.use('/api/events', eventRoutes);
app.use('/api/users', userRoutes);
app.use('/api/orders', orderRoutes)

const PORT = process.env.PORT || 8000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});