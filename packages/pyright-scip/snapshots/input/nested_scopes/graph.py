class Graph:
    def order(self) -> None:
        def visit(name: str) -> None:
            pass

        visit("a")

    def check(self) -> None:
        def visit(value: int) -> None:
            pass

        visit(1)

    class Node:
        def walk(self) -> None:
            pass


class Leaf(Graph.Node):
    def walk(self) -> None:
        pass


def make_leaf() -> type:
    class Base:
        def walk(self) -> None:
            pass

    class LocalLeaf(Base):
        def walk(self) -> None:
            pass

    return LocalLeaf
