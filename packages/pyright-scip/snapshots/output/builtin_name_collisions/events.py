# < definition scip-python python snapshot-util 0.1 events/__init__:

from dataclasses import dataclass
#    ^^^^^^^^^^^ reference  python-stdlib 3.11 dataclasses/__init__:
#                       ^^^^^^^^^ reference  python-stdlib 3.11 dataclasses/dataclass().


@dataclass
#^^^^^^^^^ reference  python-stdlib 3.11 dataclasses/dataclass().
class Event:
#     ^^^^^ definition  snapshot-util 0.1 events/Event#
    type: str
#   ^^^^ definition  snapshot-util 0.1 events/Event#type.
#         ^^^ reference  python-stdlib 3.11 builtins/str#
    object: int
#   ^^^^^^ definition  snapshot-util 0.1 events/Event#object.
#           ^^^ reference  python-stdlib 3.11 builtins/int#

    def filter(self, name: str) -> bool:
#       ^^^^^^ definition  snapshot-util 0.1 events/Event#filter().
#              ^^^^ definition  snapshot-util 0.1 events/Event#filter().(self)
#                    ^^^^ definition  snapshot-util 0.1 events/Event#filter().(name)
#                          ^^^ reference  python-stdlib 3.11 builtins/str#
#                                  ^^^^ reference  python-stdlib 3.11 builtins/bool#
        return self.type == name
#              ^^^^ reference  snapshot-util 0.1 events/Event#filter().(self)
#                   ^^^^ reference  snapshot-util 0.1 events/Event#type.
#                           ^^^^ reference  snapshot-util 0.1 events/Event#filter().(name)


def map(event: Event) -> str:
#   ^^^ definition  snapshot-util 0.1 events/map().
#       ^^^^^ definition  snapshot-util 0.1 events/map().(event)
#              ^^^^^ reference  snapshot-util 0.1 events/Event#
#                        ^^^ reference  python-stdlib 3.11 builtins/str#
    return event.type
#          ^^^^^ reference  snapshot-util 0.1 events/map().(event)
#                ^^^^ reference  snapshot-util 0.1 events/Event#type.

