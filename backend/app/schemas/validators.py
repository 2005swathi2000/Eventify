from typing import Any


def require_strict_int(value: Any, field_label: str) -> int:
    """Reject floats (including whole floats like 2.0), strings, and booleans."""
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValueError(f"{field_label} must be a whole integer")
    return value
