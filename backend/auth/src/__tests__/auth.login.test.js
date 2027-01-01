const bcrypt = require("bcryptjs");
const request = require("supertest");
const app = require("../app");
const User = require("../models/user.model");

describe("POST /auth/login", () => {
  const validUser = {
    username: "testuser",
    email: "test@example.com",
    password: "Password123!",
    fullName: {
      firstName: "Test",
      lastName: "User",
    },
  };

  const createTestUser = async () => {
    const hashedPassword = await bcrypt.hash(validUser.password, 10);
    return User.create({ ...validUser, password: hashedPassword });
  };

  it("logs in a user with valid email and password", async () => {
    await createTestUser();

    const res = await request(app).post("/auth/login").send({
      email: validUser.email,
      password: validUser.password,
    });

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty("user");
    expect(res.body.user.email).toBe(validUser.email);
    expect(res.body.user.username).toBe(validUser.username);
    expect(res.body.user.password).toBeUndefined();

    const setCookie = res.headers["set-cookie"];
    expect(setCookie).toBeDefined();
    expect(setCookie.some((cookie) => cookie.startsWith("token="))).toBe(true);
  });

  it("logs in a user with valid username and password", async () => {
    await createTestUser();

    const res = await request(app).post("/auth/login").send({
      username: validUser.username,
      password: validUser.password,
    });

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty("user");
    expect(res.body.user.email).toBe(validUser.email);
    expect(res.body.user.username).toBe(validUser.username);
    expect(res.body.user.password).toBeUndefined();

    const setCookie = res.headers["set-cookie"];
    expect(setCookie).toBeDefined();
    expect(setCookie.some((cookie) => cookie.startsWith("token="))).toBe(true);
  });

  it("rejects login with an incorrect password", async () => {
    await createTestUser();

    const res = await request(app).post("/auth/login").send({
      email: validUser.email,
      password: "WrongPassword123!",
    });

    expect(res.statusCode).toBe(401);
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("rejects login for a non-existent user", async () => {
    const res = await request(app).post("/auth/login").send({
      email: "nonexistent@example.com",
      password: validUser.password,
    });

    expect(res.statusCode).toBe(401);
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("returns 400 when required fields are missing", async () => {
    const res = await request(app).post("/auth/login").send({
      email: validUser.email,
    });

    expect(res.statusCode).toBe(400);
  });
});
