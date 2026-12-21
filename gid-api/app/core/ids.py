"""UUID v7 (RFC 9562) : horodatage en millisecondes + aléa. Le front génère les mêmes pour le hors-ligne."""
import os
import time
from uuid import UUID


def uuid7() -> UUID:
    ms = time.time_ns() // 1_000_000
    rand = int.from_bytes(os.urandom(10), "big")
    value = (ms & ((1 << 48) - 1)) << 80
    value |= 0x7 << 76                              # version 7
    value |= ((rand >> 62) & 0xFFF) << 64           # rand_a (12 bits)
    value |= 0b10 << 62                             # variante RFC
    value |= rand & ((1 << 62) - 1)                 # rand_b (62 bits)
    return UUID(int=value)


def uuid7_str() -> str:
    """UUID v7 en format chaîne pour les numéros de référence."""
    return str(uuid7())

