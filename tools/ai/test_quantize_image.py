"""Small synthetic checks for BETA-01E. No photo or model files required."""
import unittest
from unittest.mock import patch

import numpy as np

import quantize_image as quant


class QuantizationTests(unittest.TestCase):
    def test_both_channel_layouts_and_zero_channel(self):
        rows = np.array([[0, 0, 0], [-127, 2.5, 127], [0.01, -0.03, 0]], np.float32)
        for axis, values in enumerate((rows, rows.T)):
            with self.subTest(axis=axis):
                codes, scales = quant.quantize_matrix(values, axis)
                self.assertEqual(codes.dtype, np.int8)
                self.assertEqual(scales.dtype, np.float32)
                self.assertTrue(np.all(scales > 0))
                channels = np.moveaxis(codes, axis, 0)
                np.testing.assert_array_equal(channels[0], [0, 0, 0])
                np.testing.assert_array_equal(channels[1], [-127, 2, 127])
                errors = np.abs(rows - channels * scales[:, None])
                self.assertTrue(np.all(errors <= scales[:, None] * 0.501))

    def test_invalid_matrices(self):
        for bad in (np.zeros(2), np.array([[np.nan]]), np.array([[np.inf]])):
            with self.assertRaises(ValueError):
                quant.quantize_matrix(bad, 0)

    def test_ranking_change_is_measured(self):
        matrix = np.eye(6, 768, dtype=np.float32)
        rows = [{"speciesId": str(i)} for i in range(6)]
        result = quant.comparison(matrix[:1], matrix[-1:], matrix, rows)
        self.assertFalse(result["sameTopOne"])
        self.assertFalse(result["sameTopFive"])
        self.assertEqual(result["sharedTopFive"], 4)
        self.assertEqual(result["int8TopFive"], ["5", "0", "1", "2", "3"])
        self.assertNotIn("passed", result)

    def test_reject_non_unit_output(self):
        matrix = np.eye(6, 768, dtype=np.float32)
        with self.assertRaisesRegex(ValueError, "normalized"):
            quant.comparison(matrix[:1], 2 * matrix[:1], matrix, [])

    def test_never_overwrite_existing_run(self):
        with self.assertRaisesRegex(ValueError, "unused"):
            quant.run(quant.HERE, [])

    @patch("quantize_image.run")
    @patch("sys.argv", ["quantize_image.py", "../outside", *["photo"] * 5])
    def test_prevent_path_escape(self, run):
        with patch("sys.stderr"), self.assertRaises(SystemExit):
            quant.main()
        run.assert_not_called()


if __name__ == "__main__":
    unittest.main()
