const request = require("supertest");
const app = require("../app");

describe("POST /auth/logout", () => {
  it("clears the token cookie and returns 200 when logged in", async () => {
    const res = await request(app)
      .post("/auth/logout")
      .set("Cookie", "token=some-jwt-token");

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
  });

  it("is idempotent and returns 200 even without a token cookie", async () => {
    const res = await request(app).post("/auth/logout");

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty("message");
  });
});
