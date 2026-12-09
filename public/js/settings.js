export const scaleOptions = ['90', '100', '110', '120', '130'];
export function currentScale(profile) {
  return scaleOptions.includes(profile.interfaceScale) ? profile.interfaceScale : '100';
}

export function currentTheme(profile) {
  return profile.theme === 'dark' ? 'dark' : 'light';
}
