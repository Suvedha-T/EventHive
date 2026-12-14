require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET environment variable is required');
    }
    await connectDB();
    console.log('MongoDB connected successfully');

    app.listen(PORT, () => {
      console.log(`EventHive API server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start EventHive server:', error.message);
    process.exit(1);
  }
};

startServer();
