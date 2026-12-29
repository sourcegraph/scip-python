# < definition scip-python python snapshot-util 0.1 pkg/__init__:

from . import types
#    ^ reference  snapshot-util 0.1 pkg/__init__:
#             ^^^^^ reference  snapshot-util 0.1 `pkg.types`/__init__:
from .types import User
#    ^^^^^^ reference  snapshot-util 0.1 `pkg.types`/__init__:
#                  ^^^^ reference  snapshot-util 0.1 `pkg.types`/User#

