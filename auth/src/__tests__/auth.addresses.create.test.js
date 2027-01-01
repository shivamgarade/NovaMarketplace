const jwt = require("jsonwebtoken");
const request = require("supertest");
const app = require("../app");
const User = require("../models/user.model");

describe("POST /auth/users/me/addresses", () => {
  const validUser = {
    username: "testuser",
    email: "test@example.com",
    password: "hashed-password",
    fullName: {
      firstName: "Test",
      lastName: "User",
    },
  };

  const validAddress = {
    street: "123 MG Road",
    city: "Pune",
    state: "Maharashtra",
    zip: "411001",
    country: "India",
    isDefault: false,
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

  it("adds a valid address for an authenticated user and persists it", async () => {
    const user = await User.create(validUser);
    const token = signToken(user);

    const res = await request(app)
      .post("/auth/users/me/addresses")
      .set("Cookie", `token=${token}`)
      .send(validAddress);

    expect(res.statusCode).toBe(201);
    expect(res.body.address).toMatchObject(validAddress);

    const savedUser = await User.findById(user._id);
    expect(savedUser.addresses).toHaveLength(1);
    expect(savedUser.addresses[0]).toMatchObject(validAddress);
  });

  it("sets the new address as default and unsets the previous default", async () => {
    const user = await User.create({
      ...validUser,
      addresses: [
        {
          street: "100 Old Street",
          city: "Mumbai",
          state: "Maharashtra",
          zip: "400001",
          country: "India",
          isDefault: true,
        },
      ],
    });
    const token = signToken(user);

    const res = await request(app)
      .post("/auth/users/me/addresses")
      .set("Cookie", `token=${token}`)
      .send({
        ...validAddress,
        isDefault: true,
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.address.isDefault).toBe(true);

    const savedUser = await User.findById(user._id);
    expect(savedUser.addresses).toHaveLength(2);
    expect(savedUser.addresses[0].isDefault).toBe(false);
    expect(savedUser.addresses[1].isDefault).toBe(true);
  });

  it("returns 400 when required address fields are missing", async () => {
    const user = await User.create(validUser);
    const token = signToken(user);

    const res = await request(app)
      .post("/auth/users/me/addresses")
      .set("Cookie", `token=${token}`)
      .send({
        street: "123 MG Road",
      });

    expect(res.statusCode).toBe(400);

    const savedUser = await User.findById(user._id);
    expect(savedUser.addresses).toHaveLength(0);
  });

  it("returns 401 when no token is provided", async () => {
    const res = await request(app)
      .post("/auth/users/me/addresses")
      .send(validAddress);

    expect(res.statusCode).toBe(401);
  });
});
