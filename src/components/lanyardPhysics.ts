import * as THREE from 'three';

export interface LanyardPhysicsOptions {
  anchor: THREE.Vector3;
  strapLength: number;
  clampLocalOffset?: THREE.Vector3;
  reducedMotion?: boolean;
  gravity?: number;
}

export interface LanyardPhysicsState {
  anchor: THREE.Vector3;
  strapLength: number;
  segLen: number;
  clampLocalOffset: THREE.Vector3;
  reducedMotion: boolean;
  gravity: number;
  /** 5 strap nodes: [0] anchor, [1..3] dynamic rope particles, [4] card clamp point */
  nodes: THREE.Vector3[];
  nodeVel: THREE.Vector3[];
  cardPos: THREE.Vector3;
  cardVel: THREE.Vector3;
  cardQuat: THREE.Quaternion;
  cardAngVel: THREE.Vector3;
  /** Analytic inverse inertia in card local space (rectangular plate 1.6 x 2.4 x 0.06) */
  invInertiaLocal: THREE.Vector3;
  invMass: number;
  isDragging: boolean;
  grabLocalOffset: THREE.Vector3;
  dragTarget: THREE.Vector3;
  targetFlipAngle: number;
  currentYaw: number;
  elapsed: number;
  accumulator: number;
}

const SUB_DT = 1 / 240;
const MAX_SUBSTEPS = 12;
const CONSTRAINT_ITERS = 6;
const CARD_MASS = 1.0;
const CARD_W = 1.6;
const CARD_H = 2.4;
const CARD_D = 0.06;
const NODE_INV_MASS = 1 / 0.16;
const LINEAR_DRAG_RATE = 1.15;
const ANGULAR_DRAG_RATE = 2.4;
const NODE_DRAG_RATE = 2.8;
const TWIST_STIFFNESS = 26;
const GRIP_STIFFNESS = 210;
const GRIP_DAMPING = 22;
const Z_CENTER_STIFFNESS = 18;
const MAX_ABS_Z = 1.2;

// Reusable scratch vectors/quaternions to keep the animation loop allocation-free.
const _r = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _force = new THREE.Vector3();
const _torque = new THREE.Vector3();
const _impulse = new THREE.Vector3();
const _angDelta = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _invQ = new THREE.Quaternion();
const _dQuat = new THREE.Quaternion();

