import crypto from "crypto";

import { Project } from "../projects/project.model.js";
import { CARD, SAMPLE_TEMPLATE, SAMPLE_VERSION, buildSampleLayout } from "./demo.layout.js";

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
const SAMPLE_NAME = "Card Engine Academy of Heroes";

/**
 * Returns the user's sample project, creating it the first time.
 *
 * Only the design is stored here. The spreadsheet, photos and template are
 * static files shipped with the website, loaded straight into the browser.
 */
const sampleTemplate = () => ({
  front: {
    uploaded: true,
    originalName: SAMPLE_TEMPLATE,
    fileName: "front.jpg",
  },
});

export const getOrCreateSampleProject = async (userId) => {
  const existing = await Project.findOne({ owner: userId, isSample: true });

  if (existing) {
    if ((existing.sampleVersion || 1) < SAMPLE_VERSION) {
      // The sample's design changed: bring it up to date.
      existing.name = SAMPLE_NAME;
      existing.card = { ...CARD, sides: "single" };
      existing.layout.objects = buildSampleLayout();
      existing.template = sampleTemplate();
      existing.sampleVersion = SAMPLE_VERSION;
      await existing.save();
    }

    return existing;
  }

  return Project.create({
    owner: userId,
    name: SAMPLE_NAME,
    description:
      "Sample project: 24 student records, photos and a ready-made card design.",
    isSample: true,
    sampleVersion: SAMPLE_VERSION,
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
    template: sampleTemplate(),
    layout: { objects: buildSampleLayout() },
  });
};
