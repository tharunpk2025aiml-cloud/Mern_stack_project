const dotenv = require('dotenv');
dotenv.config();

const { connectDB } = require('./config/db');
const { createApp } = require('./app');

const PORT = parseInt(process.env.PORT, 10) || 5000;

const startServer = async () => {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET environment variable is required');
    }

    await connectDB();
    console.log('Connected to MongoDB');

    const app = createApp();
    app.listen(PORT, () => {
      console.log(`PulseWorks AI server running on http://localhost:${PORT} (${process.env.NODE_ENV || 'development'})`);
    });
  } catch (err) {
    console.error('Failed to start PulseWorks AI server:', err.message);
    process.exit(1);
  }
};

startServer();

