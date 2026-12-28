"""Editor smoke tests. The cases live in tests/smoke/, grouped by area.

This module keeps one BrowserSmoke class, so required-tests.json, the quality
gate and single runs such as BrowserSmoke.test_quick_start stay the same.
"""
import sys
import unittest

sys.dont_write_bytecode = True
from smoke.dialogs import DialogsSmoke
from smoke.library import LibrarySmoke
from smoke.studios import StudiosSmoke
from smoke.graph import GraphSmoke
from smoke.placement import PlacementSmoke
from smoke.game import GameSmoke


class BrowserSmoke(DialogsSmoke, LibrarySmoke, StudiosSmoke, GraphSmoke, PlacementSmoke, GameSmoke):
    """All editor smoke tests."""


# Load only the combined class, not each area a second time.
def load_tests(loader, _tests, _pattern):
    return loader.loadTestsFromTestCase(BrowserSmoke)


if __name__ == '__main__':
    unittest.main()
