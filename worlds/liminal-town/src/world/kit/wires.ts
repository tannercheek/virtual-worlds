import { BufferGeometry, Float32BufferAttribute, LineSegments, type Material } from 'three';

type Point = readonly [number, number, number];

/**
 * Overhead wires as one set of line segments. Each corner carries how much it sags (0 at a
 * pole, 1 mid-span), which the wire shader uses to swing it in the wind.
 */
export class WireSet {
  private readonly positions: number[] = [];
  private readonly sags: number[] = [];

  /** A wire hanging between two poles at height `top`, dipping `dip` metres mid-span. */
  span(fromX: number, toX: number, z: number, top: number, dip: number, pieces = 14): void {
    // A parabola is close enough to a real hanging wire at this scale.
    const sag = (u: number) => 4 * u * (1 - u);
    for (let k = 0; k < pieces; k++) {
      const [u0, u1] = [k / pieces, (k + 1) / pieces];
      this.segment(
        [fromX + (toX - fromX) * u0, top - dip * sag(u0), z],
        [fromX + (toX - fromX) * u1, top - dip * sag(u1), z],
        sag(u0),
        sag(u1),
      );
    }
  }

  /** One straight piece of wire, with each end's sag. */
  segment(from: Point, to: Point, fromSag: number, toSag: number): void {
    this.positions.push(...from, ...to);
    this.sags.push(fromSag, toSag);
  }

  build(material: Material): LineSegments {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('aSag', new Float32BufferAttribute(this.sags, 1));
    return new LineSegments(geometry, material);
  }
}
