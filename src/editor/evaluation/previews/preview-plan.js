/** Only visible, enabled previews may schedule additional evaluation jobs. */
export function planNodePreviews(enabled, { previewJob, isVectorPreview, vectorMode, vectorComponentJob }) {
  const jobs = [];
  for (const id of enabled) {
    const job = previewJob(id);
    if (!job) continue;
    jobs.push(job);
    if (isVectorPreview(id) && vectorMode(id) !== 'Magnitude') {
      for (const component of ['x', 'y']) {
        const part = vectorComponentJob(id, component);
        if (part?.graph) jobs.push(part);
      }
    }
  }
  return jobs;
}
