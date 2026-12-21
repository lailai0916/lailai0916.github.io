// Classic Lorenz '63 parameters.
export const DEFAULT_SIGMA = 10;
export const DEFAULT_RHO = 28;
export const DEFAULT_BETA = 8 / 3;

// Integration / trail.
const DT = 0.005;
const MAX_TRAIL = 3000;
const INITIAL_POSITION: Vec3 = { x: 1, y: 1, z: 1 };

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Particle {
  pos: Vec3;
  trail: Vec3[];
  oldest: number;
}

function lorenzDerivative(s: Vec3, sigma: number, rho: number, beta: number): Vec3 {
  return {
    x: sigma * (s.y - s.x),
    y: s.x * (rho - s.z) - s.y,
    z: s.x * s.y - beta * s.z,
  };
}

function rk4Step(p: Vec3, sigma: number, rho: number, beta: number, dt: number): Vec3 {
  const k1 = lorenzDerivative(p, sigma, rho, beta);
  const k2 = lorenzDerivative(
    {
      x: p.x + (dt / 2) * k1.x,
      y: p.y + (dt / 2) * k1.y,
      z: p.z + (dt / 2) * k1.z,
    },
    sigma,
    rho,
    beta
  );
  const k3 = lorenzDerivative(
    {
      x: p.x + (dt / 2) * k2.x,
      y: p.y + (dt / 2) * k2.y,
      z: p.z + (dt / 2) * k2.z,
    },
    sigma,
    rho,
    beta
  );
  const k4 = lorenzDerivative(
    {
      x: p.x + dt * k3.x,
      y: p.y + dt * k3.y,
      z: p.z + dt * k3.z,
    },
    sigma,
    rho,
    beta
  );
  return {
    x: p.x + (dt / 6) * (k1.x + 2 * k2.x + 2 * k3.x + k4.x),
    y: p.y + (dt / 6) * (k1.y + 2 * k2.y + 2 * k3.y + k4.y),
    z: p.z + (dt / 6) * (k1.z + 2 * k2.z + 2 * k3.z + k4.z),
  };
}

export function createParticle(still = false): Particle {
  const particle: Particle = { pos: { ...INITIAL_POSITION }, trail: [], oldest: 0 };
  if (still) {
    for (let i = 0; i < MAX_TRAIL; i++) {
      advance(particle, DEFAULT_SIGMA, DEFAULT_RHO, DEFAULT_BETA);
    }
  }
  return particle;
}

export function advance(particle: Particle, sigma: number, rho: number, beta: number) {
  const { trail, oldest } = particle;
  particle.pos = rk4Step(particle.pos, sigma, rho, beta, DT);
  if (trail.length < MAX_TRAIL) trail.push(particle.pos);
  else {
    trail[oldest] = particle.pos;
    particle.oldest = (oldest + 1) % MAX_TRAIL;
  }
}

export function trailPoint({ trail, oldest }: Particle, index: number): Vec3 {
  return trail[(oldest + index) % trail.length];
}
