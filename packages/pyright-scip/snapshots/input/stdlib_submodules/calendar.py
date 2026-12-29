class Event:
    name: str = ""


def rename(event: Event, name: str) -> None:
    event.name = name
