import handler from "../../api/extract.js";
import { paraNetlify } from "../../api/_lib/netlify.js";

export default paraNetlify(handler);

export const config = { path: "/api/extract" };
