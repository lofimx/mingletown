/**
 * Whether a side-on sprite should be drawn facing left, given its facing
 * (radians, Movement.facingFor) and how it was drawn before: left and right
 * follow the facing; straight up or down keeps the previous side.
 */
export function facesLeftAfter(previousLeft: boolean, facing: number): boolean {
  const side = Math.sin(facing);
  if (side < -1e-9) return true;
  if (side > 1e-9) return false;
  return previousLeft;
}
