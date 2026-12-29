from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote
import xml.etree.ElementTree


def run(name: str) -> None:
    with ThreadPoolExecutor() as pool:
        pool.submit(quote, name)
    xml.etree.ElementTree.parse(name)
