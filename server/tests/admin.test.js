const jwt = require("jsonwebtoken");
const h = require("./helpers");

beforeAll(h.startDb);
afterEach(h.clearDb);
afterAll(h.stopDb);
beforeEach(h.quietConsole);
afterEach(() => jest.restoreAllMocks());

const adminData = (overrides = {}) => ({
  firstName: "Ada",
  lastName: "Admin",
  email: "admin@example.com",
  password: "Secret123!",
  ...overrides,
});

const createFirstAdmin = () =>
  h
    .api()
    .post("/api/admin/signup")
    .set("X-Admin-Setup-Key", process.env.ADMIN_SETUP_KEY)
    .send(adminData());

describe("admin signup", () => {
  test("is refused without auth", async () => {
    await h.api().post("/api/admin/signup").send(adminData()).expect(401);
  });

  test("is refused with a wrong setup key", async () => {
    await h
      .api()
      .post("/api/admin/signup")
      .set("X-Admin-Setup-Key", "wrong")
      .send(adminData())
      .expect(401);
  });

  test("is refused with a doctor token", async () => {
    const { token } = await h.signUpAndLoginDoctor();
    await h
      .api()
      .post("/api/admin/signup")
      .set("Authorization", token)
      .send(adminData())
      .expect(403);
  });

  test("works with the setup key and hides the password", async () => {
    const res = await createFirstAdmin().expect(201);
    expect(res.body.email).toBe("admin@example.com");
    expect(res.body.password).toBeUndefined();
  });

  test("an admin can create another admin", async () => {
    await createFirstAdmin().expect(201);
    const login = await h
      .api()
      .post("/api/admin/login")
      .send({ email: "admin@example.com", password: "Secret123!" })
      .expect(200);
    await h
      .api()
      .post("/api/admin/signup")
      .set("Authorization", login.body.token)
      .send(adminData({ email: "second@example.com" }))
      .expect(201);
  });

  test("rejects a duplicate email with 409", async () => {
    await createFirstAdmin().expect(201);
    await createFirstAdmin().expect(409);
  });
});

describe("admin login", () => {
  test("issues an admin token", async () => {
    await createFirstAdmin().expect(201);
    const res = await h
      .api()
      .post("/api/admin/login")
      .send({ email: "admin@example.com", password: "Secret123!" })
      .expect(200);
    expect(res.body.admin.password).toBeUndefined();
    expect(jwt.verify(res.body.token, process.env.JWT_SECRET).role).toBe("admin");
  });

  test("rejects a wrong password", async () => {
    await createFirstAdmin().expect(201);
    await h
      .api()
      .post("/api/admin/login")
      .send({ email: "admin@example.com", password: "nope" })
      .expect(401);
  });
});
