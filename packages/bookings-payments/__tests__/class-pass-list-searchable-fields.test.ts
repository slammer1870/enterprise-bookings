import { describe, expect, it } from "vitest";
import { mergeListSearchAndWhere } from "payload/shared";

import { classPassesCollection } from "../src/class-pass/collections/class-passes";

describe("class-passes admin listSearchableFields", () => {
  it("searches nested user name/email and omits enum status", () => {
    const collectionConfig = classPassesCollection({});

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
