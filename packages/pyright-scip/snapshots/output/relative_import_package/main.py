# < definition scip-python python snapshot-util 0.1 main/__init__:

import pkg.types
#      ^^^^^^^^^ reference  snapshot-util 0.1 `pkg.types`/__init__:
from pkg import types
#    ^^^ reference  snapshot-util 0.1 pkg/__init__:
#               ^^^^^ reference  snapshot-util 0.1 `pkg.types`/__init__:
from pkg import types as models
#    ^^^ reference  snapshot-util 0.1 pkg/__init__:
#               ^^^^^^^^^^^^^^^ reference  snapshot-util 0.1 `pkg.types`/__init__:

print(pkg.types.User(), types.User(), models.User())
#^^^^ reference  python-stdlib 3.11 builtins/print().
#     ^^^^^^^^^ reference  snapshot-util 0.1 `pkg.types`/__init__:
#               ^^^^ reference  snapshot-util 0.1 `pkg.types`/User#
#                       ^^^^^ reference  snapshot-util 0.1 `pkg.types`/__init__:
#                             ^^^^ reference  snapshot-util 0.1 `pkg.types`/User#
#                                     ^^^^^^ reference  snapshot-util 0.1 `pkg.types`/__init__:
#                                            ^^^^ reference  snapshot-util 0.1 `pkg.types`/User#

