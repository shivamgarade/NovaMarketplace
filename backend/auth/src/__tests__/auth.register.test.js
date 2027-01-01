const request = require("supertest");
const app = require("../app");
const User = require("../models/user.model");

describe("POST /auth/register", () => {
  const validUser = {
    username: "testuser",
    email: "test@example.com",
    password: "Password123!",
    fullName: {
      firstName: "Test",
      lastName: "User",
    },
  };

  it("registers a new user and hashes the password", async () => {
    const res = await request(app).post("/auth/register").send(validUser);

    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty("user");
    expect(res.body.user.username).toBe(validUser.username);
    expect(res.body.user.email).toBe(validUser.email);
    expect(res.body.user.role).toBe("user");
    expect(res.body.user.password).toBeUndefined();

    const savedUser = await User.findOne({ email: validUser.email }).select(
      "+password",
    );
    expect(savedUser).not.toBeNull();
    expect(savedUser.password).toBeDefined();
    expect(savedUser.password).not.toBe(validUser.password);
  });

  it("rejects duplicate email or username", async () => {
    await User.create(validUser);

    const res = await request(app).post("/auth/register").send(validUser);

    expect([400, 409]).toContain(res.statusCode);
    expect(await User.countDocuments()).toBe(1);
  });

  it("registers a seller when role is set to seller", async () => {
    const res = await request(app)
      .post("/auth/register")
      .send({ ...validUser, role: "seller" });

    expect(res.statusCode).toBe(201);
    expect(res.body.user.role).toBe("seller");

    const savedUser = await User.findOne({ email: validUser.email });
    expect(savedUser.role).toBe("seller");
  });

  it("returns 400 when role is invalid", async () => {
    const res = await request(app)
      .post("/auth/register")
      .send({ ...validUser, role: "admin" });

    expect(res.statusCode).toBe(400);
    expect(await User.countDocuments()).toBe(0);
  });

  it("returns 400 when required fields are missing", async () => {
    const res = await request(app).post("/auth/register").send({
      email: "missing@example.com",
    });

    expect(res.statusCode).toBe(400);
    expect(await User.countDocuments()).toBe(0);
  });
});
