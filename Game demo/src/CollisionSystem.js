export class CollisionSystem {
  static sphereIntersectsSphere(a, b) {
    const dx = a.center.x - b.center.x;
    const dy = a.center.y - b.center.y;
    const dz = a.center.z - b.center.z;
    const radius = a.radius + b.radius;

    return dx * dx + dy * dy + dz * dz <= radius * radius;
  }

  static firstSphereHit(sphere, targets) {
    return targets.find((target) => (
      target.active && CollisionSystem.sphereIntersectsSphere(sphere, target.getCollisionSphere())
    ));
  }

  static collectSphereHits(sphere, targets) {
    return targets.filter((target) => (
      target.active && CollisionSystem.sphereIntersectsSphere(sphere, target.getCollisionSphere())
    ));
  }
}
