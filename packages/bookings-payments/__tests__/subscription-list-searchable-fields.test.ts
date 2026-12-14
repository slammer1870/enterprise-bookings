import { describe, expect, it } from "vitest";
import { mergeListSearchAndWhere } from "payload/shared";

import { generateSubscriptionCollection } from "../src/membership/collections/subscriptions";

describe("subscriptions admin listSearchableFields", () => {
  it("searches nested user name/email and omits enum status", () => {
    const collectionConfig = generateSubscriptionCollection({
      enabled: true,
    });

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
