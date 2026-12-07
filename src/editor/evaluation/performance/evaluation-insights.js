/** Summarize completed jobs only; missing profiles are never treated as zero work. */
export function evaluationInsights(jobs, results, retained, elapsedMs) {
  const byKey = new Map(results.map(entry => [entry.key, entry]));
  const rows = jobs.map(job => {
    const entry = byKey.get(job.key);
    const profile = entry?.profile;
    const timings = profile?.timings ?? [];
    return { key: job.key, phase: job.phase,
      status: !entry ? 'No result' : entry.error ? 'Failed' : !profile ? 'Not profiled' : 'Profiled',
      visits: profile ? timings.length : null,
      hits: profile ? timings.filter(row => row.cached).length : null,
      misses: profile ? timings.filter(row => !row.cached).length : null,
      ms: profile?.totalMs ?? null };
  });
  if (retained) rows.push({key:'main', phase:'Main graph', status:'Retained — not dispatched', visits:0,hits:0,misses:0,ms:null});
  return { elapsedMs, rows, dispatched:jobs.length };
}
