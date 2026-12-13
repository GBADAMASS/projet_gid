"""Argent : entiers de la plus petite unité (FCFA sans décimales), jamais de flottant.

Les taux (remise, apport, frais, pénalités) sont en points de base : 1 % = 100 pb.
Chaque montant stocké est accompagné de sa devise (colonne `currency`, code ISO 4217, XOF pour le FCFA).
"""
from typing import Annotated, Literal

from pydantic import Field

Amount = Annotated[int, Field(ge=0, description="Montant en plus petite unité (FCFA entiers)")]
SignedAmount = Annotated[int, Field(description="Montant signé en plus petite unité")]
BasisPoints = Annotated[int, Field(ge=0, le=10_000, description="Taux en points de base (1 % = 100)")]
CurrencyCode = Annotated[str, Field(min_length=3, max_length=3, pattern="^[A-Z]{3}$")]

RoundingMode = Literal["down", "up", "nearest"]


def apply_rate(amount: int, basis_points: int, rounding: RoundingMode = "nearest") -> int:
    """amount × taux, arrondi explicite à l'unité."""
    num = amount * basis_points
    q, r = divmod(num, 10_000)
    if rounding == "down" or r == 0:
        return q
    if rounding == "up":
        return q + 1
    return q + 1 if r * 2 >= 10_000 else q


def round_to(amount: int, step: int, rounding: RoundingMode = "nearest") -> int:
    """Arrondi à un multiple (ex. 5 FCFA pour les espèces)."""
    if step <= 1:
        return amount
    q, r = divmod(amount, step)
    if r == 0 or rounding == "down":
        return q * step
    if rounding == "up":
        return (q + 1) * step
    return (q + 1) * step if r * 2 >= step else q * step


def split_evenly(total: int, parts: int) -> list[int]:
    """Répartit un total en `parts` termes entiers ; le dernier terme absorbe le reste (il solde)."""
    if parts <= 0:
        raise ValueError("Le nombre de termes doit être positif.")
    base = total // parts
    return [base] * (parts - 1) + [total - base * (parts - 1)]
