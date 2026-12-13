import * as THREE from 'three';
import type { AvatarConfig, AvatarHeadStyle, AvatarStyle } from '../types/game';

export interface RobloxCharacterRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  dispose: () => void;
}

export const DEFAULT_NOOB_AVATAR: AvatarConfig = {
  skinColor: '#facc15', // Classic Poblox Noob yellow head & arms
  torsoColor: '#2563eb', // Classic blue torso
  pantsColor: '#22c55e', // Classic green legs
  headStyle: 'noob',
  outfitName: 'Noob Klassik',
};

function mapStyleToHead(style?: AvatarStyle): AvatarHeadStyle {
  switch (style) {
    case 'robot':
      return 'robot_visor';
    case 'kesfiyyatci':
      return 'explorer_hat';
    case 'ninja':
      return 'ninja_band';
    default:
      return 'noob';
  }
}

/**
 * Builds a composite 10+ part Poblox/Roblox-style blocky character pivoted at bottom-center (y = 0).
 */
export function buildRobloxCharacter(
  accentColorOrConfig: string | AvatarConfig,
  legacyStyle: AvatarStyle = 'klassik'
): RobloxCharacterRig {
  const cfg: AvatarConfig =
    typeof accentColorOrConfig === 'string'
      ? {
          skinColor: legacyStyle === 'robot' ? '#94a3b8' : '#facc15',
          torsoColor: accentColorOrConfig,
          pantsColor: '#22c55e',
          headStyle: mapStyleToHead(legacyStyle),
          outfitName: 'Klassik',
        }
      : accentColorOrConfig;

  const isRobot = cfg.headStyle === 'robot_visor';
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const torsoMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: cfg.torsoColor,
      roughness: 0.38,
      metalness: isRobot ? 0.6 : 0.12,
    })
  );

  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: cfg.skinColor,
      roughness: isRobot ? 0.25 : 0.5,
      metalness: isRobot ? 0.72 : 0.06,
    })
  );

  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: cfg.pantsColor,
      roughness: 0.55,
      metalness: 0.08,
    })
  );

  const darkAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#111827',
      roughness: 0.25,
      metalness: 0.45,
    })
  );

  const visorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.6,
      roughness: 0.15,
      metalness: 0.85,
    })
  );

  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#ca8a04',
      emissiveIntensity: 0.2,
      roughness: 0.22,
      metalness: 0.85,
    })
  );

  const enableShadows = (mesh: THREE.Mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // Legs (pivoted at hip y = 0.82)
  const legGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.78, 0.42));
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.21, 0.82, 0);
  const leftLeg = enableShadows(new THREE.Mesh(legGeo, pantsMat));
  leftLeg.position.y = -0.39;
  leftLegPivot.add(leftLeg);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.21, 0.82, 0);
  const rightLeg = enableShadows(new THREE.Mesh(legGeo, pantsMat));
  rightLeg.position.y = -0.39;
  rightLegPivot.add(rightLeg);

  root.add(leftLegPivot, rightLegPivot);

  // Torso (center at y = 1.24, height 0.84)
  const torsoGeo = trackGeo(new THREE.BoxGeometry(0.86, 0.84, 0.46));
  const torso = enableShadows(new THREE.Mesh(torsoGeo, torsoMat));
  torso.position.y = 1.24;
  root.add(torso);

  // Chest detail for non-plain outfits
  if (cfg.headStyle !== 'noob') {
    const emblemGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.22, 0.05));
    const emblemMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: isRobot ? '#38bdf8' : '#ffffff',
        emissive: isRobot ? '#0284c7' : '#000000',
        emissiveIntensity: isRobot ? 0.55 : 0,
        roughness: 0.3,
        metalness: 0.5,
      })
    );
    const emblem = enableShadows(new THREE.Mesh(emblemGeo, emblemMat));
    emblem.position.set(0, 1.32, 0.24);
    root.add(emblem);
  }

  // Arms (Roblox Noob style uses skinColor on arms & hands, or torso sleeve + skin hand)
  const armGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.78, 0.36));
  const armMat = cfg.headStyle === 'noob' ? skinMat : torsoMat;
  const handGeo = trackGeo(new THREE.BoxGeometry(0.3, 0.16, 0.34));

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.62, 1.6, 0);
  const leftArm = enableShadows(new THREE.Mesh(armGeo, armMat));
  leftArm.position.y = -0.36;
  const leftHand = enableShadows(new THREE.Mesh(handGeo, skinMat));
  leftHand.position.y = -0.76;
  leftArmPivot.add(leftArm, leftHand);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.62, 1.6, 0);
  const rightArm = enableShadows(new THREE.Mesh(armGeo, armMat));
  rightArm.position.y = -0.36;
  const rightHand = enableShadows(new THREE.Mesh(handGeo, skinMat));
  rightHand.position.y = -0.76;
  rightArmPivot.add(rightArm, rightHand);

  root.add(leftArmPivot, rightArmPivot);

  // Head Group (center at y = 1.98)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.98, 0);

  const headGeo = trackGeo(new THREE.BoxGeometry(0.66, 0.62, 0.62));
  const headMesh = enableShadows(new THREE.Mesh(headGeo, skinMat));
  headGroup.add(headMesh);

  // Top stud
  const studGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 14));
  const stud = enableShadows(new THREE.Mesh(studGeo, skinMat));
  stud.position.y = 0.34;
  headGroup.add(stud);

  // Face features + Head accessories
  if (cfg.headStyle === 'robot_visor') {
    const visorGeo = trackGeo(new THREE.BoxGeometry(0.54, 0.18, 0.08));
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, 0.04, 0.3);
    headGroup.add(visor);

    const antStickGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.28, 8));
    const antStick = new THREE.Mesh(antStickGeo, darkAccentMat);
    antStick.position.set(0.2, 0.44, 0);
    const antTipGeo = trackGeo(new THREE.SphereGeometry(0.06, 10, 10));
    const antTip = new THREE.Mesh(antTipGeo, visorMat);
    antTip.position.set(0.2, 0.58, 0);
    headGroup.add(antStick, antTip);
  } else {
    // Classic friendly Roblox eyes + smile
    const eyeGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.12, 0.04));
    const leftEye = new THREE.Mesh(eyeGeo, darkAccentMat);
    leftEye.position.set(-0.14, 0.06, 0.31);
    const rightEye = new THREE.Mesh(eyeGeo, darkAccentMat);
    rightEye.position.set(0.14, 0.06, 0.31);
    const smileGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.05, 0.04));
    const smile = new THREE.Mesh(smileGeo, darkAccentMat);
    smile.position.set(0, -0.11, 0.31);
    headGroup.add(leftEye, rightEye, smile);

    if (cfg.headStyle === 'kepka') {
      const capCrown = enableShadows(
        new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.7, 0.18, 0.68)),
          torsoMat
        )
      );
      capCrown.position.set(0, 0.28, 0);
      const capBrim = enableShadows(
        new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.68, 0.06, 0.28)),
          darkAccentMat
        )
      );
      capBrim.position.set(0, 0.22, 0.38);
      headGroup.add(capCrown, capBrim);
    } else if (cfg.headStyle === 'ninja_band') {
      const band = enableShadows(
        new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.7, 0.14, 0.66)),
          torsoMat
        )
      );
      band.position.y = 0.18;
      headGroup.add(band);

      const hilt = enableShadows(
        new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.1, 0.85, 0.1)),
          darkAccentMat
        )
      );
      hilt.position.set(0.12, 1.38, -0.32);
      hilt.rotation.z = -0.45;
      root.add(hilt);
    } else if (cfg.headStyle === 'explorer_hat') {
      const hatMat = trackMat(
        new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.65 })
      );
      const brim = enableShadows(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.07, 0.95)), hatMat)
      );
      brim.position.y = 0.31;
      const top = enableShadows(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.22, 0.62)), hatMat)
      );
      top.position.y = 0.44;
      headGroup.add(brim, top);
    } else if (cfg.headStyle === 'crown') {
      const crownBase = enableShadows(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.14, 0.64)), goldMat)
      );
      crownBase.position.y = 0.36;
      headGroup.add(crownBase);
      const spikeGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.16, 0.12));
      [-0.22, 0, 0.22].forEach((xPos) => {
        const spike = enableShadows(new THREE.Mesh(spikeGeo, goldMat));
        spike.position.set(xPos, 0.49, 0.22);
        headGroup.add(spike);
      });
    } else if (cfg.headStyle === 'headset') {
      const arch = enableShadows(
        new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.78, 0.1, 0.18)),
          darkAccentMat
        )
      );
      arch.position.y = 0.36;
      const earGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.28, 0.28));
      const earL = enableShadows(new THREE.Mesh(earGeo, visorMat));
      earL.position.set(-0.37, 0.05, 0);
      const earR = enableShadows(new THREE.Mesh(earGeo, visorMat));
      earR.position.set(0.37, 0.05, 0);
      headGroup.add(arch, earL, earR);
    } else if (cfg.headStyle === 'space_helmet') {
      const helmetMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#e2e8f0',
          roughness: 0.2,
          metalness: 0.4,
        })
      );
      const rim = enableShadows(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.16, 0.72)), helmetMat)
      );
      rim.position.y = 0.3;
      const shield = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.58, 0.28, 0.06)),
        visorMat
      );
      shield.position.set(0, 0.08, 0.32);
      headGroup.add(rim, shield);
    }
  }

  root.add(headGroup);

  return {
    root,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

export function animateRobloxCharacter(
  rig: RobloxCharacterRig,
  speedNorm: number,
  isGrounded: boolean,
  elapsed: number,
  delta: number
): void {
  const dampFactor = 1 - Math.exp(-14 * delta);

  if (!isGrounded) {
    rig.leftArmPivot.rotation.x = THREE.MathUtils.lerp(
      rig.leftArmPivot.rotation.x,
      -2.2,
      dampFactor
    );
    rig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
      rig.rightArmPivot.rotation.x,
      -2.2,
      dampFactor
    );
    rig.leftLegPivot.rotation.x = THREE.MathUtils.lerp(
      rig.leftLegPivot.rotation.x,
      0.4,
      dampFactor
    );
    rig.rightLegPivot.rotation.x = THREE.MathUtils.lerp(
      rig.rightLegPivot.rotation.x,
      -0.35,
      dampFactor
    );
  } else if (speedNorm > 0.08) {
    const stride = Math.sin(elapsed * 11) * 0.85 * Math.min(1, speedNorm);
    rig.leftLegPivot.rotation.x = stride;
    rig.rightLegPivot.rotation.x = -stride;
    rig.leftArmPivot.rotation.x = -stride * 0.85;
    rig.rightArmPivot.rotation.x = stride * 0.85;
  } else {
    const idleSwing = Math.sin(elapsed * 2.4) * 0.06;
    rig.leftArmPivot.rotation.x = THREE.MathUtils.lerp(
      rig.leftArmPivot.rotation.x,
      idleSwing,
      dampFactor
    );
    rig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
      rig.rightArmPivot.rotation.x,
      -idleSwing,
      dampFactor
    );
    rig.leftLegPivot.rotation.x = THREE.MathUtils.lerp(
      rig.leftLegPivot.rotation.x,
      0,
      dampFactor
    );
    rig.rightLegPivot.rotation.x = THREE.MathUtils.lerp(
      rig.rightLegPivot.rotation.x,
      0,
      dampFactor
    );
  }
}
