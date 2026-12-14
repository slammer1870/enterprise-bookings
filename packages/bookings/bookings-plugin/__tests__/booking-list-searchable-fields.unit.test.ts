import { describe, expect, it } from "vitest";
import { mergeListSearchAndWhere } from "payload/shared";

import { generateBookingCollection } from "../src/collections/bookings";
import { DEFAULT_BOOKING_COLLECTION_SLUGS } from "../src/resolve-slugs";

describe("bookings admin listSearchableFields", () => {
  it("searches nested user name/email instead of the user relationship id", () => {
    const collectionConfig = generateBookingCollection(
      { enabled: true },
      DEFAULT_BOOKING_COLLECTION_SLUGS,
    );

    expect(collectionConfig.admin?.listSearchableFields).toEqual([
      "id",
      "user.email",
      "user.name",
    ]);

    const where = mergeListSearchAndWhere({
      collectionConfig: collectionConfig as Parameters<
        typeof mergeListSearchAndWhere
      >[0]["collectionConfig"],
      search: "Sam",
      where: {},
    });

    expect(where).toEqual({
      or: [
        { id: { like: "Sam" } },
        { "user.email": { like: "Sam" } },
        { "user.name": { like: "Sam" } },
      ],
    });
  });
});
