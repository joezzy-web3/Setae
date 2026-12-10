// Model B (rug risk), on trial until 15 December (prereg_model_b.md).
import W from "../data/model_b.json";
import { rugRiskWith, rugLevel } from "./modelb_core.mjs";
export const rugRisk = (rec) => rugRiskWith(W, rec);
export { rugLevel };
