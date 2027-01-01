const jwt = require("jsonwebtoken");
const request = require("supertest");
const app = require("../app");
const User = require("../models/user.model");
const redis = require("../db/redis");

describe("GET /auth/me", () => {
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

  it("returns the current user for a valid token cookie", async () => {
    const user = await User.create(validUser);
    const token = signToken(user);

    const res = await request(app)
      .get("/auth/me")
      .set("Cookie", `token=${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty("user");
    expect(res.body.user.id).toBe(user._id.toString());
    expect(res.body.user.username).toBe(validUser.username);
    expect(res.body.user.email).toBe(validUser.email);
    expect(res.body.user.role).toBe(user.role);
    expect(res.body.user.password).toBeUndefined();
  });

  it("returns 401 when no token is provided", async () => {
    const res = await request(app).get("/auth/me");

    expect(res.statusCode).toBe(401);
  });

  it("returns 401 when the token is invalid", async () => {
    const res = await request(app)
      .get("/auth/me")
      .set("Cookie", "token=invalid-token");

    expect(res.statusCode).toBe(401);
  });

  it("returns 401 when the token is blacklisted in Redis", async () => {
    const user = await User.create(validUser);
    const token = signToken(user);
    await redis.set(`blacklist:${token}`, "true", "EX", 3600);

    const res = await request(app)
      .get("/auth/me")
      .set("Cookie", `token=${token}`);

    expect(res.statusCode).toBe(401);
  });

  it("returns 401 when the token user no longer exists", async () => {
    const user = await User.create(validUser);
    const token = signToken(user);
    await User.findByIdAndDelete(user._id);

    const res = await request(app)
      .get("/auth/me")
      .set("Cookie", `token=${token}`);

    expect(res.statusCode).toBe(401);
  });
});
