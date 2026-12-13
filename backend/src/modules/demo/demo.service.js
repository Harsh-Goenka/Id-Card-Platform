import crypto from "crypto";

import { Project } from "../projects/project.model.js";
import { CARD, buildSampleLayout } from "./demo.layout.js";

// Column names of the bundled spreadsheet (frontend/public/demo/students.xlsx).
export const SAMPLE_HEADERS = [
  "Student ID",
  "Full Name",
  "Course",
  "Batch",
  "Date of Birth",
  "Blood Group",
  "Valid Till",
];

const SAMPLE_RECORDS = 24;

/**
 * Returns the user's sample project, creating it the first time.
 *
 * Only the design is stored here. The spreadsheet, photos and template are
 * static files shipped with the website, loaded straight into the browser.
 */
export const getOrCreateSampleProject = async (userId) => {
  const existing = await Project.findOne({ owner: userId, isSample: true });

  if (existing) {
    return existing;
  }

  return Project.create({
    owner: userId,
    name: "Northbridge Student IDs",
    description:
      "Sample project: 24 student records, photos and a ready-made card design.",
    isSample: true,
    status: "ready",
    card: CARD,
    storage: { folderName: crypto.randomUUID() },
    excel: {
      uploaded: true,
      originalName: "students.xlsx",
      headers: SAMPLE_HEADERS,
      rowCount: SAMPLE_RECORDS,
    },
    photos: { uploaded: true, count: SAMPLE_RECORDS },
    template: {
      front: {
        uploaded: true,
        originalName: "northbridge-front.jpg",
        fileName: "front.jpg",
      },
    },
    layout: { objects: buildSampleLayout() },
  });
};
