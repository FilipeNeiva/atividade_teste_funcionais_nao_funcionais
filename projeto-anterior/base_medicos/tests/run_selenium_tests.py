import json
import os
import unittest
from datetime import datetime, timezone
from pathlib import Path


RESULTS_DIR = Path(__file__).parent / "results"


class RecordingResult(unittest.TextTestResult):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.test_results = []
        self.successes = []

    def _record(self, test, status, details=""):
        self.test_results.append(
            {
                "test": test.id(),
                "status": status,
                "details": details,
                "screenshots": [
                    str(path.relative_to(RESULTS_DIR.parent)).replace("\\", "/")
                    for path in sorted(
                        (RESULTS_DIR / "screenshots").glob(
                            f"{test._testMethodName}*.png"
                        )
                    )
                ],
            }
        )

    def addSuccess(self, test):
        super().addSuccess(test)
        self.successes.append(test)
        self._record(test, "PASS")

    def addFailure(self, test, err):
        super().addFailure(test, err)
        self._record(test, "FAIL", self._exc_info_to_string(err, test))

    def addError(self, test, err):
        super().addError(test, err)
        self._record(test, "ERROR", self._exc_info_to_string(err, test))

    def addSkip(self, test, reason):
        super().addSkip(test, reason)
        self._record(test, "SKIP", reason)


class RecordingRunner(unittest.TextTestRunner):
    resultclass = RecordingResult


def main():
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    suite = unittest.defaultTestLoader.discover(
        str(Path(__file__).parent),
        pattern="test_prescription_flow.py",
    )
    result = RecordingRunner(verbosity=2).run(suite)
    report = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "baseUrl": os.environ.get("BASE_URL", "http://localhost:3000"),
        "summary": {
            "total": result.testsRun,
            "passed": len(result.successes),
            "failed": len(result.failures),
            "errors": len(result.errors),
            "skipped": len(result.skipped),
        },
        "tests": result.test_results,
    }
    report_path = RESULTS_DIR / "functional-test-results.json"
    report_path.write_text(
        json.dumps(report, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"\nResultado detalhado: {report_path}")
    return 0 if result.wasSuccessful() else 1


if __name__ == "__main__":
    raise SystemExit(main())
