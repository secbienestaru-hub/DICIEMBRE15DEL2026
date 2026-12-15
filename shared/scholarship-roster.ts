export type ScholarshipRosterStudent = {
  id: string;
  firstName: string;
  lastName: string;
  dni: string | null;
  matriculaUniversitaria: string | null;
  carrera: string | null;
  activeScholarshipType: string | null;
  pendingScholarshipType: string | null;
};

export const scholarshipRosterColumns = [
  { id: "full", title: "Beca completa" },
  { id: "half", title: "Media beca" },
  { id: "none", title: "Sin beca" },
  { id: "pending-full", title: "En trámite · beca completa" },
  { id: "pending-half", title: "En trámite · media beca" }
] as const;

export type ScholarshipRosterColumnId = (typeof scholarshipRosterColumns)[number]["id"];

export function groupScholarshipRoster(students: readonly ScholarshipRosterStudent[]) {
  const grouped: Record<ScholarshipRosterColumnId, ScholarshipRosterStudent[]> = {
    full: [],
    half: [],
    none: [],
    "pending-full": [],
    "pending-half": []
  };
  for (const student of students) {
    if (student.pendingScholarshipType === "BECA_COMPLETA") grouped["pending-full"].push(student);
    else if (student.pendingScholarshipType === "MEDIA_BECA") grouped["pending-half"].push(student);
    else if (student.activeScholarshipType === "BECA_COMPLETA") grouped.full.push(student);
    else if (student.activeScholarshipType === "MEDIA_BECA") grouped.half.push(student);
    else grouped.none.push(student);
  }
  return grouped;
}
