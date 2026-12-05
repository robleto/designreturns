/** npm run validate — validate every profile against the schema without a full build. */
import { getListedProfiles, loadAllProfiles } from "../lib/profiles";

try {
  const all = loadAllProfiles();
  const listed = getListedProfiles();
  console.log(`${all.length} profile(s) valid; ${listed.length} listed (admitted and within verification).`);
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