function wrapAngle(rad: number): number {
  let a = rad % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function applyWorldInvInertia(
  quat: THREE.Quaternion,
  invInertiaLocal: THREE.Vector3,
  worldVec: THREE.Vector3,
  out: THREE.Vector3
): THREE.Vector3 {
  _invQ.copy(quat).invert();
  out.copy(worldVec).applyQuaternion(_invQ);
  out.multiply(invInertiaLocal);
  out.applyQuaternion(quat);
  return out;
}

function integrateQuat(quat: THREE.Quaternion, angDelta: THREE.Vector3): void {
  const angle = angDelta.length();
  if (angle < 1e-8) return;
  _dQuat.setFromAxisAngle(_v3.copy(angDelta).multiplyScalar(1 / angle), angle);
  quat.premultiply(_dQuat).normalize();
}

function computeRestCardPos(
  anchor: THREE.Vector3,
  strapLength: number,
  clampLocalOffset: THREE.Vector3
): THREE.Vector3 {
  return new THREE.Vector3(anchor.x, anchor.y - strapLength - clampLocalOffset.y, anchor.z);
}

export function getClampWorldPos(state: LanyardPhysicsState, out = new THREE.Vector3()): THREE.Vector3 {
  return out
    .copy(state.clampLocalOffset)
    .applyQuaternion(state.cardQuat)
    .add(state.cardPos);
}

export function getStrapTwistAngle(state: LanyardPhysicsState): number {
  return state.currentYaw;
}

export function createLanyardPhysics(options: LanyardPhysicsOptions): LanyardPhysicsState {
  const anchor = options.anchor.clone();
  const strapLength = Math.max(0.8, options.strapLength);
  const segLen = strapLength / 4;
  const clampLocalOffset = (options.clampLocalOffset ?? new THREE.Vector3(0, 1.4, 0)).clone();
  const reducedMotion = Boolean(options.reducedMotion);
  const gravity = options.gravity ?? 42;

  const invInertiaLocal = new THREE.Vector3(
    12 / (CARD_MASS * (CARD_H * CARD_H + CARD_D * CARD_D)),
    12 / (CARD_MASS * (CARD_W * CARD_W + CARD_D * CARD_D)),
    12 / (CARD_MASS * (CARD_W * CARD_W + CARD_H * CARD_H))
  );

  const cardPos = computeRestCardPos(anchor, strapLength, clampLocalOffset);
  const nodes: THREE.Vector3[] = [];
  const nodeVel: THREE.Vector3[] = [];
  for (let i = 0; i < 5; i++) {
    nodes.push(new THREE.Vector3(anchor.x, anchor.y - segLen * i, anchor.z));
    nodeVel.push(new THREE.Vector3());
  }

  const state: LanyardPhysicsState = {
    anchor,
    strapLength,
    segLen,
    clampLocalOffset,
    reducedMotion,
    gravity,
    nodes,
    nodeVel,
    cardPos,
    cardVel: new THREE.Vector3(),
    cardQuat: new THREE.Quaternion(),
    cardAngVel: new THREE.Vector3(),
    invInertiaLocal,
    invMass: 1 / CARD_MASS,
    isDragging: false,
    grabLocalOffset: new THREE.Vector3(),
    dragTarget: new THREE.Vector3(),
    targetFlipAngle: 0,
    currentYaw: 0,
    elapsed: 0,
    accumulator: 0,
  };

  if (!reducedMotion) {
    applyIntroImpulse(state);
  }

  return state;
}

export function applyIntroImpulse(state: LanyardPhysicsState): void {
  // Subtle initial pendulum release so the card arrives alive on mount.
  const angle = 0.24;
  const clampOffset = state.clampLocalOffset.y;
  const totalLen = state.strapLength + clampOffset;
  state.cardPos.set(
    state.anchor.x + Math.sin(angle) * totalLen * 0.85,
    state.anchor.y - Math.cos(angle) * totalLen,
    state.anchor.z + 0.14
  );
  state.cardQuat.setFromEuler(new THREE.Euler(0.05, 0.22, angle * 0.72));
  state.cardVel.set(-1.6, 0, 0);
  state.cardAngVel.set(0, -1.2, -0.8);
  const clampWorld = getClampWorldPos(state, _v1);
  for (let i = 1; i <= 3; i++) {
    const t = i / 4;
    state.nodes[i].lerpVectors(state.anchor, clampWorld, t);
  }
  state.nodes[4].copy(clampWorld);
}

export function setAnchor(
  state: LanyardPhysicsState,
  nextAnchor: THREE.Vector3,
  nextStrapLength?: number
): void {
  const dx = nextAnchor.x - state.anchor.x;
  const dy = nextAnchor.y - state.anchor.y;
  const dz = nextAnchor.z - state.anchor.z;

  state.anchor.copy(nextAnchor);
  const newLen = nextStrapLength !== undefined ? Math.max(0.8, nextStrapLength) : state.strapLength;
  const lenChanged = Math.abs(newLen - state.strapLength) > 1e-4;
  state.strapLength = newLen;
  state.segLen = newLen / 4;

  // Shift whole assembly with viewport anchor resize to avoid snapping shock.
  if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 1e-5) {
    state.cardPos.x += dx;
    state.cardPos.y += dy;
    state.cardPos.z += dz;
    state.dragTarget.x += dx;
    state.dragTarget.y += dy;
    state.dragTarget.z += dz;
    for (let i = 1; i < 5; i++) {
      state.nodes[i].x += dx;
      state.nodes[i].y += dy;
      state.nodes[i].z += dz;
    }
  }
  state.nodes[0].copy(state.anchor);

  if (lenChanged && !state.isDragging) {
    const rest = computeRestCardPos(state.anchor, state.strapLength, state.clampLocalOffset);
    state.cardPos.y = rest.y;
    const clampWorld = getClampWorldPos(state, _v1);
    for (let i = 1; i <= 3; i++) {
      state.nodes[i].lerpVectors(state.anchor, clampWorld, i / 4);
    }
    state.nodes[4].copy(clampWorld);
  }
}

