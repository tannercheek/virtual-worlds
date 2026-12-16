// Linear workflow: colours are used as given, with no sRGB conversion (PLAN §1).
// Import this before anything makes a THREE.Color, so colours built at load time come out the same.
import * as THREE from 'three';

THREE.ColorManagement.enabled = false;
