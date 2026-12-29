# < definition scip-python python snapshot-util 0.1 main/__init__:

from concurrent.futures import ThreadPoolExecutor
#    ^^^^^^^^^^^^^^^^^^ reference  python-stdlib 3.11 `concurrent.futures`/__init__:
#                              ^^^^^^^^^^^^^^^^^^ reference  python-stdlib 3.11 `concurrent.futures.thread`/ThreadPoolExecutor#
from urllib.parse import quote
#    ^^^^^^^^^^^^ reference  python-stdlib 3.11 `urllib.parse`/__init__:
#                        ^^^^^ reference  python-stdlib 3.11 `urllib.parse`/quote().
import xml.etree.ElementTree
#      ^^^^^^^^^^^^^^^^^^^^^ reference  python-stdlib 3.11 `xml.etree.ElementTree`/__init__:


def run(name: str) -> None:
#   ^^^ definition  snapshot-util 0.1 main/run().
#       ^^^^ definition  snapshot-util 0.1 main/run().(name)
#             ^^^ reference  python-stdlib 3.11 builtins/str#
    with ThreadPoolExecutor() as pool:
#        ^^^^^^^^^^^^^^^^^^ reference  python-stdlib 3.11 `concurrent.futures.thread`/ThreadPoolExecutor#
#                                ^^^^ definition local 0
        pool.submit(quote, name)
#       ^^^^ reference local 0
#            ^^^^^^ reference  python-stdlib 3.11 `concurrent.futures._base`/Executor#submit().
#                   ^^^^^ reference  python-stdlib 3.11 `urllib.parse`/quote().
#                          ^^^^ reference  snapshot-util 0.1 main/run().(name)
    xml.etree.ElementTree.parse(name)
#   ^^^^^^^^^^^^^^^^^^^^^ reference  python-stdlib 3.11 `xml.etree.ElementTree`/__init__:
#                         ^^^^^ reference  python-stdlib 3.11 `xml.etree.ElementTree`/parse().
#                               ^^^^ reference  snapshot-util 0.1 main/run().(name)

