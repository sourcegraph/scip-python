# < definition scip-python python snapshot-util 0.1 `pkg.sub.view`/__init__:

from .. import types as models
#    ^^ reference  snapshot-util 0.1 pkg/__init__:
#              ^^^^^^^^^^^^^^^ reference  snapshot-util 0.1 `pkg.types`/__init__:
from ..types import User
#    ^^^^^^^ reference  snapshot-util 0.1 `pkg.types`/__init__:
#                   ^^^^ reference  snapshot-util 0.1 `pkg.types`/User#
from . import helpers
#    ^ reference  snapshot-util 0.1 `pkg.sub`/__init__:
#             ^^^^^^^ reference  snapshot-util 0.1 `pkg.sub.helpers`/__init__:
from .helpers import greet
#    ^^^^^^^^ reference  snapshot-util 0.1 `pkg.sub.helpers`/__init__:
#                    ^^^^^ reference  snapshot-util 0.1 `pkg.sub.helpers`/greet().

print(greet(models.User()), helpers.greet(User()))
#^^^^ reference  python-stdlib 3.11 builtins/print().
#     ^^^^^ reference  snapshot-util 0.1 `pkg.sub.helpers`/greet().
#           ^^^^^^ reference  snapshot-util 0.1 `pkg.types`/__init__:
#                  ^^^^ reference  snapshot-util 0.1 `pkg.types`/User#
#                           ^^^^^^^ reference  snapshot-util 0.1 `pkg.sub.helpers`/__init__:
#                                   ^^^^^ reference  snapshot-util 0.1 `pkg.sub.helpers`/greet().
#                                         ^^^^ reference  snapshot-util 0.1 `pkg.types`/User#

