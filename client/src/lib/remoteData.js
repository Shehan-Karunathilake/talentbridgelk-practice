// Bound READ requests even if the underlying client ignores AbortSignal.
export async function readWithDeadline(load, signal, timeoutMs = 15000) {
  const controller = new AbortController();
  let timer;
  let onAbort;
  try {
    const stopped = new Promise((_, reject) => {
      onAbort = () => {
        controller.abort();
        reject(new Error("Request cancelled"));
      };
      if (signal?.aborted) onAbort();
      else signal?.addEventListener("abort", onAbort, { once: true });
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error("Request timed out"));
      }, timeoutMs);
    });
    const result = Promise.resolve().then(() => {
      if (controller.signal.aborted) throw new Error("Request cancelled");
      return load(controller.signal);
    });
    return await Promise.race([result, stopped]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

export function requireRecords(data) {
  if (!Array.isArray(data) || data.some(item => !item || typeof item !== "object" ||
      typeof item._id !== "string" || !item._id)) {
    throw new Error("Unexpected server response");
  }
  return data;
}

export function normalizeJobForm(form, editing = false) {
  const title = form.title.trim();
  const company = form.company.trim();
  const location = form.location.trim();
  if (!title || !company || !location) throw new Error("Enter a job title, company and location.");
  if ([title, company, location].some(s => s.length > 150)) throw new Error("Job details must be 150 characters or fewer.");
  if (!["internship", "job", "part-time"].includes(form.type)) throw new Error("Choose a valid job type.");
  const stipend = String(form.stipend).trim();
  const amount = stipend === "" ? (editing ? 0 : undefined) : Number(stipend);
  if (amount !== undefined && (!Number.isFinite(amount) || amount < 0)) {
    throw new Error("Enter a valid, non-negative stipend.");
  }
  const skills = [...new Set(form.skills.split(",").map(s => s.trim()).filter(Boolean))];
  if (skills.length > 50 || skills.some(s => s.length > 100)) throw new Error("Use up to 50 skills, each at most 100 characters.");
  return { title, company, location, type: form.type, stipend: amount, skills };
}
