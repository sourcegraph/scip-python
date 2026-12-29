from dataclasses import dataclass


@dataclass
class Event:
    type: str
    object: int

    def filter(self, name: str) -> bool:
        return self.type == name


def map(event: Event) -> str:
    return event.type
