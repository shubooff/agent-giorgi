// The two ids the stage and the contact card share. They are in their own module because the stage
// finds the primary approval button by id — focus moves to it while an approval is pending (spec 07
// section 3.10) — and the card must not import the stage to say so.
export const APPROVE_BUTTON_ID = "stage-approve";
export const DENY_BUTTON_ID = "stage-deny";
