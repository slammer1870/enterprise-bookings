import { beforeEach, describe, expect, it, vi } from "vitest";

const { retrieveProduct } = vi.hoisted(() => ({
  retrieveProduct: vi.fn(),
}));

vi.mock("@repo/shared-utils", () => ({
  stripe: {
    products: {
      retrieve: retrieveProduct,
    },
  },
}));

describe("beforeClassPassTypeChange", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    retrieveProduct.mockResolvedValue({
      id: "prod_class_pass",
      name: "Class Pass",
      active: true,
      default_price: {
        type: "one_time",
        unit_amount: 3999,
      },
    });
  });

  it("preserves an explicit inactive status when updating an existing linked class pass type", async () => {
    const { beforeClassPassTypeChange } = await import(
      "../src/class-pass/hooks/before-class-pass-type-change"
    );

    const result = await beforeClassPassTypeChange({
      data: {
        status: "inactive",
        stripeProductId: "prod_class_pass",
      },
      originalDoc: {
        id: 1,
        status: "active",
        stripeProductId: "prod_class_pass",
      },
      req: {
        context: {},
        payload: {
          logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
        },
      },
    } as never);

    expect(result).toMatchObject({ status: "inactive" });
    expect(retrieveProduct).not.toHaveBeenCalled();
  });
});
