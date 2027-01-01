const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const request = require("supertest");
const app = require("../app");
const User = require("../models/user.model");

describe("DELETE /auth/users/me/addresses/:addressId", () => {
  const validUser = {
    username: "testuser",
    email: "test@example.com",
    password: "hashed-password",
    fullName: {
      firstName: "Test",
      lastName: "User",
    },
  };

  const sampleAddress = {
    street: "123 MG Road",
    city: "Pune",
    state: "Maharashtra",
    zip: "411001",
    country: "India",
    isDefault: true,
  };

  const signToken = (user) =>
    jwt.sign(
      {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" },
    );

  it("deletes an existing address belonging to the authenticated user", async () => {
    const user = await User.create({
      ...validUser,
      addresses: [
        sampleAddress,
        {
          street: "456 FC Road",
          city: "Pune",
          state: "Maharashtra",
          zip: "411004",
          country: "India",
          isDefault: false,
        },
      ],
    });
    const addressIdToDelete = user.addresses[0]._id.toString();
    const token = signToken(user);

    const res = await request(app)
      .delete(`/auth/users/me/addresses/${addressIdToDelete}`)
      .set("Cookie", `token=${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty("message");

    const savedUser = await User.findById(user._id);
    expect(savedUser.addresses).toHaveLength(1);
    expect(savedUser.addresses[0]._id.toString()).not.toBe(addressIdToDelete);
  });

  it("returns 404 when the address does not exist or belongs to another user", async () => {
    const user = await User.create(validUser);
    const otherUser = await User.create({
      username: "otheruser",
      email: "other@example.com",
      password: "hashed-password",
      fullName: {
        firstName: "Other",
        lastName: "User",
      },
      addresses: [sampleAddress],
    });
    const otherAddressId = otherUser.addresses[0]._id.toString();
    const missingAddressId = new mongoose.Types.ObjectId().toString();
    const token = signToken(user);

    const missingRes = await request(app)
      .delete(`/auth/users/me/addresses/${missingAddressId}`)
      .set("Cookie", `token=${token}`);
    expect(missingRes.statusCode).toBe(404);

    const otherRes = await request(app)
      .delete(`/auth/users/me/addresses/${otherAddressId}`)
      .set("Cookie", `token=${token}`);
    expect(otherRes.statusCode).toBe(404);

    const updatedOtherUser = await User.findById(otherUser._id);
    expect(updatedOtherUser.addresses).toHaveLength(1);
  });

  it("returns 400 when addressId is not a valid ObjectId", async () => {
    const user = await User.create(validUser);
    const token = signToken(user);

    const res = await request(app)
      .delete("/auth/users/me/addresses/not-a-valid-id")
      .set("Cookie", `token=${token}`);

    expect(res.statusCode).toBe(400);
  });

  it("returns 401 when no token is provided", async () => {
    const addressId = new mongoose.Types.ObjectId().toString();

    const res = await request(app).delete(
      `/auth/users/me/addresses/${addressId}`,
    );

    expect(res.statusCode).toBe(401);
  });
});
