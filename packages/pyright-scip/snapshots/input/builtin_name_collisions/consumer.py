import events


def describe(event: events.Event) -> str:
    type = event.type
    if event.filter("push"):
        return type + str(event.object)
    return events.map(event)


def describe_all(items: list) -> object:
    return list(map(describe, filter(None, items))), type(items)
