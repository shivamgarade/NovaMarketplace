const jwt = require("jsonwebtoken");
const request = require("supertest");
const app = require("../app");
const User = require("../models/user.model");
const redis = require("../db/redis");

describe("POST /auth/logout", () => {
  const createTokenForUser = async () => {
    const user = await User.create({
      username: "testuser",
      email: "test@example.com",
      password: "hashed-password",
      fullName: {
        firstName: "Test",
        lastName: "User",
      },
    });

    return jwt.sign(
      {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" },
    );
  };

  it("clears the token cookie, blacklists the token in Redis, and blocks /auth/me", async () => {
    const token = await createTokenForUser();

    const res = await request(app)
      .post("/auth/logout")
      .set("Cookie", `token=${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty("message");

    const setCookie = res.headers["set-cookie"];
    expect(setCookie).toBeDefined();
    expect(
      setCookie.some(
        (cookie) =>
          cookie.startsWith("token=;") &&
          /Expires=Thu, 01 Jan 1970|Max-Age=0/i.test(cookie),
      ),
    ).toBe(true);

    expect(redis.set).toHaveBeenCalledWith(
      `blacklist:${token}`,
      "true",
      "EX",
      expect.any(Number),
    );
    expect(await redis.get(`blacklist:${token}`)).toBe("true");

    const meRes = await request(app)
      .get("/auth/me")
      .set("Cookie", `token=${token}`);
    expect(meRes.statusCode).toBe(401);
  });

  it("is idempotent and returns 200 without writing to Redis when no token is sent", async () => {
    const res = await request(app).post("/auth/logout");

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty("message");
    expect(redis.set).not.toHaveBeenCalled();
  });

  it("still returns 200 and does not blacklist invalid tokens", async () => {
    const res = await request(app)
      .post("/auth/logout")
      .set("Cookie", "token=invalid-token");

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty("message");
    expect(redis.set).not.toHaveBeenCalled();
  });
});
