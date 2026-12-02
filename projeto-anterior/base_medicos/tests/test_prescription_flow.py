import json
import os
import unittest
import urllib.request
import uuid
from pathlib import Path

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait


BASE_URL = os.environ.get("BASE_URL", "http://localhost:3000").rstrip("/")
SCREENSHOTS_DIR = Path(__file__).parent / "results" / "screenshots"


def api_request(path, method="GET", payload=None):
    data = None
    headers = {}
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"

    request = urllib.request.Request(
        f"{BASE_URL}{path}",
        data=data,
        headers=headers,
        method=method,
    )
    with urllib.request.urlopen(request, timeout=10) as response:
        body = response.read()
        return response.status, json.loads(body) if body else None


class PrescriptionFlowTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        options = webdriver.ChromeOptions()
        options.add_argument("--headless=new")
        options.add_argument("--window-size=1440,1000")
        cls.driver = webdriver.Chrome(options=options)
        cls.wait = WebDriverWait(cls.driver, 10)
        cls.created_ids = []

    @classmethod
    def tearDownClass(cls):
        try:
            for prescription_id in cls.created_ids:
                api_request(f"/api/medications/{prescription_id}", method="DELETE")
        finally:
            cls.driver.quit()

    def setUp(self):
        SCREENSHOTS_DIR.mkdir(parents=True, exist_ok=True)
        self.driver.get(BASE_URL)

    def tearDown(self):
        screenshot = SCREENSHOTS_DIR / f"{self._testMethodName}.png"
        self.driver.save_screenshot(str(screenshot))

    def test_create_prescription_and_verify_persistence(self):
        unique = uuid.uuid4().hex[:10]
        patient = f"Paciente Selenium {unique}"
        medication = f"Medicamento Selenium {unique}"

        self.driver.find_element(By.ID, "patient-name-input").send_keys(patient)
        self.driver.find_element(By.ID, "medication-name-input").send_keys(medication)
        self.driver.find_element(By.ID, "dosage-input").send_keys("500mg")
        self.driver.find_element(By.ID, "route-input").send_keys("Oral")
        self.driver.find_element(By.ID, "scheduled-at-input").send_keys("2030-01-02T10:30")
        self.driver.find_element(By.ID, "save-button").click()

        feedback = self.wait.until(
            EC.text_to_be_present_in_element(
                (By.ID, "form-feedback"),
                "Prescrição cadastrada com sucesso.",
            )
        )
        self.assertTrue(feedback)

        def find_created_card(driver):
            cards = driver.find_elements(
                By.CSS_SELECTOR, "#medication-list [data-medication-id]"
            )
            return next((card for card in cards if medication in card.text), False)

        card = self.wait.until(find_created_card)
        prescription_id = card.get_attribute("data-medication-id")
        self.created_ids.append(prescription_id)
        self.assertIn(medication, card.text)
        self.assertIn(patient, card.text)

        created_screenshot = SCREENSHOTS_DIR / (
            f"{self._testMethodName}_after_creation.png"
        )
        self.driver.save_screenshot(str(created_screenshot))

        self.driver.refresh()
        persisted_card = self.wait.until(
            EC.visibility_of_element_located(
                (
                    By.XPATH,
                    f"//*[@id='medication-list']//*[@data-medication-id='{prescription_id}']",
                )
            )
        )
        self.assertIn(medication, persisted_card.text)
        self.assertIn(patient, persisted_card.text)
        persisted_screenshot = SCREENSHOTS_DIR / (
            f"{self._testMethodName}_after_reload.png"
        )
        self.driver.save_screenshot(str(persisted_screenshot))

    def test_empty_prescription_is_rejected(self):
        self.driver.find_element(By.ID, "save-button").click()

        feedback = self.wait.until(
            EC.text_to_be_present_in_element(
                (By.ID, "form-feedback"),
                "Todos os campos são obrigatórios.",
            )
        )
        self.assertTrue(feedback)
        self.assertEqual(
            self.driver.find_element(By.ID, "patient-name-input").get_attribute("value"),
            "",
        )
        self.assertEqual(
            self.driver.find_element(By.ID, "medication-name-input").get_attribute("value"),
            "",
        )
        screenshot = SCREENSHOTS_DIR / f"{self._testMethodName}_after_validation.png"
        self.driver.save_screenshot(str(screenshot))


if __name__ == "__main__":
    unittest.main()
