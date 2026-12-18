describe("PUT /api/brands/:brandId", () => {
  beforeEach(() => {
    jest.resetModules();
  });

  const makeRes = () => ({
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  });

  const getPutHandler = () => {
    const router = require("../routes/brandsRoutes");
    const layer = router.stack.find(
      (l) => l.route && l.route.path === "/:brandId" && l.route.methods.put
    );
    return layer.route.stack[layer.route.stack.length - 1].handle;
  };

  test("updates a brand name and regenerates slug", async () => {
    const mockQuery = jest
      .fn()
      .mockResolvedValueOnce([
        [{ id: 2, name: "KisanKraft", description: "Tools", slug: "kisankraft" }],
      ])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    jest.doMock("../config/db", () => ({ query: mockQuery }));
    jest.doMock("../middleware/auth", () => (req, res, next) => next());

    const handler = getPutHandler();
    const req = { params: { brandId: "2" }, body: { name: "KisanKraft Pro", description: "Farm tools" } };
    const res = makeRes();

    await handler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: {
        id: 2,
        name: "KisanKraft Pro",
        description: "Farm tools",
        slug: "kisankraft-pro",
      },
      message: "Brand updated successfully",
    });
  });

  test("rejects empty name and duplicate brand name", async () => {
    const mockQuery = jest
      .fn()
      .mockResolvedValueOnce([
        [{ id: 2, name: "KisanKraft", description: null, slug: "kisankraft" }],
      ])
      .mockResolvedValueOnce([[{ id: 5 }]]);

    jest.doMock("../config/db", () => ({ query: mockQuery }));
    jest.doMock("../middleware/auth", () => (req, res, next) => next());

    const handler = getPutHandler();

    const emptyRes = makeRes();
    await handler({ params: { brandId: "2" }, body: { name: "  " } }, emptyRes);
    expect(emptyRes.statusCode).toBe(400);

    const dupRes = makeRes();
    await handler({ params: { brandId: "2" }, body: { name: "BioCrop Agro" } }, dupRes);
    expect(dupRes.statusCode).toBe(400);
    expect(dupRes.body.error).toContain("Brand with this name already exists");
  });
});