export function startDrag(
  state: LanyardPhysicsState,
  grabLocalOffset: THREE.Vector3,
  targetWorld: THREE.Vector3
): void {
  state.isDragging = true;
  state.grabLocalOffset.copy(grabLocalOffset);
  state.dragTarget.copy(targetWorld);
}

export function moveDrag(state: LanyardPhysicsState, targetWorld: THREE.Vector3): void {
  if (!state.isDragging) return;
  state.dragTarget.copy(targetWorld);
  // Keep pull within realistic reach while allowing dragging far across the hero.
  const maxStretch = state.strapLength * 1.48 + state.clampLocalOffset.y;
  _v1.copy(state.dragTarget).sub(state.anchor);
  const dist = _v1.length();
  if (dist > maxStretch) {
    state.dragTarget.copy(state.anchor).addScaledVector(_v1, maxStretch / dist);
  }
}

export function endDrag(state: LanyardPhysicsState): void {
  state.isDragging = false;
}

export function triggerFlip(state: LanyardPhysicsState): void {
  state.targetFlipAngle = state.targetFlipAngle < Math.PI * 0.5 ? Math.PI : 0;
  const dir = state.targetFlipAngle > 0 ? 1 : -1;
  // Pull currentYaw softly toward target on flip so it doesn't accumulate extra full turns.
  state.cardAngVel.y += dir * 9.5;
  state.cardVel.x += dir * 0.45;
}

