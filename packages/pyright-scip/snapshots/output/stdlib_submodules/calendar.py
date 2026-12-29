# < definition scip-python python snapshot-util 0.1 calendar/__init__:

class Event:
#     ^^^^^ definition  snapshot-util 0.1 calendar/Event#
    name: str = ""
#   ^^^^ definition  snapshot-util 0.1 calendar/Event#name.
#         ^^^ reference  python-stdlib 3.11 builtins/str#


def rename(event: Event, name: str) -> None:
#   ^^^^^^ definition  snapshot-util 0.1 calendar/rename().
#          ^^^^^ definition  snapshot-util 0.1 calendar/rename().(event)
#                 ^^^^^ reference  snapshot-util 0.1 calendar/Event#
#                        ^^^^ definition  snapshot-util 0.1 calendar/rename().(name)
#                              ^^^ reference  python-stdlib 3.11 builtins/str#
    event.name = name
#   ^^^^^ reference  snapshot-util 0.1 calendar/rename().(event)
#         ^^^^ reference  snapshot-util 0.1 calendar/Event#name.
#                ^^^^ reference  snapshot-util 0.1 calendar/rename().(name)

