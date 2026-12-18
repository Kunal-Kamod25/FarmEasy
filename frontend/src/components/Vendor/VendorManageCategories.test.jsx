import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import VendorManageCategories from "./VendorManageCategories";

describe("VendorManageCategories", () => {
  const initialCategories = [
    {
      id: 1,
      name: "Seeds",
      description: "Quality seeds",
      subcategories: [{ id: 10, name: "Vegetable Seeds", description: "" }],
    },
  ];

  beforeEach(() => {
    localStorage.setItem("token", "test-token");
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  test("edits a category name and a subcategory name via PUT /api/vendor/categories/:id", async () => {
    const updatedCategories = [
      {
        id: 1,
        name: "Hybrid Seeds",
        description: "Quality seeds",
        subcategories: [{ id: 10, name: "Organic Veg Seeds", description: "" }],
      },
    ];

    global.fetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: initialCategories }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: [] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          message: "Category updated successfully",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: updatedCategories }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          message: "Subcategory updated successfully",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: updatedCategories }),
      });

    render(
      <MemoryRouter>
        <VendorManageCategories />
      </MemoryRouter>
    );

    expect(await screen.findByText("Seeds")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Edit Seeds" }));
    const catInput = screen.getByPlaceholderText("Category name");
    fireEvent.change(catInput, { target: { value: "Hybrid Seeds" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringMatching(/\/api\/vendor\/categories\/1$/),
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({ name: "Hybrid Seeds", description: "Quality seeds" }),
        })
      );
    });

    expect(await screen.findByText("Hybrid Seeds")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Edit Organic Veg Seeds" }));
    const subInput = screen.getByPlaceholderText("Subcategory name");
    fireEvent.change(subInput, { target: { value: "Heirloom Seeds" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringMatching(/\/api\/vendor\/categories\/10$/),
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({ name: "Heirloom Seeds", description: "" }),
        })
      );
    });
  });

  test("edits a brand name via PUT /api/brands/:brandId", async () => {
    global.fetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: [] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: [{ id: 6, name: "KisanKraft", description: "Agri tools" }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, message: "Brand updated successfully" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: [{ id: 6, name: "KisanKraft India", description: "Agri tools" }],
        }),
      });

    render(
      <MemoryRouter>
        <VendorManageCategories />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: "Brands" }));
    expect(await screen.findByText("KisanKraft")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Edit KisanKraft" }));
    fireEvent.change(screen.getByPlaceholderText("Brand name"), {
      target: { value: "KisanKraft India" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringMatching(/\/api\/brands\/6$/),
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({ name: "KisanKraft India", description: "Agri tools" }),
        })
      );
    });

    expect(await screen.findByText("KisanKraft India")).toBeInTheDocument();
  });
});
