"""Restricted secret-santa derangement.

Constraints:
- No self-match
- Honor directed exclusion edges (giver -> forbidden receiver)
- Quota: max floor(n/4) restrições; max 3 restrições involving any person
"""

from __future__ import annotations

import random
from collections import defaultdict
from dataclasses import dataclass


@dataclass(frozen=True)
class Restriction:
    """One Admin restrição; mutual couple may have two directed edges."""

    restriction_id: str
    edges: tuple[tuple[str, str], ...]  # (giver_id, forbidden_receiver_id)


@dataclass
class ValidationError:
    code: str
    message: str
    members: list[str] | None = None


def max_restrictions(n: int) -> int:
    return n // 4


def validate_quota(
    participants: list[str],
    restrictions: list[Restriction],
) -> list[ValidationError]:
    errors: list[ValidationError] = []
    n = len(participants)
    limit = max_restrictions(n)
    if len(restrictions) > limit:
        errors.append(
            ValidationError(
                code="quota_exceeded",
                message=f"Máximo de {limit} restrições para {n} participantes (floor(n/4)).",
            )
        )

    involvement: dict[str, set[str]] = defaultdict(set)
    for r in restrictions:
        for giver, receiver in r.edges:
            involvement[giver].add(r.restriction_id)
            involvement[receiver].add(r.restriction_id)
    over = [pid for pid, ids in involvement.items() if len(ids) > 3]
    if over:
        errors.append(
            ValidationError(
                code="per_person_exceeded",
                message="Cada pessoa pode participar de no máximo 3 restrições.",
                members=over,
            )
        )
    return errors


def _forbidden_map(
    participants: list[str],
    restrictions: list[Restriction],
    extra_edges: list[tuple[str, str]] | None = None,
) -> dict[str, set[str]]:
    forbidden: dict[str, set[str]] = {p: {p} for p in participants}
    for r in restrictions:
        for giver, receiver in r.edges:
            if giver in forbidden and receiver in participants:
                forbidden[giver].add(receiver)
    for giver, receiver in extra_edges or []:
        if giver in forbidden and receiver in participants:
            forbidden[giver].add(receiver)
    return forbidden


def allowed_adjacency(
    participants: list[str],
    restrictions: list[Restriction],
    extra_edges: list[tuple[str, str]] | None = None,
) -> dict[str, list[str]]:
    forbidden = _forbidden_map(participants, restrictions, extra_edges)
    return {
        p: [q for q in participants if q not in forbidden[p]]
        for p in participants
    }


def _has_perfect_matching(adjacency: dict[str, list[str]]) -> bool:
    """Hopcroft-like DFS matching on bipartite givers->receivers."""
    givers = list(adjacency.keys())
    match_r: dict[str, str] = {}

    def dfs(giver: str, seen: set[str]) -> bool:
        for receiver in adjacency[giver]:
            if receiver in seen:
                continue
            seen.add(receiver)
            if receiver not in match_r or dfs(match_r[receiver], seen):
                match_r[receiver] = giver
                return True
        return False

    for giver in givers:
        if not dfs(giver, set()):
            return False
    return len(match_r) == len(givers)


def validate_balance(
    participants: list[str],
    restrictions: list[Restriction],
    extra_edges: list[tuple[str, str]] | None = None,
) -> list[ValidationError]:
    adj = allowed_adjacency(participants, restrictions, extra_edges)
    empty = [p for p, opts in adj.items() if not opts]
    errors: list[ValidationError] = []
    if empty:
        errors.append(
            ValidationError(
                code="no_options",
                message="Alguns participantes não têm destinatários válidos.",
                members=empty,
            )
        )
        return errors
    if not _has_perfect_matching(adj):
        errors.append(
            ValidationError(
                code="unsatisfiable",
                message="As restrições tornam o sorteio impossível (grafo sem matching perfeito).",
            )
        )
    return errors


def validate_draw_config(
    participants: list[str],
    restrictions: list[Restriction],
    extra_edges: list[tuple[str, str]] | None = None,
) -> list[ValidationError]:
    if len(participants) < 3:
        return [
            ValidationError(
                code="too_few",
                message="É necessário pelo menos 3 participantes confirmados para o sorteio.",
            )
        ]
    errors = validate_quota(participants, restrictions)
    if errors:
        return errors
    return validate_balance(participants, restrictions, extra_edges)


def draw_derangement(
    participants: list[str],
    restrictions: list[Restriction],
    *,
    extra_edges: list[tuple[str, str]] | None = None,
    rng: random.Random | None = None,
    max_attempts: int = 200,
) -> dict[str, str]:
    """Return mapping giver -> receiver. Raises ValueError if invalid/unsat."""
    errors = validate_draw_config(participants, restrictions, extra_edges)
    if errors:
        raise ValueError(errors[0].message)

    rng = rng or random.Random()
    adj = allowed_adjacency(participants, restrictions, extra_edges)

    for _ in range(max_attempts):
        assignment: dict[str, str] = {}
        used: set[str] = set()
        order = participants[:]
        rng.shuffle(order)

        def backtrack(idx: int) -> bool:
            if idx == len(order):
                return True
            giver = order[idx]
            candidates = adj[giver][:]
            rng.shuffle(candidates)
            for receiver in candidates:
                if receiver in used:
                    continue
                assignment[giver] = receiver
                used.add(receiver)
                if backtrack(idx + 1):
                    return True
                used.remove(receiver)
                del assignment[giver]
            return False

        if backtrack(0):
            # Verify invariants
            assert set(assignment.keys()) == set(participants)
            assert set(assignment.values()) == set(participants)
            for g, r in assignment.items():
                assert g != r
                assert r in adj[g]
            return assignment

    raise ValueError("Não foi possível sortear com estas restrições.")
