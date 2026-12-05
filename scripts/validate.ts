/** npm run validate — validate every profile and job against its schema without a full build. */
import { getListedJobs, loadAllJobs } from "../lib/jobs";
import { JOB_LISTING_DAYS } from "../lib/taxonomy";
import { getListedProfiles, loadAllProfiles } from "../lib/profiles";

try {
  const all = loadAllProfiles();
  const listed = getListedProfiles();
  console.log(`${all.length} profile(s) valid; ${listed.length} listed (admitted and within verification).`);
  const jobs = loadAllJobs();
  console.log(`${jobs.length} job(s) valid; ${getListedJobs().length} listed (open and within ${JOB_LISTING_DAYS} days).`);
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
