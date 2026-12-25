const mongoose = require('mongoose');

const OutbreakSchema = new mongoose.Schema({
  reporter: { type: mongoose.Schema.Types.ObjectId, ref: "User", select:false },
  disease: {
    type: String,
    required: true,
    trim: true
  },
  crop: {
    type: String,
    required: true,
    enum: ['paddy', 'tomato', 'chili'],
    lowercase: true
  },
  confidence: {
    type: Number,
    required: true
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
      required: true
    },
    coordinates: {
      type: [Number], 
      required: true
    }
  },
  locationName: {
    type: String,
    default: 'Sri Lanka'
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
});


OutbreakSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Outbreak', OutbreakSchema);
