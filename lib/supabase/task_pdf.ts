/**
 * Task PDF constants (plain module — NO "use server").
 *
 * Client components cannot import values from "use server" files, so the
 * bucket name + size limit live here for the HR upload form. The server
 * actions in daily_tasks.ts keep their own internal copy.
 */
export const TASK_PDF_BUCKET = "task-pdfs";

/** 10 MB client-side validation limit for HR task PDFs. */
export const MAX_PDF_BYTES = 10 * 1024 * 1024;
