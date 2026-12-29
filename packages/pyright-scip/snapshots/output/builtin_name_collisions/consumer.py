# < definition scip-python python snapshot-util 0.1 consumer/__init__:

import events
#      ^^^^^^ reference  snapshot-util 0.1 events/__init__:


def describe(event: events.Event) -> str:
#   ^^^^^^^^ definition  snapshot-util 0.1 consumer/describe().
#            ^^^^^ definition  snapshot-util 0.1 consumer/describe().(event)
#                   ^^^^^^ reference  snapshot-util 0.1 events/__init__:
#                          ^^^^^ reference  snapshot-util 0.1 events/Event#
#                                    ^^^ reference  python-stdlib 3.11 builtins/str#
    type = event.type
#   ^^^^ definition local 0
#          ^^^^^ reference  snapshot-util 0.1 consumer/describe().(event)
#                ^^^^ reference  snapshot-util 0.1 events/Event#type.
    if event.filter("push"):
#      ^^^^^ reference  snapshot-util 0.1 consumer/describe().(event)
#            ^^^^^^ reference  snapshot-util 0.1 events/Event#filter().
        return type + str(event.object)
#              ^^^^ reference local 0
#                     ^^^ reference  python-stdlib 3.11 builtins/str#
#                         ^^^^^ reference  snapshot-util 0.1 consumer/describe().(event)
#                               ^^^^^^ reference  snapshot-util 0.1 events/Event#object.
    return events.map(event)
#          ^^^^^^ reference  snapshot-util 0.1 events/__init__:
#                 ^^^ reference  snapshot-util 0.1 events/map().
#                     ^^^^^ reference  snapshot-util 0.1 consumer/describe().(event)


def describe_all(items: list) -> object:
#   ^^^^^^^^^^^^ definition  snapshot-util 0.1 consumer/describe_all().
#                ^^^^^ definition  snapshot-util 0.1 consumer/describe_all().(items)
#                       ^^^^ reference  python-stdlib 3.11 builtins/list#
#                                ^^^^^^ reference  python-stdlib 3.11 builtins/object#
    return list(map(describe, filter(None, items))), type(items)
#          ^^^^ reference  python-stdlib 3.11 builtins/list#
#               ^^^ reference  python-stdlib 3.11 builtins/map#
#                   ^^^^^^^^ reference  snapshot-util 0.1 consumer/describe().
#                             ^^^^^^ reference  python-stdlib 3.11 builtins/filter#
#                                          ^^^^^ reference  snapshot-util 0.1 consumer/describe_all().(items)
#                                                    ^^^^ reference  python-stdlib 3.11 builtins/type#
#                                                         ^^^^^ reference  snapshot-util 0.1 consumer/describe_all().(items)

