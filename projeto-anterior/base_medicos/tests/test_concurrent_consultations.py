import csv
import json
import math
import os
import statistics
import time
import unittest
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from threading import Barrier


BASE_URL = os.environ.get("BASE_URL", "http://localhost:3000").rstrip("/")
CONCURRENT_USERS = int(os.environ.get("CONCURRENT_USERS", "20"))
REQUESTS_PER_USER = int(os.environ.get("REQUESTS_PER_USER", "10"))
MAX_P95_MS = float(os.environ.get("MAX_P95_MS", "1000"))
RESULTS_DIR = Path(__file__).parent / "results" / "load"


def consult_prescriptions(user_number, start_barrier):
    start_barrier.wait(timeout=10)
    request_results = []

    for request_number in range(1, REQUESTS_PER_USER + 1):
        request = urllib.request.Request(
            f"{BASE_URL}/api/medications",
            headers={"Accept": "application/json"},
        )
        started = time.perf_counter()
        response_status = ""
        prescription_count = ""
        error = ""
        try:
            with urllib.request.urlopen(request, timeout=10) as response:
                body = response.read()
                response_status = response.status
                prescriptions = json.loads(body)
                if isinstance(prescriptions, list):
                    prescription_count = len(prescriptions)
                else:
                    error = "Resposta não é uma lista JSON"
        except Exception as exception:
            response_status = getattr(exception, "code", "ERROR")
            error = str(exception)

        request_results.append(
            {
                "user_number": user_number,
                "request_number": request_number,
                "timestamp_utc": datetime.now(timezone.utc).isoformat(),
                "http_status": response_status,
                "latency_ms": round((time.perf_counter() - started) * 1000, 3),
                "prescription_count": prescription_count,
                "error": error,
            }
        )

    return request_results


class ConcurrentConsultationTests(unittest.TestCase):
    def test_concurrent_users_can_consult_prescriptions(self):
        self.assertGreater(CONCURRENT_USERS, 1, "Use pelo menos dois usuários simultâneos")
        self.assertGreater(REQUESTS_PER_USER, 0, "Faça pelo menos uma consulta por usuário")

        start_barrier = Barrier(CONCURRENT_USERS)
        started = time.perf_counter()
        with ThreadPoolExecutor(max_workers=CONCURRENT_USERS) as executor:
            results = list(
                executor.map(
                    lambda user: consult_prescriptions(user, start_barrier),
                    range(1, CONCURRENT_USERS + 1),
                )
            )
        elapsed_seconds = time.perf_counter() - started

        request_results = [
            request
            for user_results in results
            for request in user_results
        ]
        latencies_ms = [request["latency_ms"] for request in request_results]
        sorted_latencies = sorted(latencies_ms)
        p95_index = max(0, math.ceil(len(sorted_latencies) * 0.95) - 1)
        p95_ms = sorted_latencies[p95_index]
        successful_requests = sum(
            request["http_status"] == 200 and not request["error"]
            for request in request_results
        )
        requests_per_second = successful_requests / elapsed_seconds
        RESULTS_DIR.mkdir(parents=True, exist_ok=True)
        run_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        requests_path = RESULTS_DIR / f"load-{run_id}-requests.csv"
        summary_path = RESULTS_DIR / f"load-{run_id}-summary.csv"
        with requests_path.open("w", newline="", encoding="utf-8-sig") as csv_file:
            writer = csv.DictWriter(csv_file, fieldnames=request_results[0].keys())
            writer.writeheader()
            writer.writerows(request_results)

        summary = {
            "generated_at_utc": datetime.now(timezone.utc).isoformat(),
            "target_url": f"{BASE_URL}/api/medications",
            "concurrent_users": CONCURRENT_USERS,
            "requests_per_user": REQUESTS_PER_USER,
            "total_requests": len(request_results),
            "successful_requests": successful_requests,
            "failed_requests": len(request_results) - successful_requests,
            "duration_seconds": round(elapsed_seconds, 3),
            "average_latency_ms": round(statistics.mean(latencies_ms), 3),
            "p95_latency_ms": round(p95_ms, 3),
            "max_latency_ms": round(max(latencies_ms), 3),
            "throughput_requests_per_second": round(requests_per_second, 3),
            "p95_limit_ms": MAX_P95_MS,
        }
        with summary_path.open("w", newline="", encoding="utf-8-sig") as csv_file:
            writer = csv.DictWriter(csv_file, fieldnames=summary.keys())
            writer.writeheader()
            writer.writerow(summary)

        print(
            f"\nCarga: usuários={CONCURRENT_USERS}, consultas={len(request_results)}, "
            f"tempo={elapsed_seconds:.2f}s, média={statistics.mean(latencies_ms):.2f}ms, "
            f"p95={p95_ms:.2f}ms, vazão={requests_per_second:.2f} req/s\n"
            f"CSV das consultas: {requests_path}\nResumo CSV: {summary_path}"
        )
        self.assertEqual(
            successful_requests,
            len(request_results),
            "Uma ou mais consultas falharam; verifique o CSV de requisições",
        )
        self.assertLessEqual(
            p95_ms,
            MAX_P95_MS,
            f"Latência p95 de {p95_ms:.2f}ms excedeu o limite de {MAX_P95_MS:.2f}ms",
        )


if __name__ == "__main__":
    unittest.main()
