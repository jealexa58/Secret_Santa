export interface MatchingParticipant {
  id: string;
  household: string;
}

export interface MatchingExclusion {
  giver_id: string;
  excluded_receiver_id: string;
}

export interface MatchingAssignment {
  giver_id: string;
  receiver_id: string;
}

function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Generates a randomized valid Secret Santa matching (perfect bipartite matching)
 * using Kuhn's augmenting path algorithm on randomly shuffled vertices and edges.
 * Guarantees a valid assignment whenever one mathematically exists.
 */
export function generateSecretSantaAssignments(
  participants: MatchingParticipant[],
  exclusions: MatchingExclusion[],
  preventSameHousehold: boolean,
  rng: () => number = Math.random
): MatchingAssignment[] {
  const n = participants.length;
  if (n < 2) {
    throw new Error('Se necesitan al menos 2 participantes para realizar el sorteo.');
  }

  const ordered = shuffleArray(participants, rng);
  const exclusionSet = new Set(
    exclusions.map((e) => `${e.giver_id}::${e.excluded_receiver_id}`)
  );

  // Build randomized valid neighbor list for each giver index
  const adj: number[][] = Array.from({ length: n }, (_, i) => {
    const giver = ordered[i];
    const giverHome = giver.household.trim().toLowerCase();
    const candidates: number[] = [];

    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const receiver = ordered[j];
      const receiverHome = receiver.household.trim().toLowerCase();

      if (preventSameHousehold && giverHome !== '' && giverHome === receiverHome) {
        continue;
      }
      if (exclusionSet.has(`${giver.id}::${receiver.id}`)) {
        continue;
      }
      candidates.push(j);
    }

    return shuffleArray(candidates, rng);
  });

  // matchR[v] = u means receiver index v is matched with giver index u
  const matchR = new Array<number>(n).fill(-1);

  function tryAugment(u: number, visited: boolean[]): boolean {
    for (const v of adj[u]) {
      if (visited[v]) continue;
      visited[v] = true;
      if (matchR[v] === -1 || tryAugment(matchR[v], visited)) {
        matchR[v] = u;
        return true;
      }
    }
    return false;
  }

  let matchedCount = 0;
  for (let u = 0; u < n; u++) {
    const visited = new Array<boolean>(n).fill(false);
    if (tryAugment(u, visited)) {
      matchedCount++;
    }
  }

  if (matchedCount < n) {
    throw new Error(
      'No fue posible completar el sorteo con las reglas actuales (hogares o exclusiones demasiado restrictivas). Revisa las exclusiones o desactiva la restricción de mismo hogar.'
    );
  }

  const assignments: MatchingAssignment[] = [];
  for (let receiverIdx = 0; receiverIdx < n; receiverIdx++) {
    const giverIdx = matchR[receiverIdx];
    assignments.push({
      giver_id: ordered[giverIdx].id,
      receiver_id: ordered[receiverIdx].id,
    });
  }

  return assignments;
}
