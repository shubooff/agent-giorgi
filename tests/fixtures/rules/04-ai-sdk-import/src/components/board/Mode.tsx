// Deliberately wrong (rule 4): only ReplayBadge.tsx reads the run's mode. Never imported.
import { useRunMode } from "@/lib/run/store";
export const read = useRunMode;
