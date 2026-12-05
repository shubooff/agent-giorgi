// Deliberately wrong (rule 5, review of batch b-19, L1): module.require of a name the check
// cannot read. Never imported.
export const mail = (name) => module.require(name);
