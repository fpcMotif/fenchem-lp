import { describe, expect, it } from "vitest";
import * as z from "zod/mini";

import catalogCategoryRows from "./data/catalog-categories.json";
import catalogGroupRows from "./data/catalog-groups.json";
import {
  catalogCategoryRowSchema,
  catalogGroupRowSchema,
  solutionAreaRowSchema,
  solutionRowSchema,
} from "./data/schemas";
import solutionAreaRows from "./data/solution-areas.json";
import solutionRows from "./data/solutions.json";

describe("products static JSON schemas", () => {
  it("validates solution-areas.json", () => {
    expect(() => z.array(solutionAreaRowSchema).parse(solutionAreaRows)).not.toThrow();
  });

  it("validates solutions.json", () => {
    expect(() => z.array(solutionRowSchema).parse(solutionRows)).not.toThrow();
  });

  it("validates catalog-categories.json", () => {
    expect(() => z.array(catalogCategoryRowSchema).parse(catalogCategoryRows)).not.toThrow();
  });

  it("validates catalog-groups.json", () => {
    expect(() => z.array(catalogGroupRowSchema).parse(catalogGroupRows)).not.toThrow();
  });
});
