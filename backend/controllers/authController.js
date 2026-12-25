const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');


exports.register = async (req, res) => {
  const { name, email, phone, district, password } = req.body;

  try {

    let userByPhone = await User.findOne({ phone });
    if (userByPhone) {
      return res.status(400).json({ message: 'User already exists with this phone number' });
    }

    let userByEmail = await User.findOne({ email });
    if (userByEmail) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }


    const user = new User({
      name,
      email,
      phone,
      district,
      password
    });

    // Hash password
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);

    await user.save();

    // Sign JWT
    const payload = {
      id: user.id,
      
    };

    jwt.sign(
      payload,
      process.env.JWT_SECRET,
      { expiresIn: '7d' },
      (err, token) => {
        if (err) return res.status(500).json({message:"Session unavailable"});
        res.status(201).json({
          token,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            district: user.district
          }
        });
      }
    );
  } catch (err) {
    console.error('Register Error:', err.name);
    res.status(500).json({ message: 'Server error during registration' });
  }
};


exports.login = async (req, res) => {
  const { phone, password } = req.body;

  try {
   
    const user = await User.findOne({ phone });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

   
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Sign JWT
    const payload = {
      id: user.id,
      
    };

    jwt.sign(
      payload,
      process.env.JWT_SECRET,
      { expiresIn: '7d' },
      (err, token) => {
        if (err) return res.status(500).json({message:"Session unavailable"});
        res.json({
          token,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            district: user.district
          }
        });
      }
    );
  } catch (err) {
    console.error('Login Error:', err.name);
    res.status(500).json({ message: 'Server error during login' });
  }
};


exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(user);
  } catch (err) {
    console.error('Get Profile Error:', err.name);
    res.status(500).json({ message: 'Server error fetching user profile' });
  }
};
