import type { Vec2 } from "../../framework/grid/types";
import type { Placement } from "./MapData";

/** A hall placed on the map: its name, its anchor, and the cells inside its walls (inclusive). */
export interface Hall {
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
}

/** The models you walk into, by catalogue key: their size ([w, d] cells round the anchor, before rot) and English name. */
export type HallSizes = Readonly<Record<string, { readonly size: readonly [number, number]; readonly name: string }>>;

/** Every hall on the map: placements of a model with a hall size; its edge cells are walls, the rest inside. */
export function hallsIn(objects: readonly Placement[], sizes: HallSizes): Hall[] {
  return objects.flatMap((o) => {
    const hall = sizes[o.model];
    if (!hall) return [];
    const [w, d] = o.rot % 2 === 0 ? hall.size : [hall.size[1], hall.size[0]];
    const hw = Math.floor(w / 2) - 1, hd = Math.floor(d / 2) - 1;
    return [{ name: hall.name, x: o.x, z: o.z, x0: o.x - hw, z0: o.z - hd, x1: o.x + hw, z1: o.z + hd }];
  });
}

/** The hall whose inside you're standing in (the cell under you), if any. */
export function hallAt(halls: readonly Hall[], at: Vec2): Hall | undefined {
  const cx = Math.round(at.x), cz = Math.round(at.z);
  return halls.find((h) => cx >= h.x0 && cx <= h.x1 && cz >= h.z0 && cz <= h.z1);
}

/** Hall sizes from the catalogue's models. */
export function hallSizes(models: Readonly<Record<string, { readonly name: string; readonly hall?: readonly number[] }>>): HallSizes {
  return Object.fromEntries(Object.entries(models).flatMap(([key, m]) =>
    m.hall?.length === 2 ? [[key, { size: [m.hall[0], m.hall[1]] as const, name: m.name }]] : []));
}
