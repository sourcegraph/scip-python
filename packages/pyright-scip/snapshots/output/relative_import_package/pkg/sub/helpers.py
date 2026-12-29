# < definition scip-python python snapshot-util 0.1 `pkg.sub.helpers`/__init__:

from pkg.types import User
#    ^^^^^^^^^ reference  snapshot-util 0.1 `pkg.types`/__init__:
#                     ^^^^ reference  snapshot-util 0.1 `pkg.types`/User#


def greet(user: User) -> str:
#   ^^^^^ definition  snapshot-util 0.1 `pkg.sub.helpers`/greet().
#         ^^^^ definition  snapshot-util 0.1 `pkg.sub.helpers`/greet().(user)
#               ^^^^ reference  snapshot-util 0.1 `pkg.types`/User#
#                        ^^^ reference  python-stdlib 3.11 builtins/str#
    return user.name
#          ^^^^ reference  snapshot-util 0.1 `pkg.sub.helpers`/greet().(user)
#               ^^^^ reference  snapshot-util 0.1 `pkg.types`/User#name.

