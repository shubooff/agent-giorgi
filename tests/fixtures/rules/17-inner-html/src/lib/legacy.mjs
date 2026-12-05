// Deliberately wrong: a plain JavaScript module under src/ is read too, and a member read of the
// attribute is a use of it.
export function innerOf(props) {
  return props.dangerouslySetInnerHTML;
}
