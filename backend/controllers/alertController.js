const Alert = require('../models/Alert');


exports.getAlerts = async (req, res) => {
  const { lat, lng, radius } = req.query;

  if (!lat || !lng || ![lat,lng].every(v=>typeof v==="string" && Number.isFinite(+v)) || Math.abs(+lat)>90 || Math.abs(+lng)>180 || (radius!==undefined && !(typeof radius==="string" && +radius>=1 && +radius<=25))) {
    return res.status(400).json({ message: 'Please provide lat and lng query parameters' });
  }

  try {
    const searchRadius = radius ? Number(radius) * 1000 : 10000; 

    const alerts = await Alert.find({
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(lng), parseFloat(lat)]
          },
          $maxDistance: searchRadius
        }
      }
    }).limit(100).lean();
    for(const a of alerts) a.location.coordinates=a.location.coordinates.map(n=>+n.toFixed(2));
    res.json(alerts);
  } catch (err) {
    console.error('Get Alerts Error:', err.message);
    res.status(500).json({ message: 'Server error fetching alerts' });
  }
};


