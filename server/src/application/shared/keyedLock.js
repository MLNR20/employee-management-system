/**
 * Runs the work given for one key one piece at a time, in order, so that a check and the write that relies on
 * it cannot be interleaved with another. This holds within one server process, which is how the app runs.
 */
export const createKeyedLock = () => {
  const tails = new Map();
  return async (key, work) => {
    const before = tails.get(key) ?? Promise.resolve();
    const run = before.then(work);
    const tail = run.catch(() => {});
    tails.set(key, tail);
    try {
      return await run;
    } finally {
      if (tails.get(key) === tail) tails.delete(key);
    }
  };
};
