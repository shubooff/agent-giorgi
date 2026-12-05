// Deliberately wrong (rule 4): `import.meta.glob` loads every file it matches, and the one it
// matches here imports the SDK. The walk did not expand a glob (review of batch b-19, finding M5).
// A client island reaches this file. Never served.
export const loaded = import.meta.glob("./glob-target/*.ts", { eager: true });
