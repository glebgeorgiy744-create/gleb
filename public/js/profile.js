
export function withProfile(state, fields) {
  return { ...state, profile: { ...state.profile, ...fields } };
}
