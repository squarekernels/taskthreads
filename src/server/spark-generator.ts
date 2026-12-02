import type { Idea, Topic } from '../utils/spark';

// Replace this server-only stub with the provider call described in the Spark plan.
const ideas: Record<Topic, readonly string[]> = {
  learn: [
    'Learn SQLite query plans. Run EXPLAIN QUERY PLAN on a local query, add an index for its filter, and compare the two plans.',
    'Explore request cancellation. Build a two-button demo that starts a slow fetch and cancels it with AbortController.',
    'Practice accessibility testing. Navigate one form with a screen reader, fix an unlabeled control, and repeat the same flow.',
    'Try property-based testing on a date formatter. Generate dates around midnight and check that formatting never changes the local day.',
  ],
  build: [
    'Build a CLI that scans a project’s Markdown files for broken relative links. Print each filename and missing target so you can fix them in one pass.',
    'Make a local screenshot sorter. Group screenshots by month and preview every move before writing any files.',
    'Build a clipboard-free color contrast checker. Enter two hex colors and show their contrast ratio beside a live text sample.',
    'Make an offline reading queue that imports a bookmarks file and picks one unread article under a time limit you choose.',
  ],
  smarter: [
    'Turn a recurring review comment into a lint rule or test. Start with one real example that should fail and one that should pass.',
    'Give your coding agent a failing acceptance test before asking for a fix. Review the test first, then let it change the implementation.',
    'Time your three slowest local checks. Make the fastest relevant check a separate script so you can run it after each small edit.',
    'Capture one hard-to-reproduce bug as a tiny fixture. Add the exact input and expected result beside the test that exercises it.',
  ],
};

export async function generateIdea(topic: Topic, previous?: number): Promise<Idea> {
  const options = ideas[topic];
  const cursor = previous === undefined ? Math.floor(Math.random() * options.length) : (previous + 1) % options.length;
  return { idea: options[cursor], cursor };
}