function solveSubstep(state: LanyardPhysicsState, dt: number): void {
  state.elapsed += dt;
  const t = state.elapsed;

  // 1. Gravity + gentle idle breeze + Z centering
  state.cardVel.y -= state.gravity * dt;
  state.cardVel.z += -Z_CENTER_STIFFNESS * state.cardPos.z * dt;

  if (!state.isDragging && !state.reducedMotion) {
    state.cardVel.x += Math.sin(t * 1.05) * 0.42 * dt;
    state.cardVel.z += Math.cos(t * 0.72) * 0.22 * dt;
    state.cardAngVel.y += Math.sin(t * 0.65) * 0.18 * dt;
  }

  for (let i = 1; i <= 3; i++) {
    state.nodeVel[i].y -= state.gravity * 0.65 * dt;
  }

  // 2. Torsional strap restoring torque around Y toward targetFlipAngle (0 or PI)
  _fwd.set(0, 0, 1).applyQuaternion(state.cardQuat);
  const rawYaw = Math.atan2(_fwd.x, _fwd.z);
  state.currentYaw += wrapAngle(rawYaw - state.currentYaw);
  const yawErr = wrapAngle(state.targetFlipAngle - rawYaw);
  const twistTorqueY = yawErr * TWIST_STIFFNESS;
  _torque.set(0, twistTorqueY, 0);
  applyWorldInvInertia(state.cardQuat, state.invInertiaLocal, _torque, _angDelta);
  state.cardAngVel.addScaledVector(_angDelta, dt);

  // 3. Spring-damper drag grip acting at the local grab point on the card
  if (state.isDragging) {
    _r.copy(state.grabLocalOffset).applyQuaternion(state.cardQuat);
    const grabWorldX = state.cardPos.x + _r.x;
    const grabWorldY = state.cardPos.y + _r.y;
    const grabWorldZ = state.cardPos.z + _r.z;

    _v1.crossVectors(state.cardAngVel, _r).add(state.cardVel);
    _force.set(
      (state.dragTarget.x - grabWorldX) * GRIP_STIFFNESS - _v1.x * GRIP_DAMPING,
      (state.dragTarget.y - grabWorldY) * GRIP_STIFFNESS - _v1.y * GRIP_DAMPING,
      (state.dragTarget.z - grabWorldZ) * GRIP_STIFFNESS - _v1.z * GRIP_DAMPING
    );

    state.cardVel.addScaledVector(_force, state.invMass * dt);
    _torque.crossVectors(_r, _force);
    applyWorldInvInertia(state.cardQuat, state.invInertiaLocal, _torque, _angDelta);
    state.cardAngVel.addScaledVector(_angDelta, dt);
  }

  // 4. Semi-implicit integration + frame-rate independent exponential damping
  const linDamp = Math.exp(-(state.isDragging ? 3.2 : LINEAR_DRAG_RATE) * dt);
  const angDamp = Math.exp(-(state.isDragging ? 4.4 : ANGULAR_DRAG_RATE) * dt);
  const nodeDamp = Math.exp(-NODE_DRAG_RATE * dt);

  state.cardVel.multiplyScalar(linDamp);
  state.cardAngVel.multiplyScalar(angDamp);

  // Prevent runaway spikes during extreme drags
  if (state.cardVel.lengthSq() > 400) state.cardVel.setLength(20);
  if (state.cardAngVel.lengthSq() > 256) state.cardAngVel.setLength(16);

  state.cardPos.addScaledVector(state.cardVel, dt);
  _angDelta.copy(state.cardAngVel).multiplyScalar(dt);
  integrateQuat(state.cardQuat, _angDelta);

  for (let i = 1; i <= 3; i++) {
    state.nodeVel[i].multiplyScalar(nodeDamp);
    state.nodes[i].addScaledVector(state.nodeVel[i], dt);
  }

  // 5. Coupled strap distance constraints (PBD position + velocity impulse)
  const compliance = 0.985;
  const segLen = state.segLen;

  for (let iter = 0; iter < CONSTRAINT_ITERS; iter++) {
    state.nodes[0].copy(state.anchor);

    // Upper strap segments [0-1], [1-2], [2-3]
    for (let i = 0; i < 3; i++) {
      const a = state.nodes[i];
      const b = state.nodes[i + 1];
      const wA = i === 0 ? 0 : NODE_INV_MASS;
      const wB = NODE_INV_MASS;
      _dir.subVectors(b, a);
      const dist = _dir.length();
      if (dist <= segLen || dist < 1e-6) continue;
      _dir.multiplyScalar(1 / dist);
      const err = (dist - segLen) * compliance;
      const wSum = wA + wB;
      if (wA > 0) a.addScaledVector(_dir, err * (wA / wSum));
      b.addScaledVector(_dir, -err * (wB / wSum));

      // Velocity projection to kill elastic bounce along taut fabric
      _v1.subVectors(state.nodeVel[i + 1], state.nodeVel[i]);
      const rel = _v1.dot(_dir);
      if (rel > 0) {
        const j = rel / wSum;
        if (wA > 0) state.nodeVel[i].addScaledVector(_dir, j * wA);
        state.nodeVel[i + 1].addScaledVector(_dir, -j * wB);
      }
    }

    // Bottom segment coupling node[3] to rigid-body card clamp attachment
    _r.copy(state.clampLocalOffset).applyQuaternion(state.cardQuat);
    _v2.copy(state.cardPos).add(_r); // clampWorld
    _dir.subVectors(_v2, state.nodes[3]);
    const dist = _dir.length();
    if (dist > segLen && dist > 1e-6) {
      _dir.multiplyScalar(1 / dist);
      const err = (dist - segLen) * compliance;

      // Effective inverse mass of card at clamp point along rope direction
      _v1.crossVectors(_r, _dir);
      applyWorldInvInertia(state.cardQuat, state.invInertiaLocal, _v1, _angDelta);
      _v3.crossVectors(_angDelta, _r);
      const wCard = state.invMass + _dir.dot(_v3);
      const wSum = NODE_INV_MASS + wCard;

      const lambda = err / wSum;
      state.nodes[3].addScaledVector(_dir, lambda * NODE_INV_MASS);
      state.cardPos.addScaledVector(_dir, -lambda * state.invMass);

      _impulse.copy(_dir).multiplyScalar(-lambda);
      _torque.crossVectors(_r, _impulse);
      applyWorldInvInertia(state.cardQuat, state.invInertiaLocal, _torque, _angDelta);
      integrateQuat(state.cardQuat, _angDelta);

      // Recompute lever arm & clamp velocity impulse
      _r.copy(state.clampLocalOffset).applyQuaternion(state.cardQuat);
      _v1.crossVectors(state.cardAngVel, _r).add(state.cardVel).sub(state.nodeVel[3]);
      const relVel = _v1.dot(_dir);
      if (relVel > 0) {
        const j = relVel / wSum;
        state.nodeVel[3].addScaledVector(_dir, j * NODE_INV_MASS);
        state.cardVel.addScaledVector(_dir, -j * state.invMass);
        _impulse.copy(_dir).multiplyScalar(-j);
        _torque.crossVectors(_r, _impulse);
        applyWorldInvInertia(state.cardQuat, state.invInertiaLocal, _torque, _angDelta);
        state.cardAngVel.add(_angDelta);
      }
    }
  }

  // Keep Z inside comfortable camera framing
  if (state.cardPos.z > MAX_ABS_Z) {
    state.cardPos.z = MAX_ABS_Z;
    if (state.cardVel.z > 0) state.cardVel.z *= -0.2;
  } else if (state.cardPos.z < -MAX_ABS_Z) {
    state.cardPos.z = -MAX_ABS_Z;
    if (state.cardVel.z < 0) state.cardVel.z *= -0.2;
  }

  state.nodes[0].copy(state.anchor);
  getClampWorldPos(state, state.nodes[4]);
}

