import { describe, expect, it } from "vitest";
import { groupScholarshipRoster, scholarshipRosterColumns, type ScholarshipRosterStudent } from "./scholarship-roster";

const student = (id: string, activeScholarshipType: string | null, pendingScholarshipType: string | null): ScholarshipRosterStudent => ({
  id,
  firstName: id,
  lastName: "Student",
  dni: null,
  matriculaUniversitaria: null,
  carrera: null,
  activeScholarshipType,
  pendingScholarshipType
});

describe("scholarship roster", () => {
  it("keeps the requested five-column order", () => {
    expect(scholarshipRosterColumns.map((column) => column.id)).toEqual([
      "full", "half", "none", "pending-full", "pending-half"
    ]);
  });

  it("groups students once and prioritizes an application in progress over an older award", () => {
    const groups = groupScholarshipRoster([
      student("full", "BECA_COMPLETA", null),
      student("half", "MEDIA_BECA", null),
      student("none", null, null),
      student("pending-full", null, "BECA_COMPLETA"),
      student("pending-half", null, "MEDIA_BECA"),
      student("changing-award", "BECA_COMPLETA", "MEDIA_BECA")
    ]);

    expect(groups.full.map(({ id }) => id)).toEqual(["full"]);
    expect(groups.half.map(({ id }) => id)).toEqual(["half"]);
    expect(groups.none.map(({ id }) => id)).toEqual(["none"]);
    expect(groups["pending-full"].map(({ id }) => id)).toEqual(["pending-full"]);
    expect(groups["pending-half"].map(({ id }) => id)).toEqual(["pending-half", "changing-award"]);
  });
});
