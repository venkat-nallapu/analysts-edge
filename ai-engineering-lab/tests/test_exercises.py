"""Runs the tests inside every file in exercises/."""
import importlib.util
import unittest
from pathlib import Path

EXERCISES = sorted((Path(__file__).resolve().parent.parent / "exercises").glob("*.py"))


def load(path):
    spec = importlib.util.spec_from_file_location(f"exercise_{path.stem}", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def load_tests(loader, tests, pattern):
    suite = unittest.TestSuite()
    for path in EXERCISES:
        found = loader.loadTestsFromModule(load(path))
        if not found.countTestCases():
            raise AssertionError(f"exercises/{path.name} has no tests")
        suite.addTests(found)
    return suite


if __name__ == "__main__":
    unittest.main()