export function stepLanyardPhysics(state: LanyardPhysicsState, dt: number): void {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  state.accumulator += clampedDt;

  let steps = 0;
  while (state.accumulator >= SUB_DT && steps < MAX_SUBSTEPS) {
    solveSubstep(state, SUB_DT);
    state.accumulator -= SUB_DT;
    steps++;
  }

  // Drop stale accumulated time if tab was backgrounded
  if (steps === MAX_SUBSTEPS) {
    state.accumulator = 0;
  }
}

export function applyLanyardImpulse(
  state: LanyardPhysicsState,
  vx: number,
  vy: number,
  angVelY = 0
): void {
  if (state.reducedMotion || state.isDragging) return;
  if (!Number.isFinite(vx) || !Number.isFinite(vy) || !Number.isFinite(angVelY)) return;

  const cvx = Math.min(8, Math.max(-8, vx));
  const cvy = Math.min(6, Math.max(-6, vy));
  const cang = Math.min(6, Math.max(-6, angVelY));

  state.cardVel.x += cvx;
  state.cardVel.y += cvy;
  state.cardAngVel.y += cang;
  state.nodeVel[3].x += cvx * 0.35;
  state.nodeVel[3].y += cvy * 0.2;
}

export function computeScrollSwayImpulse(deltaScrollY: number, dtMs: number): number {
  if (
    !Number.isFinite(deltaScrollY) ||
    !Number.isFinite(dtMs) ||
    dtMs <= 0 ||
    Math.abs(deltaScrollY) < 2
  ) {
    return 0;
  }
  const scaled = (deltaScrollY / Math.max(dtMs, 8)) * 0.16;
  return Math.min(1.6, Math.max(-1.6, scaled));
}
