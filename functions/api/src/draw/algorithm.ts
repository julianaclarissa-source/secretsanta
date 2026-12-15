export type Restriction = {
  restrictionId: string;
  edges: Array<[string, string]>;
};

export type ValidationError = {
  code: string;
  message: string;
  members?: string[];
};

export function maxRestrictions(n: number): number {
  return Math.floor(n / 4);
}

export function validateQuota(
  participants: string[],
  restrictions: Restriction[],
): ValidationError[] {
  const errors: ValidationError[] = [];
  const n = participants.length;
  const limit = maxRestrictions(n);
  if (restrictions.length > limit) {
    errors.push({
      code: "quota_exceeded",
      message: `Máximo de ${limit} restrições para ${n} participantes (floor(n/4)).`,
    });
  }

  const involvement = new Map<string, Set<string>>();
  for (const r of restrictions) {
    for (const [giver, receiver] of r.edges) {
      if (!involvement.has(giver)) involvement.set(giver, new Set());
      if (!involvement.has(receiver)) involvement.set(receiver, new Set());
      involvement.get(giver)!.add(r.restrictionId);
      involvement.get(receiver)!.add(r.restrictionId);
    }
  }
  const over = [...involvement.entries()]
    .filter(([, ids]) => ids.size > 3)
    .map(([pid]) => pid);
  if (over.length) {
    errors.push({
      code: "per_person_exceeded",
      message: "Cada pessoa pode participar de no máximo 3 restrições.",
      members: over,
    });
  }
  return errors;
}

function forbiddenMap(
  participants: string[],
  restrictions: Restriction[],
  extraEdges?: Array<[string, string]>,
): Map<string, Set<string>> {
  const forbidden = new Map<string, Set<string>>();
  for (const p of participants) forbidden.set(p, new Set([p]));
  for (const r of restrictions) {
    for (const [giver, receiver] of r.edges) {
      if (forbidden.has(giver) && participants.includes(receiver)) {
        forbidden.get(giver)!.add(receiver);
      }
    }
  }
  for (const [giver, receiver] of extraEdges || []) {
    if (forbidden.has(giver) && participants.includes(receiver)) {
      forbidden.get(giver)!.add(receiver);
    }
  }
  return forbidden;
}

export function allowedAdjacency(
  participants: string[],
  restrictions: Restriction[],
  extraEdges?: Array<[string, string]>,
): Record<string, string[]> {
  const forbidden = forbiddenMap(participants, restrictions, extraEdges);
  const adj: Record<string, string[]> = {};
  for (const p of participants) {
    adj[p] = participants.filter((q) => !forbidden.get(p)!.has(q));
  }
  return adj;
}

function hasPerfectMatching(adjacency: Record<string, string[]>): boolean {
  const givers = Object.keys(adjacency);
  const matchR = new Map<string, string>();

  function dfs(giver: string, seen: Set<string>): boolean {
    for (const receiver of adjacency[giver] || []) {
      if (seen.has(receiver)) continue;
      seen.add(receiver);
      if (!matchR.has(receiver) || dfs(matchR.get(receiver)!, seen)) {
        matchR.set(receiver, giver);
        return true;
      }
    }
    return false;
  }

  for (const giver of givers) {
    if (!dfs(giver, new Set())) return false;
  }
  return matchR.size === givers.length;
}

export function validateBalance(
  participants: string[],
  restrictions: Restriction[],
  extraEdges?: Array<[string, string]>,
): ValidationError[] {
  const adj = allowedAdjacency(participants, restrictions, extraEdges);
  const empty = participants.filter((p) => !(adj[p] || []).length);
  if (empty.length) {
    return [
      {
        code: "no_options",
        message: "Alguns participantes não têm destinatários válidos.",
        members: empty,
      },
    ];
  }
  if (!hasPerfectMatching(adj)) {
    return [
      {
        code: "unsatisfiable",
        message:
          "As restrições tornam o sorteio impossível (grafo sem matching perfeito).",
      },
    ];
  }
  return [];
}

export function validateDrawConfig(
  participants: string[],
  restrictions: Restriction[],
  extraEdges?: Array<[string, string]>,
): ValidationError[] {
  if (participants.length < 3) {
    return [
      {
        code: "too_few",
        message:
          "É necessário pelo menos 3 participantes confirmados para o sorteio.",
      },
    ];
  }
  const quota = validateQuota(participants, restrictions);
  if (quota.length) return quota;
  return validateBalance(participants, restrictions, extraEdges);
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function drawDerangement(
  participants: string[],
  restrictions: Restriction[],
  opts?: {
    extraEdges?: Array<[string, string]>;
    rng?: () => number;
    maxAttempts?: number;
  },
): Record<string, string> {
  const extraEdges = opts?.extraEdges;
  const rng = opts?.rng ?? Math.random;
  const maxAttempts = opts?.maxAttempts ?? 200;

  const errors = validateDrawConfig(participants, restrictions, extraEdges);
  if (errors.length) throw new Error(errors[0].message);

  const adj = allowedAdjacency(participants, restrictions, extraEdges);

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const assignment: Record<string, string> = {};
    const used = new Set<string>();
    const order = shuffle(participants, rng);

    const backtrack = (idx: number): boolean => {
      if (idx === order.length) return true;
      const giver = order[idx];
      const candidates = shuffle(adj[giver] || [], rng);
      for (const receiver of candidates) {
        if (used.has(receiver)) continue;
        assignment[giver] = receiver;
        used.add(receiver);
        if (backtrack(idx + 1)) return true;
        used.delete(receiver);
        delete assignment[giver];
      }
      return false;
    };

    if (backtrack(0)) return assignment;
  }

  throw new Error("Não foi possível sortear com estas restrições.");
}
