const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("../models/user.model");
const jwt = require("jsonwebtoken");
const redis = require("../db/redis");
const { extractToken } = require("../middlewares/auth.middleware");

async function registerUser(req, res) {
  try {
    // destructuring the request body for username, email, password, and fullName
    const {
      username,
      email,
      password,
      fullName: { firstName, lastName },
      role
    } = req.body;

    const existingUser = await User.findOne({
      // username ya phir email koi bhi hai toh
      $or: [{ email }, { username }],
    });

    // send kar denge error agar user already exists
    if (existingUser) {
      return res.status(409).json({
        message: "User with this email or username already exists",
      });
    }

    // password encryption
    const hashedPassword = await bcrypt.hash(password, 10);

    // finally user create
    const user = await User.create({
      username,
      email,
      password: hashedPassword,
      fullName: {
        firstName,
        lastName,
      },
      role:role || "user", // default role is user if not provided
    });

    // token creation
    const token = jwt.sign(
      {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" },
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: true,
      maxAge: 24 * 60 * 60 * 1000, // 1 day
    });

    // and message send kar denge ki user register ho gaya
    return res.status(201).json({
      message: "User registered successfully",
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        addresses: user.addresses,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "User with this email or username already exists",
      });
    }
    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: error.message,
      });
    }
    return res.status(500).json({
      message: "Internal server error",
    });
  }
}

async function loginUser(req, res) {
  try {
    const { username, email, password } = req.body;

    const query = { ...(email && { email }), ...(username && { username }) };
    const user = await User.findOne(query).select("+password");
    if (!user || !user.password) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const token = jwt.sign(
      {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" },
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: true,
      maxAge: 24 * 60 * 60 * 1000, // 1 day
    });

    return res.status(200).json({
      message: "User logged in successfully",
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        addresses: user.addresses,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Internal server error",
    });
  }
}

async function getCurrentUser(req, res) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    return res.status(200).json({
      message: "Current user fetched successfully",
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        addresses: user.addresses,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Internal server error",
    });
  }
}

async function logoutUser(req, res) {
  try {
    const token = extractToken(req);

    if (token) {
      let decoded;
      try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
      } catch (error) {
        // Ignore invalid/expired tokens so logout stays idempotent without polluting Redis.
        decoded = null;
      }

      if (decoded?.exp) {
        const ttl = decoded.exp - Math.floor(Date.now() / 1000);
        if (ttl > 0) {
          await redis.set(`blacklist:${token}`, "true", "EX", ttl);
        }
      }
    }

    res.clearCookie("token", {
      httpOnly: true,
      secure: true,
    });

    return res.status(200).json({
      message: "User logged out successfully",
    });
  } catch (error) {
    return res.status(500).json({
      message: "Internal server error",
    });
  }
}

async function getUserAddresses(req, res) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    return res.status(200).json({
      message: "Addresses fetched successfully",
      addresses: user.addresses,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Internal server error",
    });
  }
}

async function addUserAddress(req, res) {
  try {
    const { street, city, state, zip, country, isDefault = false } = req.body;

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    const shouldBeDefault = Boolean(isDefault);
    if (shouldBeDefault) {
      user.addresses.forEach((address) => {
        address.isDefault = false;
      });
    }

    user.addresses.push({
      street,
      city,
      state,
      zip,
      country,
      isDefault: shouldBeDefault,
    });

    await user.save();

    const addedAddress = user.addresses[user.addresses.length - 1];

    return res.status(201).json({
      message: "Address added successfully",
      address: addedAddress,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: error.message,
      });
    }
    return res.status(500).json({
      message: "Internal server error",
    });
  }
}

async function deleteUserAddress(req, res) {
  try {
    const { addressId } = req.params;

    if (!mongoose.isValidObjectId(addressId)) {
      return res.status(400).json({
        message: "Invalid address ID",
      });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    const address = user.addresses.id(addressId);
    if (!address) {
      return res.status(404).json({
        message: "Address not found",
      });
    }

    address.deleteOne();
    await user.save();

    return res.status(200).json({
      message: "Address deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      message: "Internal server error",
    });
  }
}

module.exports = {
  registerUser,
  loginUser,
  getCurrentUser,
  logoutUser,
  getUserAddresses,
  addUserAddress,
  deleteUserAddress,
};
