# < definition scip-python python snapshot-util 0.1 graph/__init__:

class Graph:
#     ^^^^^ definition  snapshot-util 0.1 graph/Graph#
    def order(self) -> None:
#       ^^^^^ definition  snapshot-util 0.1 graph/Graph#order().
#             ^^^^ definition  snapshot-util 0.1 graph/Graph#order().(self)
        def visit(name: str) -> None:
#           ^^^^^ definition  snapshot-util 0.1 graph/Graph#order().visit().
#                 ^^^^ definition  snapshot-util 0.1 graph/Graph#order().visit().(name)
#                       ^^^ reference  python-stdlib 3.11 builtins/str#
            pass

        visit("a")
#       ^^^^^ reference  snapshot-util 0.1 graph/Graph#order().visit().

    def check(self) -> None:
#       ^^^^^ definition  snapshot-util 0.1 graph/Graph#check().
#             ^^^^ definition  snapshot-util 0.1 graph/Graph#check().(self)
        def visit(value: int) -> None:
#           ^^^^^ definition  snapshot-util 0.1 graph/Graph#check().visit().
#                 ^^^^^ definition  snapshot-util 0.1 graph/Graph#check().visit().(value)
#                        ^^^ reference  python-stdlib 3.11 builtins/int#
            pass

        visit(1)
#       ^^^^^ reference  snapshot-util 0.1 graph/Graph#check().visit().

    class Node:
#         ^^^^ definition  snapshot-util 0.1 graph/Graph#Node#
        def walk(self) -> None:
#           ^^^^ definition  snapshot-util 0.1 graph/Graph#Node#walk().
#                ^^^^ definition  snapshot-util 0.1 graph/Graph#Node#walk().(self)
            pass


class Leaf(Graph.Node):
#     ^^^^ definition  snapshot-util 0.1 graph/Leaf#
#     relationship implementation scip-python python snapshot-util 0.1 graph/Graph#Node#
#          ^^^^^ reference  snapshot-util 0.1 graph/Graph#
#                ^^^^ reference  snapshot-util 0.1 graph/Graph#Node#
    def walk(self) -> None:
#       ^^^^ definition  snapshot-util 0.1 graph/Leaf#walk().
#       relationship implementation scip-python python snapshot-util 0.1 graph/Graph#Node#walk().
#            ^^^^ definition  snapshot-util 0.1 graph/Leaf#walk().(self)
        pass


def make_leaf() -> type:
#   ^^^^^^^^^ definition  snapshot-util 0.1 graph/make_leaf().
#                  ^^^^ reference  python-stdlib 3.11 builtins/type#
    class Base:
#         ^^^^ definition  snapshot-util 0.1 graph/make_leaf().Base#
        def walk(self) -> None:
#           ^^^^ definition  snapshot-util 0.1 graph/make_leaf().Base#walk().
#                ^^^^ definition  snapshot-util 0.1 graph/make_leaf().Base#walk().(self)
            pass

    class LocalLeaf(Base):
#         ^^^^^^^^^ definition  snapshot-util 0.1 graph/make_leaf().LocalLeaf#
#         relationship implementation scip-python python snapshot-util 0.1 graph/make_leaf().Base#
#                   ^^^^ reference  snapshot-util 0.1 graph/make_leaf().Base#
        def walk(self) -> None:
#           ^^^^ definition  snapshot-util 0.1 graph/make_leaf().LocalLeaf#walk().
#           relationship implementation scip-python python snapshot-util 0.1 graph/make_leaf().Base#walk().
#                ^^^^ definition  snapshot-util 0.1 graph/make_leaf().LocalLeaf#walk().(self)
            pass

    return LocalLeaf
#          ^^^^^^^^^ reference  snapshot-util 0.1 graph/make_leaf().LocalLeaf#

