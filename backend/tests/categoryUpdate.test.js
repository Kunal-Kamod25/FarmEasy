describe("categoryController.updateCategory", () => {
  beforeEach(() => {
    jest.resetModules();
  });

  const makeRes = () => {
    const res = {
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
    };
    return res;
  };

  test("updates a parent category name and regenerates slug", async () => {
    const mockQuery = jest
      .fn()
      .mockResolvedValueOnce([
        [{ id: 1, name: "Seeds", description: "Old desc", parent_id: null, slug: "seeds" }],
      ])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    jest.doMock("../config/db", () => ({ query: mockQuery }));
    const { updateCategory } = require("../controllers/categoryController");

    const req = { params: { id: "1" }, body: { name: "Organic Seeds", description: "Updated" } };
    const res = makeRes();

    await updateCategory(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      success: true,
      message: "Category updated successfully",
      data: {
        id: 1,
        parentId: null,
        name: "Organic Seeds",
        description: "Updated",
        slug: "organic-seeds",
      },
    });
    expect(mockQuery).toHaveBeenLastCalledWith(
      "UPDATE categories SET name = ?, description = ?, slug = ? WHERE id = ?",
      ["Organic Seeds", "Updated", "organic-seeds", "1"]
    );
  });

  test("updates a subcategory name while preserving existing description when omitted", async () => {
    const mockQuery = jest
      .fn()
      .mockResolvedValueOnce([
        [{ id: 5, name: "Urea", description: "Nitrogen", parent_id: 2, slug: "urea" }],
      ])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    jest.doMock("../config/db", () => ({ query: mockQuery }));
    const { updateCategory } = require("../controllers/categoryController");

    const req = { params: { id: "5" }, body: { name: "Nano Urea" } };
    const res = makeRes();

    await updateCategory(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body.message).toBe("Subcategory updated successfully");
    expect(res.body.data.name).toBe("Nano Urea");
    expect(res.body.data.description).toBe("Nitrogen");
  });

  test("rejects empty name and duplicate sibling name", async () => {
    const mockQuery = jest
      .fn()
      .mockResolvedValueOnce([
        [{ id: 5, name: "Urea", description: "", parent_id: 2, slug: "urea" }],
      ])
      .mockResolvedValueOnce([[{ id: 6 }]]);

    jest.doMock("../config/db", () => ({ query: mockQuery }));
    const { updateCategory } = require("../controllers/categoryController");

    const emptyRes = makeRes();
    await updateCategory({ params: { id: "5" }, body: { name: "   " } }, emptyRes);
    expect(emptyRes.statusCode).toBe(400);

    const dupRes = makeRes();
    await updateCategory({ params: { id: "5" }, body: { name: "NPK" } }, dupRes);
    expect(dupRes.statusCode).toBe(400);
    expect(dupRes.body.error).toContain("Subcategory with this name already exists");
  });
});
