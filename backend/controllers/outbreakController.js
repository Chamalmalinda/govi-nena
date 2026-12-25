const Outbreak = require('../models/Outbreak');
const Alert = require('../models/Alert');
const allowed = {
  "paddy": [
    "bacterial_leaf_blight",
    "bacterial_leaf_streak",
    "bacterial_panicle_blight",
    "blast",
    "brown_spot",
    "dead_heart",
    "downy_mildew",
    "hispa",
    "tungro"
  ],
  "chili": [
    "Bacterial Spot",
    "Cercospora Leaf Spot",
    "Curl Virus",
    "White spot"
  ],
  "tomato": [
    "Tomato___Bacterial_spot",
    "Tomato___Early_blight",
    "Tomato___Late_blight",
    "Tomato___Leaf_Mold",
    "Tomato___Septoria_leaf_spot",
    "Tomato___Spider_mites Two-spotted_spider_mite",
    "Tomato___Target_Spot",
    "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "Tomato___Tomato_mosaic_virus"
  ]
};


const capitalize = (str) => {
  if (!str) return '';
  return str.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
};


exports.createOutbreak = async (req, res) => {
  const { disease, crop, confidence, coordinates } = req.body;

  if(typeof crop!=="string" || !Object.hasOwn(allowed,crop) || !allowed[crop].includes(disease) ||
    !Number.isFinite(confidence) || confidence<70 || confidence>100 ||
    !Array.isArray(coordinates) || coordinates.length!==2 || !coordinates.every(Number.isFinite) ||
    Math.abs(coordinates[0])>180 || Math.abs(coordinates[1])>90 || req.body.source!=="gps" || req.body.isUncertain!==false)
    return res.status(400).json({message:"A confident, GPS-based report is required"});
  try {
    const point={type:"Point",coordinates:coordinates.map(n=>+n.toFixed(2))};
    const near=meters=>({$near:{$geometry:point,$maxDistance:meters}});
    const previous=await Outbreak.findOne({reporter:req.user.id,crop,disease,location:near(2000),
      timestamp:{$gte:new Date(Date.now()-86400000)}});
    if(previous) return res.json({duplicate:true});
    const newOutbreak = await Outbreak.create({reporter:req.user.id,crop,disease,confidence,location:point,
      locationName:point.coordinates.slice().reverse().join(", ")});
    const nearbyCases=await Outbreak.find({crop,disease,reporter:{$ne:null},
      timestamp:{$gte:new Date(Date.now()-7*86400000)},location:near(5000)}).select("+reporter").lean();
    const nearbyCount=new Set(nearbyCases.map(v=>String(v.reporter))).size;
    let alertCreated = false;
    let alertData = null;

  
    if (nearbyCount >= 3) {
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

      
      const recentAlerts = await Alert.find({
        crop,disease: newOutbreak.disease,
        createdAt: { $gte: twentyFourHoursAgo },
        location: {
          $near: {
            $geometry: { 
              type: "Point", 
              coordinates: newOutbreak.location.coordinates 
            },
            $maxDistance: 5000
          }
        }
      });

      if (recentAlerts.length === 0) {
       
        const cropName = capitalize(crop);
        const diseaseName = capitalize(disease);

        const alert = new Alert({
          title: `${cropName} ${diseaseName} Outbreak Alert!`,
          message: `Warning: Multiple cases of ${diseaseName} have been detected in your area. Please inspect your fields and apply recommended preventive measures.`,
          disease,
          crop,
          location: {
            type: 'Point',
            coordinates: newOutbreak.location.coordinates
          },
          radiusKm: 5
        });

        await alert.save();
        alertCreated = true;
        alertData = alert;
      }
    }

    res.status(201).json({
      message: 'Scan logged successfully',
      recorded: true,
      spreadDetection: {
        nearbyCasesCount: nearbyCount,
        alertGenerated: alertCreated,
        alert: alertData
      }
    });

  } catch (err) {
    console.error('Create Outbreak Error:', err.message);
    res.status(500).json({ message: 'Server error logging outbreak' });
  }
};


exports.getOutbreaks = async (req, res) => {
  try {
    const {
      lat,
      lng,
      radius = 5,
      disease,
      crop,
    } = req.query;


    if (!lat || !lng) {
      return res.status(400).json({
        message:
          "Please provide lat and lng query parameters.",
      });
    }

    const latitude = Number(lat);
    const longitude = Number(lng);
    const radiusKm = Number(radius);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      return res.status(400).json({
        message:
          "Latitude and longitude must be valid numbers.",
      });
    }

    if (
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return res.status(400).json({
        message:
          "Latitude or longitude is outside the valid range.",
      });
    }

    if (
      !Number.isFinite(radiusKm) ||
      radiusKm <= 0 || radiusKm>25 || [crop,disease].some(x=>x!==undefined && typeof x!=="string")
    ) {
      return res.status(400).json({
        message:
          "Radius must be a positive number.",
      });
    }

    const query = { timestamp:{$gte:new Date(Date.now()-7*86400000)},
      location: {
        $near: {
          $geometry: {
            type: "Point",
            coordinates: [
              longitude,
              latitude,
            ],
          },

          // Convert kilometres to metres
          $maxDistance: radiusKm * 1000,
        },
      },
    };


    if (
      crop &&
      crop !== "all"
    ) {
      query.crop =
        crop.toLowerCase();
    }

  
    if (
      disease &&
      disease !== "all"
    ) {
      query.disease = disease;
    }

    const outbreaks =
      await Outbreak.find(query).limit(100).lean();
    for(const row of outbreaks) row.location.coordinates=row.location.coordinates.map(n=>+n.toFixed(2));

    return res.status(200).json({
      filters: {
        latitude,
        longitude,
        radiusKm,
        crop: crop || "all",
        disease: disease || "all",
      },

      count: outbreaks.length,
      outbreaks,
    });
  } catch (err) {
    console.error(
      "Get Outbreaks Error:",
      err
    );

    return res.status(500).json({
      message:
        "Server error retrieving outbreaks.",
    });
  }
};
