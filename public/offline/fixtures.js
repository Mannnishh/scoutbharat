export const offlineGestures = ["Raise your left hand", "Raise your right hand", "Raise both hands", "Hold the ball at waist height"];
export const measurements = { sprint20: 3500, illinois: 18500, wall_pass: 11 };
export const fixtureQuality = {
  gestureResult: "pass", scaleErrorBp: 0, courseErrorBp: 300, scaleObservationsMin: 5,
  gravityMmS2: 9800, gravityRmseMm: 0, gravitySampleCount: 10, gravitySpanMs: 450,
};

export function localGestures() {
  const choices = crypto.getRandomValues(new Uint32Array(2));
  const first = choices[0] % offlineGestures.length;
  const second = (first + 1 + choices[1] % (offlineGestures.length - 1)) % offlineGestures.length;
  return [offlineGestures[first], offlineGestures[second]];
}
