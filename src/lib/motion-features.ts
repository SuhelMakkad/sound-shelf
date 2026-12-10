import { domLayout } from "motion/react";

/**
 * Motion's animation and layout code, loaded after the app starts so it
 * stays out of the first download. Components render in their final state
 * until it arrives, which is what the first render wants anyway.
 */
export default domLayout;
