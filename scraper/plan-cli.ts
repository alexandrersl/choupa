import { runPlan } from './schedule.ts';

// Prints the plan of a run of the collection workflow as "key=value" lines, for $GITHUB_OUTPUT.
// EVENT is github.event_name, TICK is "true" for a tick of the outside clock.
const plan = runPlan(process.env.EVENT ?? '', process.env.TICK === 'true', new Date());
for (const [key, value] of Object.entries(plan)) console.log(`${key}=${value}`);
