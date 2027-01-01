const jwt = require("jsonwebtoken");
const request = require("supertest");
const app = require("../app");
const User = require("../models/user.model");

describe("GET /auth/users/me/addresses", () => {
  const validUser = {
    username: "testuser",
    email: "test@example.com",
    password: "hashed-password",
    fullName: {
      firstName: "Test",
      lastName: "User",
    },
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

  it("returns saved addresses with isDefault for an authenticated user", async () => {
    const user = await User.create({
      ...validUser,
      addresses: [
        {
          street: "123 MG Road",
          city: "Pune",
          state: "Maharashtra",
          zip: "411001",
          country: "India",
          isDefault: true,
        },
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
    const token = signToken(user);

    const res = await request(app)
      .get("/auth/users/me/addresses")
      .set("Cookie", `token=${token}`);

    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.addresses)).toBe(true);
    expect(res.body.addresses).toHaveLength(2);
    expect(res.body.addresses).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          street: "123 MG Road",
          city: "Pune",
          state: "Maharashtra",
          zip: "411001",
          country: "India",
          isDefault: true,
        }),
        expect.objectContaining({
          street: "456 FC Road",
          city: "Pune",
          state: "Maharashtra",
          zip: "411004",
          country: "India",
          isDefault: false,
        }),
      ]),
    );
  });

  it("returns an empty array when the user has no saved addresses", async () => {
    const user = await User.create(validUser);
    const token = signToken(user);

    const res = await request(app)
      .get("/auth/users/me/addresses")
      .set("Cookie", `token=${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.addresses).toEqual([]);
  });

  it("returns 401 when no token is provided", async () => {
    const res = await request(app).get("/auth/users/me/addresses");

    expect(res.statusCode).toBe(401);
  });
});
