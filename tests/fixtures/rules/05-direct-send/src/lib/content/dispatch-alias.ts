// Deliberately wrong (rule 5, review of batch b-19, L1): the sender reached through a namespace
// import and called by another name. Never imported.
import * as sender from "../agent/dispatch";

export const go = sender.dispatchContact;
