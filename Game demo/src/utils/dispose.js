export function disposeMaterial(material) {
  if (!material) return;

  if (Array.isArray(material)) {
    material.forEach(disposeMaterial);
    return;
  }

  Object.values(material).forEach((value) => {
    if (value && typeof value.dispose === 'function') {
      value.dispose();
    }
  });

  material.dispose();
}

export function disposeObject3D(object) {
  object.traverse((child) => {
    if (child.geometry) {
      child.geometry.dispose();
    }

    if (child.material) {
      disposeMaterial(child.material);
    }
  });

  if (object.parent) {
    object.parent.remove(object);
  }
}
